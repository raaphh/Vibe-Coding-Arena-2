// Rapproche le texte d'un CV des compétences clés de métiers du numérique (codes ROME 4.0),
// puis pondère cette adéquation par le marché de l'emploi en France.
// Module autonome, sans import, pour être testé directement avec `node --test`.

export type JobAxis = {
  id: string;
  label: string;
  /** Niveau attendu sur 100 : 100 = compétence cœur du métier, 75 = importante, 50 = utile. */
  expected: 100 | 75 | 50;
  /** Nombre de compétences distinctes repérées qui donnent 100 % sur l'axe. */
  target: number;
  /** Une entrée par compétence ; les variantes sont séparées par « | », la première sert d'affichage. */
  keywords: string[];
};

export type Job = { code: string; label: string; short: string; axes: JobAxis[] };

export type MarketFigures = {
  /** Offres diffusées sur francetravail.fr au cours des 12 derniers mois. */
  offres12Mois: number | null;
  /** Même indicateur, un an plus tôt. */
  offres12MoisPrecedent: number | null;
  /** Demandeurs d'emploi inscrits sur ce métier au cours des 12 derniers mois. */
  demandeurs12Mois: number | null;
  /** Difficulté de recrutement pour les entreprises, de 1 (très faible) à 5 (très élevée). */
  tension: number | null;
  periodeOffres: string | null;
  periodeTension: string | null;
};

export type MarketSource = "france-travail" | "instantane";

export type AxisScore = { id: string; label: string; expected: number; score: number; found: string[] };
export type JobFit = { code: string; label: string; short: string; fit: number; axes: AxisScore[] };
export type MarketScores = { volume: number | null; ratio: number | null; tension: number | null; overall: number | null };
export type RankedJob = JobFit & {
  market: MarketFigures | null;
  marketSource: MarketSource | null;
  marketScores: MarketScores;
  tensionLabel: string | null;
  score: number;
};
export type MarketFitResult = {
  source: MarketSource | "mixte" | null;
  snapshotLabel: string | null;
  jobs: RankedJob[];
};

/** En dessous de ce taux d'adéquation (une seule compétence générique), un métier n'est pas proposé. */
export const MIN_FIT = 15;

export const TENSION_LABELS = ["Très faible", "Faible", "Moyenne", "Élevée", "Très élevée"] as const;

export const JOBS: Job[] = [
  {
    code: "M1805",
    label: "Développeur / Développeuse informatique",
    short: "Développement informatique",
    axes: [
      { id: "langages", label: "Langages de programmation", expected: 100, target: 3, keywords: ["Python", "Java", "JavaScript", "TypeScript", "PHP", "C#", "C++", "Golang", "Ruby", "Kotlin", "Swift", "Rust", "Scala", "Dart"] },
      { id: "front", label: "Front-end", expected: 75, target: 2, keywords: ["React|react.js|reactjs", "Angular", "Vue.js|vuejs", "Next.js|nextjs", "Nuxt", "Svelte", "HTML|html5", "CSS|css3", "Sass|scss", "Tailwind", "Redux", "jQuery", "React Native", "Flutter"] },
      { id: "back", label: "Back-end et API", expected: 100, target: 2, keywords: ["Node.js|nodejs", "Express.js|expressjs", "NestJS", "Django", "Flask", "FastAPI", "Spring|spring boot", "Symfony", "Laravel", "Ruby on Rails", ".NET|asp.net|dotnet", "REST|restful", "GraphQL", "API|apis", "microservices|micro services"] },
      { id: "donnees", label: "Bases de données", expected: 75, target: 2, keywords: ["SQL", "PostgreSQL|postgres", "MySQL", "MariaDB", "SQLite", "Oracle", "SQL Server", "MongoDB", "Redis", "Elasticsearch", "Firebase", "Supabase", "Prisma", "NoSQL"] },
      { id: "qualite", label: "Qualité et tests", expected: 75, target: 2, keywords: ["tests unitaires|test unitaire|unit tests", "tests automatisés|automatisation des tests", "tests end-to-end|end to end|e2e", "Jest", "Vitest", "Cypress", "Playwright", "Selenium", "JUnit", "pytest", "TDD", "SonarQube", "revue de code|code review", "clean code"] },
      { id: "outils", label: "Outils et déploiement", expected: 50, target: 2, keywords: ["Git", "GitHub", "GitLab", "Docker", "CI/CD|intégration continue|pipeline ci", "Jenkins", "Kubernetes", "Linux", "AWS", "Azure", "GCP|google cloud", "Vercel", "Agile|scrum", "Jira"] },
    ],
  },
  {
    code: "M1811",
    label: "Data engineer",
    short: "Data engineering",
    axes: [
      { id: "langages", label: "Langages data", expected: 100, target: 2, keywords: ["Python", "SQL", "Scala", "Java", "PySpark", "Bash|shell"] },
      { id: "pipelines", label: "Pipelines et ETL", expected: 100, target: 2, keywords: ["ETL|ELT", "pipeline de données|pipelines de données|data pipeline|data pipelines", "Airflow", "dbt", "Talend", "NiFi", "Kafka", "Spark", "Flink", "Informatica", "SSIS", "ingestion de données"] },
      { id: "stockage", label: "Bases et entrepôts", expected: 100, target: 2, keywords: ["PostgreSQL|postgres", "MySQL", "Oracle", "SQL Server", "MongoDB", "Cassandra", "Snowflake", "BigQuery", "Redshift", "Databricks", "data warehouse|entrepôt de données", "data lake|datalake|lakehouse", "Hadoop|hive", "NoSQL"] },
      { id: "cloud", label: "Cloud et infrastructure", expected: 75, target: 2, keywords: ["AWS", "Azure", "GCP|google cloud", "Amazon S3|aws s3", "AWS Glue|glue", "EMR", "Dataflow", "Kubernetes", "Docker", "Terraform"] },
      { id: "qualite", label: "Qualité des données", expected: 50, target: 2, keywords: ["qualité des données|data quality", "Great Expectations", "gouvernance des données|data governance", "catalogue de données|data catalog", "RGPD|GDPR", "lineage", "MDM|master data"] },
      { id: "industrialisation", label: "Industrialisation", expected: 50, target: 2, keywords: ["Git", "CI/CD|intégration continue", "Docker", "Kubernetes", "Jenkins", "monitoring|supervision", "Terraform", "Ansible", "tests automatisés"] },
    ],
  },
  {
    code: "M1405",
    label: "Data scientist",
    short: "Data science",
    axes: [
      { id: "programmation", label: "Programmation data", expected: 100, target: 2, keywords: ["Python", "langage R|RStudio|tidyverse", "SQL", "Julia", "MATLAB", "Scala"] },
      { id: "statistiques", label: "Statistiques", expected: 100, target: 2, keywords: ["statistiques|statistique|statistics", "probabilités", "économétrie", "régression linéaire|régression logistique|linear regression|logistic regression", "séries temporelles|time series", "inférence|inference", "tests statistiques", "analyse de données|data analysis"] },
      { id: "ml", label: "Machine learning", expected: 100, target: 2, keywords: ["machine learning|apprentissage automatique", "scikit-learn|sklearn", "XGBoost", "LightGBM", "classification", "clustering", "random forest", "modèle prédictif|modèles prédictifs", "feature engineering"] },
      { id: "ia", label: "Deep learning et IA", expected: 75, target: 2, keywords: ["deep learning", "TensorFlow", "PyTorch", "Keras", "NLP|traitement du langage", "computer vision|vision par ordinateur", "LLM|llms", "transformers", "Hugging Face", "IA générative|generative ai", "réseaux de neurones|neural networks"] },
      { id: "visualisation", label: "Analyse et visualisation", expected: 75, target: 2, keywords: ["pandas", "NumPy", "Matplotlib", "Seaborn", "Plotly", "Power BI", "Tableau Software|tableau desktop", "dataviz|data visualisation|data visualization|visualisation de données", "Jupyter", "Streamlit"] },
      { id: "production", label: "Mise en production", expected: 50, target: 2, keywords: ["MLOps", "MLflow", "Docker", "FastAPI", "Flask", "Kubeflow", "SageMaker", "Vertex AI", "Airflow", "Git"] },
    ],
  },
  {
    code: "M1812",
    label: "Responsable de la sécurité des systèmes d’information (RSSI)",
    short: "Sécurité des SI (RSSI)",
    axes: [
      { id: "gouvernance", label: "Gouvernance et conformité", expected: 100, target: 2, keywords: ["ISO 27001|iso27001", "ISO 27005", "EBIOS", "RGPD|GDPR", "NIS 2|nis2", "PSSI|politique de sécurité", "analyse de risques|analyse des risques|gestion des risques", "conformité", "DORA", "HDS", "SecNumCloud", "ANSSI"] },
      { id: "reseau", label: "Sécurité réseau", expected: 100, target: 2, keywords: ["firewall|pare-feu", "VPN", "IDS|IPS", "proxy", "segmentation réseau", "Fortinet|fortigate", "Palo Alto", "Cisco", "Wireshark", "zero trust", "WAF"] },
      { id: "audit", label: "Audit et tests d’intrusion", expected: 75, target: 2, keywords: ["pentest|test d'intrusion|tests d'intrusion", "audit de sécurité", "OWASP", "Burp", "Metasploit", "Kali", "Nmap", "red team", "bug bounty", "vulnérabilités|vulnerabilities", "Nessus"] },
      { id: "detection", label: "Détection et réponse", expected: 75, target: 2, keywords: ["SOC", "SIEM", "Splunk", "QRadar", "Sentinel", "EDR|XDR", "CrowdStrike", "réponse aux incidents|incident response", "CSIRT|CERT", "forensic|forensique", "threat intelligence"] },
      { id: "identites", label: "Identités et accès", expected: 50, target: 2, keywords: ["IAM", "Active Directory", "PAM", "MFA|authentification forte", "SSO", "LDAP", "Kerberos", "Okta", "Entra ID|azure ad"] },
      { id: "continuite", label: "Continuité et pilotage", expected: 50, target: 2, keywords: ["sensibilisation", "PCA|plan de continuité", "PRA|plan de reprise", "gestion de crise", "tableau de bord sécurité", "budget sécurité", "comité de sécurité"] },
    ],
  },
  {
    code: "M1802",
    label: "Expert / Experte systèmes et réseaux informatiques",
    short: "Expertise systèmes et réseaux",
    axes: [
      { id: "systemes", label: "Systèmes", expected: 100, target: 2, keywords: ["Linux", "Unix", "Windows Server", "Red Hat|rhel", "Debian", "Ubuntu", "CentOS", "VMware|vsphere", "Hyper-V", "Proxmox", "virtualisation|virtualization", "Active Directory"] },
      { id: "reseaux", label: "Réseaux", expected: 100, target: 2, keywords: ["TCP/IP", "DNS", "DHCP", "VLAN", "routage|routing", "switching|commutation", "Cisco", "Juniper", "BGP", "OSPF", "LAN|WAN", "SD-WAN", "Wi-Fi|wifi", "load balancer|répartiteur de charge"] },
      { id: "cloud", label: "Cloud", expected: 75, target: 2, keywords: ["AWS", "Azure", "GCP|google cloud", "OpenStack", "IaaS|PaaS", "OVHcloud|ovh", "Scaleway", "cloud"] },
      { id: "automatisation", label: "Automatisation et IaC", expected: 75, target: 2, keywords: ["Ansible", "Terraform", "Puppet", "PowerShell", "Bash|shell", "Python", "Docker", "Kubernetes", "CI/CD", "infrastructure as code|IaC"] },
      { id: "securite", label: "Sécurité", expected: 50, target: 2, keywords: ["firewall|pare-feu", "VPN", "PKI|certificats", "IAM", "SIEM", "durcissement|hardening", "sécurité"] },
      { id: "supervision", label: "Supervision et N3", expected: 50, target: 2, keywords: ["supervision|monitoring", "Zabbix", "Nagios", "Centreon", "Prometheus", "Grafana", "ELK|elastic", "ITIL", "niveau 3|N3", "astreinte", "haute disponibilité", "sauvegarde|backup"] },
    ],
  },
  {
    code: "M1801",
    label: "Administrateur / Administratrice de systèmes d’information",
    short: "Administration des SI",
    axes: [
      { id: "serveurs", label: "Systèmes et serveurs", expected: 100, target: 2, keywords: ["Windows Server", "Linux", "Active Directory", "GPO", "VMware", "Hyper-V", "virtualisation", "Exchange", "Microsoft 365|office 365", "serveurs|serveur"] },
      { id: "reseaux", label: "Réseaux", expected: 75, target: 2, keywords: ["TCP/IP", "DNS", "DHCP", "VLAN", "routage", "switch|switchs", "Cisco", "firewall|pare-feu", "VPN", "Wi-Fi|wifi"] },
      { id: "sauvegarde", label: "Sauvegarde et sécurité", expected: 75, target: 2, keywords: ["sauvegarde|backup", "Veeam", "PRA|PCA", "antivirus", "EDR", "sécurité", "mises à jour|patch management", "droits d'accès|habilitations"] },
      { id: "scripts", label: "Scripts et automatisation", expected: 50, target: 2, keywords: ["PowerShell", "Bash|shell", "Python", "Ansible", "scripts|scripting"] },
      { id: "supervision", label: "Supervision", expected: 50, target: 2, keywords: ["supervision|monitoring", "Zabbix", "Nagios", "Centreon", "PRTG", "GLPI", "ITIL"] },
      { id: "support", label: "Support utilisateurs", expected: 75, target: 2, keywords: ["support utilisateurs|support informatique", "helpdesk|help desk", "assistance utilisateurs|assistance aux utilisateurs", "ticketing|tickets", "GLPI", "ServiceNow", "gestion des incidents", "niveau 2|N2"] },
    ],
  },
  {
    code: "M1810",
    label: "Technicien / Technicienne d’exploitation informatique",
    short: "Exploitation informatique",
    axes: [
      { id: "exploitation", label: "Exploitation et production", expected: 100, target: 2, keywords: ["exploitation informatique|exploitation", "production informatique", "ordonnancement", "Control-M", "VTOM", "batch|batchs", "mise en production|mises en production", "plan de production", "astreinte"] },
      { id: "systemes", label: "Systèmes", expected: 75, target: 2, keywords: ["Linux", "Unix", "Windows Server", "AIX", "z/OS|mainframe", "VMware"] },
      { id: "scripts", label: "Scripts", expected: 75, target: 2, keywords: ["Shell|bash", "PowerShell", "Python", "Perl", "SQL", "scripts"] },
      { id: "incidents", label: "Supervision et incidents", expected: 100, target: 2, keywords: ["supervision|monitoring", "Centreon", "Nagios", "Zabbix", "gestion des incidents|incidents", "ITIL", "ServiceNow", "tickets|ticketing"] },
      { id: "sauvegarde", label: "Sauvegarde et stockage", expected: 50, target: 2, keywords: ["sauvegarde|backup", "Veeam", "NetBackup", "stockage", "SAN|NAS", "restauration"] },
      { id: "procedures", label: "Procédures et qualité", expected: 50, target: 2, keywords: ["procédures", "documentation technique", "gestion des changements|change management", "CMDB", "SLA", "qualité de service"] },
    ],
  },
  {
    code: "M1806",
    label: "Consultant fonctionnel / Consultante fonctionnelle des systèmes d’information",
    short: "Conseil fonctionnel SI",
    axes: [
      { id: "besoin", label: "Analyse du besoin", expected: 100, target: 2, keywords: ["recueil des besoins|recueil du besoin", "analyse des besoins|analyse du besoin", "expression de besoin|expression des besoins", "cahier des charges", "spécifications fonctionnelles", "user stories|user story", "ateliers", "AMOA|MOA", "business analyst", "processus métier"] },
      { id: "projet", label: "Gestion de projet", expected: 100, target: 2, keywords: ["gestion de projet|chef de projet|pilotage de projet", "planning", "product owner", "Scrum", "Agile", "Kanban", "Jira", "Confluence", "PRINCE2", "PMP"] },
      { id: "progiciels", label: "Progiciels et ERP", expected: 75, target: 2, keywords: ["ERP", "SAP", "Salesforce", "CRM", "Dynamics", "Odoo", "Workday", "ServiceNow"] },
      { id: "recette", label: "Recette et tests", expected: 75, target: 2, keywords: ["recette", "tests fonctionnels", "cahier de recette", "UAT", "plan de tests", "non-régression"] },
      { id: "donnees", label: "Données et reporting", expected: 50, target: 2, keywords: ["SQL", "Excel", "Power BI", "reporting", "KPI|indicateurs"] },
      { id: "changement", label: "Conduite du changement", expected: 50, target: 2, keywords: ["conduite du changement|accompagnement au changement|change management", "formation des utilisateurs|former les utilisateurs", "documentation utilisateur|guides utilisateurs", "support utilisateurs"] },
    ],
  },
  {
    code: "I1401",
    label: "Technicien / Technicienne de maintenance en informatique",
    short: "Maintenance informatique",
    axes: [
      { id: "materiel", label: "Matériel et dépannage", expected: 100, target: 2, keywords: ["maintenance informatique|maintenance", "dépannage", "diagnostic", "hardware|matériel informatique", "montage", "imprimantes", "périphériques", "réparation"] },
      { id: "postes", label: "Postes de travail", expected: 100, target: 2, keywords: ["Windows 10|windows 11", "macOS", "Linux", "masterisation|déploiement de postes", "SCCM|MECM", "Intune", "Microsoft 365|office 365"] },
      { id: "reseau", label: "Réseau", expected: 75, target: 2, keywords: ["réseau|réseaux", "TCP/IP", "DNS", "DHCP", "Wi-Fi|wifi", "câblage", "switch"] },
      { id: "support", label: "Support utilisateurs", expected: 100, target: 2, keywords: ["support utilisateurs|support informatique|support technique", "helpdesk|help desk", "hotline", "niveau 1|N1", "tickets|ticketing", "GLPI", "ServiceNow", "assistance"] },
      { id: "securite", label: "Sécurité et sauvegarde", expected: 50, target: 2, keywords: ["antivirus", "sauvegarde|backup", "mises à jour", "Active Directory", "sécurité"] },
      { id: "parc", label: "Gestion de parc", expected: 50, target: 2, keywords: ["inventaire", "parc informatique|gestion de parc", "OCS", "ITIL", "procédures"] },
    ],
  },
];

/**
 * Chiffres France entière publiés par Data Emploi (France Travail) et relevés le 5 décembre 2026.
 * Ils servent tant que l'API Marché du travail n'est pas configurée ou ne répond pas.
 */
export const MARKET_SNAPSHOT: { label: string; figures: Record<string, MarketFigures> } = {
  label: "Data Emploi (France Travail), relevé du 5 décembre 2026",
  figures: Object.fromEntries(([
    ["M1805", 48_840, 12_200, 4],
    ["M1811", 9_840, 2_670, 4],
    ["M1405", 3_080, 3_980, 2],
    ["M1812", 2_230, 400, 3],
    ["M1802", 32_830, 4_600, 4],
    ["M1801", 17_060, 7_540, 2],
    ["M1810", 19_350, 9_510, 3],
    ["M1806", 18_870, 4_120, 4],
    ["I1401", 29_250, 17_980, 3],
  ] as const).map(([code, offres12Mois, demandeurs12Mois, tension]) => [code, {
    offres12Mois,
    offres12MoisPrecedent: null,
    demandeurs12Mois,
    tension,
    periodeOffres: "2e trimestre 2026",
    periodeTension: "2025",
  }])),
};

export function normalizeForMatching(text: string) {
  const normalized = text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .replace(/[‐-―\-_]/g, " ")
    .replace(/[’'`´]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return ` ${normalized} `;
}

const patterns = new Map<string, RegExp>();

function variantPattern(variant: string) {
  let pattern = patterns.get(variant);
  if (!pattern) {
    const body = normalizeForMatching(variant)
      .trim()
      .split(" ")
      .map((part) => part.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&"))
      .join("\\s+");
    pattern = new RegExp(`(?<![\\p{L}\\p{N}])${body}(?![\\p{L}\\p{N}])`, "u");
    patterns.set(variant, pattern);
  }
  return pattern;
}

function displayName(keyword: string) {
  return keyword.split("|", 1)[0];
}

export function scoreJob(job: Job, normalizedText: string): JobFit {
  const axes = job.axes.map((axis) => {
    const found = axis.keywords
      .filter((keyword) => keyword.split("|").some((variant) => variantPattern(variant).test(normalizedText)))
      .map(displayName);
    return {
      id: axis.id,
      label: axis.label,
      expected: axis.expected,
      score: Math.min(100, Math.round((100 * found.length) / axis.target)),
      found,
    };
  });
  const expected = axes.reduce((total, axis) => total + axis.expected, 0);
  const covered = axes.reduce((total, axis) => total + Math.min(axis.score, axis.expected), 0);
  return { code: job.code, label: job.label, short: job.short, fit: Math.round((100 * covered) / expected), axes };
}

/** Adéquation du texte avec chaque métier, du plus proche au plus éloigné. */
export function scoreCv(text: string): JobFit[] {
  const normalizedText = normalizeForMatching(text);
  return JOBS.map((job) => scoreJob(job, normalizedText)).sort((a, b) => b.fit - a.fit);
}

/** Métiers assez proches du CV pour interroger le marché. */
export function candidateJobs(fits: JobFit[], limit = 4) {
  return fits.filter((fit) => fit.fit >= MIN_FIT).slice(0, limit);
}

const clamp = (value: number) => Math.min(1, Math.max(0, value));

/**
 * Notes de marché sur 100 :
 * - volume : offres sur 12 mois, échelle logarithmique de 1 000 à 50 000 offres ;
 * - ratio : offres par demandeur inscrit, échelle logarithmique de 0,5 à 8 ;
 * - tension : difficulté de recrutement des entreprises, favorable au candidat.
 */
export function scoreMarket(figures: MarketFigures | null): MarketScores {
  const offers = figures?.offres12Mois ?? null;
  const jobseekers = figures?.demandeurs12Mois ?? null;
  const tension = figures?.tension ?? null;
  const volume = offers === null ? null
    : offers <= 0 ? 0 : Math.round(100 * clamp((Math.log10(offers) - 3) / (Math.log10(50_000) - 3)));
  const ratio = offers === null || !jobseekers ? null
    : offers <= 0 ? 0 : Math.round(100 * clamp((Math.log2(offers / jobseekers) + 1) / 4));
  const tensionScore = tension === null ? null : Math.round(100 * clamp((tension - 1) / 4));
  const available = [volume, ratio, tensionScore].filter((value): value is number => value !== null);
  const overall = available.length
    ? Math.round(available.reduce((total, value) => total + value, 0) / available.length)
    : null;
  return { volume, ratio, tension: tensionScore, overall };
}

/**
 * Le marché module l'adéquation sans la remplacer : un métier très demandé
 * mais éloigné du CV ne passe pas devant un métier proche du CV.
 */
export function rankJobs(
  fits: JobFit[],
  markets: Map<string, { figures: MarketFigures | null; source: MarketSource | null }>,
): RankedJob[] {
  return fits
    .map((fit) => {
      const market = markets.get(fit.code);
      const figures = market?.figures ?? null;
      const marketScores = scoreMarket(figures);
      const tension = figures?.tension ?? null;
      return {
        ...fit,
        market: figures,
        marketSource: figures ? market?.source ?? null : null,
        marketScores,
        tensionLabel: tension === null ? null : TENSION_LABELS[tension - 1] ?? null,
        score: Math.round(fit.fit * (0.6 + (0.4 * (marketScores.overall ?? 50)) / 100)),
      };
    })
    .sort((a, b) => b.score - a.score || b.fit - a.fit);
}
