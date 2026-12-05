import type { RepositorySignal } from "@/features/market/jobs";

// Profil partagé entre les panneaux de la page : le panneau CV publie le texte affiché,
// le panneau GitHub publie les dépôts retenus, l'analyse du profil lit les deux.
export type ProfileSnapshot = {
  /** Texte du CV, ou du profil LinkedIn importé, tel qu'affiché dans le panneau CV. */
  text: string;
  origin: "cv" | "linkedin";
  /** Le panneau CV enregistre ou importe un fichier. */
  busy: boolean;
  repositories: RepositorySignal[];
};

const empty: ProfileSnapshot = { text: "", origin: "cv", busy: false, repositories: [] };
let snapshot = empty;
const listeners = new Set<() => void>();

export function updateProfile(patch: Partial<ProfileSnapshot>) {
  const next = { ...snapshot, ...patch };
  const keys = Object.keys(patch) as (keyof ProfileSnapshot)[];
  if (keys.every((key) => Object.is(next[key], snapshot[key]))) return;
  snapshot = next;
  for (const listener of listeners) listener();
}

export function subscribeProfile(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export const readProfile = () => snapshot;
export const readServerProfile = () => empty;
