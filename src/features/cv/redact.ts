type RedactionOptions = {
  inferName?: boolean;
  terms?: string[];
};

const masks = {
  name: "[nom masqué]",
  email: "[courriel masqué]",
  phone: "[téléphone masqué]",
  gender: "[genre masqué]",
  religion: "[religion masquée]",
  age: "[âge masqué]",
  birth: "[naissance masquée]",
  term: "[information masquée]",
};

const nameLabels = String.raw`noms?\s+(?:de\s+famille|complet|d['’]usage)|nom\s+(?:et|\/)\s*pr[ée]nom|pr[ée]nom(?:s)?(?:\s+(?:et|\/)\s*nom)?|nom|(?:first|given|last|family|full|legal|preferred)\s*name|surname`;
const emailLabels = String.raw`(?:adresse\s+)?(?:e[ -]?mail|courriel)|(?:e[ -]?mail)\s+address`;
const phoneLabels = String.raw`(?:num[ée]ro\s+(?:de\s+)?)?(?:t[ée]l(?:[ée]phone)?\.?(?:\s+(?:portable|mobile))?|portable|mobile)|(?:phone|mobile|cell)(?:\s+(?:phone\s+)?(?:number|no\.?))?`;
const genderLabels = String.raw`(?:identit[ée]\s+de\s+)?genre(?:\s+d[ée]clar[ée])?|sexe|pronoms?|gender(?:\s+identity)?|sex|pronouns?`;
const religionLabels = String.raw`religion|confession(?:\s+religieuse)?|(?:convictions?|croyances?)\s+religieuses?|foi|faith|religious\s+(?:beliefs?|affiliation|denomination)|denomination`;
const ageLabel = String.raw`(?:[âa]ge(?:[ \t]+actuel)?|current[ \t]+age)`;
const birthLabel = String.raw`(?:(?:(?:date|ann[ée]e)[ \t]+de[ \t]+)?naissance|(?:date|year)[ \t]+of[ \t]+birth|birth[ \t]*(?:date|year)|d\.?o\.?b\.?)`;
const profileLabels = String.raw`comp[ée]tences?|skills|exp[ée]riences?|formation|education|projets?|projects?|technologies|certifications?|langues?|languages?|profil|profile|${ageLabel}|${birthLabel}`;
const fieldLabels = [
  ["name", nameLabels],
  ["email", emailLabels],
  ["phone", phoneLabels],
  ["gender", genderLabels],
  ["religion", religionLabels],
] as const;
const labeledField = new RegExp(
  String.raw`(?<![\p{L}\p{M}\p{N}])(?:${fieldLabels
    .map(([field, labels]) => `(?<${field}>${labels})`)
    .join("|")}|${profileLabels})[ \t]*[:=][ \t]*`,
  "giu",
);

const emailPattern = /(?<![\p{L}\p{N}._%+'-])[\p{L}\p{N}][\p{L}\p{M}\p{N}._%+'-]*[ \t]*(?:@|\[[ \t]*(?:at|arobase)[ \t]*\]|\([ \t]*(?:at|arobase)[ \t]*\))[ \t]*(?:[\p{L}\p{M}\p{N}-]+[ \t]*(?:\.|\[[ \t]*(?:dot|point)[ \t]*\]|\([ \t]*(?:dot|point)[ \t]*\))[ \t]*)+[\p{L}\p{M}]{2,63}(?![\p{L}\p{M}\p{N}-])/giu;
const frenchPhone = /(?<![\p{L}\p{N}])(?:\(?0[1-9]\)?|(?:\+|00)[ \t.\p{Pd}]*33(?:[ \t.\p{Pd}]*\([ \t]*0[ \t]*\))?[ \t.\p{Pd}]*[1-9])(?:[ \t.\p{Pd}]*\d{2}){4}(?!\d)/gu;
const internationalPhone = /(?<![\p{L}\p{N}])(?:\+|00)(?:[ \t.\p{Pd}()]{0,4}\d){8,15}\)?(?!\d)/gu;
const groupedPhone = /(?<![\p{L}\p{N}])(?:07(?:[ \t.\p{Pd}]*\d){9}|(?:\([2-9]\d{2}\)|[2-9]\d{2}[ \t.\p{Pd}]+)[ \t.\p{Pd}]*[2-9]\d{2}[ \t.\p{Pd}]+\d{4})(?!\d)/gu;

const ageNumber = String.raw`(?:120|1[01]\d|[1-9]\d?)`;
const ageUnit = String.raw`(?:ans|ann[ée]es|years?(?:[ \t]+old)?|yrs?)`;
const fieldValueSeparator = String.raw`(?:[ \t]*[:=][ \t]*(?:\r?\n[ \t]*)?|[ \t]*\r?\n[ \t]*|[ \t]+)`;
const labeledAge = new RegExp(
  String.raw`(?<![\p{L}\p{N}])((?:${ageLabel}${fieldValueSeparator}(?:de[ \t]+)?|[âa]g[ée](?:e|\(e\))?[ \t]+de[ \t]+|aged[ \t]+))${ageNumber}(?:[ \t]*${ageUnit})?(?![\p{L}\p{N}]|[ \t]+(?:jours?|heures?|mois|days?|hours?|months?)\b)`,
  "giu",
);
const explicitAge = new RegExp(
  String.raw`(?<![\p{L}\p{N}])${ageNumber}(?:[ \t]+years?[ \t]+old|[\p{Pd}]year[\p{Pd}]old)(?![\p{L}\p{N}])`,
  "giu",
);
const frenchPersonalAge = new RegExp(
  String.raw`(?<![\p{L}\p{N}])(j['’]ai[ \t]+)${ageNumber}[ \t]+ans(?![\p{L}\p{N}]|[ \t]*(?:d['’]|de[ \t]|en[ \t]|dans[ \t]|chez[ \t]|sur[ \t]))`,
  "giu",
);
const isolatedAge = new RegExp(
  String.raw`((?:^|[|;•·(])[ \t]*)(?:120|1[01]\d|1[4-9]|[2-9]\d)[ \t]*${ageUnit}(?=[ \t]*(?:[.!]?[ \t]*$|[|;•·)]))`,
  "gimu",
);
const durationLabel = /(?:exp[ée]rience(?:s| professionnelle| totale)?|experience|anciennet[ée]|dur[ée]e|tenure|duration)[ \t]*:?[ \t]*$/iu;

const year = String.raw`(?:18|19|20)\d{2}`;
const day = String.raw`(?:0?[1-9]|[12]\d|3[01])`;
const month = String.raw`(?:0?[1-9]|1[0-2])`;
const monthName = String.raw`(?:janv(?:ier)?|jan(?:uary)?|f[ée]vr(?:ier)?|feb(?:ruary)?|mars|mar(?:ch)?|avr(?:il)?|apr(?:il)?|mai|may|juin|jun(?:e)?|juil(?:let)?|jul(?:y)?|ao[uû]t|aug(?:ust)?|sept(?:embre|ember)?|sep|oct(?:obre|ober)?|nov(?:embre|ember)?|d[ée]c(?:embre)?|dec(?:ember)?)\.?`;
const dateSeparator = String.raw`[/.\p{Pd}]`;
const birthDate = String.raw`(?:${year}${dateSeparator}${month}(?:${dateSeparator}${day})?|(?:${day}${dateSeparator}${month}|${month}${dateSeparator}${day})${dateSeparator}(?:${year}|\d{2})|${month}${dateSeparator}${year}|(?:${day}(?:er|st|nd|rd|th)?[ \t]+)?${monthName}[ \t]+(?:${day}(?:st|nd|rd|th)?(?:,[ \t]*|[ \t]+))?${year}|${year})`;
const birthDisclosure = new RegExp(
  String.raw`((?:(?<![\p{L}\p{N}])${birthLabel}${fieldValueSeparator}|(?:(?:^|[|;•·(,])[ \t]*|(?<![\p{L}\p{N}])(?:je[ \t]+suis|i[ \t]+was)[ \t]+)(?:n[ée](?:e|\(e\))?[ \t]+(?:le|en)[ \t]+|born[ \t]+(?:(?:on|in)[ \t]+)?)))${birthDate}(?![\p{L}\p{N}])`,
  "gimu",
);

const pronouns = /(?<![\p{L}\p{N}])(?:he[ \t]*\/[ \t]*him(?:[ \t]*\/[ \t]*his)?|she[ \t]*\/[ \t]*her(?:[ \t]*\/[ \t]*hers)?|they[ \t]*\/[ \t]*them(?:[ \t]*\/[ \t]*theirs)?|il[ \t]*\/[ \t]*(?:lui|iel)|elle[ \t]*\/[ \t]*(?:elle|iel)|iel[ \t]*\/[ \t]*(?:ellui|iels?|elle|lui)|ze[ \t]*\/[ \t]*hir)(?![\p{L}\p{N}])/giu;
const genderTerms = String.raw`(?:femme|homme)(?:[ \t]+(?:trans(?:genre)?|cis(?:genre)?|non[ \t\p{Pd}]*binaire|intersexe?))?|(?:transgender|cisgender|non[ \t\p{Pd}]*binary)[ \t]+(?:woman|man|person)|trans(?:genre|gender)|cis(?:genre|gender)|non[ \t\p{Pd}]*binaire|non[ \t\p{Pd}]*binary|gender[ \t\p{Pd}]*(?:fluid|queer)|agenre|agender|bigenre|bigender|intersexe?|woman|man`;
const religionTerms = String.raw`(?:musulman(?:e)?|catholique|chr[ée]tien(?:ne)?|protestant(?:e)?|[ée]vang[ée]lique|juif|juive|isra[ée]lite|bouddhiste|hindou(?:e)?|sikh(?:e)?|orthodoxe|mormon(?:e)?|ath[ée]e|agnostique|sunnite|chiite|t[ée]moin de j[ée]hovah|muslim|catholic|christian|evangelical|jewish|buddhist|hindu|orthodox|mormon|atheist|agnostic|sun[\p{Pd} ]?ni|shia|jehovah['’]s witness|islam|juda[ïi]sme|judaism|christianisme|christianity|bouddhisme|buddhism|hindouisme|hinduism|sikhisme|sikhism)(?:[ \t]+(?:pratiquant(?:e)?|practicing|practising))?`;

const honorific = /^(?:m(?:r|rs|me|lle|s)?\.?|monsieur|madame|mx\.?)[ \t]+/iu;
const nameParticle = /^(?:al|bin|da|das|de|del|della|den|der|des|di|do|dos|du|el|ibn|la|le|los|ten|ter|van|von)$/i;
const namePart = /^[\p{L}][\p{L}\p{M}'’\p{Pd}]*\.?$/u;
const capitalizedName = /^(?:[\p{Lu}\p{Lt}][\p{Ll}\p{M}]*|[\p{Lu}\p{Lt}][\p{Lu}\p{M}]+)(?:['’\p{Pd}][\p{L}\p{M}]+)*\.?$/u;
const nonNameWords = /(?:^|[ \t])(?:cv|curriculum|vitae|resume|portfolio|profil|profile|contact|experience|experiences|competences?|skills|education|formation|formations|langues?|languages?|coordonnees|reference|references|developpeur|developpeuse|developer|engineer|engineering|ingenieur|ingenieure|logiciel|architecte|architect|etudiant|etudiante|student|alternance|stage|admin|administrator|administrateur|administratrice|analyst|analyste|responsable|manager|management|chef|project|projet|designer|design|product|marketing|consultant|consultante|consulting|frontend|backend|fullstack|full-stack|web|data|science|ecole|universite|university|licence|master|developpement|directeur|directrice|director|accountant|comptable|software|professionnel|professionnelle|professional|administration|lettre|motivation|lead|senior|junior|support|technical|technique|tester|recherche|research|france|belgique|canada|sql|html|css)(?:[ \t]|$)/u;

function fold(value: string) {
  return value
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[’‘ʼ]/g, "'")
    .replace(/\p{Pd}/gu, "-")
    .toLowerCase();
}

function escapePattern(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function maskLabels(text: string, names: Set<string>) {
  return text.split(/([\r\n|;•·])/u).map((part, segment) => {
    if (segment % 2 !== 0) return part;
    const labels = [...part.matchAll(labeledField)];
    let replaced = "";
    let cursor = 0;
    for (const [index, label] of labels.entries()) {
      const field = fieldLabels.find(([key]) => label.groups?.[key])?.[0];
      const start = label.index + label[0].length;
      const end = labels[index + 1]?.index ?? part.length;
      const value = part.slice(start, end).trimEnd();
      if (!field || !value) continue;
      if (field === "name") rememberName(value, names);
      replaced += part.slice(cursor, start) + masks[field];
      cursor = start + value.length;
    }
    return replaced + part.slice(cursor);
  }).join("");
}

function nameParts(value: string) {
  return value.trim().replace(honorific, "").replace(/,/g, " ").trim().split(/[ \t]+/u);
}

function rememberName(value: string, terms: Set<string>) {
  const parts = nameParts(value);
  if (parts.length > 6 || !parts.every((word) => namePart.test(word))) return;
  for (const word of parts) {
    if (!nameParticle.test(word) && word.replace(/\.$/, "").length >= 2) {
      terms.add(word.replace(/\.$/, ""));
    }
  }
}

function inferHeader(text: string) {
  const lines = text.split(/\r?\n/).filter((line) => line.trim()).slice(0, 3);
  for (const line of lines) {
    if (line.trimStart().startsWith(masks.name)) return undefined;
    const header = line.split(/[|•·]/u, 1)[0].trim();
    const parts = nameParts(header);
    if (parts.length < 2 || parts.length > 5 || nonNameWords.test(fold(header))) continue;
    const significant = parts.filter((word) => !nameParticle.test(word));
    if (significant.length >= 2 && parts.every((word) => namePart.test(word) &&
      (nameParticle.test(word) || capitalizedName.test(word)))) {
      return header;
    }
  }
  return undefined;
}

function maskTerms(text: string, terms: Iterable<string>, mask: string) {
  const normalized = [...new Set([...terms]
    .map((term) => fold(term.trim()))
    .filter((term) => term && term.length <= 100))]
    .sort((left, right) => right.length - left.length);
  if (!normalized.length) return text;
  const alternatives = normalized.map((term) => term.split(/\s+/).map(escapePattern).join("[ \\t]+"));
  const pattern = new RegExp(
    String.raw`(?<![\p{L}\p{N}])(?:${alternatives.join("|")})(?![\p{L}\p{N}])`,
    "gu",
  );

  // Keep the original spelling and formatting of every unmatched character.
  return text.split(/(\[(?:nom|courriel|téléphone|genre|religion|âge|naissance|information) masqué(?:e)?\])/u)
    .map((part, segment) => {
      if (segment % 2 !== 0 || !part) return part;
      let folded = "";
      let offset = 0;
      const offsets = [0];
      for (const char of part) {
        const bare = fold(char);
        offset += char.length;
        folded += bare;
        for (let index = 0; index < bare.length; index++) offsets.push(offset);
        if (!bare) offsets[offsets.length - 1] = offset;
      }

      let masked = "";
      let end = 0;
      for (const match of folded.matchAll(pattern)) {
        const start = offsets[match.index];
        masked += part.slice(end, start) + mask;
        end = offsets[match.index + match[0].length];
      }
      return masked + part.slice(end);
    }).join("");
}

function maskDisclosures(text: string, context: string, values: string, mask: string) {
  const contextual = new RegExp(
    String.raw`(?<![\p{L}\p{N}])(${context})(?:${values})(?![\p{L}\p{N}])`,
    "giu",
  );
  const standalone = new RegExp(String.raw`^[ \t]*(?:${values})[ \t]*$`, "gimu");
  return text.replace(contextual, "$1" + mask).replace(standalone, mask);
}

function maskIsolatedAges(text: string) {
  const lines = text.split(/(\r\n|\n|\r)/u);
  return lines.map((line, index) => {
    if (index % 2 !== 0 || durationLabel.test(lines[index - 2] ?? "")) return line;
    return line.replace(isolatedAge, "$1" + masks.age);
  }).join("");
}

export function redactCvText(text: string, options: RedactionOptions = {}): string {
  const names = new Set<string>();
  let masked = maskLabels(text.normalize("NFC"), names);

  if (options.inferName) {
    const header = inferHeader(masked);
    if (header) {
      rememberName(header, names);
      masked = masked.replace(header, masks.name);
    }
  }

  masked = masked
    .replace(birthDisclosure, "$1" + masks.birth)
    .replace(labeledAge, "$1" + masks.age)
    .replace(explicitAge, masks.age)
    .replace(frenchPersonalAge, "$1" + masks.age)
    .replace(emailPattern, masks.email)
    .replace(frenchPhone, masks.phone)
    .replace(internationalPhone, masks.phone)
    .replace(groupedPhone, masks.phone)
    .replace(pronouns, masks.gender);
  masked = maskIsolatedAges(masked);
  masked = maskDisclosures(
    masked,
    String.raw`(?:je[ \t]+suis|je[ \t]+m['’]identifie[ \t]+comme|i[ \t]+am|i['’]m|i[ \t]+identify[ \t]+as)[ \t]+(?:(?:un|une|a|an)[ \t]+)?`,
    genderTerms,
    masks.gender,
  );
  masked = maskDisclosures(
    masked,
    String.raw`(?:je[ \t]+(?:suis|pratique)|de[ \t]+confession|de[ \t]+religion|ma[ \t]+foi[ \t]+est|i[ \t]+(?:am|practi[cs]e|follow)|i['’]m|my[ \t]+faith[ \t]+is)[ \t]+(?:(?:un|une|a|an|practicing|practising)[ \t]+){0,2}(?:l['’]|(?:le|la)[ \t]+)?`,
    religionTerms,
    masks.religion,
  );

  masked = maskTerms(masked, names, masks.name);
  return maskTerms(masked, options.terms?.slice(0, 25) ?? [], masks.term);
}
