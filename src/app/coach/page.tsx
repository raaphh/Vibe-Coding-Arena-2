import Link from "next/link";
import { notFound } from "next/navigation";
import { demoProjection } from "@/server/demo-projection";
import { GoalForm } from "@/components/coach/goal-form";
import { ProjectionSummary } from "@/components/coach/projection-summary";
import { ExerciseForm } from "./exercise-form";

export const metadata = { title: "Coach prédictif" };

export default async function Coach({ searchParams }: PageProps<"/coach">) {
  const scenario = demoProjection(await searchParams);
  if (!scenario) notFound();
  const { projection: report, cv, offer, queryString } = scenario;
  return <>
    <h1 className="page-heading">Coach prédictif</h1>
    <GoalForm goal={report.goal} cvId={cv.id} />
    <h2 className="mb-2 text-2xl font-semibold">{report.goal.currentRole} → {offer.title}</h2>
    <p className="mb-5 text-muted-foreground">Simulation · {report.goal.sector} · {report.goal.location} · Marché et formations fictifs</p>
    <div className="grid gap-5 md:grid-cols-2">
      <div className="space-y-3"><ProjectionSummary report={report} />
        <Link className="text-primary underline" href={`/dashboard?${queryString}`}>Voir cette projection au tableau de bord</Link>
      </div>
      <section className="panel"><h2 className="text-xl font-semibold">Écarts par importance</h2>
        {report.gaps.length ? <ol className="mt-4 list-decimal space-y-2 pl-5">{report.gaps.map(gap =>
          <li key={gap.skill}>{gap.skill} · importance {gap.importance}/5 · {gap.hours} h estimées</li>)}</ol> : <p>Aucun écart identifié.</p>}
      </section>
      <section className="panel"><h2 className="text-xl font-semibold">Tendances du secteur</h2>
        {report.market ? <>
          <p className="my-2">{report.market.periods.join(" → ")} · données simulées</p>
          {[{ name: "Offres publiées", metric: report.market.offers }, { name: "Emplois", metric: report.market.jobs }].map(({ name, metric }) =>
            <p className="mt-3" key={name}><strong>{name}</strong> · {metric.previous} → {metric.current}<br />{metric.signal} ({metric.change} %)</p>)}
        </> : <p>Aucune observation pour ce secteur dans cette localisation.</p>}
      </section>
      <section className="panel"><h2 className="text-xl font-semibold">Formations recommandées</h2>
        {report.training.length ? <ol className="mt-4 list-decimal space-y-3 pl-5">{report.training.map(course =>
          <li key={course.title}><strong>{course.title}</strong>{course.affiliated && " · Affiliée (démo)"}<br/>
            {course.skills.join(", ")} · couvre {course.gapShare} % de l’écart pondéré</li>)}</ol> : <p>Aucune formation à recommander pour cet objectif.</p>}
      </section>
    </div>
    {report.gaps.length > 0 && <section className="panel mt-5"><h2 className="text-xl font-semibold">Travailler la priorité · {report.gaps[0].skill}</h2>
      <p className="mt-2">Exercice de démonstration · Documenter un cas pratique de {report.gaps[0].skill} pour le poste de {offer.title}, puis vérifier le résultat sur un exemple.</p>
      <ExerciseForm key={queryString} queryString={queryString} /></section>}
  </>;
}
