import Link from "next/link";
import { connection } from "next/server";
import { ArrowDownRight, ArrowUpRight, BriefcaseBusiness, Code2, TrendingUp } from "lucide-react";
import type { ReactNode } from "react";
import AppSidebar from "@/components/app-sidebar";
import { EUROSTAT_MARKET_SOURCE, getEurostatMarket, type EurostatMarket } from "./marche-eurostat";
import { getLiveJobMarket, type LiveJobMarket } from "./marche-offres";
import { getTechnologyMarket, type TechnologyMarket } from "./marche-technologies";

export const metadata = { title: "Marché IT" };

const skillsSource = "https://www.cedefop.europa.eu/fr/tools/skills-online-vacancies";
const careersSource = "https://www.grandeecolenumerique.fr/metiers-davenir";
const dataCareersSource = `${careersSource}/les-metiers-de-la-data-ia/data-big-data/data-analyst`;
const amount = new Intl.NumberFormat("fr-FR");
const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const monthFormat = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });

const careerCounts = [
  { title: "Développeur informatique", code: "M1805", offers: 48_840, candidates: 12_200 },
  { title: "Développeur web", code: "M1855", offers: 16_930, candidates: 31_650 },
  { title: "Ingénieur DevOps", code: "M1827", offers: 11_200, candidates: 2_920 },
  { title: "Data engineer", code: "M1811", offers: 9_840, candidates: 2_670 },
  { title: "Data analyst", code: "M1419", offers: 3_430, candidates: 6_170 },
  { title: "Data scientist", code: "M1405", offers: 3_080, candidates: 3_980 },
];

function quarterLabel(value: string) {
  const [year, quarter] = value.split("-");
  return quarter ? `T${quarter.slice(1)} ${year}` : value;
}

function monthLabel(value: string) {
  return monthFormat.format(new Date(`${value}-01T00:00:00Z`));
}

function formatShare(value: number | null) {
  return value == null ? "—" : `${decimal.format(value)} %`;
}

function ChangeBadge({ value }: { value: number | null }) {
  if (value === null) return <span className="text-xs text-[#66748b]">Non comparable</span>;
  const rounded = Math.round(value * 10) / 10;
  const tone = rounded > 0 ? "bg-[#e9f5ef] text-[#29684f]" : rounded < 0 ? "bg-[#fff1e6] text-[#915028]" : "bg-[#edf1f8] text-[#4c5c77]";
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold tabular-nums ${tone}`}>
      {rounded > 0 && <ArrowUpRight size={13} aria-hidden="true" />}
      {rounded < 0 && <ArrowDownRight size={13} aria-hidden="true" />}
      {signed.format(rounded)} pt{Math.abs(rounded) > 1 ? "s" : ""}
    </span>
  );
}

function MarketPanel({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-[#dce3ed] bg-white p-5 shadow-sm sm:p-7">
      <header className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[#31569a]">{icon}</span>
        <h2 className="text-xl font-semibold text-[#202c43]">{title}</h2>
      </header>
      {children}
    </section>
  );
}

function TrendRow({ label, share, change, history }: {
  label: string;
  share: number | null;
  change: number | null;
  history: { label: string; share: number | null }[];
}) {
  return (
    <li className="border-t border-[#e7ecf3] py-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 text-sm font-semibold text-[#202c43]">{label}</h3>
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-[#31569a]">{formatShare(share)}</span>
        <ChangeBadge value={change} />
      </div>
      {share !== null && (
        <div className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-[#e8edf5]" aria-hidden="true">
          <div className="h-full rounded-full bg-[#4266b3]" style={{ width: `${Math.min(100, Math.max(0, share))}%` }} />
        </div>
      )}
      {history.some((point) => point.share !== null) && (
        <details className="mt-2.5 text-xs text-[#66748b]">
          <summary className="cursor-pointer text-[#31569a]">Historique</summary>
          <dl className="mt-2 grid grid-cols-2 gap-2 rounded-lg bg-[#f5f7fb] p-3 sm:grid-cols-4">
            {history.map((point) => (
              <div key={point.label}>
                <dt>{point.label}</dt>
                <dd className="font-semibold tabular-nums text-[#202c43]">{formatShare(point.share)}</dd>
              </div>
            ))}
          </dl>
        </details>
      )}
    </li>
  );
}

function Careers({ market }: { market: EurostatMarket | null }) {
  const publication = market?.updatedAt ? new Date(market.updatedAt) : null;
  return (
    <MarketPanel title="Répartition des métiers IT" icon={<BriefcaseBusiness size={19} aria-hidden="true" />}>
      <p className="mt-3 text-sm leading-6 text-[#66748b]">
        Les 100 % correspondent aux annonces françaises du périmètre Eurostat classées comme métiers des TIC,
        réparties en sept groupes. Chaque point couvre quatre trimestres glissants.
      </p>
      <p className="mt-2 text-xs leading-5 text-[#596780]">La variation est exprimée en points de pourcentage. Une part en hausse peut coexister avec un nombre d’annonces en baisse.</p>
      {market?.period && market.rows.length > 0 ? (
        <>
          <p className="mt-2 text-xs font-semibold text-[#31569a]">
            Fin de période : {quarterLabel(market.period)}
            {market.comparisonPeriod ? ` · Comparaison avec ${quarterLabel(market.comparisonPeriod)}` : ""}
          </p>
          <ul className="mt-4">
            {market.rows.map((row) => (
              <TrendRow key={row.code} label={row.label} share={row.share} change={row.changePoints}
                history={row.history.map((point) => ({ label: quarterLabel(point.period), share: point.share }))} />
            ))}
          </ul>
        </>
      ) : <p className="mt-4 rounded-xl bg-[#f5f7fb] p-4 text-sm text-[#596780]">Les données Eurostat sont indisponibles pour le moment.</p>}
      <p className="mt-4 border-t border-[#e7ecf3] pt-3 text-xs leading-5 text-[#596780]">
        Source : <a className="text-[#31569a] underline underline-offset-2" href={EUROSTAT_MARKET_SOURCE}>Eurostat · isoc_sk_oja2</a>
        {publication && Number.isFinite(publication.getTime()) ? ` · mise à jour le ${dateFormat.format(publication)}` : ""}
        {" · Statistiques en développement"}
      </p>
    </MarketPanel>
  );
}

function DetailedCareers() {
  return (
    <MarketPanel title="Volumes par métier" icon={<BriefcaseBusiness size={19} aria-hidden="true" />}>
      <p className="mt-3 text-sm leading-6 text-[#66748b]">
        France · douze mois achevés au T2 2026. Pour chaque code ROME, le tableau montre les offres publiées et le nombre de demandeurs d’emploi qui recherchent ce métier.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-[#596780]">
            <tr>
              <th scope="col" className="pb-2 pr-3 font-semibold">Métier et code ROME</th>
              <th scope="col" className="pb-2 pr-3 text-right font-semibold">Offres</th>
              <th scope="col" className="pb-2 text-right font-semibold">Candidats</th>
            </tr>
          </thead>
          <tbody>
            {careerCounts.map((row) => (
              <tr key={row.code} className="border-t border-[#e7ecf3]">
                <th scope="row" className="py-3 pr-3 font-semibold text-[#202c43]">
                  {row.title}<span className="block text-xs font-normal text-[#66748b]">{row.code}</span>
                </th>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-[#31569a]">{amount.format(row.offers)}</td>
                <td className="whitespace-nowrap py-3 text-right tabular-nums text-[#596780]">{amount.format(row.candidates)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 border-t border-[#e7ecf3] pt-3 text-xs leading-5 text-[#596780]">
        Source : France Travail, Métierscope, chiffres repris par la Grande École du Numérique. {" "}
        <a className="text-[#31569a] underline underline-offset-2" href={careersSource}>Voir le relevé</a>
        {" · "}<a className="text-[#31569a] underline underline-offset-2" href={dataCareersSource}>Détail des métiers data</a>
      </p>
    </MarketPanel>
  );
}

function LiveTechnologies({ market }: { market: LiveJobMarket }) {
  return (
    <MarketPanel title="Technologies dans les offres actives" icon={<Code2 size={20} aria-hidden="true" />}>
      {market.status === "ready" ? (
        <>
          <p className="mt-3 text-sm leading-6 text-[#66748b]">
            {amount.format(market.totalOffers)} offres IT en France dans le panel, relevées le {dateTimeFormat.format(new Date(market.observedAt))}.
            Une annonce peut mentionner plusieurs technologies.
          </p>
          {market.technologies.length > 0 ? (
            <ul className="mt-4">
              {market.technologies.map((technology) => (
                <li key={technology.label} className="border-t border-[#e7ecf3] py-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-[#202c43]">{technology.label}</span>
                    <span className="shrink-0 tabular-nums text-[#31569a]">{amount.format(technology.mentions)} / {amount.format(market.totalOffers)} · {formatShare(technology.share)}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e8edf5]" aria-hidden="true">
                    <div className="h-full rounded-full bg-[#4266b3]" style={{ width: `${technology.share}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-[#596780]">Aucune technologie suivie n’a été repérée dans les offres de ce relevé.</p>}
          <p className="mt-3 border-t border-[#e7ecf3] pt-3 text-xs leading-5 text-[#596780]">
            Panel : {market.sources.map((source, i) => <span key={source.url}>
              {i > 0 ? ", " : ""}<a className="text-[#31569a] underline underline-offset-2" href={source.url}>{source.label}</a>
            </span>)}.
            {market.unavailableSources.length > 0 && ` Relevé partiel : ${market.unavailableSources.join(", ")} indisponible(s).`}
          </p>
        </>
      ) : <p className="mt-4 rounded-xl bg-[#f5f7fb] p-4 text-sm text-[#596780]">
        {market.status === "unavailable" ? "Les flux d’annonces du panel sont indisponibles pour ce relevé." : "Les données apparaîtront dès qu’un flux d’annonces du panel sera connecté."}
      </p>}
    </MarketPanel>
  );
}

function RecentJobs({ market }: { market: LiveJobMarket }) {
  return (
    <MarketPanel title="Intitulés des offres du panel" icon={<BriefcaseBusiness size={19} aria-hidden="true" />}>
      {market.status === "ready" && market.jobs.length > 0 ? (
        <ul className="mt-4">
          {market.jobs.map((job) => (
            <li key={job.id} className="border-t border-[#e7ecf3] py-3">
              <a className="text-sm font-semibold text-[#31569a] underline-offset-2 hover:underline" href={job.url}>{job.title}</a>
              <p className="mt-1 text-xs text-[#66748b]">{job.sourceLabel} · {job.location}</p>
            </li>
          ))}
        </ul>
      ) : <p className="mt-3 text-sm text-[#596780]">Aucune offre du panel à afficher pour ce relevé.</p>}
    </MarketPanel>
  );
}

function Technologies({ market }: { market: TechnologyMarket }) {
  return (
    <MarketPanel title="Historique des stacks techniques" icon={<Code2 size={20} aria-hidden="true" />}>
      <p className="mt-3 text-sm leading-6 text-[#66748b]">
        Part des annonces du panel qui mentionnent chaque technologie. La tendance compare les trois derniers mois aux trois premiers de la période.
      </p>
      {market.status === "ready" ? (
        <>
          <p className="mt-2 text-xs font-semibold text-[#31569a]">
            {monthLabel(market.months[0])} à {monthLabel(market.months[market.months.length - 1])}
            {` · ${amount.format(market.totalOffers)} annonces IT distinctes par mois, cumulées sur la période`}
          </p>
          {market.rows.length > 0 ? (
            <ul className="mt-4">
              {market.rows.map((row) => (
                <TrendRow key={row.label} label={row.label} share={row.currentShare} change={row.changePoints}
                  history={row.points.map((share, index) => ({ label: monthLabel(market.months[index]), share }))} />
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-[#596780]">Aucune technologie mesurée sur cette période.</p>}
          <p className="mt-4 border-t border-[#e7ecf3] pt-3 text-xs text-[#596780]">
            Part affichée : trois derniers mois. Source : <a className="text-[#31569a] underline underline-offset-2" href={market.sourceUrl}>{market.sourceLabel}</a>.
          </p>
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-[#e4eaf3] bg-[#f5f7fb] p-4 text-sm leading-6 text-[#596780]">
          {market.status === "insufficient" ? (
            <p>{amount.format(market.availableMonths)} mois consécutifs disponibles sur les 12 requis
              {market.latestMonth ? `, jusqu’à ${monthLabel(market.latestMonth)}` : ""}.
              {" "}Source : <a className="text-[#31569a] underline underline-offset-2" href={market.sourceUrl}>{market.sourceLabel}</a>.
            </p>
          ) : <p>{market.status === "unavailable" ? "La source des technologies est temporairement indisponible." : "Les tendances par technologie s’afficheront lorsqu’un historique de douze mois d’annonces françaises sera disponible."}</p>}
          <a className="mt-2 inline-flex font-semibold text-[#31569a] underline underline-offset-2" href={skillsSource}>
            Explorer les compétences recherchées sur Skills-OVATE
          </a>
        </div>
      )}
    </MarketPanel>
  );
}

export default async function MarchePage() {
  // Les API sont consultées à l’ouverture de la page, après le build.
  await connection();
  const [careers, technologies, liveJobs] = await Promise.all([
    getEurostatMarket().catch(() => null),
    getTechnologyMarket(),
    getLiveJobMarket(),
  ]);

  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 bg-[#f5f7fb] text-[#202c43]">
      <div className="flex min-h-screen">
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1500px] px-5 py-7 sm:px-8 lg:px-12 lg:py-9">
            <Link href="/dashboard" className="mb-4 inline-flex text-sm font-semibold text-[#31569a] lg:hidden">← Tableau de bord</Link>
            <header className="flex items-start gap-4 rounded-2xl bg-[#243d78] p-6 text-white shadow-sm sm:p-8">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15" aria-hidden="true"><TrendingUp size={23} /></span>
              <div>
                <p className="text-xs font-bold tracking-widest text-[#c8d8f8]">FRANCE</p>
                <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Les tendances du marché IT</h1>
                <p className="mt-2 text-sm leading-6 text-[#e2eaff]">Suivez l’évolution des métiers et des technologies mentionnés dans les offres d’emploi.</p>
              </div>
            </header>
            <div className="mt-6 grid items-start gap-5 xl:grid-cols-2">
              <div className="space-y-5">
                <Careers market={careers} />
                <DetailedCareers />
              </div>
              <div className="space-y-5">
                <LiveTechnologies market={liveJobs} />
                <RecentJobs market={liveJobs} />
                <Technologies market={technologies} />
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}
