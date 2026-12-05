import { z } from "zod";
import { normalizeSkills } from "@/features/market/esco";
import {
  candidateJobs, detectSkills, MARKET_SNAPSHOT, rankJobs, scoreSkills,
  type MarketFigures, type MarketFitResult, type MarketSource,
} from "@/features/market/jobs";
import { fetchMarketFigures, getFranceTravailSettings } from "@/server/integrations/france-travail";
import { isAccountMutationAllowed } from "@/server/integrations/supabase";

export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store" };
const repositoryUrl = /^https:\/\/github\.com\/[\w.-]+\/[\w.-]+$/;
// Dépôts publics retenus dans le panneau GitHub : seuls leur langage, leurs sujets et leur description servent.
const repositorySchema = z.object({
  name: z.string().trim().min(1).max(200),
  url: z.string().max(300).regex(repositoryUrl),
  language: z.string().trim().max(60).nullable().default(null),
  topics: z.array(z.string().trim().max(60)).max(30).default([]),
  description: z.string().max(1_000).nullable().default(null),
}).refine(({ name, url }) => url === `https://github.com/${name}`);
const requestSchema = z.object({
  text: z.string().max(200_000).default("").transform((text) => text.trim()),
  repositories: z.array(repositorySchema).max(100).default([]),
}).refine(({ text, repositories }) => text.length > 0 || repositories.length > 0);

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

// Le texte du profil reste sur ce serveur : seuls des codes ROME sont transmis à France Travail.
export async function POST(request: Request) {
  if (!isAccountMutationAllowed(request)) return jsonError("Cette requête provient d’un autre site.", 403);
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return jsonError("Le profil doit être envoyé au format JSON.", 415);
  }
  const input = requestSchema.safeParse(await request.json().catch(() => undefined));
  if (!input.success) return jsonError("Le profil est vide, trop long ou contient un dépôt GitHub invalide.", 400);

  const detected = detectSkills(input.data.text, input.data.repositories);
  const skills = normalizeSkills(detected);
  const candidates = candidateJobs(scoreSkills(detected));
  if (!candidates.length) {
    return Response.json({ source: null, snapshotLabel: null, skills, jobs: [] } satisfies MarketFitResult, { headers });
  }

  const settings = getFranceTravailSettings();
  const markets = new Map<string, { figures: MarketFigures | null; source: MarketSource | null }>();
  for (const job of candidates) {
    const snapshot = MARKET_SNAPSHOT.figures[job.code] ?? null;
    let market: { figures: MarketFigures | null; source: MarketSource | null } = {
      figures: snapshot,
      source: snapshot ? "instantane" : null,
    };
    if (settings) {
      try {
        market = { figures: await fetchMarketFigures(job.code, settings), source: "france-travail" };
      } catch (error) {
        console.warn(`Marché du travail indisponible pour ${job.code} :`, error instanceof Error ? error.message : error);
      }
    }
    markets.set(job.code, market);
  }

  const jobs = rankJobs(candidates, markets).slice(0, 3);
  const sources = new Set(jobs.map(({ marketSource }) => marketSource).filter(Boolean));
  const result: MarketFitResult = {
    source: sources.size > 1 ? "mixte" : sources.has("france-travail") ? "france-travail" : sources.has("instantane") ? "instantane" : null,
    snapshotLabel: sources.has("instantane") ? MARKET_SNAPSHOT.label : null,
    skills,
    jobs,
  };
  return Response.json(result, { headers });
}
