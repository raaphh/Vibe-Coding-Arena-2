"use client";

import { useActionState } from "react";
import { generateDemoExercise } from "./actions";

export function ExerciseForm({ queryString }: { queryString: string }) {
  const [result, submit, pending] = useActionState(
    () => generateDemoExercise(queryString), null,
  );
  return (
    <form action={submit} className="mt-5 space-y-3">
      <button className="action disabled:opacity-60" disabled={pending}>
        {pending ? "Génération en cours…" : "Générer un exercice avec le coach IA"}
      </button>
      <div aria-live="polite">
        {result?.status === "recommended" && <>
          <p className="mb-3">{result.interpretation}</p>
          <h3 className="font-semibold">{result.skill}</h3>
          <p>{result.exercise}</p>
          <p className="mt-2"><strong>Critère de réussite</strong> · {result.successCriterion}</p>
        </>}
        {result?.status === "no_gap" && <p>Toutes les compétences demandées sont couvertes.</p>}
        {result?.status === "error" && <p>{result.message}</p>}
      </div>
    </form>
  );
}
