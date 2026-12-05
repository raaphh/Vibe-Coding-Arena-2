import "server-only";
import { z } from "zod";
import type { Course, Evidence, Goal, Market, Observation, Series } from "@/features/ai/projection";

const occupations = {
  frontend: { id: "c40a2919-48a9-40ea-b506-1f34f693496d", search: "développement web front-end" },
  data: { id: "d3edb8f8-3a06-47a0-8fb9-9b212c006aa2", search: "analyste de données" },
};
const normalize = (s: string) => s.trim().normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

async function publicJson(url: URL) {
  const response = await fetch(url, { signal: AbortSignal.timeout(12000), next: { revalidate: 21600 } });
  if (!response.ok) throw new Error("Source publique indisponible.");
  return response.json();
}

async function occupation(goal: Goal) {
  const uri = "http://data.europa.eu/esco/occupation/" + occupations[goal.target].id;
  const url = new URL("https://ec.europa.eu/esco/api/resource/occupation");
  url.search = new URLSearchParams({ uri, language: "fr" }).toString();
  const result = z.object({ title: z.string(), _links: z.object({ hasEssentialSkill: z.array(
    z.object({ title: z.string(), uri: z.string().regex(/^http:\/\/data\.europa\.eu\/esco\/skill\//) })
  ).nonempty() }) }).parse(await publicJson(url));
  return { occupation: result.title, occupationUrl: uri.replace("http:", "https:"),
    skills: result._links.hasEssentialSkill.map(s => ({ name: s.title, url: s.uri.replace("http:", "https:") })) };
}

async function learnCourses(goal: Goal): Promise<Course[]> {
  const url = new URL("https://learn.microsoft.com/api/search");
  url.search = new URLSearchParams({ search: occupations[goal.target].search, locale: "fr-fr",
    "$top": "30", "$filter": "category eq 'Training'" }).toString();
  const { results } = z.object({ results: z.array(z.object({
    title: z.string(), description: z.string(), url: z.string(),
  })) }).parse(await publicJson(url));
  const courses = new Map<string, Course>();
  for (const item of results) {
    const link = new URL(item.url);
    if (link.origin !== "https://learn.microsoft.com" || !/^\/fr-fr\/training\/(modules|paths)\/[^/]+\/?$/.test(link.pathname)) continue;
    courses.set(link.origin + link.pathname, { ...item, url: link.origin + link.pathname, description: item.description.slice(0,800) });
  }
  return [...courses.values()].slice(0,12);
}

const jsonStat = z.object({
  id: z.array(z.string()), size: z.array(z.number().int().positive()),
  dimension: z.record(z.string(), z.object({ category: z.object({ index: z.record(z.string(), z.number().int()) }) })),
  value: z.record(z.string(), z.number()),
});
function series(data: z.infer<typeof jsonStat>, indicator: string): Series | null {
  const observations: Observation[] = [];
  for (const [period, time] of Object.entries(data.dimension.time.category.index).sort()) {
    let index = 0;
    for (const [i, id] of data.id.entries()) {
      const coordinate = id === "time" ? time : id === "indic_em" ? data.dimension[id].category.index[indicator] : 0;
      if (coordinate === undefined || (id !== "time" && id !== "indic_em" && data.size[i] !== 1)) return null;
      index = index * data.size[i] + coordinate;
    }
    if (Number.isFinite(data.value[index])) observations.push({ period, value: data.value[index] });
  }
  const current = observations.at(-1);
  // Même trimestre un an auparavant : les séries sélectionnées sont non désaisonnalisées.
  const previous = current && observations.find(o => o.period === (Number(current.period.slice(0,4))-1) + current.period.slice(4));
  if (!current || !previous) return null;
  return { previous, current, signal: current.value > previous.value ? "En croissance" : current.value < previous.value ? "En repli" : "Stable" };
}

async function market(goal: Goal): Promise<Market | null> {
  const locations: Record<string,string> = { bruxelles:"BE", brussels:"BE", belgique:"BE", lille:"FR", france:"FR", paris:"FR" };
  const geo = locations[normalize(goal.location)];
  if (!geo || !["numerique","informatique","information et communication"].includes(normalize(goal.sector))) return null;
  const url = new URL("https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/jvs_q_nace2");
  url.search = new URLSearchParams({ geo, nace_r2:"J", sizeclas:"TOTAL", s_adj:"NSA", lastTimePeriod:"12" }).toString();
  const data = jsonStat.parse(await publicJson(url));
  return { scope: (geo === "BE" ? "Belgique" : "France") + " · Information et communication (NACE J), niveau national",
    url: url.href, vacancies: series(data,"JOBVAC"), occupied: series(data,"JOBOCC") };
}

export async function collectEvidence(goal: Goal): Promise<Evidence> {
  const [role, courses, stats] = await Promise.allSettled([occupation(goal), learnCourses(goal), market(goal)]);
  if (role.status !== "fulfilled") throw new Error("La fiche métier ESCO est indisponible.");
  const notices: string[] = [];
  if (courses.status !== "fulfilled" || !courses.value.length) notices.push("Aucune formation Microsoft Learn exploitable pour cette recherche.");
  if (stats.status !== "fulfilled" || !stats.value) notices.push("Série sectorielle indisponible pour cette localisation et ce secteur.");
  return { ...role.value, checkedAt: new Date().toISOString(), notices,
    courses: courses.status === "fulfilled" ? courses.value : [], market: stats.status === "fulfilled" ? stats.value : null };
}
