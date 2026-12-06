import "server-only";
import { unstable_cache } from "next/cache";

export const FRANCE_TRAVAIL_OFFERS_SOURCE = "https://www.data.gouv.fr/dataservices/api-offres-demploi";

const tokenEndpoint = "https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire";
const searchEndpoint = "https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search";
const pageSize = 150;
const defaultScope = "api_offresdemploiv2 o2dsoffre";

export type FranceTravailJob = {
  id: string;
  title: string;
  location: string;
  company: string;
  contract: string;
  romeCode: string;
  publishedAt: string;
  salary: string;
  experience: string;
  description: string;
  stack: string[];
};

export type FranceTravailTitle = { label: string; offers: number };

export type FranceTravailTechnology = { label: string; mentions: number; share: number };

export type FranceTravailMarket =
  | { status: "unconfigured" }
  | { status: "forbidden" }
  | { status: "unavailable" }
  | {
      status: "ready";
      observedAt: string;
      totalOffers: number | null;
      analysedOffers: number;
      truncated: boolean;
      technologies: FranceTravailTechnology[];
      titles: FranceTravailTitle[];
      jobs: FranceTravailJob[];
    };

const MAX_DESCRIPTION = 700;

type Credentials = { clientId: string; clientSecret: string; scope: string };
type Token = { value: string; refreshAt: number };
type SearchPage = { results: unknown[]; total: number | null; hasMore: boolean };

class FranceTravailAccessError extends Error {}

function record(value: unknown): Record<string, unknown> | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? value as Record<string, unknown>
    : null;
}

function readText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function credentials(): Credentials | null {
  const clientId = process.env.FRANCE_TRAVAIL_CLIENT_ID?.trim();
  const clientSecret = process.env.FRANCE_TRAVAIL_CLIENT_SECRET?.trim();
  const scope = process.env.FRANCE_TRAVAIL_OFFERS_SCOPE?.trim() || defaultScope;
  return clientId && clientSecret ? { clientId, clientSecret, scope } : null;
}

let liveToken: Token | null = null;
let tokenRequest: Promise<Token> | null = null;

async function requestAccessToken(config: Credentials): Promise<Token> {
  const body = new URLSearchParams({
    grant_type: "client_credentials",
    client_id: config.clientId,
    client_secret: config.clientSecret,
    scope: config.scope,
  });
  const response = await fetch(tokenEndpoint, {
    method: "POST",
    headers: { Accept: "application/json", "Content-Type": "application/x-www-form-urlencoded" },
    body,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });

  if (response.status === 401 || response.status === 403) throw new FranceTravailAccessError();
  const payload = record(await response.json().catch(() => null));
  if (!response.ok) {
    const reason = readText(payload?.error);
    if (["invalid_client", "invalid_scope", "unauthorized_client", "access_denied"].includes(reason)) {
      throw new FranceTravailAccessError();
    }
    throw new Error("Échec de l’authentification France Travail.");
  }

  const value = readText(payload?.access_token);
  if (!value) throw new Error("Réponse OAuth France Travail invalide.");
  const expires = Number(payload?.expires_in);
  const lifetime = Number.isFinite(expires) && expires > 0 ? Math.max(0, expires - 60) : 0;
  return { value, refreshAt: Date.now() + lifetime * 1000 };
}

async function getAccessToken(config: Credentials) {
  if (liveToken && liveToken.refreshAt > Date.now()) return liveToken.value;
  if (!tokenRequest) {
    tokenRequest = requestAccessToken(config).then((token) => {
      liveToken = token;
      return token;
    }).finally(() => { tokenRequest = null; });
  }
  return (await tokenRequest).value;
}

export async function getFranceTravailAccessToken() {
  const config = credentials();
  if (!config) throw new FranceTravailAccessError();
  return getAccessToken(config);
}

function readTotal(header: string | null) {
  const match = header?.match(/\/\s*(\d+)\s*$/);
  const total = match ? Number(match[1]) : null;
  return total !== null && Number.isSafeInteger(total) ? total : null;
}

async function searchPage(token: string, codes: string[], start: number): Promise<SearchPage> {
  const url = new URL(searchEndpoint);
  url.searchParams.set("codeROME", codes.join(","));
  url.searchParams.set("sort", "1");
  url.searchParams.set("range", `${start}-${start + pageSize - 1}`);

  const response = await fetch(url, {
    headers: { Accept: "application/json", Authorization: `Bearer ${token}` },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (response.status === 401 || response.status === 403) {
    liveToken = null;
    throw new FranceTravailAccessError();
  }
  if (response.status === 204) return { results: [], total: start === 0 ? 0 : null, hasMore: false };
  if (!response.ok) throw new Error("La recherche d’offres France Travail est indisponible.");

  const payload = record(await response.json());
  if (!Array.isArray(payload?.resultats)) throw new Error("Réponse de recherche France Travail invalide.");
  const total = readTotal(response.headers.get("content-range"));
  const results: unknown[] = payload.resultats;
  const hasMore = total !== null
    ? start + results.length < total
    : results.length >= pageSize || response.status === 206;
  return { results, total, hasMore };
}

function tokenPattern(pattern: string, flags = "iu") {
  return new RegExp(String.raw`(?:^|[^\p{L}\p{N}_])(?:${pattern})(?![\p{L}\p{N}_])`, flags);
}

export const trackedTechnologies: readonly [string, RegExp][] = [
  ["TypeScript", tokenPattern("TypeScript")],
  ["JavaScript", tokenPattern("JavaScript|ECMAScript")],
  ["React", tokenPattern(String.raw`React(?![\s-]+[Nn][Aa][Tt][Ii][Vv][Ee]\b)(?:\.js|JS)?`, "u")],
  ["React Native", tokenPattern(String.raw`React[\s-]+Native`)],
  ["Angular", tokenPattern(String.raw`Angular(?:\.js|JS)?`)],
  ["Vue.js", tokenPattern(String.raw`Vue\.js|VueJS`)],
  ["Next.js", tokenPattern(String.raw`Next\.js|NextJS`)],
  ["Node.js", tokenPattern(String.raw`Node\.js|NodeJS`)],
  ["NestJS", tokenPattern(String.raw`Nest\.js|NestJS`)],
  ["Flutter", tokenPattern("Flutter")],
  ["Dart", tokenPattern("Dart", "u")],
  ["Kotlin", tokenPattern("Kotlin")],
  ["Swift", tokenPattern("Swift", "u")],
  ["Android", tokenPattern("Android")],
  ["iOS", tokenPattern("iOS", "u")],
  ["Python", tokenPattern("Python")],
  ["Django", tokenPattern("Django")],
  ["FastAPI", tokenPattern("FastAPI")],
  ["Java", tokenPattern(String.raw`Java(?![\s-]+Script\b)`)],
  ["Spring Boot", tokenPattern(String.raw`Spring[\s-]+Boot`)],
  ["C#", tokenPattern(String.raw`C\s*#`)],
  ["C++", tokenPattern(String.raw`C\+\+`)],
  [".NET", tokenPattern(String.raw`\.NET|ASP\.NET|DotNet`)],
  ["PHP", tokenPattern("PHP")],
  ["Symfony", tokenPattern("Symfony")],
  ["Laravel", tokenPattern("Laravel")],
  ["Go", tokenPattern(String.raw`Golang|Go\s+(?:language|programming)|[Pp]rogrammation\s+en\s+Go`)],
  ["Rust", tokenPattern("Rust", "u")],
  ["SQL", tokenPattern("SQL")],
  ["PostgreSQL", tokenPattern("PostgreSQL|Postgres")],
  ["MySQL", tokenPattern("MySQL")],
  ["MongoDB", tokenPattern("MongoDB")],
  ["Redis", tokenPattern("Redis")],
  ["Snowflake", tokenPattern("Snowflake", "u")],
  ["Databricks", tokenPattern("Databricks")],
  ["Apache Spark", tokenPattern(String.raw`Apache[\s-]+Spark|PySpark`)],
  ["Apache Airflow", tokenPattern("Airflow")],
  ["Kafka", tokenPattern("Kafka")],
  ["Power BI", tokenPattern(String.raw`Power\s*BI`)],
  ["Docker", tokenPattern("Docker")],
  ["Kubernetes", tokenPattern("Kubernetes|K8s")],
  ["Terraform", tokenPattern("Terraform")],
  ["Ansible", tokenPattern("Ansible")],
  ["Jenkins", tokenPattern("Jenkins")],
  ["GitLab CI", tokenPattern(String.raw`GitLab[\s-]+CI(?:/CD)?`)],
  ["GitHub Actions", tokenPattern(String.raw`GitHub[\s-]+Actions`)],
  ["AWS", tokenPattern(String.raw`AWS|Amazon\s+Web\s+Services`)],
  ["Azure", tokenPattern("Azure")],
  ["Google Cloud", tokenPattern(String.raw`GCP|Google\s+Cloud`)],
  ["Linux", tokenPattern("Linux")],
  ["Elasticsearch", tokenPattern("Elasticsearch")],
  ["Splunk", tokenPattern("Splunk")],
  ["Wireshark", tokenPattern("Wireshark")],
  ["TensorFlow", tokenPattern("TensorFlow")],
  ["PyTorch", tokenPattern("PyTorch")],
];

function readOffer(value: unknown, allowedCodes: ReadonlySet<string>) {
  const raw = record(value);
  if (!raw) return null;
  const id = readText(raw.id);
  const title = readText(raw.intitule);
  const romeCode = readText(raw.romeCode).toUpperCase();
  if (!/^[\da-z-]{1,30}$/i.test(id) || !title || !allowedCodes.has(romeCode)) return null;
  const job: FranceTravailJob = {
    id,
    title,
    romeCode,
    location: readText(record(raw.lieuTravail)?.libelle),
    company: readText(record(raw.entreprise)?.nom),
    contract: readText(raw.typeContratLibelle) || readText(raw.typeContrat),
    publishedAt: readText(raw.dateCreation),
    salary: readText(record(raw.salaire)?.libelle),
    experience: readText(raw.experienceLibelle),
    description: "",
    stack: [],
  };
  return { job, description: readText(raw.description) };
}

function cleanTitle(title: string) {
  const text = title
    .replace(/\(?\s*[hf]\s*[/.]\s*[hf]\s*\)?/gi, " ")
    .replace(/\s+/g, " ")
    .replace(/[\s,\-–]+$/, "")
    .trim() || title;
  const key = text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^a-z0-9+#.]+/g, " ").trim();
  return { text, key };
}

const loadOffers = unstable_cache(async (codes: string[]): Promise<FranceTravailMarket> => {
  const config = credentials();
  if (!config) return { status: "unconfigured" };
  const token = await getAccessToken(config);
  const first = await searchPage(token, codes, 0);
  let second: SearchPage | null = null;
  if (first.hasMore && first.results.length >= pageSize) {
    try { second = await searchPage(token, codes, pageSize); }
    catch (error) {
      if (error instanceof FranceTravailAccessError) throw error;
      // La première page reste utile, avec l’indication que le relevé est partiel.
    }
  }

  const rows = second ? first.results.concat(second.results) : first.results;
  const sample = rows.slice(0, 2 * pageSize);
  const allowedCodes = new Set(codes);
  const jobs = new Map<string, FranceTravailJob>();
  const mentions = new Map<string, number>();
  const titleGroups = new Map<string, FranceTravailTitle>();
  let analysedOffers = 0;
  for (const raw of sample) {
    const offer = readOffer(raw, allowedCodes);
    if (!offer || jobs.has(offer.job.id)) continue;
    const label = cleanTitle(offer.job.title);
    const group = titleGroups.get(label.key);
    if (group) group.offers += 1; else titleGroups.set(label.key, { label: label.text, offers: 1 });
    if (offer.description) {
      analysedOffers += 1;
      const text = `${offer.job.title}\n${offer.description}`;
      for (const [label, pattern] of trackedTechnologies) {
        if (!pattern.test(text)) continue;
        mentions.set(label, (mentions.get(label) ?? 0) + 1);
        offer.job.stack.push(label);
      }
      offer.job.description = offer.description.length > MAX_DESCRIPTION
        ? `${offer.description.slice(0, MAX_DESCRIPTION).trimEnd()}…`
        : offer.description;
    }
    jobs.set(offer.job.id, offer.job);
  }

  const technologies = [...mentions.entries()].map(([label, count]) => ({
    label,
    mentions: count,
    share: 100 * count / analysedOffers,
  })).sort((a, b) => b.mentions - a.mentions || a.label.localeCompare(b.label, "fr"));

  const titles = [...titleGroups.values()]
    .sort((a, b) => b.offers - a.offers || a.label.localeCompare(b.label, "fr"))
    .slice(0, 12);

  const totalOffers = second?.total ?? first.total;
  const truncated = (second?.hasMore ?? first.hasMore) || jobs.size < rows.length
    || (totalOffers !== null && jobs.size < totalOffers);
  return {
    status: "ready",
    observedAt: new Date().toISOString(),
    totalOffers,
    analysedOffers,
    truncated,
    technologies,
    titles,
    jobs: [...jobs.values()],
  };
}, ["skilltrack-france-travail-offers-v2"], { revalidate: 1800 });

export async function getFranceTravailOffers(romeCodes: readonly string[]): Promise<FranceTravailMarket> {
  if (!credentials()) return { status: "unconfigured" };
  const validCodes = [...new Set(romeCodes)].filter((code) => /^[A-Z]\d{4}$/.test(code)).sort();
  if (validCodes.length === 0) return { status: "unavailable" };
  try {
    return await loadOffers(validCodes);
  } catch (error) {
    return error instanceof FranceTravailAccessError ? { status: "forbidden" } : { status: "unavailable" };
  }
}
