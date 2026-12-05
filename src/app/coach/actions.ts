"use server";

import { APIError } from "openai";
import { coachForOffer } from "@/server/ai/coach";
import { demoProjection } from "@/server/demo-projection";

export async function generateDemoExercise(queryString: string) {
  const scenario = typeof queryString === "string" && queryString.length <= 4000
    ? demoProjection(Object.fromEntries(new URLSearchParams(queryString))) : null;
  if (!scenario) return { status: "error" as const, message: "Objectif invalide." };
  if (!scenario.projection.gaps.length) return { status: "no_gap" as const };
  if (!process.env.AI_GATEWAY_API_KEY?.trim()) {
    return { status: "error" as const, message: "Le coach IA est en attente de configuration. L’exercice de démonstration reste disponible." };
  }
  try {
    return await coachForOffer(scenario.projection, scenario.offer.title);
  } catch (error) {
    const message = error instanceof APIError && (error.status === 402 || error.status === 429)
      ? "Le quota du coach est atteint. L’exercice de démonstration reste disponible."
      : "La génération a échoué. Réessayez dans un instant.";
    return { status: "error" as const, message };
  }
}
