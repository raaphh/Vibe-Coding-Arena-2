import "server-only";
import { unstable_cache } from "next/cache";

type Provider = "ashby" | "greenhouse";
type Board = { provider: Provider; token: string; label: string; url: string };

type LiveJob = {
  id: string;
  title: string;
  location: string;
  sourceLabel: string;
  url: string;
};

type Posting = LiveJob & { text: string; sourceToken: string };

export type LiveJobMarket =
  | { status: "unconfigured" }
  | { status: "unavailable"; unavailableSources: string[] }
  | {
      status: "ready";
      observedAt: string;
      totalOffers: number;
      sources: { label: string; url: string; offers: number }[];
      unavailableSources: string[];
      technologies: { label: string; mentions: number; share: number }[];
      jobs: LiveJob[];
    };

const MAX_BOARDS = 3;
const MAX_EXAMPLES = 12;
const labels: Record<string, string> = {
  "mistral.ai": "Mistral AI",
  alan: "Alan",
  capfigroupe: "CAPFI",
  datadog: "Datadog",
  decathlontechnology: "Decathlon Digital FR",
};

const tech = [
  ["TypeScript", /\btypescript\b/i],
  ["JavaScript", /\bjavascript\b/i],
  ["React", /\b(?:React(?:\.js|JS)?|REACT(?:\.JS|JS)?|react(?:\.js|js))\b(?![\s-]+[Nn][Aa][Tt][Ii][Vv][Ee]\b)/],
  ["React Native", /\breact[\s-]+native\b/i],
  ["Angular", /\bangular(?:\.js)?\b/i],
  ["Vue.js", /\bvue(?:\.js|js)\b/i],
  ["Next.js", /\bnext(?:\.js|js)\b/i],
  ["Node.js", /\bnode(?:\.js|js)\b/i],
  ["Python", /\bpython\b/i],
  ["Java", /\bjava\b(?!\s+script\b)/i],
  ["Spring Boot", /\bspring[\s-]+boot\b/i],
  ["C#", /(?:^|[^\p{L}\p{N}])c\s*#(?![\p{L}\p{N}])/iu],
  ["C++", /(?:^|[^\p{L}\p{N}])c\+\+(?![\p{L}\p{N}])/iu],
  ["Go", /\b(?:golang|go language|go programming)\b/i],
  ["Rust", /\brust\b/i],
  ["SQL", /\bsql\b/i],
  ["PostgreSQL", /\b(?:postgresql|postgres)\b/i],
  ["Docker", /\bdocker\b/i],
  ["Kubernetes", /\b(?:kubernetes|k8s)\b/i],
  ["Terraform", /\bterraform\b/i],
  ["AWS", /\b(?:aws|amazon web services)\b/i],
  ["Azure", /\bazure\b/i],
  ["Google Cloud", /\b(?:gcp|google cloud)\b/i],
  ["Kafka", /\bkafka\b/i],
  ["PyTorch", /\bpytorch\b/i],
] as const;

function normalized(value: string) {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

const frenchCities = new Set([
  "aix-en-provence", "angers", "bordeaux", "clermont-ferrand", "dijon", "grenoble", "lille", "lyon",
  "marseille", "montpellier", "nantes", "nice", "paris", "rennes", "rouen", "strasbourg", "toulouse",
]);

const itTitle = /\b(?:developer|developpeur\w*|programm(?:eur\w*|er)|software|informatique|devops|sre|cybersecurite|cybersecurity|frontend|front[- ]end|backend|back[- ]end|fullstack|full[- ]stack|data[- ](?:engineer|scientist|analyst|architect|steward)|(?:ai|ml|ia)[- ](?:engineer|developer|architect)|(?:machine learning|research|inference|platform|site reliability|security|network|infrastructure|cloud|it) engineer|engineering (?:manager|lead)|tech lead|ingenieur.*(?:logiciel|securite|reseaux?|infra|data|cloud|\bia\b)|(?:system|network|database) admin\w*|administrat\w* (?:reseaux?|systemes?|bases de donnees)|architecte (?:logiciel|si|cloud)|qa engineer)\b/i;
const salesTitle = /\b(?:business develop(?:er|ment)|sales develop(?:er|ment)|developpeur\w* commercial)\b/i;

function object(value: unknown): Record<string, unknown> | null {
  return value && typeof value === "object" && !Array.isArray(value) ? value as Record<string, unknown> : null;
}

function asText(value: unknown) {
  return typeof value === "string" ? value.trim() : "";
}

function boardList(provider: Provider, input: string | undefined) {
  const tokens = new Set(input?.split(",").map((token) => token.trim().toLowerCase()).filter(Boolean));
  return [...tokens].filter((token) => /^[a-z0-9][a-z0-9._-]{0,62}$/.test(token)).map((token): Board => ({
    provider,
    token,
    label: Object.hasOwn(labels, token) ? labels[token] : token,
    url: provider === "ashby" ? `https://jobs.ashbyhq.com/${token}` : `https://job-boards.greenhouse.io/${token}`,
  }));
}

function isFrance(location: string, address: unknown = null) {
  const parent = object(address);
  const postalAddress = object(parent?.postalAddress) ?? parent;
  const country = normalized(asText(postalAddress?.addressCountry));
  if (country) return country === "france" || country === "fr" || country === "fra";

  const value = normalized(location);
  return /(?:^|[\s,(/-])france(?:$|[\s,)/-])/.test(value) || frenchCities.has(value);
}

const htmlEntities: Record<string, string> = {
  amp: "&", apos: "'", gt: ">", lt: "<", nbsp: " ", quot: '"',
  ensp: " ", emsp: " ", ndash: "–", mdash: "—", rsquo: "’", lsquo: "‘",
};

function htmlText(html: string) {
  let decoded = html;
  for (let pass = 0; pass < 2; pass++) {
    decoded = decoded.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, code: string) => {
      const lower = code.toLowerCase();
      if (!lower.startsWith("#")) return htmlEntities[lower] ?? whole;
      const numeric = lower.startsWith("#x") ? Number.parseInt(lower.slice(2), 16) : Number(lower.slice(1));
      return numeric > 0 && numeric <= 0x10ffff ? String.fromCodePoint(numeric) : " ";
    });
  }
  return decoded.replace(/<!--[^]*?-->/g, " ")
    .replace(/<(script|style)\b[^>]*>[^]*?<\/\1\s*>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function publicUrl(input: unknown) {
  if (typeof input !== "string") return null;
  try {
    const url = new URL(input);
    if (url.protocol !== "https:" || url.username || url.password) return null;
    url.hash = "";
    for (const param of [...url.searchParams.keys()]) {
      if (param.startsWith("utm_") || param === "gh_src" || param === "source") url.searchParams.delete(param);
    }
    return url.href;
  } catch {
    return null;
  }
}

function parsePosting(board: Board, value: unknown): Posting | null {
  const posting = object(value);
  if (!posting) return null;
  const title = asText(posting.title);
  const searchTitle = normalized(title);
  if (!title || !itTitle.test(searchTitle) || salesTitle.test(searchTitle)) return null;

  let location: string;
  let text: string;
  let url: string | null;
  if (board.provider === "ashby") {
    if (posting.isListed !== true) return null;
    const choices = [{ location: posting.location, address: posting.address }];
    if (Array.isArray(posting.secondaryLocations)) {
      for (const value of posting.secondaryLocations) {
        const secondary = object(value);
        if (secondary) choices.push({ location: secondary.location, address: secondary.address });
      }
    }
    const frenchLocation = choices.find((entry) => isFrance(asText(entry.location), entry.address));
    if (!frenchLocation) return null;
    location = asText(frenchLocation.location) || "France";
    text = asText(posting.descriptionPlain) || htmlText(asText(posting.descriptionHtml));
    url = publicUrl(posting.jobUrl);
  } else {
    location = asText(object(posting.location)?.name);
    if (!isFrance(location)) return null;
    text = htmlText(asText(posting.content));
    url = publicUrl(posting.absolute_url);
  }
  if (!url || !text) return null;

  return {
    id: url,
    title,
    location,
    sourceLabel: board.label,
    sourceToken: `${board.provider}:${board.token}`,
    url,
    text,
  };
}

async function loadBoard(board: Board) {
  const apiUrl = board.provider === "ashby"
    ? `https://api.ashbyhq.com/posting-api/job-board/${board.token}`
    : `https://boards-api.greenhouse.io/v1/boards/${board.token}/jobs?content=true`;
  const response = await fetch(apiUrl, {
    headers: { Accept: "application/json" },
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Impossible de charger ${board.label} (HTTP ${response.status}).`);
  const payload = object(await response.json());
  if (!Array.isArray(payload?.jobs)) throw new Error(`Format inattendu pour le flux ${board.label}.`);
  return payload.jobs.flatMap((entry: unknown) => {
    const posting = parsePosting(board, entry);
    return posting ? [posting] : [];
  });
}

const readPanel = unstable_cache(async (boards: Board[]): Promise<LiveJobMarket> => {
  const results = await Promise.allSettled(boards.map(loadBoard));
  const seenUrls = new Set<string>();
  const fingerprintSources = new Map<string, string>();
  const postings: Posting[] = [];
  const sources: { label: string; url: string; offers: number }[] = [];
  const unavailableSources: string[] = [];

  results.forEach((result, index) => {
    const board = boards[index];
    if (result.status === "rejected") {
      unavailableSources.push(board.label);
      return;
    }
    let offers = 0;
    for (const posting of result.value) {
      if (seenUrls.has(posting.id)) continue;
      const fingerprint = normalized(`${posting.title}\n${posting.location}\n${posting.text}`).replace(/\s+/g, " ");
      const source = fingerprintSources.get(fingerprint);
      if (source && source !== posting.sourceToken) continue;
      seenUrls.add(posting.id);
      fingerprintSources.set(fingerprint, posting.sourceToken);
      postings.push(posting);
      offers++;
    }
    sources.push({ label: board.label, url: board.url, offers });
  });

  if (sources.length === 0) throw new Error("Les flux d’annonces du panel ne répondent pas.");
  const totalOffers = postings.length;
  const technologies = tech.map(([label, pattern]) => {
    const mentions = postings.reduce((total, posting) => total + (pattern.test(`${posting.title}\n${posting.text}`) ? 1 : 0), 0);
    return { label, mentions, share: totalOffers > 0 ? 100 * mentions / totalOffers : 0 };
  }).filter(({ mentions }) => mentions > 0).sort((a, b) => b.mentions - a.mentions || a.label.localeCompare(b.label, "fr"));

  const jobs = postings.slice(0, MAX_EXAMPLES).map(({ id, title, location, sourceLabel, url }) => ({ id, title, location, sourceLabel, url }));
  return { status: "ready", observedAt: new Date().toISOString(), totalOffers, sources, unavailableSources, technologies, jobs };
}, ["skilltrack-market-job-panel-v1"], { revalidate: 3600 });

export async function getLiveJobMarket(): Promise<LiveJobMarket> {
  const boards = [
    ...boardList("ashby", process.env.MARKET_ASHBY_BOARDS),
    ...boardList("greenhouse", process.env.MARKET_GREENHOUSE_BOARDS),
  ].slice(0, MAX_BOARDS);

  if (boards.length === 0) return { status: "unconfigured" };
  try {
    return await readPanel(boards);
  } catch {
    return { status: "unavailable", unavailableSources: boards.map(({ label }) => label) };
  }
}
