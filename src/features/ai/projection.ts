import { z } from "zod";

const label = z.string().trim().min(1).max(120);
export const goalSchema = z.object({
  currentRole: label, target: z.enum(["frontend", "data"]), sector: label,
  months: z.number().int().min(1).max(36), location: label,
});
export const projectionInput = z.object({
  goal: goalSchema, cv: z.object({ skills: z.array(z.object({ name: label })).max(150) }),
});
export type Goal = z.infer<typeof goalSchema>;
export type ProjectionInput = z.infer<typeof projectionInput>;

export type Skill = { name: string; url: string };
export type Course = { title: string; url: string; description: string };
export type Observation = { period: string; value: number };
export type Series = { previous: Observation; current: Observation; signal: string };
export type Market = { scope: string; url: string; vacancies: Series | null; occupied: Series | null };
export type Evidence = {
  checkedAt: string; occupation: string; occupationUrl: string; skills: Skill[];
  courses: Course[]; market: Market | null; notices: string[];
};

export const analysisSchema = z.object({
  matched: z.array(z.object({ skill: z.number().int().nonnegative(), cv: z.number().int().nonnegative() })),
  priorities: z.array(z.object({ skill: z.number().int().nonnegative(), reason: z.string().trim().min(1) })),
  feasibility: z.string().trim().min(1), exercise: z.string().trim().min(1),
  successCriterion: z.string().trim().min(1),
  courses: z.array(z.object({ course: z.number().int().nonnegative(), skills: z.array(z.number().int().nonnegative()) })),
});

export function assembleProjection(input: ProjectionInput, evidence: Evidence, raw: unknown) {
  const analysis = analysisSchema.parse(raw);
  const known = new Set<number>();
  const matched = analysis.matched.map(({ skill, cv }) => {
    if (!evidence.skills[skill] || !input.cv.skills[cv] || known.has(skill)) throw new Error("Correspondance IA invalide.");
    known.add(skill);
    return { ...evidence.skills[skill], evidence: input.cv.skills[cv].name };
  });
  const missing = new Set<number>();
  const gaps = analysis.priorities.map(({ skill, reason }) => {
    if (!evidence.skills[skill] || known.has(skill) || missing.has(skill)) throw new Error("Priorité IA invalide.");
    missing.add(skill);
    return { ...evidence.skills[skill], reason };
  });
  if (known.size + missing.size !== evidence.skills.length) throw new Error("Analyse incomplète du référentiel.");
  const seenCourses = new Set<number>();
  const training = analysis.courses.flatMap(({ course, skills }) => {
    if (!evidence.courses[course] || seenCourses.has(course) || skills.some(id => !missing.has(id))) {
      throw new Error("Référence de formation invalide.");
    }
    seenCourses.add(course);
    const covered = [...new Set(skills)].map(id => evidence.skills[id].name);
    return covered.length ? [{ title: evidence.courses[course].title, url: evidence.courses[course].url,
      skills: covered, gapShare: Math.round(100 * covered.length / missing.size) }] : [];
  }).sort((a,b) => b.gapShare - a.gapShare);
  return { goal: input.goal, checkedAt: evidence.checkedAt, occupation: evidence.occupation,
    occupationUrl: evidence.occupationUrl, feasibility: analysis.feasibility, matched, gaps,
    exercise: analysis.exercise, successCriterion: analysis.successCriterion,
    coverage: Math.round(100 * matched.length / evidence.skills.length), training, market: evidence.market,
    notices: evidence.notices };
}
export type Projection = ReturnType<typeof assembleProjection>;
