import Link from "next/link";
import type { ReactNode } from "react";
import { notFound } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Award,
  Bell,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Code2,
  FileBadge2,
  FolderKanban,
  House,
  LockKeyhole,
  Settings,
  Share2,
  Sparkles,
  Target,
  TrendingUp,
  UserRound,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { demoSkills, getDemoMatches } from "@/server/demo";

export const metadata = { title: "Tableau de bord" };

const navigation = [
  { label: "Vue d’ensemble", href: "/dashboard", icon: House, active: true },
  { label: "Premier bilan", href: "/onboarding", icon: Sparkles },
  { label: "Marché", href: "/marche", icon: TrendingUp },
  { label: "Passeport", href: "/onboarding", icon: FileBadge2 },
  { label: "Coach prédictif", href: "/coach", icon: Target },
  { label: "Opportunités", href: "/opportunites", icon: BriefcaseBusiness, count: "186" },
  { label: "Défi technique", href: "/dashboard#defi", icon: Code2 },
  { label: "Données et partages", href: "/dashboard#partage", icon: Share2 },
  { label: "Sources et paramètres", href: "/dashboard#sources", icon: Settings },
];

export default async function Dashboard({ searchParams }: PageProps<"/dashboard">) {
  const { offre } = await searchParams;
  const matches = getDemoMatches();
  const target = offre === undefined ? matches[0] : matches.find(({ id }) => id === offre);
  if (!target) notFound();

  const skills = [
    { name: "Pilotage de projet", value: 92, tone: "blue" },
    { name: "Analyse métier", value: 85, tone: "blue" },
    { name: "SQL", value: 58, tone: "blue" },
    { name: "Power BI", value: 42, tone: "orange" },
  ];

  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 bg-[#f5f7fb] text-[#202c43]">
      <div className="flex min-h-screen">
        <aside className="hidden w-[296px] shrink-0 flex-col bg-[#1e3264] px-4 py-7 text-white lg:flex">
          <Link href="/dashboard" className="mb-12 flex items-center gap-3 px-3 text-[25px] font-bold tracking-tight" >
            <span className="grid size-10 place-items-center rounded-xl border-2 border-white/80 text-[#f4b17c]">◆</span>
            SkillTrack
          </Link>
          <p className="mb-4 px-4 text-xs font-extrabold tracking-[0.12em] text-[#aebcdd]">ESPACE CARRIÈRE</p>
          <nav aria-label="Espace carrière" className="space-y-1">
            {navigation.map(({ label, href, icon: Icon, active, count }) => (
              <Link
                key={label}
                href={href}
                style={active ? { color: "#263e78" } : undefined}
                className={`flex min-h-12 items-center gap-4 rounded-xl px-4 text-[15px] transition ${active ? "bg-white font-semibold text-[#263e78]" : "text-[#d1d9ec] hover:bg-white/10 hover:text-white"}`}
              >
                <Icon size={19} aria-hidden="true" />
                <span className="flex-1">{label}</span>
                {count && <span className="rounded-full bg-[#e6a16f] px-2.5 py-1 text-xs font-bold text-white">{count}</span>}
              </Link>
            ))}
          </nav>
          <div className="mt-auto">
            <p className="mb-5 flex items-center gap-2 px-3 text-xs text-[#b8c5e1]"><LockKeyhole size={15} /> Vos données restent privées</p>
            <div className="flex items-center gap-3 border-t border-white/15 px-2 pt-5">
              <span className="grid size-11 place-items-center rounded-full bg-[#e4ebff] text-sm font-bold text-[#294681]">MD</span>
              <span className="min-w-0 flex-1"><b className="block text-sm">Marc</b><small className="text-xs text-[#b8c5e1]">Chef de projet IT</small></span>
              <ChevronRight size={18} />
            </div>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <header className="flex min-h-[88px] flex-wrap items-center justify-between gap-4 border-b border-[#e1e6ef] bg-white px-5 py-4 sm:px-8 lg:px-12">
            <div className="flex items-center gap-2 rounded-xl border border-[#e0e5ee] bg-[#f8f9fc] p-1.5">
              <div className="flex items-center gap-2 rounded-lg bg-white px-3 py-2 shadow-sm">
                <span className="grid size-8 place-items-center rounded-full bg-[#e5ebf8] text-xs font-bold text-[#294681]">MD</span>
                <span><small className="block text-[9px] uppercase tracking-wider text-[#7b8495]">Profil reconversion</small><b className="text-sm">Marc</b></span>
              </div>
              <div className="hidden items-center gap-2 px-3 py-2 sm:flex">
                <span className="grid size-8 place-items-center rounded-full bg-[#e5ebf8] text-xs font-bold text-[#294681]">LB</span>
                <span><small className="block text-[9px] uppercase tracking-wider text-[#7b8495]">Profil premier poste</small><b className="text-sm text-[#697386]">Léa</b></span>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <button aria-label="Notifications" className="grid size-10 place-items-center rounded-lg text-[#68748b] hover:bg-[#f3f5f9]"><Bell size={20} /></button>
              <button className="hidden items-center gap-2 rounded-lg border border-[#d6deeb] px-4 py-3 text-sm font-semibold text-[#2a467f] hover:bg-[#f7f9fc] sm:flex"><Share2 size={17} /> Partager mon passeport</button>
            </div>
          </header>

          <main className="mx-auto max-w-[1500px] space-y-6 px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="mb-2 text-xs font-extrabold tracking-[0.16em] text-[#3d5fa4]">ESPACE CARRIÈRE · VOTRE SITUATION</p>
                <h1 className="text-3xl font-semibold tracking-tight text-[#202c43] sm:text-[38px]">Tableau de bord</h1>
                <p className="mt-2 text-sm text-[#758095]">Votre parcours vers le métier de <strong className="font-semibold text-[#354a75]">{target.title}</strong>.</p>
              </div>
              <Badge className="border-0 bg-[#eaf6f0] px-3 py-1.5 text-[#34765f]"><Check className="mr-1.5 size-3.5" /> Données de démonstration</Badge>
            </div>

            <section className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-4" aria-label="Indicateurs clés">
              <MetricCard label="Valeur marché estimée" value="46–54 k€" detail="+3,8 k€ si objectif atteint" source="Source : SkillTrack Emploi · juin 2025" icon={<TrendingUp size={20} />} />
              <MetricCard label="Compétences attestées" value="24" detail="8 vérifiées par une source" source="Source : CV et connecteurs actifs" icon={<UserRound size={20} />} />
              <MetricCard label="Certifications" value="2 actives" detail="1 expire dans 74 jours" source="Source : Open Badges" icon={<Award size={20} />} warm />
              <MetricCard label="Offres compatibles" value="186" detail="+28 cette semaine" source="Source : 8 job boards, 24 h glissantes" icon={<BriefcaseBusiness size={20} />} />
            </section>

            <section className="grid gap-5 xl:grid-cols-[1.25fr_1fr]">
              <article className="rounded-2xl border border-[#dce3ed] bg-white p-5 shadow-[0_2px_8px_rgba(27,45,79,0.03)] sm:p-7">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div><p className="text-xs font-extrabold tracking-[0.12em] text-[#3d5fa4]">PROJECTION À 12 MOIS</p><h2 className="mt-2 text-xl font-medium">Votre valeur sur le marché</h2></div>
                  <Badge className="border-0 bg-[#edf2ff] text-[#355798]">Objectif : {target.title}</Badge>
                </div>
                <div className="mt-6 grid grid-cols-[48px_1fr] gap-3">
                  <div className="flex flex-col justify-between pb-8 pt-1 text-[10px] text-[#8992a1]"><span>55 k€</span><span>50 k€</span><span>45 k€</span><span>40 k€</span></div>
                  <div className="min-w-0">
                    <svg className="h-[220px] w-full overflow-visible" viewBox="0 0 640 220" preserveAspectRatio="none" role="img" aria-label="Projection illustrative de la valeur sur le marché">
                      <path d="M0 180H640 M0 125H640 M0 70H640 M0 15H640" stroke="#e8ecf2" strokeWidth="1" />
                      <path d="M0 178 C100 176 115 168 175 155 S270 130 320 110 S430 70 485 51 S570 28 640 13" fill="none" stroke="#4266b3" strokeWidth="4" />
                      <path d="M0 178 C100 180 145 181 210 184 S330 190 400 193 S530 198 640 202" fill="none" stroke="#c77c4a" strokeWidth="3" strokeDasharray="8 8" />
                      <circle cx="640" cy="13" r="5" fill="#4266b3" /><circle cx="640" cy="202" r="5" fill="#c77c4a" />
                    </svg>
                    <div className="flex justify-between text-[10px] text-[#8992a1]"><span>Aujourd’hui</span><span>3 mois</span><span>6 mois</span><span>9 mois</span><span>12 mois</span></div>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap justify-center gap-6 text-xs text-[#697386]"><span className="flex items-center gap-2"><i className="h-0.5 w-5 bg-[#4266b3]" /> Si j’agis</span><span className="flex items-center gap-2"><i className="h-0.5 w-5 border-t-2 border-dashed border-[#c77c4a]" /> Si je ne change rien</span></div>
                <p className="mt-5 border-t border-[#edf0f4] pt-4 text-[11px] text-[#929aa8]">Source : modèle SkillTrack et offres d’emploi publiées · Projection indicative</p>
              </article>

              <article className="rounded-2xl border border-[#dce3ed] bg-white p-5 shadow-[0_2px_8px_rgba(27,45,79,0.03)] sm:p-7">
                <div className="flex items-start justify-between gap-3"><div><p className="text-xs font-extrabold tracking-[0.12em] text-[#3d5fa4]">COMPÉTENCES CLÉS</p><h2 className="mt-2 text-xl font-medium">Votre socle pour {target.title}</h2></div><Link className="text-sm font-semibold text-[#34538e] hover:underline" href="/onboarding">Voir le passeport <ArrowRight className="ml-1 inline size-4" /></Link></div>
                <div className="mt-7 space-y-5">
                  {skills.map((skill) => <SkillProgress key={skill.name} {...skill} />)}
                </div>
                <div className="mt-6 flex gap-3 rounded-xl bg-[#eff3ff] p-4 text-sm text-[#405887]"><Sparkles className="mt-0.5 size-4 shrink-0" /><p>Votre expérience métier et votre pilotage de projet sont transférables vers votre objectif.</p></div>
              </article>
            </section>

            <section className="grid gap-5 xl:grid-cols-2">
              <article className="rounded-2xl border border-[#dce3ed] bg-white p-5 shadow-[0_2px_8px_rgba(27,45,79,0.03)] sm:p-7">
                <p className="text-xs font-extrabold tracking-[0.12em] text-[#3d5fa4]">PROGRESSION · 90 JOURS</p>
                <div className="mt-5 flex flex-wrap items-center gap-5"><p className="text-5xl font-semibold text-[#36795f]">+14<span className="text-2xl">%</span></p><div className="min-w-[220px] flex-1"><p className="text-sm font-medium">Score de préparation</p><div className="mt-2 h-2 overflow-hidden rounded-full bg-[#e8ecf2]"><div className="h-full w-[68%] rounded-full bg-[#4266b3]" /></div><p className="mt-2 text-xs text-[#778195]">68 / 100 · Objectif : 80</p></div></div>
                <p className="mt-5 text-sm text-[#68748b]">Votre progression est calculée à partir des compétences travaillées et des preuves ajoutées.</p>
              </article>
              <article className="rounded-2xl border border-[#dce3ed] border-l-4 border-l-[#2c477f] bg-white p-5 shadow-[0_2px_8px_rgba(27,45,79,0.03)] sm:p-7">
                <p className="text-xs font-extrabold tracking-[0.12em] text-[#3d5fa4]">PROCHAINE ÉTAPE RECOMMANDÉE</p>
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4"><div><h2 className="text-xl font-medium">Renforcer {target.missing[0] ?? "votre prochaine compétence"}</h2><p className="mt-2 max-w-xl text-sm text-[#758095]">Votre objectif est couvert à {target.coverage} %. Le coach détaille les compétences à travailler et les prochaines actions possibles.</p></div><Link className="inline-flex items-center gap-2 rounded-lg bg-[#294783] px-5 py-3 text-sm font-semibold text-white shadow hover:bg-[#213968]" href={`/coach#${target.id}`}>Voir mon plan <ArrowRight size={16} /></Link></div>
              </article>
            </section>

            <section className="rounded-2xl border border-[#dce3ed] bg-white p-5 sm:p-7">
              <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-extrabold tracking-[0.12em] text-[#3d5fa4]">PREUVES RÉCENTES</p><h2 className="mt-2 text-xl font-medium">Des compétences appuyées par votre parcours</h2></div><Link href="/onboarding" className="text-sm font-semibold text-[#34538e] hover:underline">Voir toutes les preuves <ArrowRight className="ml-1 inline size-4" /></Link></div>
              <div className="mt-5 grid gap-3 md:grid-cols-2 2xl:grid-cols-3">
                {demoSkills.slice(0, 3).map((skill) => <div key={skill.name} className="flex items-center gap-3 rounded-xl border border-[#e6eaf0] p-4"><span className="grid size-10 shrink-0 place-items-center rounded-lg bg-[#f0f3fa] text-[#34538e]"><FolderKanban size={18} /></span><div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{skill.name}</p><p className="truncate text-xs text-[#798397]">{skill.source} · {skill.evidence}</p></div><Badge className="border-0 bg-[#e9f5ef] text-[#39765f]">{skill.level}</Badge></div>)}
              </div>
            </section>

            <p className="flex items-center gap-2 pb-2 text-xs text-[#8992a1]"><Activity size={14} /> Démonstration : les indicateurs, profils et projections présentés sont des données fictives.</p>
          </main>
        </div>
      </div>
    </div>
  );
}

function MetricCard({ label, value, detail, source, icon, warm = false }: { label: string; value: string; detail: string; source: string; icon: ReactNode; warm?: boolean }) {
  return (
    <article className="rounded-2xl border border-[#dce3ed] bg-white p-5 shadow-[0_2px_8px_rgba(27,45,79,0.03)]">
      <div className="flex items-start justify-between gap-3"><p className="text-xs text-[#778195]">{label}</p><span className={`grid size-9 place-items-center rounded-lg ${warm ? "bg-[#fff2e8] text-[#c77c4a]" : "bg-[#eef2fc] text-[#34589e]"}`}>{icon}</span></div>
      <p className="mt-1 text-[26px] font-semibold tracking-tight text-[#202c43]">{value}</p>
      <p className="mt-1 min-h-5 text-xs text-[#39765f]">{detail}</p>
      <p className="mt-4 border-t border-[#edf0f4] pt-3 text-[10px] text-[#929aa8]">{source}</p>
    </article>
  );
}

function SkillProgress({ name, value, tone }: { name: string; value: number; tone: "blue" | "orange" }) {
  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-sm"><span>{name}</span><span className="text-xs text-[#778195]">{value}%</span></div>
      <div className="h-2 overflow-hidden rounded-full bg-[#e8ecf2]"><div className={`h-full rounded-full ${tone === "orange" ? "bg-[#c77c4a]" : "bg-[#4266b3]"}`} style={{ width: `${value}%` }} /></div>
    </div>
  );
}
