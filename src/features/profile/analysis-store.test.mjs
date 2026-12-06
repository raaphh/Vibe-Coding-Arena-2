import assert from "node:assert/strict";
import test from "node:test";
import { readFile } from "node:fs/promises";
import { stripTypeScriptTypes } from "node:module";
import { candidateJobs, detectSkills, rankJobs, scoreSkills, MARKET_SNAPSHOT } from "../market/jobs.ts";
import { normalizeSkills } from "../market/esco.ts";

const key = "gpskill-dashboard-analysis-v1";
let version = 0;
const load = () => import(`./analysis-store.ts?test=${version++}`);
function storage() {
  const entries = new Map();
  globalThis.window = { sessionStorage: {
    setItem: (key, value) => entries.set(key, value),
    getItem: (key) => entries.get(key) ?? null,
    removeItem: (key) => entries.delete(key),
  } };
  return entries;
}
function result() {
  const detected = detectSkills("Python JavaScript TypeScript React Node.js SQL PostgreSQL Docker Git Linux CI/CD tests automatisés");
  const fits = candidateJobs(scoreSkills(detected));
  const markets = new Map(fits.map((job) => [job.code, { figures: MARKET_SNAPSHOT.figures[job.code] ?? null, source: "instantane" }]));
  return { skills: normalizeSkills(detected), jobs: rankJobs(fits, markets).slice(0, 3), snapshotLabel: MARKET_SNAPSHOT.label, source: "instantane" };
}

test("l'analyse réelle et le métier choisi survivent au rechargement, sans texte du CV", async () => {
  const entries = storage();
  const store = await load();
  const analysis = result();
  assert.ok(analysis.jobs.length > 1);
  store.saveDashboardAnalysis({ ...analysis, text: "CONTENU PRIVE DU CV" }, new Date("2026-12-06T10:00:00Z"));
  store.selectDashboardJob(analysis.jobs[1].code);
  const saved = entries.get(key);
  assert.ok(!saved.includes("CONTENU PRIVE DU CV"));
  assert.ok(!saved.includes('"repositories"'));
  const fresh = await load();
  assert.equal(fresh.readServerAnalysis().summary, null);
  fresh.subscribeAnalysis(() => {})();
  assert.equal(fresh.readAnalysis().selectedCode, analysis.jobs[1].code);
  assert.equal(fresh.readAnalysis().summary.jobs[0].fit, analysis.jobs[0].fit);
  assert.equal(fresh.readAnalysis().summary.skills.length, analysis.skills.length);
});

test("une modification rend la synthèse obsolète, une nouvelle analyse la remplace", async () => {
  const entries = storage();
  const store = await load();
  store.saveDashboardAnalysis(result());
  const fresh = await load();
  fresh.markDashboardAnalysisStale();
  assert.equal(fresh.readAnalysis().stale, true);
  assert.equal(JSON.parse(entries.get(key)).stale, true);
  fresh.saveDashboardAnalysis(result());
  assert.equal(fresh.readAnalysis().stale, false);
  fresh.clearDashboardAnalysis();
  assert.equal(fresh.readAnalysis().summary, null);
  assert.equal(entries.has(key), false);
});

test("un résultat vide et des données de marché absentes ne créent aucun chiffre", async () => {
  storage();
  const store = await load();
  store.saveDashboardAnalysis({ source: null, snapshotLabel: null, skills: [], jobs: [] });
  assert.deepEqual(store.readAnalysis().summary.skills, []);
  assert.deepEqual(store.readAnalysis().summary.jobs, []);
  const analysis = result();
  analysis.jobs = analysis.jobs.map((job) => ({ ...job, market: null, marketSource: null, tensionLabel: null }));
  store.saveDashboardAnalysis(analysis);
  assert.equal(store.readAnalysis().summary.jobs[0].market, null);
  const before = store.readAnalysis();
  store.selectDashboardJob("inexistant");
  assert.equal(store.readAnalysis(), before);
});

test("un stockage corrompu ou des scores invalides sont ignorés", async () => {
  const entries = storage();
  entries.set(key, "{invalid");
  let store = await load();
  store.subscribeAnalysis(() => {})();
  assert.equal(store.readAnalysis().summary, null);
  store.saveDashboardAnalysis(result());
  const saved = JSON.parse(entries.get(key));
  saved.summary.jobs[0].fit = 999;
  entries.set(key, JSON.stringify(saved));
  store = await load();
  store.subscribeAnalysis(() => {})();
  assert.equal(store.readAnalysis().summary, null);
});

test("le mode mémoire fonctionne même si sessionStorage est bloqué", async () => {
  globalThis.window = { get sessionStorage() { throw new Error("stockage bloqué"); } };
  const store = await load();
  store.subscribeAnalysis(() => {})();
  store.saveDashboardAnalysis(result());
  assert.ok(store.readAnalysis().summary.jobs.length);
  store.markDashboardAnalysisStale();
  assert.equal(store.readAnalysis().stale, true);
  store.clearDashboardAnalysis();
  assert.equal(store.readAnalysis().summary, null);
});

test("modifier le CV invalide l'analyse et les données du coach, pas un simple changement d'état", async () => {
  storage();
  const analysisUrl = new URL(`./analysis-store.ts?profile=${version++}`, import.meta.url).href;
  const analysis = await import(analysisUrl);
  const source = await readFile(new URL("./store.ts", import.meta.url), "utf8");
  const code = stripTypeScriptTypes(source).replace('"./analysis-store"', JSON.stringify(analysisUrl));
  const profile = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
  profile.updateProfile({ text: "Python React", skills: ["Python", "React"], jobTitle: "Développement" });
  analysis.saveDashboardAnalysis(result());
  profile.updateProfile({ busy: true });
  profile.updateProfile({ text: "  Python React  " });
  assert.equal(analysis.readAnalysis().stale, false);
  profile.updateProfile({ text: "Python React SQL" });
  assert.equal(analysis.readAnalysis().stale, true);
  assert.deepEqual(profile.readProfile().skills, []);
  assert.equal(profile.readProfile().jobTitle, "");
});
