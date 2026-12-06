import { z } from "zod";
import type { MarketFitResult } from "../market/jobs";

const percentage = z.number().finite().min(0).max(100);
const count = z.number().finite().nonnegative().nullable();
const names = z.array(z.string().max(300)).max(500);
const summarySchema = z.object({
  at: z.iso.datetime(),
  snapshotLabel: z.string().nullable(),
  skills: z.array(z.object({ name: z.string(), esco: z.boolean() })).max(500),
  jobs: z.array(z.object({
    code: z.string(), label: z.string(), short: z.string(), fit: percentage,
    axes: z.array(z.object({
      id: z.string(), label: z.string(), score: percentage, expected: percentage,
      found: names, missing: names,
    })).max(30),
    marketSource: z.enum(["france-travail", "instantane"]).nullable(),
    tensionLabel: z.string().nullable(),
    market: z.object({
      offres12Mois: count, offres12MoisPrecedent: count, demandeurs12Mois: count,
      tension: z.number().int().min(1).max(5).nullable(),
      periodeOffres: z.string().nullable(), periodeOffresPrecedente: z.string().nullable(),
      periodeTension: z.string().nullable(),
    }).nullable(),
  })).max(20),
});

export type AnalysisSummary = z.infer<typeof summarySchema>;
type State = { summary: AnalysisSummary | null; stale: boolean; selectedCode: string | null };
const empty: State = { summary: null, stale: false, selectedCode: null };
const key = "gpskill-dashboard-analysis-v1";
let state = empty;
let restored = false;
const listeners = new Set<() => void>();

function publish(next: State) {
  state = next;
  try {
    if (state.summary) window.sessionStorage.setItem(key, JSON.stringify(state));
    else window.sessionStorage.removeItem(key);
  } catch { /* La navigation reste disponible en mémoire si le stockage est bloqué. */ }
  for (const listener of listeners) listener();
}

// Aucun texte du CV n'est enregistré : uniquement les résultats structurés de l'analyse.
export function saveDashboardAnalysis(result: MarketFitResult, at = new Date()) {
  const summary = summarySchema.parse({
    at: at.toISOString(), snapshotLabel: result.snapshotLabel,
    skills: result.skills.map((skill) => ({
      name: skill.matches.map(({ name }) => name).join(", "), esco: Boolean(skill.esco),
    })),
    jobs: result.jobs,
  });
  publish({ summary, stale: false, selectedCode: summary.jobs[0]?.code ?? null });
}

export function markDashboardAnalysisStale() {
  restoreAnalysis();
  if (state.summary && !state.stale) publish({ ...state, stale: true });
}

export function clearDashboardAnalysis() { publish(empty); }

export function selectDashboardJob(code: string) {
  restoreAnalysis();
  if (state.summary?.jobs.some((job) => job.code === code)) publish({ ...state, selectedCode: code });
}

function restoreAnalysis() {
  if (!restored && typeof window !== "undefined") {
    restored = true;
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(key) ?? "null");
      const parsed = summarySchema.safeParse(saved?.summary);
      if (parsed.success && !state.summary) {
        state = {
          summary: parsed.data, stale: saved.stale === true,
          selectedCode: parsed.data.jobs.some((job) => job.code === saved.selectedCode)
            ? saved.selectedCode : parsed.data.jobs[0]?.code ?? null,
        };
      }
    } catch { /* Un stockage absent ou invalide laisse l'état initial visible. */ }
  }
}

export function subscribeAnalysis(listener: () => void) {
  restoreAnalysis();
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const readAnalysis = () => state;
export const readServerAnalysis = () => empty;
