import assert from "node:assert/strict";
import test from "node:test";
import { documentSchema, groundSkills } from "../src/features/ai/skills.ts";

test("conserve la citation exacte et la provenance, écarte les doublons et les citations absentes", () => {
  const document = { source: "CV", text: "J’ai développé une application React." };
  const skill = { name: "React", evidence: "une application React", level: "Indéterminé" };
  const result = groundSkills(document, { skills: [
    { ...skill, evidence: "citation inventée" }, skill, { ...skill, name: "react" },
  ] });
  assert.deepEqual(result, [{ ...skill, source: "CV" }]);
});

test("accepte un document GitHub sans compétence, refuse un texte vide", () => {
  const document = documentSchema.parse({ source: "GitHub", text: "Bienvenue." });
  assert.deepEqual(groundSkills(document, { skills: [] }), []);
  assert.equal(documentSchema.safeParse({ source: "CV", text: " " }).success, false);
});
