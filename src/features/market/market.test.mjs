import assert from "node:assert/strict";
import test from "node:test";
import { pickJobseekers, pickOffers, pickRecruitmentDifficulty } from "./indicators.ts";
import { candidateJobs, JOBS, MARKET_SNAPSHOT, MIN_FIT, rankJobs, scoreCv, scoreMarket } from "./jobs.ts";

const developerCv = [
  "[nom masqué]",
  "Développeuse full-stack",
  "Compétences",
  "Python, TypeScript, React, Next.js",
  "PostgreSQL, Supabase, Docker, Git",
  "Tests automatisés, CI/CD, accessibilité RGAA",
  "Expériences professionnelles",
  "2021 – 2024 : Développeuse full-stack chez Octave Numérique (Lille)",
  "• Conception d’une API de facturation en Node.js et PostgreSQL",
  "• Mise en place de tests end-to-end et d’un pipeline CI",
].join("\n");

test("recognises a developer CV and keeps the evidence of each axis", () => {
  const [best] = scoreCv(developerCv);
  assert.equal(best.code, "M1805");
  assert.equal(best.fit, 93);
  assert.deepEqual(best.axes.find(({ id }) => id === "langages")?.found, ["Python", "TypeScript"]);
  assert.deepEqual(best.axes.find(({ id }) => id === "back")?.found, ["Node.js", "API"]);
});

test("ignores everyday words that look like technologies", () => {
  const fits = scoreCv("Point de vue client, 16 Go de RAM, livraison express, formation BTS, tableau de bord commercial, budget.");
  assert.equal(candidateJobs(fits).length, 0);
  assert.ok(fits.every(({ fit }) => fit < MIN_FIT));
});

test("a CV without digital skills yields no job", () => {
  assert.equal(candidateJobs(scoreCv("Vendeuse en boulangerie : accueil, encaissement, mise en rayon.")).length, 0);
});

test("every catalogue job has six axes and a market snapshot", () => {
  for (const job of JOBS) {
    assert.equal(job.axes.length, 6, job.code);
    assert.ok(MARKET_SNAPSHOT.figures[job.code], job.code);
  }
});

test("market scores reward offers, offers per jobseeker and recruitment difficulty", () => {
  assert.deepEqual(scoreMarket(MARKET_SNAPSHOT.figures.M1802), { volume: 89, ratio: 96, tension: 75, overall: 87 });
  assert.deepEqual(scoreMarket(MARKET_SNAPSHOT.figures.M1405), { volume: 29, ratio: 16, tension: 25, overall: 23 });
  assert.deepEqual(scoreMarket(null), { volume: null, ratio: null, tension: null, overall: null });
});

test("the market reorders close jobs but never rescues a distant one", () => {
  const fits = [
    { code: "M1405", label: "Data scientist", short: "Data science", fit: 70, axes: [] },
    { code: "M1811", label: "Data engineer", short: "Data engineering", fit: 64, axes: [] },
    { code: "M1802", label: "Expert systèmes et réseaux", short: "Expertise systèmes et réseaux", fit: 20, axes: [] },
  ];
  const markets = new Map(fits.map(({ code }) => [code, { figures: MARKET_SNAPSHOT.figures[code], source: "instantane" }]));
  const ranked = rankJobs(fits, markets);
  assert.deepEqual(ranked.map(({ code }) => code), ["M1811", "M1405", "M1802"]);
  assert.equal(ranked[0].tensionLabel, "Élevée");
});

test("reads the France Travail indicator rows", () => {
  assert.deepEqual(pickOffers([
    { codeNomenclature: "TOFF-CUMUL12MOIS", codePeriode: "2025T2", libPeriode: "2ème trimestre 2025", valeurPrincipaleNombre: 62_980 },
    { codeNomenclature: "TOFF-CUMUL12MOIS", codePeriode: "2026T2", libPeriode: "2ème trimestre 2026", valeurPrincipaleNombre: 48_840 },
    { codeNomenclature: "TOFF-TRIMESTRE", codePeriode: "2026T2", valeurPrincipaleNombre: 11_000 },
  ]), { value: 48_840, previous: 62_980, period: "2ème trimestre 2026" });
  assert.deepEqual(pickJobseekers([
    { codeNomenclature: "ABC", codePeriode: "2026T2", valeurPrincipaleNombre: 8_030 },
    { codeNomenclature: "CUMUL 12 MOIS", libNomenclature: "cumul sur l'axe des activites sur les 12 derniers mois", codePeriode: "2026T2", libPeriode: "2ème trimestre 2026", valeurPrincipaleNombre: 12_200 },
  ]), { value: 12_200, period: "2ème trimestre 2026" });
  assert.deepEqual(pickRecruitmentDifficulty([
    { codeNomenclature: "INT_EMB", codePeriode: "2025", valeurPrincipaleNombre: 4 },
    { codeNomenclature: "PERSPECTIVE", libNomenclature: "Indicateur principal tension", codePeriode: "2025", valeurPrincipaleNombre: 4 },
  ]), { value: 4, period: "2025" });
  assert.deepEqual(pickOffers([]), { value: null, previous: null, period: null });
});
