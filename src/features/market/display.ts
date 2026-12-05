// Liens et calculs d'affichage de l'analyse du profil, utilisables côté navigateur.
// Module autonome, sans import à l'exécution, pour être testé directement avec `node --test`.
import type { MarketFigures } from "./jobs";

/** Évolution des offres sur un an (0,06 pour +6 %), ou null si l'une des deux périodes manque. */
export function offersTrend(figures: MarketFigures | null) {
  const current = figures?.offres12Mois ?? null;
  const previous = figures?.offres12MoisPrecedent ?? null;
  return current === null || !previous ? null : (current - previous) / previous;
}

/** Offres en cours sur francetravail.fr pour un code ROME, en France entière ou dans un département. */
export function offersUrl(romeCode: string, departement?: string) {
  const url = new URL("https://candidat.francetravail.fr/offres/recherche");
  url.searchParams.set("motsCles", romeCode);
  url.searchParams.set("offresPartenaires", "true");
  url.searchParams.set("tri", "0");
  if (departement) url.searchParams.set("lieux", `${departement}D`);
  return url.href;
}

/** Chiffres clés publics du métier sur Data Emploi (France Travail), France entière. */
export function dataEmploiUrl(romeCode: string) {
  return `https://dataemploi.francetravail.fr/emploi/metier/chiffres-cles/NAT/FR/${encodeURIComponent(romeCode)}`;
}

/** Fiche d'une compétence sur le portail ESCO, en français. */
export function escoPage(uri: string) {
  return `https://esco.ec.europa.eu/fr/classification/skill?uri=${uri}`;
}
