import "server-only";
import { compareSkills } from "@/features/matching/compare";
import { demoOffers, demoSkills } from "@/server/demo";

export type Skill = { name: string; level: string; source: string; evidence: string };

/** Compétences du profil. Pour l'instant : profil de démonstration (la table des compétences viendra ensuite). */
export function getProfileSkills(): { skills: Skill[]; isDemo: boolean } {
  return { skills: demoSkills, isDemo: true };
}

export function matchOffers(skills: Skill[]) {
  const names = skills.map((skill) => skill.name);
  return demoOffers.map((offer) => ({ ...offer, ...compareSkills(names, offer.requiredSkills) }));
}
