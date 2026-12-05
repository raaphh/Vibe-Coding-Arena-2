// Normalise les compétences repérées avec le référentiel européen ESCO (compétences, aptitudes et professions).
// Correspondances choisies à la main et libellés français vérifiés le 5 décembre 2026 avec l'API ESCO
// (https://ec.europa.eu/esco/api). Une compétence sans équivalent fiable reste « hors ESCO ».
// Module autonome, sans import, pour être testé directement avec `node --test`.

export type EscoSkill = { uri: string; label: string };
export type SkillMatch = { name: string; cv: boolean; repositories: { name: string; url: string }[] };
/** Concept ESCO (ou compétence hors ESCO) et compétences du catalogue qui s'y rattachent. */
export type NormalizedSkill<Skill extends SkillMatch = SkillMatch> = { esco: EscoSkill | null; matches: Skill[] };

const SKILL_URI = "http://data.europa.eu/esco/skill/";

// Nom de la compétence dans le catalogue des métiers → [identifiant ESCO, libellé français].
const MAPPING: Record<string, [string, string]> = {
  // Langages et développement
  Python: ["ccd0a1d9-afda-43d9-b901-96344886e14d", "Python (programmation informatique)"],
  Java: ["19a8293b-8e95-4de3-983f-77484079c389", "Java (programmation informatique)"],
  JavaScript: ["3cd569a2-4f88-4c1e-9995-8dce8c5e51a7", "JavaScript"],
  TypeScript: ["867137fb-ff1b-4ca3-99f3-cb6969aa2c68", "TypeScript"],
  "C#": ["4c016b68-4116-468c-9dc6-42710c239e4a", "C#"],
  PHP: ["4350c38d-0fe9-4ca7-bab9-40ed7f72b04f", "PHP"],
  "C++": ["b633eb55-8f1f-4ae6-ab4c-2022ffe2cb7f", "C++"],
  Ruby: ["0ccdfe98-f845-4598-84a1-3dca66e9d9a3", "Ruby (programmation informatique)"],
  Swift: ["be80acfc-b6f2-4411-9b8d-b19d9cd2556a", "Swift (programmation informatique)"],
  Scala: ["ffddfc7c-a9dd-449f-9e96-882dc447c8b6", "Scala"],
  Perl: ["401eb8d8-6daa-4f8b-90ad-60afc71eb4f8", "Perl"],
  MATLAB: ["c3a03c5a-c260-4c26-9b9a-873abb396f4d", "MATLAB"],
  HTML: ["69bbd53f-fbb0-4476-b4b2-ef7844464e28", "programmation web"],
  CSS: ["e5d1f825-60ed-4bdd-872a-e748c387f777", "CSS"],
  Sass: ["1110c92f-3059-445a-9436-0f4200d365f5", "Sass"],
  ".NET": ["13bdd41a-2a18-441f-96db-41252c519413", "Visual Studio .NET"],
  API: ["b0096dc5-2e2d-4bc1-8172-05bf486c3968", "concevoir des interfaces d’application"],
  Bash: ["5ef0c719-5bcb-49f8-b8eb-824388225333", "utiliser la programmation de scripts"],
  PowerShell: ["5ef0c719-5bcb-49f8-b8eb-824388225333", "utiliser la programmation de scripts"],
  scripting: ["5ef0c719-5bcb-49f8-b8eb-824388225333", "utiliser la programmation de scripts"],
  // Qualité logicielle et outillage
  "tests automatisés": ["6a322874-e32f-4cd8-9683-badce67a7f73", "développer des tests logiciels automatisés"],
  Selenium: ["7557f0f4-b8bc-4ac0-b91e-222ab1ba744f", "outils d’automatisation de test TIC"],
  "revue de code": ["9d1b08b3-ba1e-41f6-a466-1ac1e62eb5f0", "effectuer l’examen du code source"],
  "plan de tests": ["5d74614d-32c8-4ca4-9818-6980e52424b1", "planifier un test logiciel"],
  Git: ["9d2e926f-53d9-41f5-98f3-19dfaa687f3f", "outils de gestion de configuration logicielle"],
  Jenkins: ["f47a1998-0beb-43be-9f46-380aa4d183da", "Jenkins (outils de gestion de configuration logicielle)"],
  Puppet: ["6417a4cc-6f61-4459-a114-761a7fa0279d", "Puppet (outils de gestion de configuration logicielle)"],
  Ansible: ["6f8a40d6-f9ce-43ec-a72f-d4213a53f3ed", "Ansible"],
  Agile: ["dba46f87-0831-49cd-a1c7-340a653c0221", "développement par méthode agile"],
  Scrum: ["bec4359e-cb92-468f-a997-8fb28e32fba9", "méthodes de gestion de projets TIC"],
  Kanban: ["bec4359e-cb92-468f-a997-8fb28e32fba9", "méthodes de gestion de projets TIC"],
  cloud: ["bd14968e-e409-45af-b362-3495ed7b10e0", "technologies de dématérialisation"],
  // Données et intelligence artificielle
  SQL: ["598de5b0-5b58-4ea7-8058-a4bc4d18c742", "SQL"],
  PostgreSQL: ["a8d07b5a-c1a1-42c6-9d53-db9c7a2ca996", "PostgreSQL"],
  MySQL: ["4da171e5-779c-4983-a76f-91c16751e99f", "MySQL"],
  Oracle: ["de9f85ba-e77f-48fd-8c66-f5ebaf32d655", "Oracle Relational Database"],
  "SQL Server": ["c062bab3-3ea0-4291-9220-a2d8fef4bead", "SQL Server"],
  NoSQL: ["76ef6ed3-1658-4a1a-9593-204d799c6d0c", "NoSQL"],
  Hadoop: ["e46291c7-52b9-4174-bd59-178884861038", "Hadoop"],
  "data warehouse": ["3ec2e4d6-7000-4905-bf1a-c5b1679416de", "entrepôt de données"],
  ETL: ["9d0d89be-bffa-4393-b6f6-8d05bea49051", "outils d’extraction de transformation et de chargement"],
  Talend: ["9d0d89be-bffa-4393-b6f6-8d05bea49051", "outils d’extraction de transformation et de chargement"],
  Informatica: ["0f00f63f-3ab4-4057-b92f-500584b51757", "Informatica PowerCenter"],
  SSIS: ["6f7512ab-d46d-402a-8c30-a8878d7c1f88", "SQL Server Integration Services"],
  "qualité des données": ["54c9c155-9293-4329-8ed2-2e76e8b519d4", "définir les critères de qualité des données"],
  RGPD: ["a4346013-a967-4a58-a533-6b32ad1364c5", "protection des données"],
  statistiques: ["7ee4c2ea-b349-4bd2-81a3-ec31475d4833", "statistiques"],
  probabilités: ["b758675a-b03b-4e4b-897c-57ca14b1a3d0", "théorie des probabilités"],
  "analyse de données": ["2b92a5b2-6758-4ee3-9fb4-b6387a55cc8f", "effectuer une analyse de données"],
  "machine learning": ["8369c2d6-c100-4cf6-bd83-9668d8678433", "utiliser l’apprentissage automatique"],
  "modèle prédictif": ["38d49d88-9069-467b-b29e-3cae739bdd4d", "construire des modèles prédictifs"],
  NLP: ["fff0e2cd-d0bd-4b02-9daf-158b79d9688a", "traitement automatique du langage naturel"],
  "Power BI": ["143769cb-b61e-47d8-a61e-eedfbec1016c", "informatique décisionnelle"],
  "Tableau Software": ["143769cb-b61e-47d8-a61e-eedfbec1016c", "informatique décisionnelle"],
  Excel: ["1973c966-f236-40c9-b2d4-5d71a89019be", "utiliser un logiciel de tableur"],
  // Systèmes, réseaux et sécurité
  virtualisation: ["ae4f0cc6-e0b9-47f5-bdca-2fc2e6316dce", "gérer des machines de virtualisation des TIC"],
  VMware: ["ae4f0cc6-e0b9-47f5-bdca-2fc2e6316dce", "gérer des machines de virtualisation des TIC"],
  "TCP/IP": ["6e4f75b4-c60f-4623-a9ba-760c8245753b", "protocoles de communication dans le domaine des TIC"],
  "routage réseau": ["0da6cab1-0ee9-4391-a299-f71fbf21db56", "routage de réseau"],
  Cisco: ["709ef32a-7435-48e2-8fa2-16e389ecab8a", "Cisco"],
  firewall: ["e5b5053e-0ef6-4c4e-a3f2-42f955f4322c", "installer un pare-feu"],
  VPN: ["acf0a78c-f4e3-4bd9-a5cc-9cf4791b3b95", "mettre en place un réseau privé virtuel"],
  proxy: ["553e1d2d-abf1-4b37-8ac4-c5c78a8edbc0", "serveurs mandataires"],
  Wireshark: ["8fa510d0-a8a6-4932-a361-00f8442cfe23", "Wireshark"],
  pentest: ["de586dcf-d7e5-4340-bf5b-d59026f1b436", "outil de test d’intrusion"],
  Burp: ["de586dcf-d7e5-4340-bf5b-d59026f1b436", "outil de test d’intrusion"],
  Nmap: ["de586dcf-d7e5-4340-bf5b-d59026f1b436", "outil de test d’intrusion"],
  OWASP: ["1ce4cddd-4a74-458e-a2d4-152ca939475a", "OWASP ZAP"],
  Metasploit: ["50597e96-9b6a-4736-ac79-dd80f36c0269", "Metasploit"],
  Kali: ["625b57ee-29d4-425b-bf99-9fd54dd021fe", "Kali Linux"],
  Nessus: ["2891f0dc-4426-4a9a-8fbb-db4fb0a66f91", "Nessus"],
  "audit de sécurité": ["7e1f9657-ab4e-407c-842f-b846197060e3", "réaliser des audits informatiques"],
  "gestion des risques SSI": ["69cfc5ed-6569-4aca-a4cc-fd782ba51d9c", "mettre en œuvre la gestion des risques des TIC"],
  IAM: ["ab49f767-296b-47d5-af56-0b4a69515b03", "assurer la gestion de l’identité des TIC"],
  LDAP: ["a57a54b6-2f2e-43e4-9621-b52f4a63cb08", "LDAP"],
  "plan de continuité": ["909a28ce-d4b6-4567-9b74-d111f1ed9633", "gérer un plan de continuité des opérations"],
  "sécurité informatique": ["3ff589b7-68df-4ea5-ae41-b395bdb2378f", "normes de sécurité des TIC"],
  antivirus: ["bb2b4485-2bad-402f-8517-44bf7d9afff4", "installer un logiciel antivirus"],
  sauvegarde: ["cf3e976d-2c3e-495c-a874-f9e8a66d3b48", "effectuer des sauvegardes"],
  ITIL: ["d12e9d68-84c5-444e-aa98-d36533bf03f6", "appliquer des opérations pour un environnement ITIL"],
  "documentation technique": ["04dfd9fb-e0cf-40f6-96c6-9d2280c4347e", "fournir une documentation technique"],
  hardware: ["4b51e76e-9e8a-455f-a289-5b48246345c4", "composants matériels"],
  périphériques: ["ec4b8a2b-c20c-4c0f-bef0-fcc1f5f42c40", "utiliser des périphériques TIC"],
  "support utilisateurs": ["db36f7f1-5900-45bd-9ffb-f2b19c4362ac", "aider les utilisateurs de systèmes d'information"],
  helpdesk: ["c2296e2e-5fef-4f24-a24f-e5b3792268be", "fournir une assistance TIC"],
  "hotline informatique": ["c2296e2e-5fef-4f24-a24f-e5b3792268be", "fournir une assistance TIC"],
  // Conseil, projet et progiciels
  "gestion de projet": ["237db40b-4600-47c0-837f-4a2c4f3014ab", "principes de gestion de projet"],
  PRINCE2: ["7106b5df-e017-4c28-8c40-98814db5b775", "gestion de projets par la méthode PRINCE2"],
  "cahier des charges": ["3d64b8fd-bb09-4d13-a3cf-300ed8909088", "rédiger un cahier des charges"],
  "recueil des besoins métier": ["a8797f21-1af0-4c5e-98ca-bf1442929363", "interagir avec les utilisateurs pour définir leurs exigences"],
  "expression de besoin": ["a8797f21-1af0-4c5e-98ca-bf1442929363", "interagir avec les utilisateurs pour définir leurs exigences"],
  "analyse des besoins métier": ["ddfe79e2-c2e3-4ba7-9bdf-3820b4f75b54", "identifier les besoins des utilisateurs de TIC"],
  "processus métier": ["98301d4a-2cc3-439d-8d7f-0b6ac76302bb", "modélisation de processus d’entreprise"],
  ERP: ["f0393af3-bcd9-41af-a36e-0cfb83b60081", "gérer le système normalisé de planification des ressources d'une entreprise"],
  SAP: ["bb99af26-71ff-4dca-bde7-1eb1f6194426", "SAP R3"],
  CRM: ["dc9a236c-c640-43c3-812f-269403591edb", "gestion de la relation client"],
  "conduite du changement": ["3c03ee71-4a23-448f-b79e-81fd75d27dca", "appliquer la gestion du changement"],
  "documentation utilisateur": ["385479b7-5da5-4367-9763-0d15b41bb65b", "fournir la documentation utilisateur"],
};

const byName = new Map<string, EscoSkill>(Object.entries(MAPPING).map(([name, [id, label]]) => [
  name.toLowerCase(),
  { uri: `${SKILL_URI}${id}`, label },
]));

/** Noms du catalogue reliés à ESCO, pour vérifier qu'ils existent toujours dans les métiers. */
export const ESCO_SKILL_NAMES = Object.keys(MAPPING);

export function escoSkill(name: string): EscoSkill | null {
  return byName.get(name.toLowerCase()) ?? null;
}

function evidenceRank(skill: NormalizedSkill) {
  const cv = skill.matches.some((match) => match.cv);
  const github = skill.matches.some((match) => match.repositories.length > 0);
  return cv && github ? 0 : cv ? 1 : 2;
}

/**
 * Regroupe les compétences repérées par concept ESCO. Les compétences prouvées à la fois
 * par le profil et par GitHub viennent en premier, puis celles du profil, puis celles de GitHub seul.
 */
export function normalizeSkills<Skill extends SkillMatch>(skills: Skill[]): NormalizedSkill<Skill>[] {
  const groups = new Map<string, NormalizedSkill<Skill>>();
  for (const skill of skills) {
    const esco = escoSkill(skill.name);
    const key = esco?.uri ?? `hors-esco:${skill.name.toLowerCase()}`;
    const group = groups.get(key) ?? { esco, matches: [] };
    group.matches.push(skill);
    groups.set(key, group);
  }
  const title = (skill: NormalizedSkill<Skill>) => skill.matches[0]?.name ?? "";
  return [...groups.values()].sort((a, b) => evidenceRank(a) - evidenceRank(b)
    || title(a).localeCompare(title(b), "fr", { sensitivity: "base" }));
}
