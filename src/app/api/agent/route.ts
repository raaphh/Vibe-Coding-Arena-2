import { NextResponse } from "next/server";
import { z } from "zod";
import { computeGap, type ResearchResult } from "@/features/agent/calcul";
import { getMarketResearch } from "@/features/agent/recherche";
import { describeResearchError, hasAgentKey } from "@/features/agent/web";

export const maxDuration = 60;

const input = z.object({
  poste: z.string().trim().min(2).max(80),
  annees_experience: z.number().min(0).max(50),
  departement: z.string().trim().toUpperCase().regex(/^(?:\d{2,3}|2[AB])?$/),
  competences: z.array(z.object({ nom: z.string().trim().min(1).max(80), annees: z.number().min(0).max(50).nullable() })).max(80),
});

function bad(erreur: string, status: number) {
  return NextResponse.json({ statut: "erreur", erreur }, { status });
}

export async function POST(request: Request) {
  const validated = input.safeParse(await request.json().catch(() => null));
  if (!validated.success) return bad("Vérifie l’intitulé, le département et les années d’expérience saisies.", 400);
  if (!hasAgentKey()) return bad("La recherche IA n’est pas encore configurée. Ajoute TAVILY_API_KEY et GEMINI_API_KEY côté serveur.", 503);

  const { poste, annees_experience: years, departement, competences } = validated.data;
  try {
    const research = await getMarketResearch(poste, years, departement);
    if (research.offers.length === 0) return bad("Aucune annonce suffisamment précise n’a été trouvée. Essaie un autre intitulé ou retire le filtre département.", 404);
    const result: ResearchResult = {
      ...computeGap({
        offers: research.offers,
        excluded: research.excluded,
        profile: competences.map(({ nom, annees }) => ({ name: nom, years: annees })),
        years, poste, requete: poste, patterns: [], research: research.catalog,
        elargie: false, dateMaj: research.date,
      }),
      sources: research.sources,
      annees_experience: years,
      departement,
    };
    return NextResponse.json(result);
  } catch (error) {
    return bad(describeResearchError(error), 502);
  }
}
