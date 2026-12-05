import "server-only";
import { unstable_cache } from "next/cache";
import { getFranceTravailAccessToken } from "./marche-france-travail";
import type { TechnologyMarket } from "./marche-technologies";

const SEARCH = "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search";
const MONTHS = 12;
const PER_SECOND = 6; // l'API France Travail tolère ~10 requêtes/s
const MAX_ROME_CODES = 3; // codeROME accepte quelques codes seulement : on garde les plus gros du domaine

// Mots courts et ambigus (Go, Java, C…) exclus : « motsCles » cherche dans tout le texte et crée du bruit.
const KEYWORDS = [
  "TypeScript", "JavaScript", "React", "Angular", "Vue", "Node", "Python", "Spring", "PHP",
  "Kotlin", "Swift", "Flutter", "Docker", "Kubernetes", "Terraform", "AWS", "Azure", "Kafka",
  "PostgreSQL", "Snowflake", "Power BI", "TensorFlow",
];

const iso = (date: Date) => date.toISOString().replace(/\.\d+Z$/, "Z");
const pause = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function count(token: string, codes: string[], from: Date, to: Date, keyword?: string): Promise<number | null> {
  const url = new URL(SEARCH);
  url.searchParams.set("codeROME", codes.join(","));
  url.searchParams.set("minCreationDate", iso(from));
  url.searchParams.set("maxCreationDate", iso(to));
  url.searchParams.set("range", "0-0");
  if (keyword) url.searchParams.set("motsCles", keyword);

  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(8000),
      });
      if (response.status === 204) return 0;
      if (response.status === 429) { await pause(1200); continue; }
      if (!response.ok) return null;
      const total = response.headers.get("content-range")?.match(/\/\s*(\d+)\s*$/)?.[1];
      if (total !== undefined) return Number(total);
      // Pas de Content-Range : la réponse tient dans une seule page.
      const payload = await response.json().catch(() => null) as { resultats?: unknown[] } | null;
      return Array.isArray(payload?.resultats) ? payload.resultats.length : null;
    } catch {
      return null;
    }
  }
  return null;
}

async function inBatches<T, R>(items: T[], run: (item: T) => Promise<R>) {
  const out: R[] = [];
  for (let i = 0; i < items.length; i += PER_SECOND) {
    const started = Date.now();
    out.push(...await Promise.all(items.slice(i, i + PER_SECOND).map(run)));
    const wait = 1000 - (Date.now() - started);
    if (wait > 0) await pause(wait);
  }
  return out;
}

const load = unstable_cache(async (codes: string[]): Promise<TechnologyMarket> => {
  const token = await getFranceTravailAccessToken();
  const now = new Date();
  const months = Array.from({ length: MONTHS }, (_, i) => {
    const from = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - MONTHS + i, 1));
    const to = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - MONTHS + i + 1, 1) - 1000);
    return { key: from.toISOString().slice(0, 7), from, to };
  });

  const tasks = months.flatMap((month, m) => [undefined, ...KEYWORDS].map((keyword) => ({ m, keyword })));
  const counts = await inBatches(tasks, ({ m, keyword }) => count(token, codes, months[m].from, months[m].to, keyword));

  const totals: (number | null)[] = Array(MONTHS).fill(null);
  const byKeyword = new Map<string, (number | null)[]>(KEYWORDS.map((label) => [label, Array(MONTHS).fill(null)]));
  tasks.forEach(({ m, keyword }, index) => {
    if (keyword === undefined) totals[m] = counts[index];
    else byKeyword.get(keyword)![m] = counts[index];
  });

  if (totals.every((total) => total === null)) throw new Error("France Travail ne répond pas.");

  const average = (values: (number | null)[]) => {
    const valid = values.filter((value): value is number => value !== null);
    return valid.length ? valid.reduce((sum, value) => sum + value, 0) / valid.length : null;
  };

  const rows = KEYWORDS.map((label) => {
    const points = byKeyword.get(label)!.map((value, i) => {
      const total = totals[i];
      return value !== null && total !== null && total > 0 ? (100 * value) / total : null;
    });
    const previous = average(points.slice(0, 3));
    const current = average(points.slice(-3));
    return { label, points, currentShare: current, changePoints: previous !== null && current !== null ? current - previous : null };
  }).filter((row) => row.points.some((point) => point !== null && point > 0))
    .sort((a, b) => (b.currentShare ?? -1) - (a.currentShare ?? -1) || a.label.localeCompare(b.label, "fr"));

  return {
    status: "ready",
    sourceLabel: "API Offres d’emploi de France Travail",
    sourceUrl: "https://www.data.gouv.fr/dataservices/api-offres-demploi",
    months: months.map((month) => month.key),
    totalOffers: totals.reduce<number>((sum, total) => sum + (total ?? 0), 0),
    rows,
  };
}, ["skilltrack-ft-tech-trends-v1"], { revalidate: 86400 });

export async function getTechnologyTrends(romeCodes: readonly string[]): Promise<TechnologyMarket> {
  const codes = [...new Set(romeCodes)].filter((code) => /^[A-Z]\d{4}$/.test(code)).slice(0, MAX_ROME_CODES).sort();
  if (codes.length === 0) return { status: "unavailable" };
  try {
    return await load(codes);
  } catch {
    return { status: "unavailable" };
  }
}
