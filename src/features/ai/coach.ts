import { z } from "zod";
import type { compareSkills } from "@/features/matching/compare";

type Match = Pick<ReturnType<typeof compareSkills>, "matched" | "missing">;
type ExerciseContext = { role: string; skill: string; matched: string[] };

export const exerciseSchema = z.object({
  exercise: z.string().trim().min(1),
  successCriterion: z.string().trim().min(1),
  interpretation: z.string().trim().min(1).optional(),
});

export async function recommendExercise(
  role: string,
  match: Match,
  generate: (context: ExerciseContext) => Promise<z.infer<typeof exerciseSchema>>,
) {
  const [skill] = match.missing;
  if (!skill) return { status: "no_gap" as const };

  const exercise = exerciseSchema.parse(await generate({ role, skill, matched: match.matched }));
  return { status: "recommended" as const, skill, ...exercise };
}
