"use client";

import Link from "next/link";
import { useState, useSyncExternalStore, type CSSProperties, type ReactNode } from "react";
import { ArrowRight, ArrowUpRight, Check, ChevronDown, Compass, FileText, Layers3, MapPin, RotateCw, Sparkles, Target, TrendingUp } from "lucide-react";
import { readAnalysis, readServerAnalysis, selectDashboardJob, subscribeAnalysis, type AnalysisSummary } from "@/features/profile/analysis-store";
import { readProfile, readServerProfile, subscribeProfile, updateProfile } from "@/features/profile/store";
import { dataEmploiUrl, offersTrend, offersUrl } from "@/features/market/display";
import styles from "./dashboard.module.css";

type Job = AnalysisSummary["jobs"][number];
const number = new Intl.NumberFormat("fr-FR");
const trendFormat = new Intl.NumberFormat("fr-FR", { style: "percent", maximumFractionDigits: 1, signDisplay: "exceptZero" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", hour: "2-digit", minute: "2-digit" });

export default function DashboardOverview() {
  const { summary, stale, selectedCode } = useSyncExternalStore(subscribeAnalysis, readAnalysis, readServerAnalysis);
  const profile = useSyncExternalStore(subscribeProfile, readProfile, readServerProfile);
  const [allSkills, setAllSkills] = useState(false);
  const job = summary?.jobs.find(({ code }) => code === selectedCode) ?? summary?.jobs[0];
  const gaps = job?.axes.filter((axis) => axis.score < axis.expected).sort((a, b) => (b.expected - b.score) - (a.expected - a.score)).slice(0, 3) ?? [];
  const strengths = job?.axes.filter((axis) => axis.found.length > 0).sort((a, b) => (b.score / (b.expected || 1)) - (a.score / (a.expected || 1))).slice(0, 3) ?? [];
  const escoCount = summary?.skills.filter(({ esco }) => esco).length ?? 0;
  const current = job?.market?.offres12Mois ?? null;

  function chooseJob(code: string) {
    selectDashboardJob(code);
    const chosen = summary?.jobs.find((item) => item.code === code);
    if (chosen && !stale) updateProfile({ jobTitle: chosen.label });
  }

  return (
    <main className={styles.main}>
      <header className={styles.header}>
        <div><p className={styles.eyebrow}>VOTRE BOUSSOLE CARRIÈRE</p><h1>Votre prochain cap.</h1><p className={styles.muted}>Un regard clair sur votre profil, des pistes concrètes pour avancer.</p></div>
        <Link href="/onboarding" className={styles.secondary}><FileText size={16} /> Mon profil <ArrowUpRight size={16} /></Link>
      </header>

      {!summary ? <EmptyDashboard hasCv={Boolean(profile.text.trim())} busy={profile.busy} /> : <>
        <div className={styles.analysisStamp}><span className={stale ? styles.warningDot : styles.dot} /> {stale ? "Profil modifié · analyse à actualiser" : "Votre dernière analyse"}<span>· {dateFormat.format(new Date(summary.at))}</span></div>
        {stale && <div role="status" className={styles.notice}><RotateCw size={18} /><p>Votre CV a changé. Les résultats ci-dessous correspondent à la précédente analyse.</p><Link href="/onboarding#analyse">Actualiser <ArrowRight size={15} /></Link></div>}

        <section className={styles.metrics} aria-label="Votre profil en chiffres">
          <Metric icon={<Layers3 size={19} />} value={String(summary.skills.length)} label="Compétences repérées" detail="Dans le texte de votre CV" />
          <Metric icon={<Check size={19} />} value={String(escoCount)} label="Reliées à ESCO" detail="Référentiel européen des compétences" />
          <Metric icon={<Target size={19} />} value={String(summary.jobs.length)} label="Métiers à explorer" detail="Rapprochés de votre profil" />
          <Metric icon={<TrendingUp size={19} />} value={current === null ? "—" : number.format(current)} label="Offres pour le métier cible" detail={current === null ? "Données non disponibles" : "Sur 12 mois · France entière"} warm />
        </section>

        {job ? <>
          <section className={styles.overviewGrid}>
            <article className={styles.targetCard}>
              <div className={styles.targetTop}><span><Compass size={17} /> MON MÉTIER CIBLE</span><span>ROME {job.code}</span></div>
              <div className={styles.targetBody}>
                <div><h2>{job.label}</h2><p>Un cap à explorer à partir des compétences repérées dans votre parcours.</p></div>
                <div className={styles.ring} style={{ "--fit": `${job.fit}%` } as CSSProperties} role="img" aria-label={`Adéquation au métier : ${job.fit} %`}><div><strong>{job.fit}<small>%</small></strong><span>Adéquation</span></div></div>
              </div>
              <p className={styles.targetNote}>Couverture des attendus du catalogue par les compétences repérées. Ce score ne mesure pas votre niveau de maîtrise.</p>
              {summary.jobs.length > 1 && <div className={styles.jobChoices} role="group" aria-label="Choisir mon métier cible">{summary.jobs.map((item) => <button key={item.code} type="button" aria-pressed={item.code === job.code} onClick={() => chooseJob(item.code)}>{item.short}<span>{item.fit}%</span></button>)}</div>}
            </article>
            <article className={`${styles.card} ${styles.nextCard}`}>
              <span className={styles.iconWarm}><Sparkles size={21} /></span><p className={styles.eyebrow}>VOTRE PROCHAINE ACTION</p>
              <h2>{stale ? "Remettez votre cap à jour." : gaps.length ? `Explorez ${gaps[0].label.toLocaleLowerCase("fr-FR")}.` : "Passez du profil aux opportunités."}</h2>
              <p className={styles.muted}>{stale ? "Relancez l’analyse pour retrouver des repères adaptés à votre CV actuel." : gaps.length ? `Des pistes à explorer : ${gaps[0].missing.slice(0, 3).join(", ") || gaps[0].label}. Vous les maîtrisez déjà ? Rendez-les visibles dans votre CV.` : "Votre CV couvre les attendus du catalogue pour ce métier. Découvrez les offres et leurs critères précis."}</p>
              <Link className={styles.primary} href={stale ? "/onboarding#analyse" : gaps.length ? "/opportunities" : offersUrl(job.code)} {...(!stale && !gaps.length ? { target: "_blank", rel: "noreferrer" } : {})}>{stale ? "Actualiser mon analyse" : gaps.length ? "Explorer mes pistes" : "Voir les offres"}<ArrowRight size={17} />{!stale && !gaps.length && <span className="sr-only"> sur France Travail (nouvel onglet)</span>}</Link>
            </article>
          </section>

          <section className={styles.detailGrid}>
            <article className={styles.card}>
              <SectionHeading eyebrow="VOTRE PROFIL FACE AU MÉTIER" title="Vos acquis, vos pistes de progrès." />
              <div className={styles.legend}><span><i />Repéré dans le CV</span><span><b />Attendu pour le métier</span></div>
              <div className={styles.axisList}>{job.axes.map((axis) => <div key={axis.id} className={styles.axis}>
                <div className={styles.axisLabel}><h3>{axis.label}</h3><span>{axis.score}% <small>/ {axis.expected}% attendus</small></span></div>
                <div className={styles.track} role="img" aria-label={`${axis.label} : ${axis.score} % repérés, ${axis.expected} % attendus`}><span className={axis.score >= axis.expected ? styles.covered : styles.partial} style={{ width: `${axis.score}%` }} /><i style={{ left: `${axis.expected}%` }} /></div>
                <p>{axis.found.length ? axis.found.join(" · ") : "Aucune compétence de cet axe repérée dans le CV"}</p>
              </div>)}</div>
              <p className={styles.footnote}>Ces pourcentages reflètent les correspondances avec le catalogue, pas une certification de vos compétences.</p>
            </article>
            <div className={styles.sideStack}>
              <article className={styles.card}><SectionHeading eyebrow="CE QUI VOUS PORTE" title="Vos points d’appui" />
                {strengths.length ? <ul className={styles.strengths}>{strengths.map((axis) => <li key={axis.id}><span className={styles.checkIcon}><Check size={15} /></span><div><h3>{axis.label}</h3><p>{axis.found.slice(0, 4).join(" · ")}</p></div></li>)}</ul> : <p className={styles.muted}>Ajoutez des compétences précises à votre CV pour faire ressortir vos points d’appui.</p>}
              </article>
              <article className={styles.card}><SectionHeading eyebrow="OÙ CONCENTRER VOS EFFORTS" title="Vos premières priorités" />
                {gaps.length ? <ol className={styles.priorities}>{gaps.map((axis, index) => <li key={axis.id}><span>{String(index + 1).padStart(2, "0")}</span><div><h3>{axis.label}</h3><p>{axis.missing.slice(0, 3).join(" · ") || "Compléter les compétences de cet axe"}</p><small>Écart de couverture : {axis.expected - axis.score} points</small></div></li>)}</ol> : <p className={styles.muted}>Tous les attendus du catalogue sont couverts pour ce métier. Confrontez votre profil aux critères des offres.</p>}
                <p className={styles.footnote}>Non repéré dans le CV ne signifie pas non maîtrisé. Priorités classées par écart aux attendus.</p>
              </article>
            </div>
          </section>
          <MarketCard job={job} snapshotLabel={summary.snapshotLabel} />
        </> : <article className={styles.card}><SectionHeading eyebrow="VOTRE OBJECTIF" title="Votre métier cible reste à préciser." /><p className={styles.muted}>L’analyse n’a pas trouvé assez de correspondances pour proposer un métier du catalogue. Complétez votre CV avec vos outils, vos technologies et vos réalisations, puis relancez l’analyse.</p><Link href="/onboarding#cv" className={styles.primary}>Compléter mon profil <ArrowRight size={16} /></Link></article>}

        <section className={styles.card}>
          <div className={styles.sectionTop}><SectionHeading eyebrow="VOTRE BAGAGE" title="Les compétences qui vous accompagnent." /><span className={styles.pill}>{summary.skills.length} repérées</span></div>
          {summary.skills.length ? <><div className={styles.skillCloud}>{(allSkills ? summary.skills : summary.skills.slice(0, 12)).map((skill, index) => <span key={`${skill.name}-${index}`} className={skill.esco ? styles.escoSkill : styles.skill}><Check size={13} />{skill.name}{skill.esco && <small>ESCO</small>}</span>)}</div>{summary.skills.length > 12 && <button className={styles.textButton} type="button" onClick={() => setAllSkills(!allSkills)} aria-expanded={allSkills}>{allSkills ? "Réduire la liste" : `Voir les ${summary.skills.length} compétences`}<ChevronDown size={16} /></button>}</> : <p className={styles.muted}>Aucune compétence du catalogue n’a été repérée. Précisez vos technologies et vos outils dans le CV.</p>}
          <p className={styles.footnote}>Source : texte du CV analysé. Une correspondance ESCO relie un terme à un référentiel ; elle n’atteste pas sa maîtrise.</p>
        </section>
        <footer className={styles.footer}><FileText size={14} /> Synthèse conservée dans cet onglet. Le texte du CV reste en mémoire et n’est pas enregistré dans le navigateur.</footer>
      </>}
    </main>
  );
}

function Metric({ icon, value, label, detail, warm = false }: { icon: ReactNode; value: string; label: string; detail: string; warm?: boolean }) {
  return <article className={styles.metric}><span className={warm ? styles.iconWarm : styles.iconBlue}>{icon}</span><strong>{value}</strong><h2>{label}</h2><p>{detail}</p></article>;
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return <div><p className={styles.eyebrow}>{eyebrow}</p><h2 className={styles.sectionTitle}>{title}</h2></div>;
}

function EmptyDashboard({ hasCv, busy }: { hasCv: boolean; busy: boolean }) {
  return <>
    <section className={styles.emptyHero}>
      <div className={styles.emptyCopy}><span className={styles.emptyBadge}><Compass size={15} /> VOTRE PARCOURS COMMENCE ICI</span><h2>Un cap clair.<br /><span>À partir de votre parcours.</span></h2><p>Votre CV devient une carte pour avancer : vos compétences, les métiers qui vous correspondent et les pistes à explorer.</p><Link href={hasCv ? "/onboarding#analyse" : "/onboarding#cv"} className={styles.lightButton}>{busy ? "Voir l’import en cours" : hasCv ? "Analyser mon profil" : "Importer mon CV"}<ArrowRight size={18} /></Link><small>{hasCv ? "Votre CV est prêt. Lancez l’analyse pour remplir votre tableau de bord." : "Sans compte · PDF, DOC ou DOCX · Vos données restent sous votre contrôle"}</small></div>
      <div className={styles.compassArt} aria-hidden="true"><div className={styles.orbitOuter} /><div className={styles.orbitInner} /><Compass size={106} strokeWidth={1} /><span className={styles.artLabelOne}><Layers3 size={15} /> Vos compétences</span><span className={styles.artLabelTwo}><Target size={15} /> Votre métier cible</span><span className={styles.artLabelThree}><TrendingUp size={15} /> Les débouchés</span></div>
    </section>
    <section className={styles.emptySteps} aria-label="Les étapes de votre bilan">{[{ icon: <FileText size={23} />, title: "Votre parcours", text: "Importez votre CV et relisez le texte masqué avant l’analyse." }, { icon: <Target size={23} />, title: "Votre position", text: "Découvrez les métiers proches de votre profil et comparez leurs attendus." }, { icon: <Sparkles size={23} />, title: "Votre prochaine étape", text: "Identifiez les écarts à explorer et consultez les débouchés du métier." }].map((step, index) => <article className={styles.card} key={step.title}><div className={styles.stepTop}><span className={styles.iconBlue}>{step.icon}</span><span>0{index + 1}</span></div><h3>{step.title}</h3><p className={styles.muted}>{step.text}</p></article>)}</section>
    <p className={styles.emptyHint}><Sparkles size={16} /> Vos indicateurs apparaîtront ici après votre première analyse.</p>
  </>;
}

function MarketCard({ job, snapshotLabel }: { job: Job; snapshotLabel: string | null }) {
  const figures = job.market;
  const current = figures?.offres12Mois ?? null;
  const previous = figures?.offres12MoisPrecedent ?? null;
  const trend = offersTrend(figures);
  const max = Math.max(current ?? 0, previous ?? 0, 1);
  const ratio = current !== null && figures?.demandeurs12Mois ? current / figures.demandeurs12Mois : null;
  const source = job.marketSource === "france-travail" ? "France Travail · API Marché du travail" : job.marketSource === "instantane" ? snapshotLabel ?? "France Travail · relevé enregistré" : "Source non disponible";
  return <section className={`${styles.card} ${styles.marketCard}`}>
    <div className={styles.sectionTop}><SectionHeading eyebrow="LES DÉBOUCHÉS DE VOTRE OBJECTIF" title="Le marché, en perspective." /><span className={styles.pill}><MapPin size={13} />France entière</span></div>
    <p className={styles.muted}>{job.short} · Les volumes concernent le métier, sans filtrage sur votre profil.</p>
    <div className={styles.marketGrid}>
      <div><div className={styles.marketNumber}><strong>{current === null ? "—" : number.format(current)}</strong><span>offres sur 12 mois</span></div>{trend !== null && <span className={trend >= 0 ? styles.trendUp : styles.trendDown}>{trendFormat.format(trend)} par rapport à la période précédente</span>}
        <div className={styles.offerBars} aria-label="Comparaison des offres sur deux périodes">{[{ label: figures?.periodeOffresPrecedente ?? "Période précédente", value: previous, previous: true }, { label: figures?.periodeOffres ?? "Période actuelle", value: current, previous: false }].map((bar) => <div key={bar.previous ? "previous" : "current"}><div className={styles.barLabel}><span>{bar.label}</span><b>{bar.value === null ? "Non disponible" : number.format(bar.value)}</b></div><div className={styles.offerTrack}><span className={bar.previous ? styles.previousBar : styles.currentBar} style={{ width: `${bar.value === null ? 0 : (100 * bar.value) / max}%` }} /></div></div>)}</div>
      </div>
      <div className={styles.marketDetails}><div><span>Offres par demandeur inscrit</span><strong>{ratio === null ? "—" : new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 }).format(ratio)}</strong><small>Rapport entre les volumes sur 12 mois, sans garantie d’embauche.</small></div><div><span>Difficulté de recrutement</span><strong>{job.tensionLabel ?? "Non disponible"}</strong><div className={styles.tension} role="img" aria-label={figures?.tension ? `Difficulté de recrutement : ${figures.tension} sur 5` : "Difficulté non disponible"}>{[1, 2, 3, 4, 5].map((level) => <i key={level} className={level <= (figures?.tension ?? 0) ? styles.tensionFilled : undefined} />)}</div><small>Point de vue des employeurs · {figures?.periodeTension ?? "Période non disponible"}</small></div></div>
    </div>
    <div className={styles.marketFooter}><p>{source}<br />Volumes : {figures?.periodeOffres ?? "période non disponible"}{job.marketSource === "instantane" && " · Relevé enregistré, sans actualisation en direct"}</p><a className={styles.secondary} href={offersUrl(job.code)} target="_blank" rel="noreferrer">Voir les offres en cours <ArrowUpRight size={16} /><span className="sr-only"> sur France Travail (nouvel onglet)</span></a><a href={dataEmploiUrl(job.code)} className={styles.sourceLink} target="_blank" rel="noreferrer">Consulter la source<span className="sr-only"> Data Emploi (nouvel onglet)</span></a></div>
  </section>;
}
