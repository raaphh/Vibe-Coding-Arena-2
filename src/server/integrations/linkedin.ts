import "server-only";
import { createHash } from "node:crypto";
import { z } from "zod";
import { redactCvText } from "@/features/cv/redact";
import { linkedInDomains, type LinkedInDomain, type LinkedInEntry } from "@/features/linkedin/profile";

export const linkedInPortabilityScope = "r_dma_portability_3rd_party";
const tokenUrl = "https://www.linkedin.com/oauth/v2/accessToken";
const snapshotUrl = new URL("https://api.linkedin.com/rest/memberSnapshotData");
const maxPages = 10;
const maxRows = 300;

const settingsSchema = z.object({
  clientId: z.string().trim().min(1),
  clientSecret: z.string().trim().min(1),
  redirectUri: z.url().transform((value) => new URL(value)).refine((url) => {
    const isLoopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
    return (url.protocol === "https:" || (url.protocol === "http:" && isLoopback))
      && url.pathname === "/api/linkedin/callback"
      && !url.search && !url.hash && !url.username && !url.password;
  }),
});

export type LinkedInSettings = z.infer<typeof settingsSchema>;

const tokenSchema = z.object({
  access_token: z.string().trim().min(1),
  expires_in: z.number().int().positive(),
  scope: z.string().optional(),
});

const snapshotSchema = z.object({
  elements: z.array(z.object({
    snapshotDomain: z.enum(linkedInDomains),
    snapshotData: z.array(z.record(z.string(), z.unknown())).max(maxRows),
  })).max(1),
  paging: z.object({
    links: z.array(z.object({ rel: z.string(), href: z.string().max(2048) })).max(10).optional(),
  }).optional(),
});

export class LinkedInCareerError extends Error {
  constructor(readonly status: 401 | 403 | 429 | 502 = 502) {
    super("Les données professionnelles LinkedIn sont indisponibles.");
  }
}

export function getLinkedInSettings(): LinkedInSettings | undefined {
  return settingsSchema.safeParse({
    clientId: process.env.LINKEDIN_CLIENT_ID,
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET,
    redirectUri: process.env.LINKEDIN_REDIRECT_URI,
  }).data;
}

export async function exchangeLinkedInCode(settings: LinkedInSettings, code: string) {
  try {
    const response = await fetch(tokenUrl, {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        client_id: settings.clientId,
        client_secret: settings.clientSecret,
        redirect_uri: settings.redirectUri.href,
        code,
      }),
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) return undefined;

    const parsed = tokenSchema.safeParse(await response.json());
    if (!parsed.success) return undefined;
    const token = parsed.data;
    if (token.scope !== undefined && !token.scope.split(/[\s,]+/u).includes(linkedInPortabilityScope)) {
      return undefined;
    }
    return { token: token.access_token, expiresIn: token.expires_in };
  } catch {
    return undefined;
  }
}

function snapshotPage(domain: LinkedInDomain, start?: string, count?: string) {
  const url = new URL(snapshotUrl);
  url.searchParams.set("q", "criteria");
  url.searchParams.set("domain", domain);
  if (start) url.searchParams.set("start", start);
  if (count) url.searchParams.set("count", count);
  return url;
}

function readNextPage(link: string, domain: LinkedInDomain, visited: Set<string>) {
  const target = new URL(link, snapshotUrl);
  const start = target.searchParams.get("start");
  const count = target.searchParams.get("count");
  if (target.origin !== snapshotUrl.origin || target.pathname !== snapshotUrl.pathname
    || target.username || target.password || target.hash
    || target.searchParams.get("q") !== "criteria" || target.searchParams.get("domain") !== domain
    || !start || !/^[1-9]\d{0,3}$/u.test(start) || visited.has(start)
    || (count !== null && !/^[1-9]\d{0,2}$/u.test(count))) {
    throw new LinkedInCareerError();
  }
  visited.add(start);
  return snapshotPage(domain, start, count ?? undefined);
}

type SnapshotRow = Record<string, unknown>;

async function readSnapshot(token: string, domain: LinkedInDomain, signal: AbortSignal): Promise<SnapshotRow[]> {
  let url = snapshotPage(domain);
  const visited = new Set<string>();
  const rows: SnapshotRow[] = [];

  for (let page = 0; page < maxPages; page++) {
    const response = await fetch(url, {
      headers: {
        Accept: "application/json",
        Authorization: `Bearer ${token}`,
        "Linkedin-Version": "202312",
      },
      cache: "no-store",
      redirect: "error",
      signal,
    });
    if (response.status === 404) return rows;
    if (!response.ok) {
      const { status } = response;
      throw new LinkedInCareerError(status === 401 || status === 403 || status === 429 ? status : 502);
    }

    const parsed = snapshotSchema.safeParse(await response.json());
    if (!parsed.success) throw new LinkedInCareerError();
    const { elements, paging } = parsed.data;
    const element = elements[0];
    if (element) {
      if (element.snapshotDomain !== domain || rows.length + element.snapshotData.length > maxRows) {
        throw new LinkedInCareerError();
      }
      rows.push(...element.snapshotData);
    }
    const next = paging?.links?.find(({ rel }) => rel === "next");
    if (!next) return rows;
    url = readNextPage(next.href, domain, visited);
  }
  throw new LinkedInCareerError();
}

function field(row: SnapshotRow, names: readonly string[]) {
  for (const name of names) {
    const value = row[name];
    if (typeof value === "string" && value.trim()) {
      return value.trim().replace(/\s+/gu, " ").slice(0, 250);
    }
  }
  return "";
}

const professionalFields = {
  POSITIONS: {
    main: [["Title", "Job Title"], ["Company Name", "Company"]],
    dates: [["Started On", "Start Date"], ["Finished On", "End Date"]],
  },
  EDUCATION: {
    main: [["Degree Name", "Degree"], ["School Name", "School"]],
    dates: [["Start Date", "Started On"], ["End Date", "Finished On"]],
  },
  SKILLS: {
    main: [["Name", "Skill Name", "Skill"]],
    dates: [],
  },
} satisfies Record<LinkedInDomain, { main: string[][]; dates: string[][] }>;

function toEntries(rows: readonly SnapshotRow[], domain: LinkedInDomain): LinkedInEntry[] {
  const { main, dates } = professionalFields[domain];
  const entries = new Map<string, LinkedInEntry>();

  for (const row of rows) {
    const title = main.map((names) => field(row, names)).filter(Boolean).join(" — ");
    if (!title) continue;
    const period = dates.map((names) => field(row, names)).filter(Boolean).join(" – ");
    const text = redactCvText([title, period].filter(Boolean).join(" · ")).trim();
    const id = createHash("sha256").update(domain).update("\0").update(text).digest("base64url");
    entries.set(id, { id, domain, text });
  }

  return [...entries.values()];
}

export async function fetchLinkedInCareer(token: string, domains: readonly LinkedInDomain[]): Promise<LinkedInEntry[]> {
  const selected = linkedInDomains.filter((domain) => domains.includes(domain));
  const deadline = AbortSignal.timeout(10_000);
  try {
    const entries = await Promise.all(selected.map(async (domain) =>
      toEntries(await readSnapshot(token, domain, deadline), domain),
    ));
    return entries.flat();
  } catch (error) {
    throw error instanceof LinkedInCareerError ? error : new LinkedInCareerError();
  }
}
