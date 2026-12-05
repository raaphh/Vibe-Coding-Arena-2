import assert from "node:assert/strict";
import test from "node:test";
import { redactCvText } from "./redact.ts";

test("masks explicit sensitive fields and repeated name variants", () => {
  const source = [
    "Prénom : Zoé Nom : D’Angelo",
    "Courriel : zoe.dangelo@example.test | Mobile : +33 (0) 6 09 20 30 40",
    "Identité de genre : non-binaire ; Religion : bouddhiste Langues : français",
    "Contact : ZOE D'ANGELO",
    "Compétences : TypeScript et PostgreSQL",
    "",
    "Expérience : ingénierie logicielle de 2020 à 2024.",
  ].join("\n");

  const result = redactCvText(source);
  assert.equal(result, [
    "Prénom : [nom masqué] Nom : [nom masqué]",
    "Courriel : [courriel masqué] | Mobile : [téléphone masqué]",
    "Identité de genre : [genre masqué] ; Religion : [religion masquée] Langues : français",
    "Contact : [nom masqué] [nom masqué]",
    "Compétences : TypeScript et PostgreSQL",
    "",
    "Expérience : ingénierie logicielle de 2020 à 2024.",
  ].join("\n"));
});

test("detects contact details and personal disclosures in running text", () => {
  const source = [
    "mo.candidat+job @ exemple . fr",
    "mo [at] example (dot) com",
    "06.09.20.30.40",
    "+1 (415) 555-2671",
    "07 1234 56789",
    "I am a transgender woman (she/her). Je pratique l’islam.",
    "Je suis de confession catholique. I am a practicing Buddhist.",
    "Développement du site de la faculté d’histoire des religions.",
  ].join("\n");
  assert.equal(redactCvText(source), [
    "[courriel masqué]",
    "[courriel masqué]",
    "[téléphone masqué]",
    "[téléphone masqué]",
    "[téléphone masqué]",
    "I am a [genre masqué] ([genre masqué]). Je pratique l’[religion masquée].",
    "Je suis de confession [religion masquée]. I am a practicing [religion masquée].",
    "Développement du site de la faculté d’histoire des religions.",
  ].join("\n"));
});

test("recognizes a name header without mistaking a job title and years for identifiers", () => {
  const options = { inferName: true };
  const source = "CV\nTHÉO BERNARD | Lyon\nTechnical Support\n2020-2024\nSignature Theo Bernard";
  const redacted = redactCvText(source, options);
  assert.equal(redacted, "CV\n[nom masqué] | Lyon\nTechnical Support\n2020-2024\nSignature [nom masqué] [nom masqué]");
  assert.equal(redactCvText(redacted, options), redacted);
  assert.equal(redactCvText("Technical Support\nLyon, France\nTypeScript React", options), "Technical Support\nLyon, France\nTypeScript React");
});

test("masks a full name in the header when only the surname has a label", () => {
  const source = "Bob Loiseau\nNom : Loiseau\nSignature Bob\nCompétence : SQL";
  const options = { inferName: true };
  const result = redactCvText(source, options);
  assert.equal(result, "[nom masqué]\nNom : [nom masqué]\nSignature [nom masqué]\nCompétence : SQL");
  assert.equal(redactCvText(result, options), result);
});

test("matches literal user terms with word boundaries and preserves surrounding spelling", () => {
  const input = "MARTÍN, Martinique, Résidence d’Azur, C++ et SQL. Le prénom n’est plus visible.";
  const options = { terms: ["martin", "residence d'azur", "C++", "information masquée"] };
  const result = "[information masquée], Martinique, [information masquée], [information masquée] et SQL. Le prénom n’est plus visible.";
  assert.equal(redactCvText(input, options), result);
  assert.equal(redactCvText(result, options), result);
});

test("masks explicit ages and dates of birth in French and English", () => {
  const source = [
    "Prénom : Zoé Âge : 29 ans Expérience : 7 ans",
    "33 ans | Développeuse",
    "Âgé(e) de 40 ans, je développe des applications.",
    "J’ai 35 ans et je travaille dans l’édition.",
    "I am 28 years old and a software engineer.",
    "32-year-old consultant",
    "Date de naissance : 03/04/1996",
    "DOB: Sept. 11, 1986",
    "Né(e) le 3 mars 1990",
    "Je suis née en mai 1990.",
    "Born in 1990",
    "Architecte, née le 1985-06-07.",
    "Year of birth: 1998",
    "Naissance\n 07/1994",
    "Âge :\n 42",
  ].join("\n");

  const result = redactCvText(source);
  assert.equal(result, [
    "Prénom : [nom masqué] Âge : [âge masqué] Expérience : 7 ans",
    "[âge masqué] | Développeuse",
    "Âgé(e) de [âge masqué], je développe des applications.",
    "J’ai [âge masqué] et je travaille dans l’édition.",
    "I am [âge masqué] and a software engineer.",
    "[âge masqué] consultant",
    "Date de naissance : [naissance masquée]",
    "DOB: [naissance masquée]",
    "Né(e) le [naissance masquée]",
    "Je suis née en [naissance masquée].",
    "Born in [naissance masquée]",
    "Architecte, née le [naissance masquée].",
    "Year of birth: [naissance masquée]",
    "Naissance\n [naissance masquée]",
    "Âge :\n [âge masqué]",
  ].join("\n"));
  assert.equal(redactCvText(result), result);
});

test("preserves experience spans, work and study dates, and technical numerals", () => {
  const source = [
    "J’ai 29 ans d’expérience en développement.",
    "J’ai 5 ans dans le métier.",
    "Expérience totale :",
    "25 ans",
    "2020–2024 : ingénierie logicielle",
    "Formation : diplôme obtenu le 03/04/1996",
    "Projet né en 1990, maintenu par une équipe de 29 personnes.",
    "Expertise : Java 21, HTTP/2 et PostgreSQL 16.",
    "Cache age: 30 days.",
    "A 3-year project serving 29 million users.",
  ].join("\n");
  assert.equal(redactCvText(source), source);
});
