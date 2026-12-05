import "server-only";
import { z } from "zod";
import {
  pickJobseekers, pickOffers, pickRecruitmentDifficulty, type IndicatorRow,
} from "@/features/market/indicators";
import type { MarketFigures } from "@/features/market/jobs";

// API « Marché du travail » de France Travail : https://francetravail.io/produits-partages/catalogue/marche-travail
// Facultative : elle exige une application France Travail. Sans identifiants, l'analyse s'appuie sur
// le relevé Data Emploi intégré (MARKET_SNAPSHOT), qui ne demande aucune connexion.
const tokenUrl = "https://authentification-partenaire.francetravail.io/connexion/oauth2/access_token?realm=%2Fpartenaire";
const indicatorUrl = "https://api.francetravail.io/partenaire/stats-offres-demandes-emploi/v1/indicateur";
const scope = "api_stats-offres-demandes-emploiv1 offresetdemandesemploi";
const france = { codeTypeTerritoire: "NAT", codeTerritoire: "FR" } as const;
const cacheDuration = 24 * 60 * 60 * 1000; // Données trimestrielles : une journée de cache suffit.
const requestTimeout = 8_000;

const settingsSchema = z.object({
  clientId: z.string().trim().min(1),
  clientSecret: z.string().trim().min(1),
});

export type FranceTravailSettings = z.infer<typeof settingsSchema>;

export function getFranceTravailSettings(): FranceTravailSettings | undefined {
  return settingsSchema.safeParse({
    clientId: process.env.FRANCE_TRAVAIL_CLIENT_ID,
    clientSecret: process.env.FRANCE_TRAVAIL_CLIENT_SECRET,
  }).data;
}

const optionalNumber = z.unknown().transform((value) => {
  if (value === null || value === undefined || value === "") return undefined;
  const number = typeof value === "number" ? value : Number(value);
  return Number.isFinite(number) ? number : undefined;
});
const optionalText = z.string().optional().catch(undefined);
const rowSchema = z.object({
  codeNomenclature: optionalText,
  libNomenclature: optionalText,
  codePeriode: optionalText,
  libPeriode: optionalText,
  valeurPrincipaleNombre: optionalNumber,
  valeurPrincipaleDecimale: optionalNumber,
  valeurPrincipaleRang: optionalNumber,
  valeurPrincipaleTaux: optionalNumber,
  valeurPrincipaleMontant: optionalNumber,
});
const indicatorSchema = z.object({ listeValeursParPeriode: z.array(rowSchema).catch([]) });
const tokenSchema = z.object({
  access_token: z.string().min(1),
  expires_in: z.coerce.number().positive().catch(1_200),
});

let token: { value: string; expiresAt: number } | undefined;
let pendingToken: Promise<string> | undefined;
const cache = new Map<string, { figures: MarketFigures; expiresAt: number }>();

async function requestToken(settings: FranceTravailSettings) {
  const response = await fetch(tokenUrl, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded", Accept: "application/json" },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      client_id: settings.clientId,
      client_secret: settings.clientSecret,
      scope,
    }),
    cache: "no-store",
    signal: AbortSignal.timeout(requestTimeout),
  });
  if (!response.ok) {
    throw new Error(`France Travail refuse l’authentification (${response.status}). Vérifiez les identifiants et l’abonnement à l’API Marché du travail.`);
  }
  const parsed = tokenSchema.parse(await response.json());
  token = { value: parsed.access_token, expiresAt: Date.now() + parsed.expires_in * 1000 };
  return token.value;
}

async function accessToken(settings: FranceTravailSettings) {
  if (token && token.expiresAt - 60_000 > Date.now()) return token.value;
  pendingToken ??= requestToken(settings).finally(() => {
    pendingToken = undefined;
  });
  return pendingToken;
}

async function indicator(path: string, criteria: Record<string, unknown>, settings: FranceTravailSettings): Promise<IndicatorRow[]> {
  const response = await fetch(`${indicatorUrl}/${path}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${await accessToken(settings)}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(criteria),
    cache: "no-store",
    signal: AbortSignal.timeout(requestTimeout),
  });
  if (response.status === 401) token = undefined;
  // 204 : aucune donnée ; 404 : code ROME absent de l'indicateur.
  if (response.status === 204 || response.status === 404) return [];
  if (!response.ok) throw new Error(`France Travail ${path} : réponse ${response.status}.`);
  return indicatorSchema.parse(await response.json()).listeValeursParPeriode;
}

/** Offres, demandeurs et difficulté de recrutement pour un code ROME, France entière. */
export async function fetchMarketFigures(romeCode: string, settings: FranceTravailSettings): Promise<MarketFigures> {
  const cached = cache.get(romeCode);
  if (cached && cached.expiresAt > Date.now()) return cached.figures;

  const activity = { ...france, codeTypeActivite: "ROME", codeActivite: romeCode };
  const [offers, jobseekers, difficulty] = await Promise.all([
    indicator("stat-offres", {
      ...activity, codeTypePeriode: "TRIMESTRE", codeTypeNomenclature: "ORIGINEOFF", sansCaracteristiques: true,
    }, settings),
    indicator("stat-demandeurs-entrant", {
      ...activity, codeTypePeriode: "TRIMESTRE", codeTypeNomenclature: "CATCAND", dernierePeriode: true, sansCaracteristiques: true,
    }, settings),
    indicator("stat-perspective-employeur", {
      ...activity, codeTypePeriode: "ANNEE", codeTypeNomenclature: "TYPE_TENSION", dernierePeriode: true,
    }, settings),
  ]);
  const offersValue = pickOffers(offers);
  const jobseekersValue = pickJobseekers(jobseekers);
  const difficultyValue = pickRecruitmentDifficulty(difficulty);
  const figures: MarketFigures = {
    offres12Mois: offersValue.value,
    offres12MoisPrecedent: offersValue.previous,
    demandeurs12Mois: jobseekersValue.value,
    tension: difficultyValue.value,
    periodeOffres: offersValue.period,
    periodeOffresPrecedente: offersValue.previousPeriod,
    periodeTension: difficultyValue.period,
  };
  if (figures.offres12Mois === null && figures.demandeurs12Mois === null && figures.tension === null) {
    throw new Error(`France Travail ne fournit aucune donnée pour ${romeCode}.`);
  }
  cache.set(romeCode, { figures, expiresAt: Date.now() + cacheDuration });
  return figures;
}
