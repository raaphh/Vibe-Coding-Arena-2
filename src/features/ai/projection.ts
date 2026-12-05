import { z } from "zod";
import catalog from "../../data/demo/coach-catalog.json" with { type: "json" };

const label = z.string().trim().min(1).max(120);

export const goalSchema = z.object({
  currentRole: label,
  target: z.enum(["frontend", "data"]),
  sector: label,
  months: z.number().int().min(1).max(36),
  location: label,
});

export const projectionInput = z.object({
  goal: goalSchema,
  cv: z.object({ skills: z.array(z.object({ name: label })).max(150) }),
});

export type Goal = z.infer<typeof goalSchema>;

function trend([previous, current]: number[]) {
  const change = Math.round(1000 * (current - previous) / previous) / 10;
  const signal = change > 2 ? "En croissance" : change < -2 ? "En repli" : "Stable";
  return { previous, current, change, signal };
}

export function projectGoal({ goal, cv }: z.infer<typeof projectionInput>) {
  const normalize = (value: string) => value.trim().toLocaleLowerCase("fr");
  const known = new Set(cv.skills.map(({ name }) => normalize(name)));
  const requirements = catalog.requirements[goal.target];
  const gaps = requirements.filter(({ skill }) => !known.has(normalize(skill)))
    .sort((a, b) => b.importance - a.importance);
  const matched = requirements.filter(({ skill }) => known.has(normalize(skill))).map(({ skill }) => skill);
  const missingWeight = gaps.reduce((sum, gap) => sum + gap.importance, 0);
  const totalWeight = requirements.reduce((sum, item) => sum + item.importance, 0);
  const requiredHours = gaps.reduce((sum, gap) => sum + gap.hours, 0);
  const hoursPerMonth = 12;
  const availableHours = goal.months * hoursPerMonth;
  let remainingHours = availableHours;
  let projectedWeight = totalWeight - missingWeight;
  for (const gap of gaps) {
    if (remainingHours < gap.hours) break;
    remainingHours -= gap.hours;
    projectedWeight += gap.importance;
  }
  const feasibility = !gaps.length ? "Compétences déjà couvertes"
    : requiredHours <= availableHours ? "Accessible à cet horizon" : "Horizon ambitieux";
  const market = catalog.trends.find((row) =>
    normalize(row.sector) === normalize(goal.sector) && normalize(row.location) === normalize(goal.location));
  const training = catalog.courses.map((course) => {
    const covered = gaps.filter(({ skill }) => course.skills.includes(skill));
    const weight = covered.reduce((sum, gap) => sum + gap.importance, 0);
    return { title: course.title, affiliated: course.affiliated, skills: covered.map(({ skill }) => skill),
      gapShare: missingWeight ? Math.round(100 * weight / missingWeight) : 0 };
  }).filter((course) => course.gapShare > 0).sort((a, b) => b.gapShare - a.gapShare);
  return { source: "demo", goal, matched, gaps, training, hoursPerMonth, availableHours, requiredHours, feasibility,
    coverage: Math.round(100 * (totalWeight - missingWeight) / totalWeight),
    projectedCoverage: Math.round(100 * projectedWeight / totalWeight),
    market: market ? { periods: ["T2 2026", "T3 2026"], offers: trend(market.offers), jobs: trend(market.jobs) } : null,
  };
}

export type Projection = ReturnType<typeof projectGoal>;
