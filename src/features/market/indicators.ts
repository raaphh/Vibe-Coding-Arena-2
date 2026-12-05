// Lecture des réponses de l'API France Travail « Marché du travail » (stats-offres-demandes-emploi v1).
// Module autonome, sans import, pour être testé directement avec `node --test`.

export type IndicatorRow = {
  codeNomenclature?: string;
  libNomenclature?: string;
  codePeriode?: string;
  libPeriode?: string;
  valeurPrincipaleNombre?: number;
  valeurPrincipaleDecimale?: number;
  valeurPrincipaleRang?: number;
  valeurPrincipaleTaux?: number;
  valeurPrincipaleMontant?: number;
};

export type PickedValue = { value: number | null; period: string | null };

function latestFirst(rows: IndicatorRow[]) {
  // Codes de période « 2026T2 » ou « 2025 » : l'ordre alphabétique suit l'ordre chronologique.
  return [...rows].sort((a, b) => (b.codePeriode ?? "").localeCompare(a.codePeriode ?? ""));
}

function periodOf(row: IndicatorRow | undefined) {
  return row ? row.libPeriode ?? row.codePeriode ?? null : null;
}

function nomenclature(row: IndicatorRow) {
  return (row.libNomenclature ?? "").toLowerCase();
}

function sameQuarterLastYear(period: string | undefined) {
  const match = /^(\d{4})(T[1-4])$/.exec(period ?? "");
  return match ? `${Number(match[1]) - 1}${match[2]}` : undefined;
}

/** OFF_1 : offres diffusées sur les 12 derniers mois (toutes origines), et un an plus tôt. */
export function pickOffers(rows: IndicatorRow[]): PickedValue & { previous: number | null; previousPeriod: string | null } {
  const matching = latestFirst(rows.filter((row) => row.codeNomenclature === "TOFF-CUMUL12MOIS"
    || (nomenclature(row).includes("12 derniers mois") && nomenclature(row).includes("toutes"))));
  const [latest] = matching;
  const previousCode = sameQuarterLastYear(latest?.codePeriode);
  const previous = previousCode ? matching.find((row) => row.codePeriode === previousCode) : undefined;
  return {
    value: latest?.valeurPrincipaleNombre ?? null,
    previous: previous?.valeurPrincipaleNombre ?? null,
    period: periodOf(latest),
    previousPeriod: previous?.valeurPrincipaleNombre === undefined ? null : periodOf(previous),
  };
}

/** DE_5 : demandeurs d'emploi inscrits sur ce métier au cours des 12 derniers mois. */
export function pickJobseekers(rows: IndicatorRow[]): PickedValue {
  const [latest] = latestFirst(rows.filter((row) => row.codeNomenclature === "CUMUL 12 MOIS"
    || nomenclature(row).includes("12 derniers mois")));
  return { value: latest?.valeurPrincipaleNombre ?? null, period: periodOf(latest) };
}

/** PERSP_2 : indicateur principal de difficulté de recrutement, de 1 (très faible) à 5 (très élevée). */
export function pickRecruitmentDifficulty(rows: IndicatorRow[]): PickedValue {
  const [latest] = latestFirst(rows.filter((row) => row.codeNomenclature === "PERSPECTIVE"
    || nomenclature(row).includes("principal")));
  const value = [
    latest?.valeurPrincipaleRang,
    latest?.valeurPrincipaleNombre,
    latest?.valeurPrincipaleDecimale,
    latest?.valeurPrincipaleTaux,
    latest?.valeurPrincipaleMontant,
  ].find((candidate) => candidate !== undefined && candidate >= 1 && candidate <= 5);
  return { value: value === undefined ? null : Math.round(value), period: periodOf(latest) };
}
