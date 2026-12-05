// État temporaire du profil dans l’onglet courant. Rien n’est enregistré dans un compte.
export type ProfileSnapshot = {
  text: string;
  origin: "cv";
  busy: boolean;
};

const empty: ProfileSnapshot = { text: "", origin: "cv", busy: false };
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
  return () => listeners.delete(listener);
}

export const readProfile = () => snapshot;
export const readServerProfile = () => empty;
