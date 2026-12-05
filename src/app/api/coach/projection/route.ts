import { projectionInput, projectGoal } from "@/features/ai/projection";

export async function POST(request: Request) {
  const input = projectionInput.safeParse(await request.json().catch(() => null));
  if (!input.success) return Response.json({ error: "CV ou objectif invalide.", fields: input.error.issues.map(({ path }) => path.join(".")) }, { status: 400 });
  return Response.json(projectGoal(input.data), { headers: { "Cache-Control": "no-store" } });
}
