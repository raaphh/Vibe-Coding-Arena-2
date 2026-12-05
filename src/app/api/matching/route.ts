import { compareSkills } from "@/features/matching/compare";
import { matchRequestSchema } from "@/features/matching/schema";
import { demoOffers } from "@/server/demo";

export async function POST(request: Request) {
  const input = matchRequestSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) {
    return Response.json({ error: "Indiquez un identifiant d’offre et une liste de compétences." }, { status: 400 });
  }

  const offer = demoOffers.find(({ id }) => id === input.data.offerId);
  if (!offer) {
    return Response.json({ error: "Offre inconnue." }, { status: 404 });
  }

  const result = compareSkills(input.data.skills, offer.requiredSkills);
  return Response.json({ source: "demo", offerId: offer.id, ...result });
}
