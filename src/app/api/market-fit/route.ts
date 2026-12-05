import { z } from "zod";
import {
  candidateJobs, MARKET_SNAPSHOT, rankJobs, scoreCv,
  type MarketFigures, type MarketFitResult, type MarketSource,
} from "@/features/market/jobs";
import { fetchMarketFigures, getFranceTravailSettings } from "@/server/integrations/france-travail";
import { isAccountMutationAllowed } from "@/server/integrations/supabase";

export const runtime = "nodejs";

const headers = { "Cache-Control": "private, no-store" };
const requestSchema = z.object({
  text: z.string().max(200_000).transform((text) => text.trim()).pipe(z.string().min(1)),
});

function jsonError(error: string, status: number) {
  return Response.json({ error }, { status, headers });
}

// Le texte du CV reste sur ce serveur : seuls des codes ROME sont transmis à France Travail.
export async function POST(request: Request) {
  if (!isAccountMutationAllowed(request)) return jsonError("Cette requête provient d’un autre site.", 403);
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json") {
    return jsonError("Le texte du CV doit être envoyé au format JSON.", 415);
  }
  const input = requestSchema.safeParse(await request.json().catch(() => undefined));
  if (!input.success) return jsonError("Le texte du CV est vide ou trop long.", 400);

  const candidates = candidateJobs(scoreCv(input.data.text));
  if (!candidates.length) {
    return Response.json({ source: null, snapshotLabel: null, jobs: [] } satisfies MarketFitResult, { headers });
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
    jobs,
  };
  return Response.json(result, { headers });
}
