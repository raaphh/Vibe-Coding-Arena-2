// Rapproche un profil (texte du CV ou du profil LinkedIn, dépôts GitHub) des compétences clés
// de métiers du numérique (codes ROME 4.0), puis pondère cette adéquation par le marché de l'emploi en France.
// Module autonome, sans import à l'exécution, pour être testé directement avec `node --test`.
import type { NormalizedSkill } from "./esco";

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
  /** Offres diffusées au cours des 12 derniers mois (France Travail et partenaires). */
  offres12Mois: number | null;
  /** Même indicateur, un an plus tôt. */
  offres12MoisPrecedent: number | null;
  /** Demandeurs d'emploi inscrits sur ce métier au cours des 12 derniers mois. */
  demandeurs12Mois: number | null;
  /** Difficulté de recrutement pour les entreprises, de 1 (très faible) à 5 (très élevée). */
  tension: number | null;
  periodeOffres: string | null;
  periodeOffresPrecedente: string | null;
  periodeTension: string | null;
};

export type MarketSource = "france-travail" | "instantane";

/** Dépôt GitHub public retenu comme preuve : son langage principal, ses sujets et sa description sont analysés. */
export type RepositorySignal = {
  name: string;
  url: string;
  language: string | null;
  topics: string[];
  description: string | null;
};
export type RepositoryProof = { name: string; url: string };
/** Compétence du catalogue repérée dans le texte du profil et/ou dans des dépôts GitHub. */
export type DetectedSkill = { name: string; cv: boolean; repositories: RepositoryProof[] };

export type AxisScore = {
  id: string;
  label: string;
  expected: number;
  score: number;
  found: string[];
  /** Compétences de l'axe absentes du profil, dans l'ordre du catalogue. */
  missing: string[];
};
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
  skills: NormalizedSkill<DetectedSkill>[];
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
      { id: "langages", label: "Langages de programmation", expected: 100, target: 3, keywords: ["Python|python3", "Java", "JavaScript", "TypeScript", "PHP", "C#", "C++", "Golang", "Ruby", "Kotlin", "Swift", "Rust", "Scala", "Dart"] },
      { id: "front", label: "Front-end", expected: 75, target: 2, keywords: ["React|react.js|reactjs", "Angular", "Vue.js|vuejs", "Next.js|nextjs", "Nuxt", "Svelte", "HTML|html5", "CSS|css3", "Sass|scss", "Tailwind|tailwindcss", "Redux", "jQuery", "React Native", "Flutter"] },
      { id: "back", label: "Back-end et API", expected: 100, target: 2, keywords: ["Node.js|nodejs", "Express.js|expressjs", "NestJS", "Django", "Flask", "FastAPI", "Spring|spring boot", "Symfony", "Laravel", "Ruby on Rails", ".NET|asp.net|dotnet", "REST|restful", "GraphQL", "API|apis", "microservices|micro services"] },
      { id: "donnees", label: "Bases de données", expected: 75, target: 2, keywords: ["SQL", "PostgreSQL|postgres", "MySQL", "MariaDB", "SQLite", "Oracle", "SQL Server", "MongoDB", "Redis", "Elasticsearch", "Firebase", "Supabase", "Prisma", "NoSQL"] },
      { id: "qualite", label: "Qualité et tests", expected: 75, target: 2, keywords: ["tests unitaires|test unitaire|unit tests", "tests automatisés|automatisation des tests", "tests end-to-end|end to end|e2e", "Jest", "Vitest", "Cypress", "Playwright", "Selenium", "JUnit", "pytest", "TDD", "SonarQube", "revue de code|code review", "clean code"] },
      { id: "outils", label: "Outils et déploiement", expected: 50, target: 2, keywords: ["Git", "GitHub", "GitLab", "Docker", "CI/CD|intégration continue|pipeline ci|github actions|gitlab ci", "Jenkins", "Kubernetes|k8s", "Linux", "AWS", "Azure", "GCP|google cloud", "Vercel", "Agile", "Scrum", "Jira"] },
    ],
  },
  {
    code: "M1811",
    label: "Data engineer",
    short: "Data engineering",
    axes: [
      { id: "langages", label: "Langages data", expected: 100, target: 2, keywords: ["Python", "SQL", "Scala", "Java", "PySpark", "Bash|shell script|scripts shell|shell unix|shell linux|zsh"] },
      { id: "pipelines", label: "Pipelines et ETL", expected: 100, target: 2, keywords: ["ETL|ELT", "pipeline de données|pipelines de données|data pipeline|data pipelines", "Airflow", "dbt", "Talend", "NiFi", "Kafka", "Spark", "Flink", "Informatica", "SSIS", "ingestion de données"] },
      { id: "stockage", label: "Bases et entrepôts", expected: 100, target: 2, keywords: ["PostgreSQL|postgres", "MySQL", "Oracle", "SQL Server", "MongoDB", "Cassandra", "Snowflake", "BigQuery", "Redshift", "Databricks", "data warehouse|entrepôt de données", "data lake|datalake|lakehouse", "Hadoop|hive", "NoSQL"] },
      { id: "cloud", label: "Cloud et infrastructure", expected: 75, target: 2, keywords: ["AWS", "Azure", "GCP|google cloud", "Amazon S3|aws s3", "AWS Glue|glue", "EMR", "Dataflow", "Kubernetes", "Docker", "Terraform"] },
      { id: "qualite", label: "Qualité des données", expected: 50, target: 2, keywords: ["qualité des données|data quality", "Great Expectations", "gouvernance des données|data governance", "catalogue de données|data catalog", "RGPD|GDPR", "lineage", "MDM|master data"] },
      { id: "industrialisation", label: "Industrialisation", expected: 50, target: 2, keywords: ["Git", "CI/CD|intégration continue", "Docker", "Kubernetes", "Jenkins", "supervision|monitoring", "Terraform", "Ansible", "tests automatisés"] },
    ],
  },
  {
    code: "M1405",
    label: "Data scientist",
    short: "Data science",
    axes: [
      { id: "programmation", label: "Programmation data", expected: 100, target: 2, keywords: ["Python", "langage R|RStudio|tidyverse", "SQL", "langage Julia|JuliaLang", "MATLAB", "Scala"] },
      { id: "statistiques", label: "Statistiques", expected: 100, target: 2, keywords: ["statistiques|statistique|statistics", "probabilités", "économétrie", "régression linéaire|régression logistique|linear regression|logistic regression", "séries temporelles|time series", "inférence|inference", "tests statistiques", "analyse de données|data analysis"] },
      { id: "ml", label: "Machine learning", expected: 100, target: 2, keywords: ["machine learning|apprentissage automatique", "scikit-learn|sklearn", "XGBoost", "LightGBM", "classification supervisée|modèles de classification|classification automatique", "clustering", "random forest", "modèle prédictif|modèles prédictifs", "feature engineering"] },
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
      { id: "gouvernance", label: "Gouvernance et conformité", expected: 100, target: 2, keywords: ["ISO 27001|iso27001", "ISO 27005", "EBIOS", "RGPD|GDPR", "NIS 2|nis2", "PSSI|politique de sécurité", "gestion des risques SSI|analyse de risques SSI|analyse des risques SSI|risques cyber|risques informatiques", "conformité SSI|conformité cyber|conformité NIS 2|conformité RGPD", "DORA", "HDS", "SecNumCloud", "ANSSI"] },
      { id: "reseau", label: "Sécurité réseau", expected: 100, target: 2, keywords: ["firewall|pare-feu", "VPN", "IDS|IPS", "proxy", "segmentation réseau", "Fortinet|fortigate", "Palo Alto", "Cisco", "Wireshark", "zero trust", "WAF"] },
      { id: "audit", label: "Audit et tests d’intrusion", expected: 75, target: 2, keywords: ["pentest|test d'intrusion|tests d'intrusion", "audit de sécurité", "OWASP", "Burp", "Metasploit", "Kali", "Nmap", "red team", "bug bounty", "gestion des vulnérabilités|vulnérabilités informatiques|scan de vulnérabilités|vulnerability management|CVE", "Nessus"] },
      { id: "detection", label: "Détection et réponse", expected: 75, target: 2, keywords: ["SOC", "SIEM", "Splunk", "QRadar", "Sentinel", "EDR|XDR", "CrowdStrike", "réponse aux incidents|incident response", "CSIRT|CERT", "forensic|forensique", "threat intelligence"] },
      { id: "identites", label: "Identités et accès", expected: 50, target: 2, keywords: ["IAM", "Active Directory", "PAM", "MFA|authentification forte", "SSO", "LDAP", "Kerberos", "Okta", "Entra ID|azure ad"] },
      { id: "continuite", label: "Continuité et pilotage", expected: 50, target: 2, keywords: ["sensibilisation à la sécurité|sensibilisation à la cybersécurité|sensibilisation cybersécurité|sensibilisation SSI", "plan de continuité|PCA/PRA|PRA/PCA", "PRA|plan de reprise", "gestion de crise cyber|crise cyber|cellule de crise cyber", "tableau de bord sécurité", "budget sécurité", "comité de sécurité"] },
    ],
  },
  {
    code: "M1802",
    label: "Expert / Experte systèmes et réseaux informatiques",
    short: "Expertise systèmes et réseaux",
    axes: [
      { id: "systemes", label: "Systèmes", expected: 100, target: 2, keywords: ["Linux", "Unix", "Windows Server", "Red Hat|rhel", "Debian", "Ubuntu", "CentOS", "VMware|vsphere", "Hyper-V", "Proxmox", "virtualisation|virtualization", "Active Directory"] },
      { id: "reseaux", label: "Réseaux", expected: 100, target: 2, keywords: ["TCP/IP", "DNS", "DHCP", "VLAN", "routage réseau|routage IP|protocoles de routage|routing", "switching|commutation", "Cisco", "Juniper", "BGP", "OSPF", "LAN|WAN", "SD-WAN", "Wi-Fi|wifi", "load balancer|répartiteur de charge"] },
      { id: "cloud", label: "Cloud", expected: 75, target: 2, keywords: ["AWS", "Azure", "GCP|google cloud", "OpenStack", "IaaS|PaaS", "OVHcloud|ovh", "Scaleway", "cloud"] },
      { id: "automatisation", label: "Automatisation et IaC", expected: 75, target: 2, keywords: ["Ansible", "Terraform", "Puppet", "PowerShell", "Bash|shell script|scripts shell|shell unix|shell linux|zsh", "Python", "Docker", "Kubernetes", "CI/CD", "infrastructure as code|IaC"] },
      { id: "securite", label: "Sécurité", expected: 50, target: 2, keywords: ["firewall|pare-feu", "VPN", "PKI|certificats SSL|certificats TLS|gestion des certificats", "IAM", "SIEM", "durcissement|hardening", "sécurité informatique|sécurité des systèmes d'information|sécurité du SI|cybersécurité|sécurité réseau"] },
      { id: "supervision", label: "Supervision et N3", expected: 50, target: 2, keywords: ["supervision|monitoring", "Zabbix", "Nagios", "Centreon", "Prometheus", "Grafana", "ELK|elastic", "ITIL", "niveau 3|N3", "astreinte informatique|astreintes informatiques|astreinte d'exploitation|astreintes d'exploitation", "haute disponibilité", "sauvegarde|backup"] },
    ],
  },
  {
    code: "M1801",
    label: "Administrateur / Administratrice de systèmes d’information",
    short: "Administration des SI",
    axes: [
      { id: "serveurs", label: "Systèmes et serveurs", expected: 100, target: 2, keywords: ["Windows Server", "Linux", "Active Directory", "GPO", "VMware", "Hyper-V", "virtualisation", "Exchange Server|Microsoft Exchange|Exchange Online", "Microsoft 365|office 365", "administration de serveurs|administration des serveurs|serveurs informatiques|serveurs physiques|serveurs virtuels"] },
      { id: "reseaux", label: "Réseaux", expected: 75, target: 2, keywords: ["TCP/IP", "DNS", "DHCP", "VLAN", "routage réseau|routage IP|protocoles de routage|routing", "switchs|switch réseau|commutateurs réseau", "Cisco", "firewall|pare-feu", "VPN", "Wi-Fi|wifi"] },
      { id: "sauvegarde", label: "Sauvegarde et sécurité", expected: 75, target: 2, keywords: ["sauvegarde|backup", "Veeam", "PRA|plan de reprise", "plan de continuité|PCA/PRA|PRA/PCA", "antivirus", "EDR", "sécurité informatique|sécurité des systèmes d'information|sécurité du SI|cybersécurité|sécurité réseau", "patch management|gestion des correctifs|mises à jour de sécurité|mises à jour système|mises à jour des postes", "droits d'accès|gestion des habilitations|habilitations informatiques|gestion des droits"] },
      { id: "scripts", label: "Scripts et automatisation", expected: 50, target: 2, keywords: ["PowerShell", "Bash|shell script|scripts shell|shell unix|shell linux|zsh", "Python", "Ansible", "scripting|scripts d'automatisation|scripts système|scripts d'administration"] },
      { id: "supervision", label: "Supervision", expected: 50, target: 2, keywords: ["supervision|monitoring", "Zabbix", "Nagios", "Centreon", "PRTG", "GLPI", "ITIL"] },
      { id: "support", label: "Support utilisateurs", expected: 75, target: 2, keywords: ["support utilisateurs|support informatique", "helpdesk|help desk", "assistance utilisateurs|assistance aux utilisateurs", "ticketing|gestion des tickets|tickets d'incident|tickets d'incidents|outil de ticketing", "GLPI", "ServiceNow", "incidents informatiques|gestion des incidents informatiques|incidents de production|ITSM", "niveau 2|N2"] },
    ],
  },
  {
    code: "M1810",
    label: "Technicien / Technicienne d’exploitation informatique",
    short: "Exploitation informatique",
    axes: [
      { id: "exploitation", label: "Exploitation et production", expected: 100, target: 2, keywords: ["exploitation informatique|exploitation des systèmes|pilotage de l'exploitation", "production informatique", "ordonnancement des traitements|ordonnanceur|ordonnancement informatique|ordonnancement batch", "Control-M", "VTOM", "traitements batch|batchs|chaînes batch|chaînes de traitement", "mise en production|mises en production", "astreinte informatique|astreintes informatiques|astreinte d'exploitation|astreintes d'exploitation"] },
      { id: "systemes", label: "Systèmes", expected: 75, target: 2, keywords: ["Linux", "Unix", "Windows Server", "AIX", "z/OS|mainframe", "VMware"] },
      { id: "scripts", label: "Scripts", expected: 75, target: 2, keywords: ["Bash|shell script|scripts shell|shell unix|shell linux|zsh", "PowerShell", "Python", "Perl", "SQL", "scripting|scripts d'automatisation|scripts système|scripts d'administration"] },
      { id: "incidents", label: "Supervision et incidents", expected: 100, target: 2, keywords: ["supervision|monitoring", "Centreon", "Nagios", "Zabbix", "incidents informatiques|gestion des incidents informatiques|incidents de production|ITSM", "ITIL", "ServiceNow", "ticketing|gestion des tickets|tickets d'incident|tickets d'incidents|outil de ticketing"] },
      { id: "sauvegarde", label: "Sauvegarde et stockage", expected: 50, target: 2, keywords: ["sauvegarde|backup", "Veeam", "NetBackup", "stockage de données|baie de stockage|stockage informatique", "SAN/NAS|NAS|stockage SAN|baie SAN|réseau SAN", "restauration de données|restauration des données|restauration de sauvegardes|restauration des sauvegardes"] },
      { id: "procedures", label: "Procédures et qualité", expected: 50, target: 2, keywords: ["procédures d'exploitation|procédures informatiques|consignes d'exploitation|modes opératoires informatiques", "documentation technique", "gestion des changements|change management", "CMDB", "SLA", "qualité de service"] },
    ],
  },
  {
    code: "M1806",
    label: "Consultant fonctionnel / Consultante fonctionnelle des systèmes d’information",
    short: "Conseil fonctionnel SI",
    axes: [
      { id: "besoin", label: "Analyse du besoin", expected: 100, target: 2, keywords: ["recueil des besoins métier|recueil des besoins utilisateurs|recueil du besoin métier|recueil des exigences|recueil du besoin fonctionnel", "analyse des besoins métier|analyse des besoins fonctionnels|analyse du besoin fonctionnel|analyse des besoins utilisateurs", "expression de besoin|expression des besoins", "cahier des charges", "spécifications fonctionnelles", "user stories|user story", "ateliers utilisateurs|ateliers de cadrage|ateliers métier|ateliers de conception", "AMOA|MOA", "business analyst", "processus métier"] },
      { id: "projet", label: "Gestion de projet", expected: 100, target: 2, keywords: ["gestion de projet|chef de projet|pilotage de projet", "planning projet|planning de projet|planification de projet|rétroplanning", "product owner", "Scrum", "Agile", "Kanban", "Jira", "Confluence", "PRINCE2", "PMP"] },
      { id: "progiciels", label: "Progiciels et ERP", expected: 75, target: 2, keywords: ["ERP", "SAP", "Salesforce", "CRM", "Dynamics", "Odoo", "Workday", "ServiceNow"] },
      { id: "recette", label: "Recette et tests", expected: 75, target: 2, keywords: ["recette fonctionnelle|recette applicative|recette technique|recette métier|recette utilisateur|phase de recette|tests de recette|campagnes de recette|participation à la recette", "tests fonctionnels", "cahier de recette", "UAT", "plan de tests", "non-régression"] },
      { id: "donnees", label: "Données et reporting", expected: 50, target: 2, keywords: ["SQL", "Excel", "Power BI", "reporting", "KPI|indicateurs de performance|indicateurs clés de performance"] },
      { id: "changement", label: "Conduite du changement", expected: 50, target: 2, keywords: ["conduite du changement|accompagnement au changement|change management", "formation des utilisateurs|former les utilisateurs", "documentation utilisateur|guides utilisateurs", "support utilisateurs"] },
    ],
  },
  {
    code: "I1401",
    label: "Technicien / Technicienne de maintenance en informatique",
    short: "Maintenance informatique",
    axes: [
      { id: "materiel", label: "Matériel et dépannage", expected: 100, target: 2, keywords: ["maintenance informatique|maintenance de parc informatique|maintenance des postes|maintenance matérielle|maintenance du parc informatique", "dépannage informatique|dépannage de PC|dépannage des postes|dépannage matériel", "diagnostic informatique|diagnostic matériel|diagnostic de panne informatique|diagnostic des postes", "hardware|matériel informatique", "montage de PC|montage d'ordinateurs|assemblage de PC|assemblage d'ordinateurs", "imprimantes", "périphériques", "réparation informatique|réparation de PC|réparation d'ordinateurs|réparation de matériel informatique"] },
      { id: "postes", label: "Postes de travail", expected: 100, target: 2, keywords: ["Windows 10|windows 11", "macOS", "Linux", "masterisation|déploiement de postes", "SCCM|MECM", "Intune", "Microsoft 365|office 365"] },
      { id: "reseau", label: "Réseau", expected: 75, target: 2, keywords: ["réseau informatique|réseaux informatiques|administration réseau|infrastructure réseau|réseau local", "TCP/IP", "DNS", "DHCP", "Wi-Fi|wifi", "câblage réseau|câblage informatique|baie de brassage|câblage RJ45", "switchs|switch réseau|commutateurs réseau"] },
      { id: "support", label: "Support utilisateurs", expected: 100, target: 2, keywords: ["support utilisateurs|support informatique|support technique", "helpdesk|help desk", "hotline informatique|hotline technique", "niveau 1|N1", "ticketing|gestion des tickets|tickets d'incident|tickets d'incidents|outil de ticketing", "GLPI", "ServiceNow", "assistance informatique|assistance technique"] },
      { id: "securite", label: "Sécurité et sauvegarde", expected: 50, target: 2, keywords: ["antivirus", "sauvegarde|backup", "patch management|gestion des correctifs|mises à jour de sécurité|mises à jour système|mises à jour des postes", "Active Directory", "sécurité informatique|sécurité des systèmes d'information|sécurité du SI|cybersécurité|sécurité réseau"] },
      { id: "parc", label: "Gestion de parc", expected: 50, target: 2, keywords: ["inventaire informatique|inventaire du parc|inventaire matériel informatique", "parc informatique|gestion de parc informatique|gestion du parc informatique", "OCS", "ITIL", "procédures d'exploitation|procédures informatiques|consignes d'exploitation|modes opératoires informatiques"] },
    ],
  },
];

/**
 * Chiffres France entière publiés par Data Emploi (France Travail) et relevés le 5 décembre 2026 :
 * offres diffusées sur 12 mois au 2e trimestre 2026 et un an plus tôt, demandeurs d'emploi inscrits
 * sur 12 mois et difficulté de recrutement 2025. Ils servent tant que l'API Marché du travail
 * n'est pas configurée ou ne répond pas.
 */
export const MARKET_SNAPSHOT: { label: string; figures: Record<string, MarketFigures> } = {
  label: "Data Emploi (France Travail), relevé du 5 décembre 2026",
  figures: Object.fromEntries(([
    ["M1805", 48_840, 62_980, 12_200, 4],
    ["M1811", 9_840, 9_260, 2_670, 4],
    ["M1405", 3_080, 4_200, 3_980, 2],
    ["M1812", 2_230, 2_450, 400, 3],
    ["M1802", 32_830, 41_930, 4_600, 4],
    ["M1801", 17_060, 23_620, 7_540, 2],
    ["M1810", 19_350, 34_200, 9_510, 3],
    ["M1806", 18_870, 20_580, 4_120, 4],
    ["I1401", 29_250, 38_510, 17_980, 3],
  ] as const).map(([code, offres12Mois, offres12MoisPrecedent, demandeurs12Mois, tension]) => [code, {
    offres12Mois,
    offres12MoisPrecedent,
    demandeurs12Mois,
    tension,
    periodeOffres: "2e trimestre 2026",
    periodeOffresPrecedente: "2e trimestre 2025",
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

type CatalogueSkill = { name: string; variants: string[] };

/** Toutes les compétences des métiers, une seule fois chacune : les variantes d'un même nom sont réunies. */
const CATALOGUE: CatalogueSkill[] = (() => {
  const skills = new Map<string, CatalogueSkill>();
  for (const job of JOBS) {
    for (const axis of job.axes) {
      for (const keyword of axis.keywords) {
        const variants = keyword.split("|");
        const key = variants[0].toLowerCase();
        const skill = skills.get(key) ?? { name: variants[0], variants: [] };
        for (const variant of variants) if (!skill.variants.includes(variant)) skill.variants.push(variant);
        skills.set(key, skill);
      }
    }
  }
  return [...skills.values()];
})();

/** Noms de compétences du catalogue, pour vérifier les correspondances ESCO. */
export const SKILL_NAMES = CATALOGUE.map(({ name }) => name);

/** Langages GitHub (Linguist) dont le nom diffère de la compétence du catalogue. */
const GITHUB_LANGUAGES: Record<string, string> = {
  Go: "Golang",
  Shell: "Bash",
  R: "langage R",
  "Jupyter Notebook": "Jupyter",
  Vue: "Vue.js",
  HCL: "Terraform",
  PLpgSQL: "PostgreSQL",
  TSQL: "SQL Server",
  Dockerfile: "Docker",
  SCSS: "Sass",
};

function repositoryText({ language, topics, description }: RepositorySignal) {
  return [language ? GITHUB_LANGUAGES[language] ?? language : "", ...topics, description ?? ""].join("\n");
}

// Noms propres qui contiennent une compétence (« AIX ») : retirés du texte avant la recherche.
const NEUTRAL_PHRASES = /(?<![\p{L}\p{N}])aix\s+(?:en\s+provence|marseille|les\s+bains|la\s+chapelle)(?![\p{L}\p{N}])/gu;

function neutralize(normalizedText: string) {
  return normalizedText.replace(NEUTRAL_PHRASES, " ");
}

function mentions(skill: CatalogueSkill, normalizedText: string) {
  return skill.variants.some((variant) => variantPattern(variant).test(normalizedText));
}

/** Compétences du catalogue repérées dans le texte du profil et dans les dépôts GitHub retenus. */
export function detectSkills(text: string, repositories: RepositorySignal[] = []): DetectedSkill[] {
  const normalizedText = neutralize(normalizeForMatching(text));
  const sources = repositories.map((repository) => ({
    proof: { name: repository.name, url: repository.url },
    text: normalizeForMatching(repositoryText(repository)),
  }));
  return CATALOGUE.flatMap((skill) => {
    const cv = mentions(skill, normalizedText);
    const proofs = sources.filter((source) => mentions(skill, source.text)).map(({ proof }) => proof);
    return cv || proofs.length ? [{ name: skill.name, cv, repositories: proofs }] : [];
  });
}

export function scoreJob(job: Job, detected: ReadonlySet<string>): JobFit {
  const axes = job.axes.map((axis) => {
    const names = axis.keywords.map(displayName);
    const found = names.filter((name) => detected.has(name.toLowerCase()));
    return {
      id: axis.id,
      label: axis.label,
      expected: axis.expected,
      score: Math.min(100, Math.round((100 * found.length) / axis.target)),
      found,
      missing: names.filter((name) => !detected.has(name.toLowerCase())),
    };
  });
  const expected = axes.reduce((total, axis) => total + axis.expected, 0);
  const covered = axes.reduce((total, axis) => total + Math.min(axis.score, axis.expected), 0);
  return { code: job.code, label: job.label, short: job.short, fit: Math.round((100 * covered) / expected), axes };
}

/** Adéquation des compétences repérées avec chaque métier, du plus proche au plus éloigné. */
export function scoreSkills(skills: DetectedSkill[]): JobFit[] {
  const detected = new Set(skills.map(({ name }) => name.toLowerCase()));
  return JOBS.map((job) => scoreJob(job, detected)).sort((a, b) => b.fit - a.fit);
}

/** Adéquation d'un texte (et de dépôts GitHub) avec chaque métier, du plus proche au plus éloigné. */
export function scoreCv(text: string, repositories: RepositorySignal[] = []): JobFit[] {
  return scoreSkills(detectSkills(text, repositories));
}

/** Métiers assez proches du profil pour interroger le marché. */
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
 * mais éloigné du profil ne passe pas devant un métier proche du profil.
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
