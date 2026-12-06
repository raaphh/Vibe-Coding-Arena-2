// Calcul de l’écart entre un profil et un poste. Fonction pure, sans réseau : testable et déterministe.
// Formules de message.txt : poids w_c = M_c / Σ M ; couverture_c = offres accessibles / M_c ;
// score global = Σ (w_c × couverture_c), une moyenne pondérée.

export type Pattern = readonly [label: string, pattern: RegExp];
export type Offer = { id: string; text: string; minYears: number | null; requirements?: [string, number | null][] };
export type ProfileSkill = { name: string; years: number | null };
export type ResearchSkill = { label: string; domain: string; aliases: string[] };
export type MarketSource = { titre: string; organisme: string; url: string; date_publication: string | null };

export type SkillRow = {
  nom: string;
  domaine: string;
  offres: number;
  part_offres: number; // % des offres analysées qui citent la compétence
  poids: number; // 0 à 1
  couverture: number; // 0 à 1
  essentielle: boolean;
  presente: boolean;
  annees_max_demandees: number | null;
  experience_a_confirmer: boolean;
  points_a_gagner: number; // points de score gagnés si la couverture passe à 100 %
};

export type DomainRow = { domaine: string; score: number; competences: number };

export type Training = {
  competence: string;
  titre: string;
  organisme: string;
  format: string;
  duree: string;
  prix: string;
  pourquoi: string;
  url: string;
  note: number | null;
  avis: number | null;
};

export type GapResult = {
  statut: "ok";
  date_maj: string;
  poste: string;
  requete: string;
  echantillon: { offres_analysees: number; offres_exclues: number; alerte_faible: boolean; elargie: boolean };
  score_global: number; // 0 à 100
  essentielles: { total: number; couvertes: number; seuil: number };
  domaines: DomainRow[];
  competences: SkillRow[];
  ecarts: SkillRow[]; // à travailler, par priorité
  a_prendre_en_charge_en_priorite: string[]; // essentielles absentes du profil
  hors_marche: string[];
};

export type ResearchResult = GapResult & { sources: MarketSource[]; annees_experience: number; departement: string };

export const ESSENTIAL_THRESHOLD = 15; // % des offres : seuil d’une compétence essentielle
export const LOW_SAMPLE = 30; // en dessous, l’échantillon est signalé comme faible

export function domainOf(label: string): string {
  return DOMAINS[label] ?? "Autres";
}

const DOMAINS: Record<string, string> = Object.fromEntries(
  Object.entries({
    Langages: ["TypeScript", "JavaScript", "Python", "Java", "C#", "C++", "Go", "Rust", "PHP", "Kotlin", "Swift", "Dart"],
    Frontend: ["React", "Angular", "Vue.js", "Next.js"],
    Mobile: ["React Native", "Flutter", "Android", "iOS"],
    Backend: ["Node.js", "NestJS", "Django", "FastAPI", "Spring Boot", ".NET", "Symfony", "Laravel"],
    Données: ["SQL", "PostgreSQL", "MySQL", "MongoDB", "Redis", "Snowflake", "Databricks", "Apache Spark", "Apache Airflow", "Kafka", "Power BI", "Elasticsearch"],
    "Cloud et DevOps": ["Docker", "Kubernetes", "Terraform", "Ansible", "Jenkins", "GitLab CI", "GitHub Actions", "AWS", "Azure", "Google Cloud", "Linux"],
    "Sécurité et réseaux": ["Wireshark", "Splunk"],
    IA: ["TensorFlow", "PyTorch"],
  }).flatMap(([domain, labels]) => labels.map((label) => [label, domain])),
);

// Dictionnaire de synonymes pour les compétences saisies par l’utilisateur.
const ALIASES: Record<string, string> = {
  reactjs: "React", "react.js": "React", node: "Node.js", nodejs: "Node.js", vue: "Vue.js", vuejs: "Vue.js",
  next: "Next.js", nextjs: "Next.js", k8s: "Kubernetes", postgres: "PostgreSQL", golang: "Go", "c sharp": "C#",
  dotnet: ".NET", "asp.net": ".NET", spring: "Spring Boot", gcp: "Google Cloud",
  "amazon web services": "AWS", pyspark: "Apache Spark", spark: "Apache Spark", airflow: "Apache Airflow",
  js: "JavaScript", ts: "TypeScript", "ci/cd": "GitLab CI", nest: "NestJS", "power bi": "Power BI", powerbi: "Power BI",
};

export function skillLabels(name: string, patterns: readonly Pattern[]): string[] {
  const trimmed = name.trim();
  if (!trimmed) return [];
  const alias = ALIASES[trimmed.toLowerCase()];
  if (alias) return [alias];
  const variants = [trimmed, trimmed.charAt(0).toUpperCase() + trimmed.slice(1), trimmed.toUpperCase()];
  return patterns.filter(([, pattern]) => variants.some((variant) => pattern.test(variant))).map(([label]) => label);
}

/** « 3 ans », « 18 mois » → années. « Débutant accepté » ou texte inconnu → null (accessible à tous). */
export function parseMinYears(label: string): number | null {
  const match = /(\d+(?:[.,]\d+)?)\s*(ans?|mois)\b/i.exec(label);
  if (!match) return null;
  const amount = Number(match[1].replace(",", "."));
  if (!Number.isFinite(amount)) return null;
  return /mois/i.test(match[2]) ? amount / 12 : amount;
}

const round1 = (value: number) => Math.round(value * 10) / 10;

function skillKey(value: string) {
  return value.trim().normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase().replace(/\s+/g, " ");
}

const researchSynonyms: Record<string, string> = {
  ...ALIASES,
  "ci/cd": "CI/CD", "intégration continue": "CI/CD", spring: "Spring", "asp.net": "ASP.NET",
  "node.js": "Node.js", "next.js": "Next.js", "vue.js": "Vue.js",
  html5: "HTML", css3: "CSS", tailwindcss: "Tailwind CSS", tailwind: "Tailwind CSS",
  "git (gestion de versions)": "Git", "api rest": "REST", "apis rest": "REST",
  "rest api": "REST", "restful api": "REST",
};

function researchKey(value: string) {
  const name = value.trim().toLowerCase();
  return skillKey(Object.hasOwn(researchSynonyms, name) ? researchSynonyms[name] : value);
}

export function computeGap(input: {
  offers: Offer[];
  excluded: number;
  profile: ProfileSkill[];
  years: number;
  patterns: readonly Pattern[];
  research?: ResearchSkill[];
  poste: string;
  requete: string;
  elargie: boolean;
  dateMaj: string;
}): GapResult {
  const { offers, profile, years, patterns } = input;

  // Offres citant chaque compétence, avec l’expérience exigée par l’offre.
  const cited = new Map<string, (number | null)[]>();
  for (const offer of offers) {
    const requirements = offer.requirements ?? patterns.flatMap(([label, pattern]): [string, number | null][] =>
      pattern.test(offer.text) ? [[label, offer.minYears]] : []);
    for (const [label, minimum] of requirements) {
      const list = cited.get(label);
      if (list) list.push(minimum); else cited.set(label, [minimum]);
    }
  }

  // Niveau de l’utilisateur sur chaque compétence du marché : le plus haut entre ses entrées équivalentes.
  const level = new Map<string, number | null>();
  const marketLabels = new Set(cited.keys());
  const researchByLabel = new Map(input.research?.map((skill) => [skill.label, skill]));
  const aliases = new Map<string, Set<string>>();
  function addAlias(spelling: string, label: string) {
    const key = researchKey(spelling);
    const matches = aliases.get(key) ?? new Set<string>();
    matches.add(label);
    aliases.set(key, matches);
  }
  for (const label of marketLabels) addAlias(label, label);
  for (const skill of input.research ?? []) {
    if (!marketLabels.has(skill.label)) continue;
    for (const spelling of skill.aliases) addAlias(spelling, skill.label);
  }
  const exactNames = new Map([...marketLabels].map((label) => [skillKey(label), label]));
  const offMarket: string[] = [];
  for (const skill of profile) {
    const exact = exactNames.get(skillKey(skill.name));
    const equivalents = aliases.get(researchKey(skill.name));
    // Une équivalence ambiguë ne suffit pas à valider plusieurs compétences.
    const labels = input.research
      ? (exact ? [exact] : equivalents?.size === 1 ? [...equivalents] : [])
      : skillLabels(skill.name, patterns).filter((name) => marketLabels.has(name));
    if (labels.length === 0) { offMarket.push(skill.name.trim()); continue; }
    const skillYears = input.research ? skill.years : skill.years ?? years;
    for (const name of labels) {
      const previous = level.get(name);
      level.set(name, skillYears === null ? previous ?? null : Math.max(previous ?? 0, skillYears));
    }
  }

  const total = [...cited.values()].reduce((sum, list) => sum + list.length, 0);
  const sample = offers.length;

  const rows: SkillRow[] = [...cited.entries()].map(([label, list]) => {
    const weight = total > 0 ? list.length / total : 0;
    const own = level.get(label);
    const coverage = own === undefined ? 0 : list.filter((min) => min === null || own === null || min <= own).length / list.length;
    const share = sample > 0 ? (100 * list.length) / sample : 0;
    const explicitYears = list.filter((minimum): minimum is number => minimum !== null);
    return {
      nom: label,
      domaine: researchByLabel.get(label)?.domain ?? domainOf(label),
      offres: list.length,
      part_offres: round1(share),
      poids: weight,
      couverture: coverage,
      essentielle: share >= ESSENTIAL_THRESHOLD && (!input.research || list.length >= 2),
      presente: own !== undefined,
      experience_a_confirmer: own === null && explicitYears.length > 0,
      annees_max_demandees: explicitYears.length ? Math.max(...explicitYears) : null,
      points_a_gagner: round1(100 * weight * (1 - coverage)),
    };
  }).sort((a, b) => b.poids - a.poids || a.nom.localeCompare(b.nom, "fr"));

  const score = rows.reduce((sum, row) => sum + row.poids * row.couverture, 0);

  const byDomain = new Map<string, SkillRow[]>();
  for (const row of rows) byDomain.set(row.domaine, [...(byDomain.get(row.domaine) ?? []), row]);
  const domaines = [...byDomain.entries()].map(([domaine, list]) => {
    const weight = list.reduce((sum, row) => sum + row.poids, 0);
    const covered = list.reduce((sum, row) => sum + row.poids * row.couverture, 0);
    return { domaine, score: weight > 0 ? round1((100 * covered) / weight) : 0, competences: list.length };
  }).sort((a, b) => a.score - b.score);

  // Essentielles absentes en tête (par poids), puis le reste par points à gagner.
  const gaps = rows.filter((row) => row.couverture < 1).sort((a, b) =>
    Number(b.essentielle && !b.presente) - Number(a.essentielle && !a.presente)
    || b.points_a_gagner - a.points_a_gagner || a.nom.localeCompare(b.nom, "fr"));
  const essentials = rows.filter((row) => row.essentielle);

  return {
    statut: "ok",
    date_maj: input.dateMaj,
    poste: input.poste,
    requete: input.requete,
    echantillon: { offres_analysees: sample, offres_exclues: input.excluded, alerte_faible: sample < (input.research ? 5 : LOW_SAMPLE), elargie: input.elargie },
    score_global: round1(100 * score),
    essentielles: { total: essentials.length, couvertes: essentials.filter((row) => row.couverture >= 1).length, seuil: ESSENTIAL_THRESHOLD },
    domaines,
    competences: rows,
    ecarts: gaps,
    a_prendre_en_charge_en_priorite: gaps.filter((row) => row.essentielle && !row.presente).map((row) => row.nom),
    hors_marche: [...new Set(offMarket)],
  };
}
