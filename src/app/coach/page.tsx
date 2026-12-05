import { getDemoMatches } from "@/server/demo";
import { ExerciseForm } from "./exercise-form";

export const metadata = { title: "Coach" };

export default function Coach() {
  return (
    <>
      <h1 className="page-heading">Coach</h1>
      <p className="mb-6 text-muted-foreground">Exercices de démonstration associés aux compétences à travailler.</p>
      <div className="grid gap-5 md:grid-cols-2">{getDemoMatches().map((offer) => (
        <section className="panel" key={offer.id} id={offer.id}>
          <h2 className="text-2xl font-semibold">{offer.title}</h2>
          <p className="my-3 text-sm font-semibold text-primary">{offer.missing.join(" · ")}</p>
          <p>{offer.practice}</p>
          <ExerciseForm offerId={offer.id} />
        </section>
      ))}</div>
    </>
  );
}
