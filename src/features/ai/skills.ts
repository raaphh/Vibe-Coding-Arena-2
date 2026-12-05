import { z } from "zod";

export const documentSchema = z.object({
  source: z.enum(["CV", "GitHub"]),
  text: z.string().trim().min(1).max(40_000),
});

export const extractionSchema = z.object({
  skills: z.array(z.object({
    name: z.string(),
    evidence: z.string(),
    level: z.enum(["Débutant", "Intermédiaire", "Avancé", "Indéterminé"]),
  })),
});

export function groundSkills(
  document: z.infer<typeof documentSchema>,
  extraction: z.infer<typeof extractionSchema>,
) {
  const seen = new Set<string>();
  const skills = [];
  for (const candidate of extraction.skills) {
    const name = candidate.name.trim();
    const evidence = candidate.evidence.trim();
    const key = name.toLowerCase();
    if (!name || !evidence || !document.text.includes(evidence)) continue;
    if (seen.has(key)) continue;
    seen.add(key);
    skills.push({ name, source: document.source, evidence, level: candidate.level });
  }
  return skills;
}
