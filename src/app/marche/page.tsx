import Link from "next/link";
import { connection } from "next/server";
import { ArrowDownRight, ArrowUpRight, BriefcaseBusiness, Code2, TrendingUp } from "lucide-react";
import { Suspense, type ReactNode } from "react";
import AppSidebar from "@/components/app-sidebar";
import { getEurostatMarket, type EurostatMarket } from "./marche-eurostat";
import { getFranceTravailOffers, type FranceTravailMarket } from "./marche-france-travail";
import { getMarketDomain, MARKET_DOMAINS, MARKET_SNAPSHOT_PERIOD, type MarketDomain } from "./marche-domaines";
import { getTechnologyTrends } from "./marche-tendances";
import type { TechnologyMarket } from "./marche-technologies";

export const metadata = { title: "Marché IT" };

const amount = new Intl.NumberFormat("fr-FR");
const decimal = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const signed = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1, signDisplay: "exceptZero" });
const monthFormat = new Intl.DateTimeFormat("fr-FR", { month: "short", year: "numeric", timeZone: "UTC" });
const dateFormat = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "Europe/Paris" });
const dateTimeFormat = new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Paris" });
const JOBS_PER_PAGE = 12;
const textLink = "font-semibold text-[#31569a] underline underline-offset-2";
const shortDate = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short", timeZone: "Europe/Paris" });

function quarterLabel(value: string) {
  const [year, quarter] = value.split("-");
  return quarter ? `T${quarter.slice(1)} ${year}` : value;
}

function quarterWindow(value: string) {
  const parsed = /^(\d{4})-Q([1-4])$/.exec(value);
  if (!parsed) return value;
  const year = Number(parsed[1]);
  const quarter = Number(parsed[2]);
  const firstYear = quarter === 4 ? year : year - 1;
  const firstQuarter = quarter === 4 ? 1 : quarter + 1;
  return `T${firstQuarter} ${firstYear} à T${quarter} ${year}`;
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
      {rounded > 0 ? "En hausse" : rounded < 0 ? "En baisse" : "Stable"}
      {` · ${signed.format(rounded)} pt${Math.abs(rounded) > 1 ? "s" : ""}`}
    </span>
  );
}

function MarketPanel({ title, icon, children }: { title: string; icon: ReactNode; children: ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-[#dce3ed] bg-white p-4 shadow-sm sm:p-5">
      <header className="flex items-center gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#edf2ff] text-[#31569a]">{icon}</span>
        <h2 className="text-xl font-semibold text-[#202c43]">{title}</h2>
      </header>
      {children}
    </section>
  );
}

function TrendRow({ label, share, previousShare, change, history }: {
  label: string;
  share: number | null;
  previousShare?: number | null;
  change: number | null;
  history: { label: string; share: number | null }[];
}) {
  return (
    <li className="border-t border-[#e7ecf3] py-3">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <h3 className="min-w-0 flex-1 text-sm font-semibold text-[#202c43]">{label}</h3>
        <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-[#31569a]">{formatShare(share)}</span>
        <ChangeBadge value={change} />
      </div>
      {previousShare != null && share !== null && (
        <p className="mt-1 text-xs text-[#596780]">Part précédente : {formatShare(previousShare)} → part actuelle : {formatShare(share)}</p>
      )}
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
    <MarketPanel title="Poids des familles de métiers IT" icon={<BriefcaseBusiness size={19} aria-hidden="true" />}>
      <p className="mt-3 text-sm leading-6 text-[#66748b]">
        Les 100 % correspondent aux annonces françaises du périmètre Eurostat classées comme métiers des TIC,
        réparties en sept groupes. Chaque point couvre quatre trimestres glissants.
      </p>
      <p className="mt-2 text-xs leading-5 text-[#596780]">Par exemple, une part qui passe de 40 % à 45 % gagne 5 points. Elle peut augmenter même si le nombre d’offres baisse, lorsque les autres familles baissent davantage.</p>
      {market?.period && market.rows.length > 0 ? (
        <>
          <dl className="mt-3 grid gap-2 rounded-lg bg-[#edf2ff] p-3 text-xs text-[#31569a] sm:grid-cols-2">
            <div><dt>Période actuelle</dt><dd className="font-bold">{quarterWindow(market.period)}</dd></div>
            {market.comparisonPeriod && <div><dt>Période précédente</dt><dd className="font-bold">{quarterWindow(market.comparisonPeriod)}</dd></div>}
          </dl>
          <ul className="mt-4">
            {market.rows.map((row) => (
              <TrendRow key={row.code} label={row.label} share={row.share} previousShare={row.previousShare} change={row.changePoints}
                history={row.history.map((point) => ({ label: quarterLabel(point.period), share: point.share }))} />
            ))}
          </ul>
        </>
      ) : <p className="mt-4 rounded-xl bg-[#f5f7fb] p-4 text-sm text-[#596780]">Les données Eurostat sont indisponibles pour le moment.</p>}
      <p className="mt-4 border-t border-[#e7ecf3] pt-3 text-xs leading-5 text-[#596780]">
        Source : Eurostat · isoc_sk_oja2
        {publication && Number.isFinite(publication.getTime()) ? ` · mise à jour le ${dateFormat.format(publication)}` : ""}
        {" · Statistiques en développement"}
      </p>
    </MarketPanel>
  );
}

function domainLink(domainId: string, pageNumber = 1, code?: string) {
  const query = new URLSearchParams({ domaine: domainId });
  if (code) query.set("metier", code);
  if (pageNumber > 1) query.set("page", String(pageNumber));
  return `/marche?${query.toString()}#offres`;
}

function DomainTabs({ selected }: { selected: MarketDomain }) {
  return (
    <nav aria-label="Domaines IT" className="mt-4 flex flex-wrap gap-2">
      {MARKET_DOMAINS.map((domain) => (
        <Link key={domain.id} href={domainLink(domain.id)} prefetch={false} aria-current={domain.id === selected.id ? "page" : undefined}
          className={`rounded-full border px-4 py-2 text-sm font-semibold ${domain.id === selected.id ? "border-[#243d78] bg-[#243d78] text-white" : "border-[#dce3ed] bg-white text-[#31569a] hover:border-[#31569a]"}`}>
          {domain.label}
        </Link>
      ))}
    </nav>
  );
}

function DetailedCareers({ domain }: { domain: MarketDomain }) {
  return (
    <MarketPanel title={`Volumes par métier · ${domain.label}`} icon={<BriefcaseBusiness size={19} aria-hidden="true" />}>
      <p className="mt-3 text-sm leading-6 text-[#66748b]">
        {domain.description} {MARKET_SNAPSHOT_PERIOD}. Clique sur un métier pour filtrer les offres.
      </p>
      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-xs text-[#596780]">
            <tr>
              <th scope="col" className="pb-2 pr-3 font-semibold">Métier et code ROME</th>
              <th scope="col" className="pb-2 pr-3 text-right font-semibold">Offres sur 12 mois</th>
              <th scope="col" className="pb-2 text-right font-semibold">Demandeurs d’emploi</th>
            </tr>
          </thead>
          <tbody>
            {domain.roles.map((row) => (
              <tr key={row.code} className="border-t border-[#e7ecf3]">
                <th scope="row" className="py-3 pr-3 font-semibold text-[#202c43]">
                  <Link className="text-[#31569a] underline-offset-2 hover:underline" href={domainLink(domain.id, 1, row.code)} prefetch={false}>{row.title}</Link>
                  <span className="block text-xs font-normal text-[#66748b]">{row.code}</span>
                </th>
                <td className="whitespace-nowrap py-3 pr-3 text-right tabular-nums text-[#31569a]">{row.offers === null ? "—" : amount.format(row.offers)}</td>
                <td className="whitespace-nowrap py-3 text-right tabular-nums text-[#596780]">{row.candidates === null ? "—" : amount.format(row.candidates)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-3 border-t border-[#e7ecf3] pt-3 text-xs leading-5 text-[#596780]">
        Les volumes par métier sont repris de Métierscope (France Travail). Le total des offres actives à droite correspond à la recherche en cours.
      </p>
    </MarketPanel>
  );
}

function LiveTechnologies({ market, selection }: { market: FranceTravailMarket; selection: string }) {
  return (
    <MarketPanel title="Technologies dans les offres actives" icon={<Code2 size={20} aria-hidden="true" />}>
      <p className="mt-2 text-sm font-semibold text-[#31569a]">{selection}</p>
      {market.status === "ready" ? (
        <>
          <p className="mt-3 text-sm leading-6 text-[#66748b]">
            {amount.format(market.analysedOffers)} offres analysées le {dateTimeFormat.format(new Date(market.observedAt))}.
            La part indique combien d’offres analysées citent la technologie. Une même offre peut en citer plusieurs.
          </p>
          {market.truncated && <p className="mt-2 text-xs leading-5 text-[#596780]">Ces chiffres décrivent les offres analysées et peuvent différer de l’ensemble des résultats du domaine.</p>}
          {market.technologies.length > 0 ? (
            <ul className="mt-4 max-h-[34rem] overflow-auto pr-2">
              {market.technologies.map((technology) => (
                <li key={technology.label} className="border-t border-[#e7ecf3] py-3">
                  <div className="flex items-center justify-between gap-3 text-sm">
                    <span className="font-semibold text-[#202c43]">{technology.label}</span>
                    <span className="shrink-0 tabular-nums text-[#31569a]">{amount.format(technology.mentions)} / {amount.format(market.analysedOffers)} · {formatShare(technology.share)}</span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-[#e8edf5]" aria-hidden="true">
                    <div className="h-full rounded-full bg-[#4266b3]" style={{ width: `${technology.share}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="mt-4 text-sm text-[#596780]">Aucune des technologies suivies n’a été repérée dans les dernières offres consultées.</p>}
        </>
      ) : <p className="mt-4 rounded-xl bg-[#f5f7fb] p-4 text-sm text-[#596780]">Les mentions seront calculées lorsque les annonces de France Travail seront accessibles.</p>}
    </MarketPanel>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint: string }) {
  return (
    <div className="rounded-xl border border-[#dce3ed] bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold text-[#596780]">{label}</p>
      <p className="mt-1 text-2xl font-bold tabular-nums text-[#243d78]">{value}</p>
      <p className="mt-0.5 text-xs text-[#66748b]">{hint}</p>
    </div>
  );
}

function Kpis({ market, selection }: { market: FranceTravailMarket; selection: string }) {
  const ready = market.status === "ready" ? market : null;
  const top = ready?.technologies[0];
  return (
    <section aria-label="Chiffres clés" className="mt-4">
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Kpi label="Offres actives" value={ready?.totalOffers != null ? amount.format(ready.totalOffers) : "—"} hint={selection} />
        <Kpi label="Offres analysées" value={ready ? amount.format(ready.analysedOffers) : "—"} hint="Descriptifs lus pour détecter les stacks" />
        <Kpi label="Stacks détectées" value={ready ? amount.format(ready.technologies.length) : "—"} hint="Sur les technologies suivies" />
        <Kpi label="Stack n°1" value={top ? top.label : "—"} hint={top ? `${formatShare(top.share)} des offres analysées` : "Données indisponibles"} />
      </div>
      {ready && <p className="mt-2 text-xs text-[#596780]">Relevé du {dateTimeFormat.format(new Date(ready.observedAt))}, actualisé toutes les 30 minutes.</p>}
    </section>
  );
}

function TopTitles({ market }: { market: FranceTravailMarket }) {
  if (market.status !== "ready" || market.titles.length === 0) return null;
  const max = market.titles[0].offers;
  return (
    <MarketPanel title="Intitulés de postes les plus demandés" icon={<BriefcaseBusiness size={19} aria-hidden="true" />}>
      <p className="mt-2 text-xs leading-5 text-[#596780]">Intitulés regroupés (mention H/F retirée) dans les offres analysées.</p>
      <ul className="mt-3">
        {market.titles.map((title) => (
          <li key={title.label} className="border-t border-[#e7ecf3] py-2">
            <div className="flex items-center justify-between gap-3 text-sm">
              <span className="min-w-0 flex-1 font-semibold text-[#202c43]">{title.label}</span>
              <span className="shrink-0 tabular-nums text-[#31569a]">{amount.format(title.offers)} offre{title.offers > 1 ? "s" : ""}</span>
            </div>
            <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-[#e8edf5]" aria-hidden="true">
              <div className="h-full rounded-full bg-[#4266b3]" style={{ width: `${(100 * title.offers) / max}%` }} />
            </div>
          </li>
        ))}
      </ul>
    </MarketPanel>
  );
}

function RecentJobs({ market, domain, code, pageNumber }: {
  market: FranceTravailMarket;
  domain: MarketDomain;
  code: string | undefined;
  pageNumber: number;
}) {
  const selectedRoles = code ? domain.roles.filter((role) => role.code === code) : domain.roles;
  const jobCount = market.status === "ready" ? market.jobs.length : 0;
  const pageCount = Math.max(1, Math.ceil(jobCount / JOBS_PER_PAGE));
  const currentPage = Math.min(pageNumber, pageCount);
  const offset = (currentPage - 1) * JOBS_PER_PAGE;
  const jobs = market.status === "ready" ? market.jobs.slice(offset, offset + JOBS_PER_PAGE) : [];
  const accessMessage = market.status === "forbidden" ? "France Travail a refusé l’accès à l’API Offres d’emploi. Vérifie le client et le scope dans les variables d’environnement."
    : market.status === "unavailable" ? "La recherche France Travail est temporairement indisponible. Recharge la page dans quelques instants."
    : "Renseigne FRANCE_TRAVAIL_CLIENT_ID et FRANCE_TRAVAIL_CLIENT_SECRET pour afficher les offres en direct.";

  return (
    <div id="offres" className="scroll-mt-24">
      <MarketPanel title="Offres d’emploi en direct" icon={<BriefcaseBusiness size={19} aria-hidden="true" />}>
        <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-bold text-[#31569a]">{domain.label}{code ? ` · ${selectedRoles[0]?.title ?? code}` : ""}</p>
          {code && <Link href={domainLink(domain.id)} prefetch={false} className={`text-xs ${textLink}`}>Tous les métiers du domaine</Link>}
        </div>
        {market.status === "ready" ? (
          <>
            <p className="mt-1 text-sm text-[#596780]">
              {market.totalOffers !== null ? `${amount.format(market.totalOffers)} offres actives. ` : ""}
              {`${amount.format(jobCount)} affichées, les plus récentes d’abord.`}
            </p>
            {jobs.length > 0 ? (
              <ul className="mt-3">
                {jobs.map((job) => (
                  <li key={job.id} className="border-t border-[#e7ecf3] py-3">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="min-w-0 flex-1 text-sm font-semibold text-[#202c43]">{job.title}</h3>
                      {job.publishedAt && !Number.isNaN(Date.parse(job.publishedAt)) && (
                        <span className="shrink-0 text-xs tabular-nums text-[#66748b]">{shortDate.format(new Date(job.publishedAt))}</span>
                      )}
                    </div>
                    <p className="mt-1 text-xs text-[#66748b]">{[job.company, job.location, job.contract].filter(Boolean).join(" · ")}</p>
                    <p className="mt-1 text-xs text-[#66748b]">
                      {[selectedRoles.find((role) => role.code === job.romeCode)?.title ?? job.romeCode, job.experience, job.salary].filter(Boolean).join(" · ")}
                    </p>
                    {job.stack.length > 0 && (
                      <ul className="mt-2 flex flex-wrap gap-1.5" aria-label="Stack détectée">
                        {job.stack.map((label) => (
                          <li key={label} className="rounded-full bg-[#edf2ff] px-2 py-0.5 text-[11px] font-semibold text-[#31569a]">{label}</li>
                        ))}
                      </ul>
                    )}
                    {job.description && (
                      <details className="mt-2 text-xs text-[#596780]">
                        <summary className="cursor-pointer font-semibold text-[#31569a]">Lire le descriptif</summary>
                        <p className="mt-2 whitespace-pre-line rounded-lg bg-[#f5f7fb] p-3 leading-5">{job.description}</p>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
            ) : <p className="mt-3 text-sm text-[#596780]">Aucune annonce à afficher pour cette sélection.</p>}
            {pageCount > 1 && <nav aria-label="Pages d’offres" className="mt-2 flex items-center justify-between gap-3 text-xs text-[#596780]">
              <span>{currentPage > 1 && <Link className={textLink} href={domainLink(domain.id, currentPage - 1, code)} prefetch={false}>← Précédent</Link>}</span>
              <span>Page {currentPage} / {pageCount}</span>
              <span>{currentPage < pageCount && <Link className={textLink} href={domainLink(domain.id, currentPage + 1, code)} prefetch={false}>Suivant →</Link>}</span>
            </nav>}
          </>
        ) : <p className="mt-3 rounded-xl bg-[#f5f7fb] p-4 text-sm leading-6 text-[#596780]">{accessMessage}</p>}
        <p className="mt-3 border-t border-[#e7ecf3] pt-2 text-xs text-[#596780]">Source : API Offres d’emploi de France Travail, interrogée en direct.</p>
      </MarketPanel>
    </div>
  );
}

function Technologies({ market, selection }: { market: TechnologyMarket; selection: string }) {
  return (
    <MarketPanel title="Hausse et déclin des stacks · 12 mois" icon={<Code2 size={20} aria-hidden="true" />}>
      <p className="mt-2 text-sm font-semibold text-[#31569a]">{selection}</p>
      <p className="mt-1 text-sm leading-6 text-[#66748b]">
        Part des offres du mois qui mentionnent la technologie. La tendance compare la moyenne des trois derniers mois à celle des trois premiers.
      </p>
      {market.status === "ready" ? (
        <>
          <p className="mt-2 text-xs font-semibold text-[#31569a]">
            {monthLabel(market.months[0])} à {monthLabel(market.months[market.months.length - 1])}
            {` · ${amount.format(market.totalOffers)} offres publiées sur la période`}
          </p>
          {market.rows.length > 0 ? (
            <ul className="mt-3 max-h-[40rem] overflow-auto pr-2">
              {market.rows.map((row) => (
                <TrendRow key={row.label} label={row.label} share={row.currentShare} previousShare={row.currentShare === null || row.changePoints === null ? null : row.currentShare - row.changePoints} change={row.changePoints}
                  history={row.points.map((share, index) => ({ label: monthLabel(market.months[index]), share }))} />
              ))}
            </ul>
          ) : <p className="mt-3 text-sm text-[#596780]">Aucune technologie mesurée sur cette période.</p>}
          <p className="mt-3 border-t border-[#e7ecf3] pt-2 text-xs leading-5 text-[#596780]">
            Source : {market.sourceLabel}. Les offres expirées disparaissent de l’API : les mois anciens sont légèrement sous-estimés, lis les tendances comme des ordres de grandeur. Une recherche par mot-clé peut compter une mention hors stack.
          </p>
        </>
      ) : (
        <p className="mt-3 rounded-xl border border-[#e4eaf3] bg-[#f5f7fb] p-4 text-sm leading-6 text-[#596780]">
          {market.status === "unavailable" ? "Le calcul des tendances est temporairement indisponible." : "Renseigne les identifiants France Travail pour calculer les tendances."}
        </p>
      )}
    </MarketPanel>
  );
}

async function TechnologyTrends({ codes, selection }: { codes: string[]; selection: string }) {
  return <Technologies market={await getTechnologyTrends(codes)} selection={selection} />;
}

function TrendsFallback() {
  return (
    <MarketPanel title="Hausse et déclin des stacks · 12 mois" icon={<Code2 size={20} aria-hidden="true" />}>
      <p className="mt-3 animate-pulse rounded-xl bg-[#f5f7fb] p-4 text-sm text-[#596780]">Calcul en direct des tendances sur 12 mois… Le premier chargement peut prendre une minute, les suivants sont instantanés.</p>
    </MarketPanel>
  );
}

export default async function MarchePage({ searchParams }: {
  searchParams: Promise<{ domaine?: string | string[]; metier?: string | string[]; page?: string | string[] }>;
}) {
  // Les API sont consultées à l’ouverture de la page, après le build.
  await connection();
  const query = await searchParams;
  const domain = getMarketDomain(query.domaine);
  const role = typeof query.metier === "string" ? domain.roles.find((entry) => entry.code === query.metier) : undefined;
  const requestedPage = typeof query.page === "string" ? Number(query.page) : 1;
  const pageNumber = Number.isSafeInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const romeCodes = role ? [role.code] : domain.roles.map((entry) => entry.code);
  const trendCodes = [...(role ? [role] : domain.roles)].sort((a, b) => (b.offers ?? 0) - (a.offers ?? 0)).slice(0, 3).map((entry) => entry.code);
  const selection = role?.title ?? domain.label;
  const [careers, liveJobs] = await Promise.all([
    getEurostatMarket().catch(() => null),
    getFranceTravailOffers(romeCodes),
  ]);

  return (
    <div className="relative left-1/2 w-screen -translate-x-1/2 bg-[#f5f7fb] text-[#202c43]">
      <div className="flex min-h-screen">
        <AppSidebar />
        <main className="min-w-0 flex-1">
          <div className="mx-auto max-w-[1900px] px-4 py-5 sm:px-6 lg:px-8 lg:py-6">
            <Link href="/dashboard" className="mb-4 inline-flex text-sm font-semibold text-[#31569a] lg:hidden">← Tableau de bord</Link>
            <header className="flex items-start gap-4 rounded-2xl bg-[#243d78] p-5 text-white shadow-sm sm:p-6">
              <span className="grid size-12 shrink-0 place-items-center rounded-full bg-white/15" aria-hidden="true"><TrendingUp size={23} /></span>
              <div>
                <p className="text-xs font-bold tracking-widest text-[#c8d8f8]">FRANCE</p>
                <h1 className="mt-1 text-2xl font-semibold sm:text-3xl">Les tendances du marché IT</h1>
                <p className="mt-2 text-sm leading-6 text-[#e2eaff]">Suivez l’évolution des métiers et des technologies mentionnés dans les offres d’emploi.</p>
              </div>
            </header>
            <DomainTabs selected={domain} />
            <Kpis market={liveJobs} selection={selection} />
            <div className="mt-4 grid items-start gap-4 xl:grid-cols-[minmax(0,4fr)_minmax(0,7fr)]">
              <div className="space-y-4">
                <DetailedCareers domain={domain} />
                <TopTitles market={liveJobs} />
                <Careers market={careers} />
              </div>
              <div className="space-y-4">
                <RecentJobs market={liveJobs} domain={domain} code={role?.code} pageNumber={pageNumber} />
                <div className="grid items-start gap-4 2xl:grid-cols-2">
                  <LiveTechnologies market={liveJobs} selection={selection} />
                  <Suspense key={trendCodes.join(",")} fallback={<TrendsFallback />}>
                    <TechnologyTrends codes={trendCodes} selection={selection} />
                  </Suspense>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
}