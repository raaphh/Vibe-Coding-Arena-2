import assert from "node:assert/strict";
import test from "node:test";
import { recommendExercise } from "../src/features/ai/coach.ts";
import { compareSkills } from "../src/features/matching/compare.ts";

test("propose un exercice pour le premier écart de l’offre", async () => {
  const match = compareSkills(["React"], ["React", "Accessibilité", "TypeScript"]);
  const exercise = {
    exercise: "Rends le menu utilisable au clavier.",
    successCriterion: "Chaque lien peut être atteint avec Tab et activé avec Entrée.",
  };
  const result = await recommendExercise("Front-end", match, async (context) => {
    assert.deepEqual(context, { role: "Front-end", skill: "Accessibilité", matched: ["React"] });
    return exercise;
  });
  assert.deepEqual(result, { status: "recommended", skill: "Accessibilité", ...exercise });
});

test("aucun appel au modèle quand toutes les compétences sont présentes", async () => {
  const match = compareSkills(["React"], ["React"]);
  assert.deepEqual(await recommendExercise("Front-end", match, assert.fail), { status: "no_gap" });
});

test("rejette un exercice sans critère de réussite", async () => {
  const match = compareSkills([], ["React"]);
  await assert.rejects(recommendExercise("Front-end", match, async () => ({
    exercise: "Crée un composant React.", successCriterion: " ",
  })), { name: "ZodError" });
});
