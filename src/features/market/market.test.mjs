import assert from "node:assert/strict";
import test from "node:test";
import { DEPARTEMENTS } from "./departements.ts";
import { dataEmploiUrl, escoPage, offersTrend, offersUrl } from "./display.ts";
import { ESCO_SKILL_NAMES, escoSkill, normalizeSkills } from "./esco.ts";
import { pickJobseekers, pickOffers, pickRecruitmentDifficulty } from "./indicators.ts";
import {
  candidateJobs, detectSkills, JOBS, MARKET_SNAPSHOT, MIN_FIT, rankJobs, scoreCv, scoreMarket, SKILL_NAMES,
} from "./jobs.ts";

const developerCv = [
  "[nom masqué]",
  "Développeuse full-stack",
  "Compétences",
  "Python, TypeScript, React, Next.js",
  "PostgreSQL, Supabase, Docker, Git",
  "Tests automatisés, CI/CD, accessibilité RGAA",
  "Expériences professionnelles",
  "2021 – 2024 : Développeuse full-stack chez Octave Numérique (Lille)",
  "• Conception d’une API de facturation en Node.js et PostgreSQL",
  "• Mise en place de tests end-to-end et d’un pipeline CI",
].join("\n");

const billingRepository = {
  name: "octave/facturation",
  url: "https://github.com/octave/facturation",
  language: "Go",
  topics: ["docker", "kubernetes", "github-actions"],
  description: "API REST de facturation, déployée sur un cluster.",
};

test("recognises a developer CV and keeps the evidence of each axis", () => {
  const [best] = scoreCv(developerCv);
  assert.equal(best.code, "M1805");
  assert.equal(best.fit, 93);
  assert.deepEqual(best.axes.find(({ id }) => id === "langages")?.found, ["Python", "TypeScript"]);
  assert.deepEqual(best.axes.find(({ id }) => id === "back")?.found, ["Node.js", "API"]);
  assert.deepEqual(best.axes.find(({ id }) => id === "back")?.missing.slice(0, 3), ["Express.js", "NestJS", "Django"]);
});

test("ignores everyday words that look like technologies", () => {
  const fits = scoreCv("Point de vue client, 16 Go de RAM, livraison express, formation BTS, tableau de bord commercial, budget.");
  assert.equal(candidateJobs(fits).length, 0);
  assert.ok(fits.every(({ fit }) => fit < MIN_FIT));
});

test("a CV without digital skills yields no job", () => {
  assert.equal(candidateJobs(scoreCv("Vendeuse en boulangerie : accueil, encaissement, mise en rayon.")).length, 0);
});

test("everyday wording from other trades is not read as IT skills", () => {
  const otherTrades = [
    "Serveur en brasserie à Aix-en-Provence : restauration rapide, encaissement, inventaire, planning des équipes, tickets restaurant.",
    "Préparateur de commandes : réception, stockage, inventaire tournant, respect des procédures de sécurité.",
    "Électricien : câblage électrique, dépannage, diagnostic de pannes, habilitations électriques, maintenance préventive, montage de tableaux.",
    "Agent de sécurité : contrôle d’accès, gestion de crise, sensibilisation du public, incidents, astreinte.",
    "Community manager : réseaux sociaux, routage des campagnes, montage vidéo, scripts vidéo, ateliers créatifs.",
    "Formateur : analyse des besoins de formation, recueil des besoins, animation d’ateliers, recettes pédagogiques.",
    "Gestionnaire de parc automobile : gestion de parc, certificats d’immatriculation, mises à jour des dossiers, exploitation.",
    "Téléconseiller chez Shell : scripts d’appel, assistance téléphonique, hotline clients, traitement des tickets.",
  ];
  for (const text of otherTrades) assert.deepEqual(detectSkills(text), [], text);
});

test("recognises the other IT profiles of the catalogue", () => {
  const profiles = {
    M1801: "Administrateur systèmes : Windows Server, Active Directory, GPO, VMware, Microsoft 365, DNS, DHCP, VLAN, switchs Cisco, pare-feu, VPN, Veeam, PowerShell, Centreon, GLPI, support utilisateurs, ITIL.",
    I1401: "Technicien de maintenance informatique : support utilisateurs N1/N2, helpdesk, GLPI, masterisation, Windows 11, SCCM, Intune, dépannage de PC, imprimantes, câblage réseau, antivirus, inventaire du parc.",
    M1810: "Technicien d’exploitation à Aix-en-Provence : production informatique, ordonnanceur Control-M, traitements batch, supervision Centreon, incidents de production, ServiceNow, Linux, AIX, procédures d’exploitation.",
    M1812: "RSSI : PSSI, ISO 27001, EBIOS RM, conformité NIS 2, RGPD, audit de sécurité, tests d’intrusion, SOC, SIEM, EDR, PCA/PRA, IAM, MFA.",
    M1806: "Consultant fonctionnel : recueil des besoins métier, ateliers métier, spécifications fonctionnelles, SAP, participation à la recette, conduite du changement, formation des utilisateurs, gestion de projet Agile, Jira.",
  };
  for (const [code, text] of Object.entries(profiles)) assert.equal(scoreCv(text)[0].code, code, text);
});

test("GitHub repositories prove skills with their language, topics and description", () => {
  const skills = detectSkills(developerCv, [billingRepository]);
  const byName = new Map(skills.map((skill) => [skill.name, skill]));
  const proof = [{ name: billingRepository.name, url: billingRepository.url }];
  assert.deepEqual(byName.get("Golang"), { name: "Golang", cv: false, repositories: proof });
  assert.deepEqual(byName.get("Docker"), { name: "Docker", cv: true, repositories: proof });
  assert.deepEqual(byName.get("CI/CD"), { name: "CI/CD", cv: true, repositories: proof });
  assert.equal(byName.get("Kubernetes")?.cv, false);
  assert.equal(byName.get("REST")?.repositories.length, 1);
  assert.deepEqual(byName.get("Python"), { name: "Python", cv: true, repositories: [] });

  const githubOnly = scoreCv("", [billingRepository]);
  assert.equal(githubOnly[0].code, "M1805");
  assert.ok(githubOnly[0].fit >= MIN_FIT);
});

test("every catalogue job has six axes and a market snapshot with a yearly trend", () => {
  for (const job of JOBS) {
    assert.equal(job.axes.length, 6, job.code);
    const figures = MARKET_SNAPSHOT.figures[job.code];
    assert.ok(figures?.offres12Mois && figures.offres12MoisPrecedent, job.code);
  }
  assert.equal(new Set(SKILL_NAMES.map((name) => name.toLowerCase())).size, SKILL_NAMES.length);
});

test("market scores reward offers, offers per jobseeker and recruitment difficulty", () => {
  assert.deepEqual(scoreMarket(MARKET_SNAPSHOT.figures.M1802), { volume: 89, ratio: 96, tension: 75, overall: 87 });
  assert.deepEqual(scoreMarket(MARKET_SNAPSHOT.figures.M1405), { volume: 29, ratio: 16, tension: 25, overall: 23 });
  assert.deepEqual(scoreMarket(null), { volume: null, ratio: null, tension: null, overall: null });
});

test("the market reorders close jobs but never rescues a distant one", () => {
  const fits = [
    { code: "M1405", label: "Data scientist", short: "Data science", fit: 70, axes: [] },
    { code: "M1811", label: "Data engineer", short: "Data engineering", fit: 64, axes: [] },
    { code: "M1802", label: "Expert systèmes et réseaux", short: "Expertise systèmes et réseaux", fit: 20, axes: [] },
  ];
  const markets = new Map(fits.map(({ code }) => [code, { figures: MARKET_SNAPSHOT.figures[code], source: "instantane" }]));
  const ranked = rankJobs(fits, markets);
  assert.deepEqual(ranked.map(({ code }) => code), ["M1811", "M1405", "M1802"]);
  assert.equal(ranked[0].tensionLabel, "Élevée");
});

test("ESCO groups equivalent skills and keeps the strongest evidence first", () => {
  for (const name of ESCO_SKILL_NAMES) assert.ok(SKILL_NAMES.includes(name), `${name} absent du catalogue`);
  assert.deepEqual(escoSkill("python"), {
    uri: "http://data.europa.eu/esco/skill/ccd0a1d9-afda-43d9-b901-96344886e14d",
    label: "Python (programmation informatique)",
  });
  assert.equal(escoSkill("Docker"), null);

  const proof = { name: "octave/outils", url: "https://github.com/octave/outils" };
  const normalized = normalizeSkills([
    { name: "Docker", cv: false, repositories: [proof] },
    { name: "Bash", cv: true, repositories: [] },
    { name: "PowerShell", cv: false, repositories: [proof] },
    { name: "Python", cv: true, repositories: [] },
  ]);
  assert.deepEqual(normalized.map(({ esco, matches }) => [esco?.label ?? null, matches.map(({ name }) => name)]), [
    ["utiliser la programmation de scripts", ["Bash", "PowerShell"]],
    ["Python (programmation informatique)", ["Python"]],
    [null, ["Docker"]],
  ]);
});

test("builds sourced links and the yearly trend", () => {
  assert.equal(Math.round(offersTrend(MARKET_SNAPSHOT.figures.M1805) * 1000), -225);
  assert.equal(Math.round(offersTrend(MARKET_SNAPSHOT.figures.M1811) * 1000), 63);
  assert.equal(offersTrend({ ...MARKET_SNAPSHOT.figures.M1811, offres12MoisPrecedent: null }), null);
  assert.equal(offersUrl("M1805"), "https://candidat.francetravail.fr/offres/recherche?motsCles=M1805&offresPartenaires=true&tri=0");
  assert.equal(offersUrl("M1811", "2A"), "https://candidat.francetravail.fr/offres/recherche?motsCles=M1811&offresPartenaires=true&tri=0&lieux=2AD");
  assert.equal(dataEmploiUrl("M1805"), "https://dataemploi.francetravail.fr/emploi/metier/chiffres-cles/NAT/FR/M1805");
  assert.equal(escoPage("http://data.europa.eu/esco/skill/x"), "https://esco.ec.europa.eu/fr/classification/skill?uri=http://data.europa.eu/esco/skill/x");
  assert.equal(DEPARTEMENTS.length, 101);
  assert.equal(new Set(DEPARTEMENTS.map(([code]) => code)).size, 101);
});

test("reads the France Travail indicator rows", () => {
  assert.deepEqual(pickOffers([
    { codeNomenclature: "TOFF-CUMUL12MOIS", codePeriode: "2025T2", libPeriode: "2ème trimestre 2025", valeurPrincipaleNombre: 62_980 },
    { codeNomenclature: "TOFF-CUMUL12MOIS", codePeriode: "2026T2", libPeriode: "2ème trimestre 2026", valeurPrincipaleNombre: 48_840 },
    { codeNomenclature: "TOFF-TRIMESTRE", codePeriode: "2026T2", valeurPrincipaleNombre: 11_000 },
  ]), { value: 48_840, previous: 62_980, period: "2ème trimestre 2026", previousPeriod: "2ème trimestre 2025" });
  assert.deepEqual(pickJobseekers([
    { codeNomenclature: "ABC", codePeriode: "2026T2", valeurPrincipaleNombre: 8_030 },
    { codeNomenclature: "CUMUL 12 MOIS", libNomenclature: "cumul sur l'axe des activites sur les 12 derniers mois", codePeriode: "2026T2", libPeriode: "2ème trimestre 2026", valeurPrincipaleNombre: 12_200 },
  ]), { value: 12_200, period: "2ème trimestre 2026" });
  assert.deepEqual(pickRecruitmentDifficulty([
    { codeNomenclature: "INT_EMB", codePeriode: "2025", valeurPrincipaleNombre: 4 },
    { codeNomenclature: "PERSPECTIVE", libNomenclature: "Indicateur principal tension", codePeriode: "2025", valeurPrincipaleNombre: 4 },
  ]), { value: 4, period: "2025" });
  assert.deepEqual(pickOffers([]), { value: null, previous: null, period: null, previousPeriod: null });
});
