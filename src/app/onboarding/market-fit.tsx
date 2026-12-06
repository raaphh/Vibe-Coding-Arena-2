"use client";

import { useState, useSyncExternalStore } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import RadarChart from "@/components/radar-chart";
import { Badge } from "@/components/ui/badge";
import { DEPARTEMENTS } from "@/features/market/departements";
import { dataEmploiUrl, escoPage, offersTrend, offersUrl } from "@/features/market/display";
import type { NormalizedSkill } from "@/features/market/esco";
import type { AxisScore, DetectedSkill, MarketFitResult, RankedJob } from "@/features/market/jobs";
import { buildAnalysisReport, downloadTextFile } from "./cv-report";
import { readProfile, readServerProfile, subscribeProfile, updateProfile, type ProfileSnapshot } from "@/features/profile/store";
import { saveDashboardAnalysis } from "@/features/profile/analysis-store";

type Analysis = { id: number; key: string; text: string; at: Date; result: MarketFitResult };
type Skill = NormalizedSkill<DetectedSkill>;

const analysisError = "L’analyse n’a pas pu aboutir. Réessayez.";
const count = new Intl.NumberFormat("fr-FR");
const ratio = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const change = new Intl.NumberFormat("fr-FR", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 0 });
const percent = (value: number) => `${value} %`;
const visibleSkills = 8;
const link = "text-primary underline-offset-2 hover:underline";

function profileKey({ text }: ProfileSnapshot) {
  return text.trim();
}

function plural(value: number, singular: string, several: string) {
  return `${count.format(value)} ${value > 1 ? several : singular}`;
}

function describeInputs(profile: ProfileSnapshot) {
  return profile.text.trim() ? "texte du CV" : "aucun CV importé";
}

function offersPerJobseeker(job: RankedJob) {
  const offers = job.market?.offres12Mois;
  const jobseekers = job.market?.demandeurs12Mois;
  return offers == null || !jobseekers ? null : ratio.format(offers / jobseekers);
}

function marketNote(result: MarketFitResult, job: RankedJob) {
  const periods = `offres et demandeurs : ${job.market?.periodeOffres ?? "dernière période"} ; difficulté de recrutement : ${job.market?.periodeTension ?? "dernière année"}`;
  if (result.source === "france-travail") return `Marché : France Travail, API Marché du travail, France entière (${periods}).`;
  if (result.source === "mixte") return `Marché : France Travail, API Marché du travail, et ${result.snapshotLabel} pour les métiers que l’API n’a pas fournis.`;
  return `Marché : ${result.snapshotLabel}, France entière (${periods}).`;
}

function NewTab() {
  return <span className="sr-only"> (nouvel onglet)</span>;
}

function SkillCard({ skill, origin }: { skill: Skill; origin: string }) {
  const fromProfile = skill.matches.some(({ cv }) => cv);
  return (
    <li className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-semibold">{skill.matches.map(({ name }) => name).join(", ")}</p>
        {fromProfile && <Badge variant="outline">{origin}</Badge>}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        {skill.esco ? (
          <>ESCO : <a href={escoPage(skill.esco.uri)} target="_blank" rel="noreferrer" className={link}>{skill.esco.label}<NewTab /></a></>
        ) : "Hors référentiel ESCO"}
      </p>
    </li>
  );
}

export default function MarketFit() {
  const profile = useSyncExternalStore(subscribeProfile, readProfile, readServerProfile);
  const [analysis, setAnalysis] = useState<Analysis | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const ready = Boolean(profile.text.trim());
  const stale = analysis !== null && analysis.key !== profileKey(profile);

  async function analyse() {
    if (pending || !ready) return;
    const snapshot = profile;
    setPending(true);
    setError("");
    try {
      const response = await fetch("/api/market-fit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: snapshot.text, repositories: [] }),
      });
      const body: MarketFitResult | { error: string } | null = await response.json().catch(() => null);
      if (!response.ok || !body || "error" in body) {
        setError(body && "error" in body ? body.error : analysisError);
        return;
      }
      const at = new Date();
      setAnalysis({ id: (analysis?.id ?? 0) + 1, key: profileKey(snapshot), text: snapshot.text, at, result: body });
      if (profileKey(readProfile()) === profileKey(snapshot)) {
        saveDashboardAnalysis(body, at);
        const names = [...new Set(body.skills.flatMap(({ matches }) => matches.map(({ name }) => name)))];
        updateProfile({ skills: names, jobTitle: body.jobs[0]?.label ?? "" });
      }
    } catch {
      setError(analysisError);
    } finally {
      setPending(false);
    }
  }

  return (
    <section id="analyse" className="panel mt-5 min-w-0" aria-labelledby="market-fit-heading">
      <h2 id="market-fit-heading" className="text-xl font-semibold">Analyse du profil</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Compétences repérées dans votre CV et reliées au référentiel européen ESCO, métiers cibles et écarts,
        puis offres en France classées par compatibilité, avec les tendances du marché.
      </p>
      {ready ? (
        <p className="mt-3 text-sm">À analyser : <strong>{describeInputs(profile)}</strong></p>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Importez votre CV pour lancer une analyse de votre profil. Aucun compte n’est nécessaire.
        </p>
      )}
      <button type="button" className="action mt-4 disabled:opacity-60" disabled={!ready || pending || profile.busy} onClick={analyse}>
        {pending ? "Analyse en cours…" : analysis ? "Relancer l’analyse" : "Analyser mon profil"}
      </button>
      {stale && !pending && (
        <p className="mt-3 text-sm text-muted-foreground">Le profil a changé depuis l’analyse. Relancez-la pour mettre les résultats à jour.</p>
      )}
      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}

      {analysis && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Link href="/dashboard" className="action inline-flex items-center gap-2">
            Voir mon tableau de bord <ArrowRight size={16} aria-hidden="true" />
          </Link>
          <button type="button" className="action"
            onClick={() => downloadTextFile(buildAnalysisReport(analysis.text, analysis.result, analysis.at), `skilltrack-analyse-${analysis.at.toISOString().slice(0, 10)}.txt`)}>
            Télécharger l’analyse complète (.txt)
          </button>
          <span className="text-xs text-muted-foreground">CV masqué, compétences, métiers, écarts, marché et données brutes.</span>
        </div>
      )}

      {analysis && (
        <AnalysisResult key={analysis.id} result={analysis.result} dimmed={stale || pending} />
      )}
    </section>
  );
}

/** Résultat d'une analyse : compétences, métiers cibles, écarts et offres. */
export function AnalysisResult({ result, dimmed = false }: {
  result: MarketFitResult;
  dimmed?: boolean;
}) {
  const [selected, setSelected] = useState<string | null>(result.jobs[0]?.code ?? null);
  const [departement, setDepartement] = useState("");
  const [showAllSkills, setShowAllSkills] = useState(false);
    const best = result.jobs[0];
  const job = result.jobs.find(({ code }) => code === selected) ?? best;
  const gaps = job
    ? job.axes
      .filter(({ score, expected }) => score < expected)
      .sort((a, b) => b.expected - b.score - (a.expected - a.score) || b.expected - a.expected)
      .slice(0, 3)
    : [];
  const skills = result.skills;
  const shownSkills = showAllSkills ? skills : skills.slice(0, visibleSkills);
  const escoCount = skills.filter(({ esco }) => esco).length;
  const place = DEPARTEMENTS.find(([code]) => code === departement);

  function axisDetails(axis: AxisScore | undefined) {
    if (!axis?.found.length) return "Rien de repéré dans le profil";
    return `Repéré dans le CV : ${axis.found.join(", ")}`;
  }

  return (
    <div className={`mt-6 grid grid-cols-1 gap-8 transition-opacity ${dimmed ? "opacity-60" : ""}`}>
      <section aria-labelledby="skills-heading">
        <h3 id="skills-heading" className="font-semibold">Compétences normalisées</h3>
        {skills.length ? (
          <>
            <p className="mt-1 text-sm text-muted-foreground">
              {plural(skills.length, "compétence repérée", "compétences repérées")}, dont {count.format(escoCount)} reliée{escoCount > 1 ? "s" : ""} au référentiel ESCO.
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {shownSkills.map((skill) => (
                <SkillCard key={skill.esco?.uri ?? skill.matches[0]?.name} skill={skill} origin="CV" />
              ))}
            </ul>
            {skills.length > visibleSkills && (
              <button type="button" className="mt-2 text-sm font-semibold underline" aria-expanded={showAllSkills}
                onClick={() => setShowAllSkills(!showAllSkills)}>
                {showAllSkills ? "Afficher moins de compétences" : `Afficher les ${skills.length - visibleSkills} autres compétences`}
              </button>
            )}
          </>
        ) : (
          <p className="mt-1 text-sm" role="status">Aucune compétence du numérique n’a été repérée dans ce profil.</p>
        )}
      </section>

      {skills.length > 0 && !best && (
        <p className="text-sm" role="status">Le profil ne couvre pas encore assez de compétences d’un métier du catalogue pour en proposer un.</p>
      )}

      {best && job && (
        <section aria-labelledby="jobs-heading" className="grid grid-cols-1 gap-4">
          <div>
            <h3 id="jobs-heading" className="font-semibold">Métiers cibles</h3>
            <p className="mt-1 text-sm" role="status">
              Métier le plus porteur pour ce profil : <strong>{best.label}</strong>
              {" "}<span className="text-muted-foreground">(ROME {best.code})</span>, compatibilité {best.score}/100.
            </p>
          </div>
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
          <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
            <RadarChart
              title={`Votre profil face au métier « ${job.label} »`}
              axes={job.axes.map(({ id, label }) => ({ id, label }))}
              series={[
                { id: "attendu", label: "Attendu pour le métier", values: job.axes.map(({ expected }) => expected), variant: "reference" },
                { id: "profil", label: "Votre profil", values: job.axes.map(({ score }) => score), variant: "data" },
              ]}
              details={(index) => axisDetails(job.axes[index])}
            />
            <div className="grid min-w-0 gap-4">
              <div>
                <h4 className="text-sm font-semibold">Écarts à combler</h4>
                {gaps.length ? (
                  <ul className="mt-2 grid gap-2 text-sm">
                    {gaps.map((axis) => (
                      <li key={axis.id}>
                        <strong>{axis.label}</strong> : {percent(axis.score)} pour {percent(axis.expected)} attendus.
                        {axis.missing.length > 0 && (
                          <span className="block text-muted-foreground">Pistes : {axis.missing.slice(0, 3).join(", ")}</span>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-1 text-sm">Le profil couvre tous les attendus de ce métier.</p>
                )}
              </div>
              <details className="text-sm">
                <summary className="cursor-pointer font-semibold">Voir les valeurs du diagramme</summary>
                <div className="mt-2 overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead className="text-xs text-muted-foreground">
                      <tr>
                        <th scope="col" className="py-1 pr-3 font-medium">Compétence</th>
                        <th scope="col" className="py-1 pr-3 text-right font-medium">Profil</th>
                        <th scope="col" className="py-1 pr-3 text-right font-medium">Attendu</th>
                        <th scope="col" className="py-1 font-medium">Repéré</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border">
                      {job.axes.map((axis) => (
                        <tr key={axis.id}>
                          <th scope="row" className="py-1.5 pr-3 font-normal">{axis.label}</th>
                          <td className="py-1.5 pr-3 text-right tabular-nums">{percent(axis.score)}</td>
                          <td className="py-1.5 pr-3 text-right tabular-nums">{percent(axis.expected)}</td>
                          <td className="py-1.5 text-muted-foreground">
                            {axis.found.join(", ") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          </div>
        </section>
      )}

      {best && (
        <section aria-labelledby="offers-heading">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 id="offers-heading" className="font-semibold">Offres en France, classées par compatibilité</h3>
              <p className="mt-1 text-sm text-muted-foreground">Compatibilité : adéquation du profil, pondérée par le marché du métier.</p>
            </div>
            <label className="grid gap-1 text-sm">
              <span className="font-semibold">Lieu des offres</span>
              <select value={departement} onChange={(event) => setDepartement(event.currentTarget.value)}
                className="rounded-lg border border-input bg-card p-2 text-sm">
                <option value="">France entière</option>
                {DEPARTEMENTS.map(([code, name]) => <option key={code} value={code}>{code} – {name}</option>)}
              </select>
            </label>
          </div>
          {/* « relative » garde les textes masqués des liens dans la zone qui défile, sans élargir la page. */}
          <div className="relative mt-3 overflow-x-auto">
            <table className="w-full min-w-[48rem] text-left text-sm">
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 pr-3 font-medium">Métier</th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">Compatibilité</th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">Adéquation</th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">Offres sur 12 mois</th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">Évolution sur un an</th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">Offres par demandeur</th>
                  <th scope="col" className="py-1 pr-3 font-medium">Difficulté de recrutement</th>
                  <th scope="col" className="py-1 font-medium">Offres en cours</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {result.jobs.map((item, index) => {
                  const trend = offersTrend(item.market);
                  return (
                    <tr key={item.code} className={item.code === job?.code ? "bg-secondary/60" : undefined}>
                      <th scope="row" className="py-2 pr-3 font-normal">
                        <span className="font-semibold">{item.short}</span>
                        {index === 0 && <Badge className="ml-2 align-middle">Recommandé</Badge>}
                        <a href={dataEmploiUrl(item.code)} target="_blank" rel="noreferrer"
                          className="block text-xs text-muted-foreground underline-offset-2 hover:underline">
                          ROME {item.code} · chiffres Data Emploi<NewTab />
                        </a>
                      </th>
                      <td className="py-2 pr-3 text-right font-semibold tabular-nums">{item.score}/100</td>
                      <td className="py-2 pr-3 text-right tabular-nums">{percent(item.fit)}</td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {item.market?.offres12Mois == null ? "—" : count.format(item.market.offres12Mois)}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">
                        {trend === null ? "—" : change.format(trend)}
                        {trend !== null && item.market?.offres12MoisPrecedent != null && (
                          <span className="block text-xs text-muted-foreground">contre {count.format(item.market.offres12MoisPrecedent)}</span>
                        )}
                      </td>
                      <td className="py-2 pr-3 text-right tabular-nums">{offersPerJobseeker(item) ?? "—"}</td>
                      <td className="py-2 pr-3">{item.tensionLabel ?? "—"}</td>
                      <td className="py-2">
                        <a href={offersUrl(item.code, place?.[0])} target="_blank" rel="noreferrer" className={`whitespace-nowrap font-semibold ${link}`}>
                          Voir les offres<span className="sr-only"> {item.short} {place ? `dans le département ${place[1]}` : "en France"} sur francetravail.fr</span><NewTab />
                        </a>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      )}

      <div className="grid gap-1 text-xs text-muted-foreground">
        {best && <p>{marketNote(result, best)}</p>}
        {best?.market?.periodeOffresPrecedente && (
          <p>
            Tendance : offres diffusées sur 12 mois au {best.market.periodeOffres}, comparées au {best.market.periodeOffresPrecedente}.
            « Voir les offres » ouvre la recherche francetravail.fr sur le code ROME du métier.
          </p>
        )}
        <p>
          Compétences : mots-clés repérés dans le CV, rattachés au référentiel européen ESCO. Adéquation : part des compétences clés du métier couvertes.
        </p>
        <p>Seuls des codes métier ROME sont envoyés à France Travail, jamais le texte du profil.</p>
      </div>
    </div>
  );
}
