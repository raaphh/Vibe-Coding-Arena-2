"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { Badge } from "@/components/ui/badge";
import type { ResearchResult, SkillRow, Training } from "@/features/agent/calcul";
import { readProfile, readServerProfile, subscribeProfile } from "@/features/profile/store";

type SkillInput = { name: string; years: string };
type Advice = { status: "loading" } | { status: "ready"; trainings: Training[] } | { status: "off"; reason: string };

const pct = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });

function Bar({ value, tone = "bg-primary" }: { value: number; tone?: string }) {
  return (
    <div className="h-1.5 overflow-hidden rounded-full bg-secondary" aria-hidden="true">
      <div className={`h-full rounded-full ${tone}`} style={{ width: `${Math.min(100, Math.max(0, value))}%` }} />
    </div>
  );
}

export default function AgentGap() {
  const profile = useSyncExternalStore(subscribeProfile, readProfile, readServerProfile);
  return <GapSearch key={JSON.stringify([profile.jobTitle, profile.skills])} jobTitle={profile.jobTitle} profileSkills={profile.skills} />;
}

function GapSearch({ jobTitle, profileSkills }: { jobTitle: string; profileSkills: string[] }) {
  const [title, setTitle] = useState(jobTitle.slice(0, 80));
  const [years, setYears] = useState("0");
  const [department, setDepartment] = useState("");
  const [skills, setSkills] = useState<SkillInput[]>(() =>
    profileSkills.slice(0, 80).map((name) => ({ name: name.slice(0, 80), years: "" }))
  );
  const [draft, setDraft] = useState("");
  const [result, setResult] = useState<ResearchResult | null>(null);
  const [advice, setAdvice] = useState<Record<string, Advice>>({});
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const run = useRef(0);
  const activeRequest = useRef<AbortController | null>(null);

  useEffect(() => () => activeRequest.current?.abort(), []);

  function addSkill(event: FormEvent) {
    event.preventDefault();
    const name = draft.trim();
    if (!name || skills.length >= 80 || skills.some((skill) => skill.name.toLowerCase() === name.toLowerCase())) return;
    setSkills([...skills, { name, years: "" }]);
    setDraft("");
  }

  async function loadTraining(gap: ResearchResult, competences: string[], id: number, signal: AbortSignal) {
    function updateGroup(create: (name: string) => Advice) {
      if (id !== run.current || signal.aborted) return;
      setAdvice((previous) => ({
        ...previous,
        ...Object.fromEntries(competences.map((name) => [name, create(name)])),
      }));
    }

    if (signal.aborted) return;
    updateGroup(() => ({ status: "loading" }));
    try {
      const response = await fetch("/api/agent/formations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal,
        body: JSON.stringify({ poste: gap.poste, annees_experience: gap.annees_experience, competences }),
      });
      const body = await response.json().catch(() => null);
      if (!response.ok || body?.statut !== "ok") {
        updateGroup(() => ({ status: "off", reason: body?.erreur ?? "Recherche momentanément indisponible." }));
        return;
      }
      const trainings = body.formations as Training[];
      updateGroup((name) => ({ status: "ready", trainings: trainings.filter((training) => training.competence === name) }));
    } catch {
      updateGroup(() => ({ status: "off", reason: "Recherche momentanément indisponible." }));
    }
  }

  async function analyse(event: FormEvent) {
    event.preventDefault();
    if (pending) return;
    activeRequest.current?.abort();
    const controller = new AbortController();
    activeRequest.current = controller;
    const id = ++run.current;
    setPending(true);
    setError("");
    setAdvice({});
    setResult(null);
    try {
      const response = await fetch("/api/agent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          poste: title,
          annees_experience: Number(years) || 0,
          departement: department,
          competences: skills.map(({ name, years: skillYears }) => ({ nom: name, annees: skillYears === "" ? null : Number(skillYears) })),
        }),
      });
      const body = await response.json().catch(() => null);
      if (id !== run.current || controller.signal.aborted) return;
      if (!response.ok || !body || body.statut !== "ok") {
        setError(body?.erreur ?? "L’analyse du poste a échoué. Réessaie.");
        return;
      }
      const gap = body as ResearchResult;
      setResult(gap);
      const priorities = gap.ecarts.filter((entry) => entry.essentielle && !entry.presente)
        .slice(0, 3).map(({ nom }) => nom);
      if (priorities.length && gap.competences.some((entry) => entry.presente)) void loadTraining(gap, priorities, id, controller.signal);
    } catch {
      if (id === run.current && !controller.signal.aborted) setError("L’analyse du poste a échoué. Réessaie.");
    } finally {
      if (id === run.current && !controller.signal.aborted) setPending(false);
    }
  }

  const complete = result !== null && result.ecarts.length === 0;
  const toConfirm = result?.competences.filter((entry) => entry.experience_a_confirmer) ?? [];
  const recognized = result?.competences.filter((entry) => entry.presente) ?? [];

  return (
    <section id="agent" className="panel min-w-0" aria-labelledby="agent-heading">
      <h2 id="agent-heading" className="text-xl font-semibold">Agent d’écart de compétences</h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Recherche des annonces récentes pour le poste et le niveau choisis. Compare les compétences demandées à ton profil, puis cherche des formations pour travailler les écarts.
      </p>

      <form onSubmit={analyse} className="mt-4 grid gap-4 lg:grid-cols-[2fr_1fr]">
        <div className="grid gap-3">
          <label className="grid gap-1 text-sm">
            <span className="font-semibold">Intitulé du poste visé</span>
            <input value={title} onChange={(event) => setTitle(event.currentTarget.value)} minLength={2} maxLength={80} required placeholder="Ex. développeur React, ingénieur DevOps, data engineer"
              className="rounded-lg border border-input bg-card p-2 text-sm" />
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="grid gap-1 text-sm">
              <span className="font-semibold">Années d’expérience visées</span>
              <input type="number" min={0} max={50} step="0.5" required value={years} onChange={(event) => setYears(event.currentTarget.value)} className="rounded-lg border border-input bg-card p-2 text-sm" />
            </label>
            <label className="grid gap-1 text-sm">
              <span className="font-semibold">Département (facultatif)</span>
              <input value={department} onChange={(event) => setDepartment(event.currentTarget.value)} maxLength={3} placeholder="59" className="rounded-lg border border-input bg-card p-2 text-sm" />
            </label>
          </div>
        </div>

        <div className="grid content-start gap-2">
          <span className="text-sm font-semibold">Mes compétences ({skills.length})</span>
          <ul className="flex max-h-40 flex-wrap gap-1.5 overflow-auto">
            {skills.map((skill, index) => (
              <li key={skill.name} className="flex items-center gap-1 rounded-full border border-border py-0.5 pl-2.5 pr-1 text-xs">
                <span className="font-semibold">{skill.name}</span>
                <input aria-label={`Années d’expérience en ${skill.name}`} type="number" min={0} max={50} step="0.5" placeholder="ans" value={skill.years}
                  onChange={(event) => { const next = [...skills]; next[index] = { ...skill, years: event.currentTarget.value }; setSkills(next); }}
                  className="w-11 rounded border border-input bg-card px-1 py-0.5 text-xs" />
                <button type="button" aria-label={`Retirer ${skill.name}`} className="px-1.5 text-muted-foreground hover:text-foreground"
                  onClick={() => setSkills(skills.filter((_, position) => position !== index))}>×</button>
              </li>
            ))}
          </ul>
          <div className="flex gap-2">
            <input value={draft} onChange={(event) => setDraft(event.currentTarget.value)} maxLength={60} placeholder="Ajouter une compétence"
              onKeyDown={(event) => { if (event.key === "Enter") addSkill(event); }} className="min-w-0 flex-1 rounded-lg border border-input bg-card p-2 text-sm" />
            <button type="button" onClick={addSkill} className="rounded-lg border border-border px-3 text-sm font-semibold">Ajouter</button>
          </div>
        </div>

        <div className="lg:col-span-2">
          {skills.length === 0 && <p className="mb-2 text-sm text-muted-foreground">Ajoute une compétence ou <Link href="/onboarding" className="text-primary underline">analyse ton CV dans Profil</Link> avant de calculer le score.</p>}
          <button type="submit" className="action disabled:opacity-60" disabled={pending || title.trim().length < 2 || skills.length === 0}>
            {pending ? "Analyse des offres en cours…" : result ? "Analyser ce poste" : "Lancer l’agent"}
          </button>
        </div>
      </form>

      {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}

      {result && (
        <div className="mt-6 grid gap-6">
          <div className="grid gap-4 lg:grid-cols-[1fr_1.4fr]">
            <div className="rounded-xl border border-border p-4">
              <p className="text-xs font-semibold text-muted-foreground">Couverture des annonces pour « {result.poste} » · {result.annees_experience} an(s)</p>
              <p className="mt-1 text-4xl font-bold tabular-nums">{pct.format(result.score_global)} % {toConfirm.length > 0 && <span className="text-sm font-normal text-muted-foreground">provisoire</span>}</p>
              <div className="mt-2"><Bar value={result.score_global} /></div>
              <p className="mt-3 text-sm">
                {complete ? "Ton profil couvre toutes les compétences relevées dans cet échantillon."
                  : result.essentielles.total ? `${result.essentielles.couvertes} / ${result.essentielles.total} compétences récurrentes couvertes (au moins deux annonces et ${result.essentielles.seuil} % de l’échantillon).` : "Aucune compétence récurrente dans cet échantillon."}
              </p>
              <p className="mt-2 text-xs text-muted-foreground">
                Chaque compétence pèse selon sa fréquence dans l’échantillon. Si une annonce exige une durée pour une compétence, indique tes années pour cette compétence. Ce score porte sur les annonces analysées. Le radar du Profil compare tes compétences à un référentiel métier.
              </p>
            </div>
            <div className="rounded-xl border border-border p-4">
              <h3 className="text-sm font-semibold">Par domaine</h3>
              <ul className="mt-2 grid gap-2">
                {result.domaines.map((domain) => (
                  <li key={domain.domaine}>
                    <div className="flex justify-between gap-3 text-sm">
                      <span>{domain.domaine}</span>
                      <span className="tabular-nums text-muted-foreground">{pct.format(domain.score)} %</span>
                    </div>
                    <Bar value={domain.score} tone={domain.score >= 80 ? "bg-green-600" : domain.score >= 40 ? "bg-primary" : "bg-orange-500"} />
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {result.echantillon.alerte_faible && (
            <p role="status" className="rounded-lg bg-secondary p-3 text-sm">Échantillon faible : seulement {result.echantillon.offres_analysees} offres analysées, lis ce score comme une indication.</p>
          )}
          {result.echantillon.elargie && (
            <p role="status" className="rounded-lg bg-secondary p-3 text-sm">Peu d’offres pour cet intitulé exact : la recherche a été élargie au mot « {result.requete} ».</p>
          )}

          {recognized.length === 0 && <p className="rounded-lg bg-secondary p-3 text-sm">Aucune correspondance trouvée. Vérifie les compétences reprises du CV et les annonces utilisées avant de choisir une formation.</p>}
          {recognized.length > 0 && <p className="text-sm"><strong>Compétences reconnues :</strong> {recognized.map(({ nom }) => nom).join(", ")}.</p>}
          {toConfirm.length > 0 && <p className="rounded-lg bg-secondary p-3 text-sm">Expérience à préciser pour {toConfirm.map(({ nom }) => nom).join(", ")}. Ces compétences sont comptées comme présentes. Renseigne leur durée dans le formulaire et relance l’analyse pour confirmer le score.</p>}

          {!complete && (
            <section aria-labelledby="gaps-heading">
              <h3 id="gaps-heading" className="font-semibold">Ce qu’il te reste à travailler</h3>
              <p className="mt-1 text-sm text-muted-foreground">Jusqu’à trois compétences récurrentes absentes déclenchent une recherche de formation. Pour les autres écarts, lance-la si tu en as besoin.</p>
              <ul className="mt-3 grid gap-3">
                {result.ecarts.map((gap) => (
                  <GapCard key={gap.nom} gap={gap} advice={advice[gap.nom]} onSearch={() => {
                    const request = activeRequest.current;
                    if (request) void loadTraining(result, [gap.nom], run.current, request.signal);
                  }} />
                ))}
              </ul>
            </section>
          )}

          {result.hors_marche.length > 0 && (
            <p className="text-sm"><strong>Compétences non relevées dans ces annonces :</strong> {result.hors_marche.join(", ")}. Ces compétences ne sont pas comptées dans le score.</p>
          )}

          <details className="rounded-xl border border-border p-4 text-sm">
            <summary className="cursor-pointer font-semibold">
              {result.echantillon.offres_analysees} annonces utilisées · relevé du {dateFormat.format(new Date(result.date_maj))}
            </summary>
            <ul className="mt-2 grid gap-2">
              {result.sources.map((source) => (
                <li key={source.url}>
                  <a href={source.url} target="_blank" rel="noreferrer" className="font-semibold text-primary hover:underline">{source.titre}</a>
                  <span className="text-xs text-muted-foreground"> · {source.organisme || new URL(source.url).hostname}{source.date_publication ? ` · ${source.date_publication}` : ""}</span>
                </li>
              ))}
            </ul>
          </details>
        </div>
      )}
    </section>
  );
}

function GapCard({ gap, advice, onSearch }: { gap: SkillRow; advice?: Advice; onSearch: () => void }) {
  const trainings = advice?.status === "ready" ? advice.trainings.slice(0, 1) : [];
  return (
    <li className="rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="font-semibold">
          {gap.nom} <span className="text-xs font-normal text-muted-foreground">· {gap.domaine}</span>
        </p>
        <div className="flex flex-wrap gap-1.5">
          {gap.essentielle && <Badge>Récurrente</Badge>}
          <Badge variant="outline">{gap.presente ? `Expérience à vérifier (${pct.format(gap.couverture * 100)} % des mentions couvertes)` : "À acquérir"}</Badge>
        </div>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Citée dans {pct.format(gap.part_offres)} % des offres · {gap.points_a_gagner > 0 ? `+${pct.format(gap.points_a_gagner)} point${gap.points_a_gagner >= 2 ? "s" : ""} de score` : "gain minime"}
      </p>
      {gap.annees_max_demandees !== null && <p className="mt-1 text-xs text-muted-foreground">Jusqu’à {pct.format(gap.annees_max_demandees)} an(s) explicitement demandé(s) pour cette compétence.</p>}
      {trainings.length > 0 && (
        <ul className="mt-3 grid gap-2 sm:grid-cols-2">
          {trainings.map((training) => (
            <li key={training.url} className="rounded-lg bg-secondary/60 p-3 text-sm">
              <p className="font-semibold">{training.titre}</p>
              <p className="text-xs text-muted-foreground">{[training.organisme, training.format, training.duree, training.prix].filter(Boolean).join(" · ")}</p>
              <p className="mt-1 text-xs font-semibold">{training.note === null ? "Note non publiée" : `★ ${pct.format(training.note)} / 5${training.avis === null ? "" : ` · ${training.avis.toLocaleString("fr-FR")} avis`}`}</p>
              {training.pourquoi && <p className="mt-1 text-xs">{training.pourquoi}</p>}
              <a href={training.url} target="_blank" rel="noreferrer" className="mt-1 inline-block text-xs font-semibold text-primary underline-offset-2 hover:underline">
                Voir la formation<span className="sr-only"> (nouvel onglet)</span>
              </a>
            </li>
          ))}
        </ul>
      )}
      {advice?.status === "loading" && <p role="status" className="mt-2 text-xs text-muted-foreground">Recherche des formations en cours…</p>}
      {advice?.status === "off" && <p role="status" className="mt-2 text-xs text-muted-foreground">{advice.reason}</p>}
      {advice?.status === "ready" && trainings.length === 0 && <p className="mt-2 text-xs text-muted-foreground">Aucune formation sourcée trouvée pour cette compétence.</p>}
      {(!advice || advice.status === "off") && (
        <button type="button" onClick={onSearch} className="mt-2 rounded-lg border border-border px-3 py-1.5 text-xs font-semibold text-primary">
          {advice ? "Réessayer" : "Chercher des formations"}
        </button>
      )}
    </li>
  );
}
