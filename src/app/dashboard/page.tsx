import { notFound } from "next/navigation";
import { demoProjection } from "@/server/demo-projection";
import { CoachReport } from "@/components/coach/report";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const scenario = demoProjection(await searchParams);
  if (!scenario) notFound();
  const { goal, cv, offer, queryString } = scenario;
  return <>
    <h1 className="page-heading">Tableau de bord</h1>
    <h2 className="mb-4 text-2xl">{goal.currentRole} → {offer.title}</h2>
    <CoachReport key={queryString} queryString={queryString} generate={false} dashboard input={{ goal, cv }} />
    <section className="panel mt-5"><h2 className="text-xl font-semibold">Preuves du profil de démonstration</h2>
      <ul className="divide-y divide-border">{cv.skills.map(skill=><li className="py-3" key={skill.name}><strong>{skill.name}</strong> · {skill.level}<p>{skill.source} · {skill.evidence}</p></li>)}</ul>
    </section>
  </>;
}
