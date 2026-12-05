import "server-only";

export type TechnologyMarketRow = {
  label: string;
  points: (number | null)[];
  currentShare: number | null;
  changePoints: number | null;
};

export type TechnologyMarket =
  | { status: "unconfigured" }
  | { status: "unavailable" }
  | {
      status: "insufficient";
      sourceLabel: string;
      sourceUrl: string;
      availableMonths: number;
      latestMonth: string | null;
    }
  | {
      status: "ready";
      sourceLabel: string;
      sourceUrl: string;
      months: string[];
      totalOffers: number;
      rows: TechnologyMarketRow[];
    };

type Month = {
  month: string;
  itOffers: number;
  skills: Map<string, number>;
};

const monthFormat = /^[1-9]\d{3}-(?:0[1-9]|1[0-2])$/;
const parisMonthFormat = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Paris",
  year: "numeric",
  month: "2-digit",
});

function httpsUrl(value: unknown): URL | null {
  if (typeof value !== "string") return null;
  try {
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url : null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function isCount(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
}

function parseFeed(payload: unknown) {
  if (!isRecord(payload) || typeof payload.sourceLabel !== "string" || !Array.isArray(payload.months)) {
    return null;
  }
  const sourceLabel = payload.sourceLabel.trim();
  const sourceUrl = httpsUrl(payload.sourceUrl);
  if (!sourceLabel || !sourceUrl) return null;

  const months = new Map<string, Month>();
  for (const entry of payload.months as unknown[]) {
    if (
      !isRecord(entry) || typeof entry.month !== "string" || !monthFormat.test(entry.month) ||
      months.has(entry.month) || !isCount(entry.itOffers) || !isRecord(entry.skills)
    ) return null;

    const skills = new Map<string, number>();
    for (const [name, count] of Object.entries(entry.skills)) {
      const label = name.trim();
      if (!label || skills.has(label) || !isCount(count) || count > entry.itOffers) return null;
      skills.set(label, count);
    }

    months.set(entry.month, { month: entry.month, itOffers: entry.itOffers, skills });
  }

  return { sourceLabel, sourceUrl: sourceUrl.href, months: [...months.values()] };
}

function monthNumber(month: string) {
  return Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
}

function share(months: Month[], label: string): number | null {
  let matches = 0;
  let total = 0;
  for (const month of months) {
    const count = month.skills.get(label);
    if (count === undefined) return null;
    matches += count;
    total += month.itOffers;
  }
  return total > 0 ? (matches / total) * 100 : null;
}

export async function getTechnologyMarket(): Promise<TechnologyMarket> {
  const feedUrl = process.env.MARKET_TECH_FEED_URL?.trim();
  if (!feedUrl) return { status: "unconfigured" };
  const url = httpsUrl(feedUrl);
  if (!url) return { status: "unavailable" };

  try {
    const token = process.env.MARKET_TECH_FEED_TOKEN?.trim();
    const headers: Record<string, string> = { Accept: "application/json" };
    if (token) headers.Authorization = `Bearer ${token}`;

    const response = await fetch(url, {
      headers,
      redirect: "error",
      next: { revalidate: 3600 },
      signal: AbortSignal.timeout(8000),
    });
    if (!response.ok) return { status: "unavailable" };
    const feed = parseFeed(await response.json());
    if (!feed) return { status: "unavailable" };

    const currentMonth = parisMonthFormat.format(new Date());
    const completeMonths = feed.months
      .filter(({ month }) => month < currentMonth)
      .sort((a, b) => b.month.localeCompare(a.month));
    const newest = completeMonths[0];
    let availableMonths = 0;
    if (newest) {
      const latest = monthNumber(newest.month);
      for (const month of completeMonths) {
        if (latest - monthNumber(month.month) !== availableMonths) break;
        availableMonths += 1;
      }
    }

    if (availableMonths < 12) {
      return {
        status: "insufficient",
        sourceLabel: feed.sourceLabel,
        sourceUrl: feed.sourceUrl,
        availableMonths,
        latestMonth: newest?.month ?? null,
      };
    }

    const months = completeMonths.slice(0, 12).reverse();
    const first = months.slice(0, 3);
    const last = months.slice(-3);
    const labels = new Set(months.flatMap(({ skills }) => [...skills.keys()]));
    const rows = [...labels].map((label) => {
      const previousShare = share(first, label);
      const currentShare = share(last, label);
      return {
        label,
        points: months.map((month) => share([month], label)),
        currentShare,
        changePoints: previousShare !== null && currentShare !== null ? currentShare - previousShare : null,
      };
    }).sort((a, b) => (b.currentShare ?? -1) - (a.currentShare ?? -1) || a.label.localeCompare(b.label, "fr"));

    return {
      status: "ready",
      sourceLabel: feed.sourceLabel,
      sourceUrl: feed.sourceUrl,
      months: months.map(({ month }) => month),
      totalOffers: months.reduce((total, { itOffers }) => total + itOffers, 0),
      rows,
    };
  } catch {
    return { status: "unavailable" };
  }
}
