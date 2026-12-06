"use client";

import { useEffect, useState, type FormEvent } from "react";
import * as mammoth from "mammoth";
import {
  CV_NO_FILE,
  CV_TOO_LARGE,
  MAX_CV_BYTES,
  MAX_CV_SIZE_MB,
} from "@/features/cv/import";
import { redactCvText } from "@/features/cv/redact";
import { readProfile, updateProfile } from "@/features/profile/store";
import { clearDashboardAnalysis } from "@/features/profile/analysis-store";

// Le worker PDF.js est servi localement depuis /public ; aucun document n’est envoyé à une API.

type ExtractedCv = { text: string; pageCount: number | null };

async function extractPdf(file: File): Promise<ExtractedCv> {
  const { getDocument, GlobalWorkerOptions } = await import("pdfjs-dist");
  GlobalWorkerOptions.workerSrc = "/pdf.worker.mjs";

  const pdf = await getDocument({ data: await file.arrayBuffer() }).promise;
  const pages: string[] = [];

  for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
    const page = await pdf.getPage(pageNumber);
    const content = await page.getTextContent();

    pages.push(
      content.items
        .map((item) => ("str" in item ? item.str : ""))
        .join(" "),
    );
  }

  return { text: pages.join("\n\n"), pageCount: pdf.numPages };
}

async function extractDocx(file: File): Promise<ExtractedCv> {
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return { text: result.value, pageCount: null };
}

const demoCv: ExtractedCv = {
  pageCount: null,
  text: `PROFIL
Étudiant en cinquième année d'informatique, à la recherche d’un stage de fin d’études.

COMPÉTENCES TECHNIQUES
C, C++, Python, TypeScript, JavaScript, Svelte, Linux, Docker, MySQL, SQLite, PostgreSQL, API REST et DevOps avec GitHub Actions.

EXPÉRIENCE
Stage de quatre mois : création d’un site web pour centraliser et automatiser des tâches réseau.

FORMATION ET PROJETS
Algorithmique, administration système et réseau, création de machines virtuelles, programmation graphique et orientée objet.
Projets : jeux d’arcade, application de communication en réseau, automatisation de tâches via une application web et intelligence artificielle pour un jeu de stratégie.
Cours : développement logiciel, cybersécurité et réseaux.

LANGUES
Français et anglais (B2).

COMPÉTENCES TRANSVERSALES
Travail en équipe, communication, curiosité et adaptabilité.`,
};

export default function CvImport() {
  const [draft, setDraft] = useState<ExtractedCv | null>(demoCv);
  const [initialized, setInitialized] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    const text = readProfile().text;
    if (text) setDraft({ text, pageCount: null });
    setInitialized(true);
  }, []);

  useEffect(() => {
    if (!initialized) return;
    updateProfile({ text: draft?.text ?? "", origin: "cv", busy: pending });
  }, [draft, pending, initialized]);

  async function importCv(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = event.currentTarget;
    const file = new FormData(form).get("cv");
    setError("");
    setNotice("");

    if (!(file instanceof File) || !file.name) {
      setError(CV_NO_FILE);
      return;
    }
    if (!file.size) {
      setError(CV_NO_FILE);
      return;
    }
    if (file.size > MAX_CV_BYTES) {
      setError(CV_TOO_LARGE);
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase();
    if (extension !== "pdf" && extension !== "docx") {
      setError("Sans appel serveur, seuls les fichiers PDF et DOCX peuvent être lus. Enregistrez un fichier .doc au format .docx puis réessayez.");
      return;
    }

    setPending(true);
    try {
      const extracted = extension === "pdf" ? await extractPdf(file) : await extractDocx(file);
      const text = redactCvText(extracted.text).trim();
      if (!text) {
        setError("Aucun texte n’a été trouvé. Le PDF est peut-être un scan image ; utilisez un PDF avec texte sélectionnable ou un DOCX.");
        return;
      }
      clearDashboardAnalysis();
      updateProfile({ skills: [], jobTitle: "" });
      setDraft({ ...extracted, text });
      setNotice("CV lu dans le navigateur. Le texte masqué reste temporaire sur cette page.");
      form.reset();
    } catch (cause) {
      setError(cause instanceof Error ? `Lecture impossible : ${cause.message}` : "La lecture du CV a échoué.");
    } finally {
      setPending(false);
    }
  }

  function maskText() {
    if (!draft) return;
    setDraft({ ...draft, text: redactCvText(draft.text) });
    setNotice("Les données personnelles détectées ont été masquées.");
  }

  function exportText() {
    if (!draft?.text.trim()) return;
    const safeText = redactCvText(draft.text);
    setDraft({ ...draft, text: safeText });
    const blob = new Blob([safeText], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "skilltrack-cv-masque.txt";
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    URL.revokeObjectURL(url);
    setNotice("Votre CV masqué a été téléchargé.");
  }

  function clearDraft() {
    clearDashboardAnalysis();
    updateProfile({ skills: [], jobTitle: "" });
    setDraft(null);
    setError("");
    setNotice("Le texte a été effacé de cette page.");
  }

  return (
    <section id="cv" className="panel min-w-0 rounded-2xl border border-[#dce3ed] bg-white p-5 shadow-[0_2px_8px_rgba(27,45,79,0.03)] sm:p-7" aria-labelledby="cv-import-heading">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eaf0fc] text-sm font-bold text-[#34589e]">CV</span>
        <div>
          <h2 id="cv-import-heading" className="text-xl font-semibold text-[#26344f]">{draft ? "CV prêt à analyser" : "Importer mon CV"}</h2>
        </div>
      </div>

      {!draft && (
        <>
          <div className="mt-5 rounded-xl border border-[#dbe3f0] bg-[#f7f9fd] p-4 text-sm leading-6 text-[#4e5e7b]">
            Formats acceptés : PDF avec texte sélectionnable et DOCX · {MAX_CV_SIZE_MB} Mo maximum.
            <br />
            Les PDF scannés et les anciens fichiers DOC nécessitent une conversion préalable.
          </div>
          <form className="mt-5 grid gap-3" onSubmit={importCv} aria-busy={pending}>
            <label htmlFor="cv-file" className="text-sm font-semibold text-[#26344f]">Fichier du CV</label>
            <input id="cv-file" name="cv" type="file" disabled={pending} accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document"
              className="w-full min-w-0 rounded-xl border border-[#d6deeb] bg-white p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf0fc] file:px-3 file:py-2 file:font-semibold file:text-[#34589e]" />
            <button type="submit" className="action justify-self-start disabled:opacity-60" disabled={pending}>
              {pending ? "Lecture en cours…" : "Lire et masquer le texte"}
            </button>
          </form>
        </>
      )}

      {draft && (
        <details className="mt-4 border-t border-[#e8ecf2] pt-4">
          <summary className="cursor-pointer text-sm font-semibold text-[#34538e]">Relire ou remplacer le CV masqué</summary>
          <div className="mt-3 grid gap-3">
          <div>
            <h3 className="font-semibold text-[#26344f]">Relire le texte masqué</h3>
            {draft.pageCount !== null && <p className="mt-1 text-sm text-[#778195]">{draft.pageCount} {draft.pageCount === 1 ? "page lue" : "pages lues"}</p>}
          </div>
          <label htmlFor="cv-review-text" className="text-sm font-semibold">Texte extrait du CV</label>
          <textarea id="cv-review-text" value={draft.text} rows={10} autoComplete="off" spellCheck={false}
            className="w-full rounded-xl border border-[#d6deeb] bg-white p-3 text-sm leading-6 outline-none focus:border-[#3d5fa4] focus:ring-2 focus:ring-[#3d5fa4]/15"
            onChange={(event) => setDraft({ ...draft, text: event.currentTarget.value })}
            onBlur={maskText} />
          <div className="flex flex-wrap gap-3">
            <button type="button" className="action" onClick={exportText}>Télécharger le texte masqué (.txt)</button>
            <button type="button" className="rounded-lg border border-[#d6deeb] px-4 py-2 text-sm font-semibold text-[#34538e] hover:bg-[#f7f9fc]" onClick={clearDraft}>Effacer</button>
          </div>
          <p className="text-xs leading-5 text-[#778195]">Cliquez sur « Effacer » pour retirer le texte et importer un autre CV.</p>
          </div>
        </details>
      )}

      {error && <p role="alert" className="mt-4 rounded-lg bg-[#fff0ef] p-3 text-sm text-[#9b3c37]">{error}</p>}
      {notice && <p role="status" className="mt-4 text-sm text-[#39765f]">{notice}</p>}
    </section>
  );
}
