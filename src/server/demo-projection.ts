import "server-only";
import cvs from "@/data/demo/cvs.json";
import { demoSkills, demoOffers } from "@/server/demo";
import { goalSchema, projectGoal } from "@/features/ai/projection";

export const demoCvs = [{ id: "profil", label: "Développeur junior", skills: demoSkills }, ...cvs];
export type GoalQuery = Record<string, string | string[] | undefined>;

export function demoProjection(query: GoalQuery) {
  const cv = demoCvs.find(({ id }) => id === (query.cv ?? "profil"));
  if (!cv) return null;
  const parsed = goalSchema.safeParse({
    currentRole: query.currentRole ?? cv.label,
    target: query.offre ?? "frontend",
    sector: query.sector ?? "Numérique",
    months: query.months === undefined ? 6 : typeof query.months === "string" ? Number(query.months) : NaN,
    location: query.location ?? "Bruxelles",
  });
  if (!parsed.success) return null;
  const goal = parsed.data;
  const params = new URLSearchParams({ cv: cv.id, currentRole: goal.currentRole, offre: goal.target,
    sector: goal.sector, months: String(goal.months), location: goal.location });
  const offer = demoOffers.find(({ id }) => id === goal.target)!;
  return { cv, offer, projection: projectGoal({ goal, cv }), queryString: params.toString() };
}
