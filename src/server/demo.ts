import "server-only";
import market from "@/data/demo/market.json";
import profile from "@/data/demo/profile.json";
import { compareSkills } from "@/features/matching/compare";

export const demoOffers = market;
export const demoSkills = profile.skills;

export function getDemoMatches() {
  const skills = demoSkills.map((skill) => skill.name);
  return demoOffers.map((offer) => ({
    ...offer,
    ...compareSkills(skills, offer.requiredSkills),
  }));
}
