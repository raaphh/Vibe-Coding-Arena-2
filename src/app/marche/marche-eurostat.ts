export const EUROSTAT_MARKET_SOURCE =
  "https://ec.europa.eu/eurostat/databrowser/view/isoc_sk_oja2/default/table?lang=fr";

const EUROSTAT_MARKET_API =
  "https://ec.europa.eu/eurostat/api/dissemination/statistics/1.0/data/isoc_sk_oja2?lang=FR&geo=FR&lastTimePeriod=12";

export type MarketCareer = {
  code: string;
  label: string;
  share: number | null;
  previousShare: number | null;
  changePoints: number | null;
  history: { period: string; share: number | null }[];
};

export type EurostatMarket = {
  period: string | null;
  comparisonPeriod: string | null;
  updatedAt: string | null;
  rows: MarketCareer[];
};

type Category = {
  index: Record<string, number> | string[];
  label?: Record<string, string>;
};

type EurostatDataset = {
  id: string[];
  size: number[];
  dimension: Record<string, { category: Category }>;
  value?: Record<string, number | null> | (number | null)[];
  updated?: string;
};

function categoryIndex(category: Category) {
  return Array.isArray(category.index)
    ? new Map(category.index.map((code, index) => [code, index] as const))
    : new Map(Object.entries(category.index));
}

function readDataset(dataset: EurostatDataset): EurostatMarket {
  if (
    !Array.isArray(dataset.id) || !Array.isArray(dataset.size) ||
    dataset.id.length !== dataset.size.length || !dataset.dimension
  ) {
    throw new Error("Format des données Eurostat inattendu.");
  }

  const indexes = new Map(dataset.id.map((dimension) => {
    const category = dataset.dimension[dimension]?.category;
    if (!category?.index) throw new Error("Catégorie Eurostat manquante.");
    return [dimension, categoryIndex(category)] as const;
  }));
  const occupations = indexes.get("isco08");
  const time = indexes.get("time");

  if (!occupations || !time || !indexes.get("geo")?.has("FR") ||
      !indexes.get("freq")?.has("Q") || !indexes.get("unit")?.has("PC")) {
    throw new Error("Série trimestrielle Eurostat introuvable pour la France.");
  }

  const periods = [...time.keys()]
    .filter((period) => /^\d{4}-Q[1-4]$/.test(period))
    .sort();
  const codes = [...occupations.keys()].filter((code) => code !== "TOTAL");

  function readShare(occupation: string, period: string) {
    const coordinates: Record<string, string> = {
      geo: "FR", freq: "Q", unit: "PC", isco08: occupation, time: period,
    };
    let flatIndex = 0;
    for (const [dimensionIndex, dimension] of dataset.id.entries()) {
      const position = indexes.get(dimension)?.get(coordinates[dimension]);
      if (position === undefined) return null;
      // JSON-stat stores the last dimension as the fastest varying coordinate.
      flatIndex = flatIndex * dataset.size[dimensionIndex] + position;
    }
    const values = dataset.value;
    const value = Array.isArray(values) ? values[flatIndex] : values?.[String(flatIndex)];
    return typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? value : null;
  }

  const publishedPeriods = periods.filter((period) => codes.some((code) => readShare(code, period) !== null));
  const period = publishedPeriods.at(-1) ?? null;
  const comparisonPeriod = period ? `${Number(period.slice(0, 4)) - 1}${period.slice(4)}` : null;
  const latestPeriods = publishedPeriods.slice(-4);
  const labels = dataset.dimension.isco08.category.label;

  const rows = codes.map((code): MarketCareer => {
    const share = period ? readShare(code, period) : null;
    const previousShare = comparisonPeriod ? readShare(code, comparisonPeriod) : null;
    return {
      code,
      label: labels?.[code] ?? code,
      share,
      previousShare,
      changePoints: share === null || previousShare === null ? null : Math.round((share - previousShare) * 10) / 10,
      history: latestPeriods.map((period) => ({ period, share: readShare(code, period) })),
    };
  });

  return { period, comparisonPeriod, updatedAt: dataset.updated ?? null, rows };
}

export async function getEurostatMarket(): Promise<EurostatMarket> {
  const response = await fetch(EUROSTAT_MARKET_API, {
    headers: { Accept: "application/json" },
    next: { revalidate: 21600 },
    signal: AbortSignal.timeout(8000),
  });

  if (!response.ok) throw new Error(`L’API Eurostat est indisponible (HTTP ${response.status}).`);

  return readDataset(await response.json() as EurostatDataset);
}
