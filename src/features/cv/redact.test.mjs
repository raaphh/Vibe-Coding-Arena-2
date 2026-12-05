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
