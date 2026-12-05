"use client";

import { useState } from "react";
import RadarChart from "@/components/radar-chart";
import { Badge } from "@/components/ui/badge";
import type { MarketFitResult, RankedJob } from "@/features/market/jobs";

const analysisError = "L’analyse n’a pas pu aboutir. Réessayez.";
const count = new Intl.NumberFormat("fr-FR");
const ratio = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const change = new Intl.NumberFormat("fr-FR", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 0 });
const percent = (value: number) => `${value} %`;

function offersPerJobseeker(job: RankedJob) {
  const offers = job.market?.offres12Mois;
  const jobseekers = job.market?.demandeurs12Mois;
  return offers == null || !jobseekers ? null : ratio.format(offers / jobseekers);
}

function yearlyChange(job: RankedJob) {
  const offers = job.market?.offres12Mois;
  const previous = job.market?.offres12MoisPrecedent;
  return offers == null || !previous ? null : `${change.format((offers - previous) / previous)} sur un an`;
}

function sourceNote(result: MarketFitResult, job: RankedJob) {
  const periods = `offres et demandeurs : ${job.market?.periodeOffres ?? "dernière période"} ; difficulté de recrutement : ${job.market?.periodeTension ?? "dernière année"}`;
  if (result.source === "france-travail") return `Source : France Travail, API Marché du travail, France entière (${periods}).`;
  if (result.source === "mixte") return `Sources : France Travail, API Marché du travail, et ${result.snapshotLabel} pour les métiers que l’API n’a pas fournis.`;
  return `Source : ${result.snapshotLabel}, France entière (${periods}). Ajoutez des identifiants France Travail pour interroger l’API Marché du travail en direct.`;
}

export default function MarketFit({ text, disabled = false }: { text: string; disabled?: boolean }) {
  const [result, setResult] = useState<MarketFitResult | null>(null);
  const [analysedText, setAnalysedText] = useState("");
  const [selected, setSelected] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const stale = result !== null && analysedText !== text;

  async function analyse() {
    if (pending || !text.trim()) return;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/market-fit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text }),
      });
      const body: MarketFitResult | { error: string } | null = await response.json().catch(() => null);
      if (!response.ok || !body || "error" in body) {
        setError(body && "error" in body ? body.error : analysisError);
        return;
      }
      setResult(body);
      setAnalysedText(text);
      setSelected(body.jobs[0]?.code ?? null);
    } catch {
      setError(analysisError);
    } finally {
      setPending(false);
    }
  }

  const best = result?.jobs[0];
  const job = result?.jobs.find(({ code }) => code === selected) ?? best;
  const gaps = job
    ? job.axes
      .filter(({ score, expected }) => score < expected)
      .sort((a, b) => b.expected - b.score - (a.expected - a.score) || b.expected - a.expected)
      .slice(0, 3)
    : [];

  return (
    <section className="mt-5 grid grid-cols-1 gap-3 border-t border-border pt-5" aria-labelledby="market-fit-heading">
      <div>
        <h3 id="market-fit-heading" className="font-semibold">Positionnement sur le marché</h3>
        <p className="mt-1 text-sm text-muted-foreground">
          Comparez le texte du CV aux compétences clés de 9 métiers du numérique, classés selon le marché de l’emploi en France.
        </p>
      </div>
      <button type="button" className="action justify-self-start disabled:opacity-60"
        disabled={disabled || pending || !text.trim()} onClick={analyse}>
        {pending ? "Analyse en cours…" : result ? "Relancer l’analyse" : "Comparer mon CV au marché"}
      </button>
      {stale && !pending && (
        <p className="text-sm text-muted-foreground">Le texte a changé depuis l’analyse. Relancez-la pour mettre le diagramme à jour.</p>
      )}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {result && !result.jobs.length && (
        <p className="text-sm" role="status">Le texte ne cite pas assez de compétences du numérique pour proposer un métier.</p>
      )}
      {result && best && job && (
        <div className={`grid grid-cols-1 gap-4 transition-opacity ${stale || pending ? "opacity-60" : ""}`}>
          <p className="text-sm" role="status">
            Métier le plus porteur pour ce CV : <strong>{best.label}</strong>
            {" "}<span className="text-muted-foreground">(ROME {best.code})</span>, score {best.score}/100.
          </p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Métier affiché dans le diagramme">
            {result.jobs.map((item) => (
              <button key={item.code} type="button" aria-pressed={item.code === job.code} onClick={() => setSelected(item.code)}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold ${
                  item.code === job.code ? "border-primary bg-primary text-primary-foreground" : "border-border text-muted-foreground hover:border-primary hover:text-foreground"
                }`}>
                {item.short} · {percent(item.fit)}
              </button>
            ))}
          </div>
          <RadarChart
            title={`Votre CV face au métier « ${job.label} »`}
            axes={job.axes.map(({ id, label }) => ({ id, label }))}
            series={[
              { id: "attendu", label: "Attendu pour le métier", values: job.axes.map(({ expected }) => expected), variant: "reference" },
              { id: "cv", label: "Votre CV", values: job.axes.map(({ score }) => score), variant: "data" },
            ]}
            details={(index) => {
              const found = job.axes[index]?.found ?? [];
              return found.length ? `Repéré : ${found.join(", ")}` : "Rien de repéré dans le CV";
            }}
          />
          {gaps.length > 0 && (
            <div>
              <h4 className="text-sm font-semibold">À renforcer en priorité</h4>
              <ul className="mt-1 grid gap-1 text-sm">
                {gaps.map((axis) => (
                  <li key={axis.id}>{axis.label} : {percent(axis.score)} pour {percent(axis.expected)} attendus</li>
                ))}
              </ul>
            </div>
          )}
          <details className="text-sm">
            <summary className="cursor-pointer font-semibold">Voir les valeurs du diagramme</summary>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-1 pr-3 font-medium">Compétence</th>
                    <th scope="col" className="py-1 pr-3 text-right font-medium">Votre CV</th>
                    <th scope="col" className="py-1 pr-3 text-right font-medium">Attendu</th>
                    <th scope="col" className="py-1 font-medium">Repéré dans le CV</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {job.axes.map((axis) => (
                    <tr key={axis.id}>
                      <th scope="row" className="py-1.5 pr-3 font-normal">{axis.label}</th>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{percent(axis.score)}</td>
                      <td className="py-1.5 pr-3 text-right tabular-nums">{percent(axis.expected)}</td>
                      <td className="py-1.5 text-muted-foreground">{axis.found.join(", ") || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <div>
            <h4 className="text-sm font-semibold">Le marché de ces métiers en France</h4>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full min-w-[28rem] text-left text-sm">
                <thead className="text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="py-1 pr-3 font-medium">Métier</th>
                    <th scope="col" className="py-1 pr-3 text-right font-medium">Adéquation</th>
                    <th scope="col" className="py-1 pr-3 text-right font-medium">Offres sur 12 mois</th>
                    <th scope="col" className="py-1 pr-3 text-right font-medium">Offres par demandeur</th>
                    <th scope="col" className="py-1 pr-3 font-medium">Difficulté de recrutement</th>
                    <th scope="col" className="py-1 text-right font-medium">Score</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {result.jobs.map((item, index) => {
                    const evolution = yearlyChange(item);
                    return (
                      <tr key={item.code} className={item.code === job.code ? "bg-secondary/60" : undefined}>
                        <th scope="row" className="py-2 pr-3 font-normal">
                          <span className="font-semibold">{item.short}</span>
                          {" "}<span className="text-xs text-muted-foreground">{item.code}</span>
                          {index === 0 && <Badge className="ml-2 align-middle">Recommandé</Badge>}
                        </th>
                        <td className="py-2 pr-3 text-right tabular-nums">{percent(item.fit)}</td>
                        <td className="py-2 pr-3 text-right tabular-nums">
                          {item.market?.offres12Mois == null ? "—" : count.format(item.market.offres12Mois)}
                          {evolution && <span className="block text-xs text-muted-foreground">{evolution}</span>}
                        </td>
                        <td className="py-2 pr-3 text-right tabular-nums">{offersPerJobseeker(item) ?? "—"}</td>
                        <td className="py-2 pr-3">{item.tensionLabel ?? "—"}</td>
                        <td className="py-2 text-right font-semibold tabular-nums">{item.score}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
          <div className="grid gap-1 text-xs text-muted-foreground">
            <p>{sourceNote(result, best)}</p>
            <p>
              Adéquation : part des compétences clés du métier repérées dans le texte. Score : adéquation pondérée par le marché
              (volume d’offres, offres par demandeur d’emploi inscrit sur 12 mois, difficulté de recrutement).
              Seuls des codes métier ROME sont envoyés à France Travail, jamais le texte du CV.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
