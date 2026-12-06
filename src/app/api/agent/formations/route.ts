import { NextResponse } from "next/server";
import { z } from "zod";
import { getTrainings } from "@/features/agent/formations";
import { describeResearchError, hasAgentKey } from "@/features/agent/web";

export const maxDuration = 60;

const input = z.object({
  poste: z.string().trim().min(2).max(80),
  annees_experience: z.number().min(0).max(50),
  competences: z.array(z.string().trim().min(1).max(80)).min(1).max(4),
});

export async function POST(request: Request) {
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ erreur: "Recherche de formation invalide." }, { status: 400 });
  if (!hasAgentKey()) return NextResponse.json({ erreur: "La recherche IA n’est pas encore configurée." }, { status: 503 });
  const { poste, annees_experience, competences } = parsed.data;
  try {
    const formations = await getTrainings(poste, annees_experience, [...new Set(competences)].sort());
    return NextResponse.json({ statut: "ok", formations });
  } catch (error) {
    return NextResponse.json({ erreur: describeResearchError(error) }, { status: 502 });
  }
}
