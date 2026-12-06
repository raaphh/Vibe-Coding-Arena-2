import "server-only";
import { unstable_cache } from "next/cache";
// Adapte ce chemin si ton dossier « marche » est ailleurs.
import { getFranceTravailAccessToken, trackedTechnologies } from "@/app/marche/marche-france-travail";
import { parseMinYears, type Offer } from "./calcul";

const SEARCH = "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search";
const PAGE = 150;

export type AgentOffers =
  | { status: "unconfigured" | "forbidden" | "unavailable" }
  | { status: "ready"; offers: Offer[]; excluded: number; query: string; broadened: boolean; observedAt: string };

const text = (value: unknown) => (typeof value === "string" ? value.trim() : "");
const record = (value: unknown) => (value !== null && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null);

async function page(token: string, query: string, department: string, start: number) {
  const url = new URL(SEARCH);
  url.searchParams.set("motsCles", query);
  url.searchParams.set("sort", "1");
  url.searchParams.set("range", `${start}-${start + PAGE - 1}`);
  if (department) url.searchParams.set("departement", department);
  const response = await fetch(url, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(8000),
  });
  if (response.status === 204) return [];
  if (response.status === 401 || response.status === 403) throw new Error("forbidden");
  if (!response.ok) throw new Error("unavailable");
  const payload = record(await response.json());
  return Array.isArray(payload?.resultats) ? payload.resultats as unknown[] : [];
}

async function collect(token: string, query: string, department: string) {
  const first = await page(token, query, department, 0);
  if (first.length < PAGE) return first;
  const second = await page(token, query, department, PAGE).catch(() => []);
  return [...first, ...second];
}

const load = unstable_cache(async (title: string, department: string): Promise<AgentOffers> => {
  let token: string;
  try { token = await getFranceTravailAccessToken(); } catch { return { status: "forbidden" }; }
  try {
    const words = title.split(/\s+/).filter((word) => word.length > 2);
    const longest = [...words].sort((a, b) => b.length - a.length)[0];
    let query = title;
    let rows = await collect(token, query, department);
    let broadened = false;
    if (rows.length < 20 && longest && longest.toLowerCase() !== title.toLowerCase()) {
      // Intitulé trop précis : on élargit au mot le plus long, et on le dit dans la réponse.
      const wider = await collect(token, longest, department);
      if (wider.length > rows.length) { rows = wider; query = longest; broadened = true; }
    }

    const seen = new Set<string>();
    const fingerprints = new Set<string>();
    const offers: Offer[] = [];
    let excluded = 0;
    for (const raw of rows) {
      const row = record(raw);
      const id = text(row?.id);
      const description = text(row?.description);
      if (!row || !id || !description) continue;
      const fingerprint = `${text(row.intitule)}|${text(record(row.entreprise)?.nom)}|${description.slice(0, 200)}`.toLowerCase();
      if (seen.has(id) || fingerprints.has(fingerprint)) { excluded += 1; continue; }
      seen.add(id);
      fingerprints.add(fingerprint);
      offers.push({ id, text: `${text(row.intitule)}\n${description}`, minYears: parseMinYears(text(row.experienceLibelle)) });
    }
    return { status: "ready", offers, excluded, query, broadened, observedAt: new Date().toISOString() };
  } catch (error) {
    return { status: error instanceof Error && error.message === "forbidden" ? "forbidden" : "unavailable" };
  }
}, ["skilltrack-agent-offers-v1"], { revalidate: 1800 });

export async function getOffersForTitle(title: string, department: string): Promise<AgentOffers> {
  if (!process.env.FRANCE_TRAVAIL_CLIENT_ID || !process.env.FRANCE_TRAVAIL_CLIENT_SECRET) return { status: "unconfigured" };
  return load(title, department);
}

export { trackedTechnologies };
