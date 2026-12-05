export type MarketRole = {
  code: string;
  title: string;
  offers: number | null;
  candidates: number | null;
  sourceUrl: string;
};

export type MarketDomain = {
  id: string;
  label: string;
  description: string;
  roles: MarketRole[];
};

export const MARKET_SNAPSHOT_PERIOD = "12 mois achevés au T2 2026";

const gen = "https://www.grandeecolenumerique.fr";
const securitySources = `${gen}/metiers-davenir/les-metiers-de-la-securite-cloud-reseau`;
const developmentSource = `${gen}/les-metiers-numeriques-les-mieux-payes/remunerations-tendances-developpement`;
const dataSource = `${gen}/les-metiers-numeriques-les-mieux-payes/remunerations-tendances-data-ia-iot`;
const systemsSource = `${gen}/actualites/parcoursup-2027-calendrier-voeux-formations-numerique`;

function role(code: string, title: string, offers: number, candidates: number | null, sourceUrl: string): MarketRole {
  return { code, title, offers, candidates, sourceUrl };
}

const development: MarketDomain = {
  id: "developpement",
  label: "Développement web et mobile",
  description: "Création de sites, d’applications et de logiciels. Le code ROME M1855 couvre aussi les intitulés front-end, back-end, full stack et mobile.",
  roles: [
    role("M1805", "Développeur informatique", 48_840, 12_200, developmentSource),
    role("M1855", "Développeur web", 16_930, 31_650, developmentSource),
    role("M1818", "Ingénieur d’étude informatique", 8_700, 2_890, developmentSource),
    role("M1813", "Intégrateur de logiciels métiers", 6_050, 420, developmentSource),
    role("M1841", "Ingénieur informaticien", 5_140, 2_100, developmentSource),
    role("M1861", "Développeur logiciel ou d’application", 4_160, 6_660, developmentSource),
    role("M1863", "Évaluateur des systèmes et produits informatiques", 3_930, 1_700, developmentSource),
  ],
};

// France Travail, Métierscope, valeurs cumulées sur douze mois reprises par la GEN.
// Les domaines sont des sélections SkillTrack de codes ROME, sans total de secteur.
export const MARKET_DOMAINS: MarketDomain[] = [
  development,
  {
    id: "cloud-devops",
    label: "Cloud et DevOps",
    description: "Automatisation des déploiements, exploitation cloud et conception des infrastructures.",
    roles: [
      role("M1827", "Ingénieur DevOps", 11_200, 2_920, `${securitySources}/cloud`),
      role("M1860", "Architecte cloud", 1_850, 250, `${securitySources}/cloud`),
      role("M1879", "Ingénieur cloud computing", 530, 90, `${securitySources}/cloud`),
      role("M1876", "Technicien cloud", 130, null, `${securitySources}/cloud`),
    ],
  },
  {
    id: "cybersecurite",
    label: "Cybersécurité",
    description: "Protection des systèmes, détection des incidents et tests de sécurité.",
    roles: [
      role("M1884", "Ingénieur systèmes, réseaux et sécurité", 7_100, 670, `${securitySources}/securite-it`),
      role("M1856", "Expert en cybersécurité", 3_100, 3_150, `${securitySources}/cybersecurite`),
      role("M1812", "Responsable de la sécurité des systèmes d’information", 2_230, 400, `${securitySources}/securite-it`),
      role("M1882", "Architecte sécurité informatique", 620, 80, `${securitySources}/securite-it`),
      role("M1819", "Technicien en cybersécurité", 180, 1_020, `${securitySources}/cybersecurite`),
      role("M1883", "Analyste SOC", 160, 100, `${securitySources}/cybersecurite`),
      role("M1866", "Pentesteur", 70, 100, `${securitySources}/cybersecurite`),
    ],
  },
  {
    id: "data-ia",
    label: "Data et IA",
    description: "Ingénierie et analyse des données, bases de données, décisionnel et apprentissage automatique.",
    roles: [
      role("M1811", "Data engineer", 9_840, 2_670, dataSource),
      role("M1894", "Gestionnaire de base de données", 4_710, 470, dataSource),
      role("M1419", "Data analyst", 3_430, 6_170, dataSource),
      role("M1405", "Data scientist", 3_080, 3_980, dataSource),
      role("M1851", "Analyste décisionnel (BI)", 2_670, 420, dataSource),
      role("M1868", "Architecte base de données", 2_270, 30, dataSource),
      role("M1889", "Ingénieur en intelligence artificielle", 1_460, 990, dataSource),
      role("M1873", "Spécialiste IA embarquée", 160, 60, dataSource),
    ],
  },
  {
    id: "systemes-support",
    label: "Systèmes, réseaux et support",
    description: "Administration des systèmes et réseaux, maintenance des postes de travail et assistance aux utilisateurs.",
    roles: [
      role("M1802", "Expert systèmes et réseaux", 32_830, 4_600, systemsSource),
      role("I1401", "Technicien de maintenance en informatique", 29_250, 17_980, `${securitySources}/support-technique`),
      role("M1801", "Administrateur de systèmes d’information", 17_060, 7_540, systemsSource),
      role("I1404", "Conseiller support technique informatique", 15_280, 7_360, `${securitySources}/support-technique`),
    ],
  },
];

export function getMarketDomain(id?: string | string[]): MarketDomain {
  return MARKET_DOMAINS.find((domain) => domain.id === id) ?? development;
}

export function getFranceTravailSearchUrl(code: string) {
  const url = new URL("https://candidat.francetravail.fr/offres/recherche");
  url.searchParams.set("rome", code);
  return url.href;
}
