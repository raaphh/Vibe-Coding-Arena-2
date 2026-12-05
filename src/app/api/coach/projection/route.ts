import { projectionInput } from "@/features/ai/projection";
import { CoachUnavailable, generateProjection } from "@/server/ai/coach";

export const maxDuration = 60;
export async function POST(request: Request) {
  const input = projectionInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "CV ou objectif invalide.", fields: input.error.issues.map(({ path }) => path.join(".")) }, { status: 400 });
  try {
    return Response.json(await generateProjection(input.data), { headers: { "Cache-Control":"no-store" } });
  } catch (error) {
    return Response.json({ error: error instanceof CoachUnavailable ? error.message : "Le référentiel métier est temporairement indisponible.",
      evidence: error instanceof CoachUnavailable ? error.evidence : undefined },
      { status: error instanceof CoachUnavailable ? error.status : 503, headers: { "Cache-Control":"no-store" } });
  }
}
