import type { Projection } from "@/features/ai/projection";

export function ProjectionSummary({ report }: { report: Projection }) {
  return <section className="panel">
    <h2 className="text-xl font-semibold">Projection à {report.goal.months} mois</h2>
    <p className="my-3 text-2xl font-semibold">{report.feasibility}</p>
    <p>Couverture pondérée des compétences · {report.coverage} % aujourd’hui, {report.projectedCoverage} % à cet horizon.</p>
    <p className="mt-2 text-sm text-muted-foreground">Simulation à {report.hoursPerMonth} h de formation par mois, par ordre de priorité.
      Charge estimée de {report.requiredHours} h pour {report.availableHours} h disponibles. Cette estimation ne prédit pas une embauche.</p>
  </section>;
}
