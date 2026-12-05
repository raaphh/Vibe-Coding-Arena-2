/** Masque les coordonnées habituelles d’un CV avant affichage, analyse ou export. */
const EMAIL = /\b[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}\b/gi;
const PHONE = /(?<!\w)(?:\+33|0033|0)[ .()/-]?(?:\d[ .()/-]?){8,10}(?!\w)/g;
const DOB = /\b(?:date de naissance|né[e]?\s+le|naissance)\s*[:：-]?\s*[^\n,;|]+/gi;
const NAMED_PERSON = /\b(?:nom(?:\s+de\s+famille)?|prénom|prenom|nom\s+et\s+prénom)\s*[:：-]\s*[^\n,;|]+/gi;
const LABELLED_AGE = /\b(?:âge|age)\s*[:：-]?\s*\d{1,3}\s*(?:ans?)?\b/gi;
const EXCLUDED_NAME_WORDS = /\b(?:développeur|développeuse|developer|engineer|ingénieur|ingénieure|analyste|analyst|manager|chef|cheffe|consultant|consultante|designer|étudiant|étudiante|alternant|alternante|profil|curriculum|vitae|cv|resume|résumé|data|front.?end|back.?end|full.?stack|devops|cyber|sécurité|informatique|software|product|project|lead|senior|junior)\b/i;

function likelyNameLine(line: string) {
  const candidate = line.trim().replace(/^[\s•–—-]+|[\s•–—-]+$/g, "");
  if (!candidate || candidate.length > 65 || /[@\d:|/]/.test(candidate) || EXCLUDED_NAME_WORDS.test(candidate)) return false;
  const words = candidate.split(/\s+/);
  return words.length >= 2 && words.length <= 4 && words.every((word) => /^[\p{Lu}][\p{L}'’-]+$/u.test(word));
}

function redactNameAtStart(line: string) {
  if (likelyNameLine(line)) return "[NOM MASQUÉ]";
  // Les CV mettent parfois le nom et le poste sur la même ligne : ne retirer que le nom.
  const prefix = line.match(/^(\s*)([\p{Lu}][\p{L}'’-]+(?:\s+[\p{Lu}][\p{L}'’-]+){1,2})(?=\s+(?:[·|,–—-]|\[|\(|\+?\d|[A-ZÀ-ÖØ-Þ][a-zà-öø-ÿ]))/u);
  if (!prefix || EXCLUDED_NAME_WORDS.test(prefix[2])) return line;
  const words = prefix[2].split(/\s+/);
  if (words.length < 2 || words.length > 3) return line;
  return `${prefix[1]}[NOM MASQUÉ]${line.slice(prefix[0].length)}`;
}

export function redactCvText(input: string) {
  const lines = input
    .replace(EMAIL, "[EMAIL MASQUÉ]")
    .replace(PHONE, "[TÉLÉPHONE MASQUÉ]")
    .replace(DOB, "[DATE DE NAISSANCE MASQUÉE]")
    .replace(NAMED_PERSON, "[NOM MASQUÉ]")
    .replace(LABELLED_AGE, "[ÂGE MASQUÉ]")
    .split(/\r?\n/);

  let firstContentLineSeen = false;
  return lines.map((line) => {
    if (!line.trim()) return line;
    if (!firstContentLineSeen) {
      firstContentLineSeen = true;
      return redactNameAtStart(line);
    }
    // Masque l’âge isolé (« 32 ans »), mais conserve les durées professionnelles.
    if (/^\s*\d{1,2}\s+ans\s*$/i.test(line)) return "[ÂGE MASQUÉ]";
    if (line.length < 100 && /\b\d{1,2}\s+ans\b/i.test(line) && !/\b\d{1,2}\s+ans\s+(?:d['’ ]expérience|dans|en tant que)\b/i.test(line)) {
      return line.replace(/\b\d{1,2}\s+ans\b/i, "[ÂGE MASQUÉ]");
    }
    return line;
  }).join("\n");
}
