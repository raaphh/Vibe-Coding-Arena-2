"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { Evidence, Projection, ProjectionInput } from "@/features/ai/projection";

type Result = { report: Projection } | { error: string; evidence?: Evidence };
const running = new Map<string, Promise<Result>>();

async function loadReport(key: string, input: ProjectionInput): Promise<Result> {
  const request = fetch("/api/coach/projection", { method:"POST", headers:{"Content-Type":"application/json"}, body: JSON.stringify(input) })
    .then(async response => {
      const body = await response.json();
      if (!response.ok) return { error: body.error || "Analyse indisponible.", evidence: body.evidence };
      try { sessionStorage.setItem(key, JSON.stringify(body)); } catch { /* Stockage navigateur facultatif. */ }
      return { report: body as Projection };
    }).catch(() => ({ error: "Impossible de joindre le coach. Réessayez." }))
    .finally(() => running.delete(key));
  running.set(key, request);
  return request;
}

export function CoachReport({ input, queryString, generate, dashboard = false }: {
  input: ProjectionInput; queryString: string; generate: boolean; dashboard?: boolean;
}) {
  const [result, setResult] = useState<Result | null>(null);
  const [attempt, retry] = useState(0);
  const key = "skilltrack:coach:sources:v1:" + queryString;
  useEffect(() => {
    let active = true;
    async function read() {
      try {
        const cached = JSON.parse(sessionStorage.getItem(key) || "null") as Projection | null;
        if (cached && Date.now() - Date.parse(cached.checkedAt) < 6*3600000) {
          if (active) setResult({ report: cached });
          return;
        }
      } catch { /* Recharger si le cache du navigateur est indisponible. */ }
      if (!generate && !attempt) return;
      const next = await (running.get(key) ?? loadReport(key,input));
      if (active) setResult(next);
    }
    void read();
    return () => { active = false; };
  }, [key, input, generate, attempt]);

  if (!result) return <p role="status">{generate || attempt ? "Consultation des sources et analyse du profil en cours…" : dashboard
    ? <Link className="underline" href={`/coach?${queryString}`}>Définir l’objectif et générer la projection</Link>
    : "Validez votre objectif pour obtenir une analyse sourcée."}</p>;
  if ("error" in result) return <div role="status"><p>{result.error}</p>
    {result.evidence && <section className="panel mt-3"><h2 className="text-xl font-semibold">Sources consultées</h2>
      <a className="underline" href={result.evidence.occupationUrl}>{result.evidence.occupation} · ESCO</a>
      <p>{result.evidence.skills.map(s => s.name).join(" · ")}</p>
      {result.evidence.market && <div className="my-3"><a className="underline" href={result.evidence.market.url}>Eurostat · {result.evidence.market.scope}</a>
        {[{label:"Postes vacants", s:result.evidence.market.vacancies},{label:"Postes occupés",s:result.evidence.market.occupied}].map(({label,s}) =>
          <p key={label}>{label} · {s ? `${s.previous.period} : ${s.previous.value} → ${s.current.period} : ${s.current.value} · ${s.signal}` : "Indisponible"}</p>)}</div>}
      {result.evidence.courses.length > 0 && <details><summary>Résultats du catalogue Microsoft Learn</summary>
        {result.evidence.courses.map(c => <p key={c.url}><a href={c.url} className="underline">{c.title}</a></p>)}</details>}
      {result.evidence.notices.map(n => <p key={n}>{n}</p>)}
    </section>}<button className="action mt-3"
    onClick={() => { setResult(null); retry(attempt+1); }}>Réessayer</button></div>;
  const r = result.report;
  return <div className="grid gap-5 md:grid-cols-2">
    <section className="panel"><h2 className="text-xl font-semibold">Faisabilité estimée à {r.goal.months} mois</h2>
      <p className="my-3">{r.feasibility}</p><p>{r.coverage} % des compétences essentielles rapprochées du CV.</p>
      <p className="my-3 text-sm">Profil de référence · <a className="underline" href={r.occupationUrl}>{r.occupation} (ESCO)</a><br />
      Sources consultées le {new Date(r.checkedAt).toLocaleDateString("fr-FR")}.</p>
      <Link className="underline" href={`${dashboard ? "/coach" : "/dashboard"}?${queryString}`}>{dashboard ? "Ouvrir le coach" : "Voir cette projection au tableau de bord"}</Link>
    </section>
    {!dashboard && <>
      <section className="panel"><h2 className="text-xl font-semibold">Écarts par priorité</h2>
        {r.gaps.length ? <ol className="list-decimal space-y-3 pl-5">{r.gaps.map(g => <li key={g.url}><a href={g.url} className="underline">{g.name}</a> · {g.reason}</li>)}</ol> : <p>Aucun écart identifié par le coach.</p>}
        {r.matched.length > 0 && <details className="mt-4"><summary>Correspondances avec le CV</summary>{r.matched.map(s=><p key={s.url}>{s.evidence} → {s.name}</p>)}</details>}
      </section>
      <section className="panel"><h2 className="text-xl font-semibold">Marché du travail</h2>
        {r.market ? <><p className="my-2">{r.market.scope}</p>{[{name:"Postes vacants",series:r.market.vacancies},{name:"Postes occupés",series:r.market.occupied}].map(m =>
          <p key={m.name} className="mb-2"><strong>{m.name}</strong> · {m.series ? `${m.series.previous.period} : ${m.series.previous.value.toLocaleString("fr-FR")} → ${m.series.current.period} : ${m.series.current.value.toLocaleString("fr-FR")} · ${m.series.signal}` : "Périodes comparables indisponibles"}</p>)}
          <a className="underline" href={r.market.url}>Consulter les observations Eurostat</a></> : <p>Données sectorielles indisponibles.</p>}
      </section>
      <section className="panel"><h2 className="text-xl font-semibold">Formations en ligne</h2>
        {r.training.length ? <ol className="list-decimal space-y-3 pl-5">{r.training.map(c=><li key={c.url}><a className="underline" href={c.url}>{c.title}</a>
          <p>{c.gapShare} % des écarts identifiés · {c.skills.join(", ")}</p></li>)}</ol> : <p>Aucune formation pertinente identifiée dans les résultats disponibles.</p>}
        <p className="mt-3 text-sm">Catalogue Microsoft Learn · liens directs, sans affiliation commerciale déclarée.</p>
      </section>
      <section className="panel"><h2 className="text-xl font-semibold">Prochaine action</h2><p>{r.exercise}</p><p className="mt-3"><strong>Critère de réussite</strong> · {r.successCriterion}</p></section>
      {r.notices.length > 0 && <p>{r.notices.join(" ")}</p>}
    </>}
  </div>;
}
