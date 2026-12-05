"use server";

import { RateLimitError } from "openai";
import { coachForOffer } from "@/server/ai/coach";
import { demoOffers, demoSkills } from "@/server/demo";

export async function generateDemoExercise(offerId: string) {
  const offer = demoOffers.find(({ id }) => id === offerId);
  if (!offer) return { status: "error" as const, message: "Offre inconnue." };
  if (!process.env.GROQ_API_KEY?.trim()) {
    return { status: "error" as const, message: "Le coach IA est en attente de configuration. L’exercice de démonstration reste disponible." };
  }
  try {
    return await coachForOffer(demoSkills.map(({ name }) => name), offer);
  } catch (error) {
    const message = error instanceof RateLimitError
      ? "Le quota du coach est atteint. Réessayez plus tard."
      : "La génération a échoué. Réessayez dans un instant.";
    return { status: "error" as const, message };
  }
}
