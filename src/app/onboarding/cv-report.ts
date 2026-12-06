// Rapport texte de l’analyse du CV. Tout est construit dans le navigateur : rien n’est envoyé à un serveur.
import { redactCvText } from "@/features/cv/redact";
import { offersTrend } from "@/features/market/display";
import type { MarketFitResult } from "@/features/market/jobs";

const number = new Intl.NumberFormat("fr-FR");
const ratio = new Intl.NumberFormat("fr-FR", { maximumFractionDigits: 1 });
const signedPercent = new Intl.NumberFormat("fr-FR", { style: "percent", signDisplay: "exceptZero", maximumFractionDigits: 0 });
const dateTime = new Intl.DateTimeFormat("fr-FR", { dateStyle: "long", timeStyle: "short" });

const line = "=".repeat(64);
const thin = "-".repeat(64);
const value = (input: number | null | undefined, fallback = "n/d") => (input == null ? fallback : number.format(input));
const list = (items: readonly string[] | undefined, fallback = "aucun") => (items?.length ? items.join(", ") : fallback);

function title(text: string) {
  return `\n${line}\n${text.toUpperCase()}\n${line}\n`;
}

export function buildAnalysisReport(cvText: string, result: MarketFitResult, analysedAt = new Date()) {
  const out: string[] = [];
  out.push(`${line}\nSKILLTRACK · ANALYSE DU PROFIL\n${line}`);
  out.push(`Généré le : ${dateTime.format(analysedAt)}`);
  out.push("Les données personnelles détectées dans le CV ont été masquées.");

  // --- Compétences
  out.push(title(`Compétences repérées (${result.skills.length})`));
  if (result.skills.length === 0) out.push("Aucune compétence du numérique repérée.");
  result.skills.forEach((skill, index) => {
    const names = skill.matches.map(({ name }) => name).join(", ");
    out.push(`${index + 1}. ${names}`);
    out.push(`   ESCO : ${skill.esco ? `${skill.esco.label} (${skill.esco.uri})` : "hors référentiel ESCO"}`);
  });

  // --- Métiers cibles
  out.push(title(`Métiers cibles (${result.jobs.length})`));
  if (result.jobs.length === 0) out.push("Aucun métier du catalogue proposé pour ce profil.");
  result.jobs.forEach((job, index) => {
    const market = job.market;
    const trend = offersTrend(market);
    out.push(`${thin}\n${index + 1}. ${job.label}${index === 0 ? "  [RECOMMANDÉ]" : ""}`);
    out.push(`   Code ROME : ${job.code}`);
    out.push(`   Compatibilité : ${job.score}/100 · Adéquation : ${job.fit} %`);
    out.push(`   Offres sur 12 mois : ${value(market?.offres12Mois)}${market?.offres12MoisPrecedent != null ? ` (contre ${value(market.offres12MoisPrecedent)} la période précédente)` : ""}`);
    out.push(`   Évolution sur un an : ${trend === null ? "n/d" : signedPercent.format(trend)}`);
    out.push(`   Demandeurs d’emploi sur 12 mois : ${value(market?.demandeurs12Mois)}`);
    out.push(`   Offres par demandeur : ${market?.offres12Mois != null && market.demandeurs12Mois ? ratio.format(market.offres12Mois / market.demandeurs12Mois) : "n/d"}`);
    out.push(`   Difficulté de recrutement : ${job.tensionLabel ?? "n/d"}`);

    out.push("   Compétences : profil / attendu");
    for (const axis of job.axes) {
      out.push(`     - ${axis.label} : ${axis.score} % / ${axis.expected} %`);
      out.push(`         repéré : ${list(axis.found, "rien")}`);
      if (axis.missing.length > 0) out.push(`         pistes : ${list(axis.missing)}`);
    }

    const gaps = job.axes.filter(({ score, expected }) => score < expected)
      .sort((a, b) => b.expected - b.score - (a.expected - a.score));
    out.push(`   Écarts à combler : ${gaps.length ? gaps.slice(0, 3).map((axis) => `${axis.label} (${axis.score} % pour ${axis.expected} % attendus)`).join(" ; ") : "aucun"}`);
  });

  // --- Sources
  out.push(title("Sources et méthode"));
  out.push(`Source du marché : ${result.source}${result.snapshotLabel ? ` · ${result.snapshotLabel}` : ""}`);
  out.push("Compétences : mots-clés repérés dans le CV, rattachés au référentiel européen ESCO.");
  out.push("Adéquation : part des compétences clés du métier couvertes. Compatibilité : adéquation pondérée par le marché du métier.");

  // --- CV masqué
  out.push(title("Texte du CV (masqué)"));
  out.push(redactCvText(cvText).trim() || "(vide)");

  // --- Données brutes
  out.push(title("Données brutes de l’analyse (JSON)"));
  out.push(JSON.stringify(result, null, 2));

  return `${out.join("\n")}\n`;
}

export function downloadTextFile(content: string, filename: string) {
  // Le BOM UTF-8 évite les accents cassés dans le Bloc-notes Windows.
  const blob = new Blob(["\uFEFF", content], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}