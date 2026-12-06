// Le CV reste en mémoire. Seuls le métier et les compétences sont sauvegardés dans l’onglet.
import { markDashboardAnalysisStale } from "./analysis-store";

export type ProfileSnapshot = {
  text: string;
  origin: "cv";
  busy: boolean;
  /** Compétences repérées par l’analyse et métier recommandé, repris par l’agent. */
  skills: string[];
  jobTitle: string;
};

const empty: ProfileSnapshot = { text: "", origin: "cv", busy: false, skills: [], jobTitle: "" };
const storageKey = "skilltrack-profile-summary-v1";
let snapshot = empty;
let restored = false;
const listeners = new Set<() => void>();

export function updateProfile(patch: Partial<ProfileSnapshot>) {
  if ("text" in patch && snapshot.text.trim() && patch.text?.trim() !== snapshot.text.trim()) {
    markDashboardAnalysisStale();
    patch = { ...patch, skills: [], jobTitle: "" };
  }
  const next = { ...snapshot, ...patch };
  const keys = Object.keys(patch) as (keyof ProfileSnapshot)[];
  if (keys.every((key) => Object.is(next[key], snapshot[key]))) return;
  snapshot = next;
  if ("skills" in patch || "jobTitle" in patch) {
    try {
      if (next.skills.length || next.jobTitle) {
        window.sessionStorage.setItem(storageKey, JSON.stringify({ skills: next.skills, jobTitle: next.jobTitle }));
      } else {
        window.sessionStorage.removeItem(storageKey);
      }
    } catch { /* Le passage entre pages reste disponible en mémoire. */ }
  }
  for (const listener of listeners) listener();
}

export function subscribeProfile(listener: () => void) {
  if (!restored && typeof window !== "undefined") {
    restored = true;
    try {
      const saved = JSON.parse(window.sessionStorage.getItem(storageKey) ?? "null");
      if (saved && !snapshot.skills.length && !snapshot.jobTitle) {
        const skills = Array.isArray(saved.skills)
          ? saved.skills.filter((value: unknown): value is string => typeof value === "string" && Boolean(value.trim())).slice(0, 80)
          : [];
        const jobTitle = typeof saved.jobTitle === "string" ? saved.jobTitle.slice(0, 80) : "";
        snapshot = { ...snapshot, skills, jobTitle };
      }
    } catch { /* sessionStorage peut être désactivé. */ }
  }
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const readProfile = () => snapshot;
export const readServerProfile = () => empty;
