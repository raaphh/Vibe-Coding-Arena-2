import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge } from "@/components/ui/badge";
import { demoProjection } from "@/server/demo-projection";
import { ProjectionSummary } from "@/components/coach/projection-summary";

export const metadata = { title: "Tableau de bord" };

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const scenario = demoProjection(await searchParams);
  if (!scenario) notFound();
  const { projection, cv, offer: target, queryString } = scenario;

  return (
    <>
      <h1 className="page-heading">Tableau de bord</h1>
      <div className="grid gap-5 md:grid-cols-2">
        <section className="panel">
          <Badge>Poste cible</Badge>
          <h2 className="mt-4 text-2xl font-semibold">{target.title}</h2>
          <p className="my-4 text-5xl font-semibold">{Math.round(100 * projection.matched.length / target.requiredSkills.length)} %</p>
          <p>{projection.matched.length} compétences couvertes sur {target.requiredSkills.length}.</p>
          <p className="mt-2 mb-6 text-muted-foreground">À travailler · {projection.gaps.map(gap => gap.skill).join(", ") || "Aucun écart identifié"}</p>
          <Link className="action" href={`/coach?${queryString}`}>Consulter le coach</Link>
        </section>
        <section className="panel">
          <h2 className="text-2xl font-semibold">Preuves de compétences</h2>
          <ul className="mt-4 divide-y divide-border">{cv.skills.map((skill) => (
            <li className="py-3" key={skill.name}>
              <strong>{skill.name}</strong> · {skill.level}
              <p className="text-sm text-muted-foreground">{skill.source} · {skill.evidence}</p>
            </li>
          ))}</ul>
        </section>
        <ProjectionSummary report={projection} />
      </div>
    </>
  );
}
