import assert from "node:assert/strict";
import test from "node:test";
import cvs from "../src/data/demo/cvs.json" with { type: "json" };
import profile from "../src/data/demo/profile.json" with { type: "json" };
import { projectionInput, projectGoal } from "../src/features/ai/projection.ts";

const goal = { currentRole: "Assistant administratif", target: "data", sector: "Numérique", months: 3, location: "Bruxelles" };
test("CV en reconversion : horizon, priorités et couverture des formations", () => {
  const report = projectGoal({ cv: cvs[0], goal });
  assert.equal(report.coverage, 0);
  assert.equal(report.projectedCoverage, 42);
  assert.equal(report.feasibility, "Horizon ambitieux");
  assert.deepEqual(report.gaps.map(gap => gap.skill), ["SQL", "Statistiques", "Python"]);
  assert.deepEqual(report.training.map(course => course.gapShare), [75,58,42]);
  assert.ok(report.training.every(course => course.affiliated));
  const later = projectGoal({ cv: cvs[0], goal: { ...goal, months: 12 } });
  assert.equal(later.projectedCoverage, 100);
  assert.equal(later.feasibility, "Accessible à cet horizon");
});
test("CV confirmé : aucune formation pour un écart nul", () => {
  const report = projectGoal({ cv: cvs[1], goal });
  assert.equal(report.coverage, 100);
  assert.equal(report.requiredHours, 0);
  assert.deepEqual(report.training, []);
});
test("CV junior : formation ciblée et couverture indépendante des doublons", () => {
  const report = projectGoal({ cv: { skills: [...profile.skills, {name:" react "}] }, goal: { ...goal, target: "frontend" } });
  assert.deepEqual(report.gaps.map(gap => gap.skill), ["Accessibilité"]);
  assert.equal(report.coverage, 75);
  assert.equal(report.training[0].gapShare, 100);
});
test("les volumes, les signaux et l’absence de données dépendent du secteur et du lieu", () => {
  for (const [sector, location, signal] of [["Numérique","Bruxelles","En croissance"],["Numérique","Lille","Stable"],["Services","Bruxelles","En repli"]]) {
    const { market } = projectGoal({ cv: profile, goal: { ...goal, sector, location } });
    assert.equal(market.offers.signal, signal);
    assert.equal(market.jobs.signal, signal);
  }
  assert.equal(projectGoal({ cv: profile, goal: { ...goal, location: "Namur" } }).market, null);
});
test("le contrat accepte le CV extrait et refuse un objectif invalide", () => {
  assert.ok(projectionInput.safeParse({ cv: profile, goal }).success);
  assert.equal(projectionInput.safeParse({ cv: profile, goal: { ...goal, months: -1 } }).success, false);
});
