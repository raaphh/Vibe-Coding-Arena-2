"use server";

import { APIError } from "openai";
import { coachForOffer } from "@/server/ai/coach";
import { demoOffers, demoSkills } from "@/server/demo";

export async function generateDemoExercise(offerId: string) {
  const offer = demoOffers.find(({ id }) => id === offerId);
  if (!offer) return { status: "error" as const, message: "Offre inconnue." };
  if (!process.env.AI_GATEWAY_API_KEY?.trim()) {
    return { status: "error" as const, message: "Le coach IA est en attente de configuration. L’exercice de démonstration reste disponible." };
  }
  try {
    return await coachForOffer(demoSkills.map(({ name }) => name), offer);
  } catch (error) {
    const message = error instanceof APIError && (error.status === 402 || error.status === 429)
      ? "Le quota du coach est atteint. L’exercice de démonstration reste disponible."
      : "La génération a échoué. Réessayez dans un instant.";
    return { status: "error" as const, message };
  }
}
