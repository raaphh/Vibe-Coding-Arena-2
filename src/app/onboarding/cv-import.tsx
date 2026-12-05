"use client";

import { useEffect, useState, type FormEvent } from "react";
import * as mammoth from "mammoth";
import {
  CV_NO_FILE,
  CV_TOO_LARGE,
  MAX_CV_BYTES,
  MAX_CV_SIZE_MB,
} from "@/features/cv/import";
import { hasReadableText } from "@/features/cv/ocr";
import { redactCvText } from "@/features/cv/redact";
import {
  OcrError,
  recognizeImageCv,
  recognizeUnreadablePdfPages,
  type OcrProgress,
  type OcrSummary,
} from "./cv-ocr";
import { updateProfile } from "./profile-store";

// Le worker PDF.js est servi localement depuis /public ; aucun document n’est envoyé à une API.
// La reconnaissance de texte (OCR) des images et des PDF scannés s’exécute aussi dans le navigateur.

type ExtractedCv = { text: string; pageCount: number | null; ocr?: OcrSummary | null; unreadPages?: number };

async function extractPdf(file: File, onProgress: OcrProgress): Promise<ExtractedCv> {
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

  // Pages scannées ou au texte illisible : reconnaissance optique (OCR) dans le navigateur.
  const { texts, ocr, unreadPages } = await recognizeUnreadablePdfPages(pdf, pages, onProgress);
  const pageCount = pdf.numPages;
  void pdf.loadingTask.destroy();
  return { text: texts.filter((text) => text.trim()).join("\n\n"), pageCount, ocr, unreadPages };
}

async function extractDocx(file: File): Promise<ExtractedCv> {
  const result = await mammoth.extractRawText({ arrayBuffer: await file.arrayBuffer() });
  return { text: result.value, pageCount: null };
}

async function extractImage(file: File, onProgress: OcrProgress): Promise<ExtractedCv> {
  const { text, ocr } = await recognizeImageCv(file, onProgress);
  return { text, pageCount: 1, ocr };
}

function describeOcr({ pages, confidence }: OcrSummary, pageCount: number | null) {
  const read = pages === pageCount ? "texte reconnu par OCR" : `${pages} ${pages === 1 ? "page reconnue" : "pages reconnues"} par OCR`;
  return `${read}, confiance moyenne ${confidence}\u00a0%`;
}

export default function CvImport() {
  const [draft, setDraft] = useState<ExtractedCv | null>(null);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [progress, setProgress] = useState<number | null>(null);

  useEffect(() => {
    updateProfile({ text: draft?.text ?? "", origin: "cv", busy: pending });
  }, [draft, pending]);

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

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const isImage = ["png", "jpg", "jpeg"].includes(extension);
    if (extension !== "pdf" && extension !== "docx" && !isImage) {
      setError("Sans appel serveur, seuls les fichiers PDF, DOCX, PNG et JPEG peuvent être lus. Enregistrez un fichier .doc au format .docx puis réessayez.");
      return;
    }

    setPending(true);
    setProgress(null);
    try {
      const extracted = extension === "pdf"
        ? await extractPdf(file, setProgress)
        : isImage ? await extractImage(file, setProgress) : await extractDocx(file);
      const text = redactCvText(extracted.text).trim();
      if (!text || (extracted.ocr && !hasReadableText(text))) {
        setError(extracted.ocr
          ? "Aucun texte lisible n’a été reconnu. Importez un scan plus net ou le fichier d’origine du CV."
          : "Aucun texte n’a été trouvé dans ce fichier.");
        return;
      }
      setDraft({ ...extracted, text });
      setNotice(extracted.ocr
        ? "CV lu dans le navigateur par reconnaissance optique (OCR). Relisez le texte : certains caractères peuvent être mal reconnus. Le texte masqué reste temporaire sur cette page."
        : extracted.unreadPages
          ? `CV lu dans le navigateur, sauf ${extracted.unreadPages} ${extracted.unreadPages === 1 ? "page scannée restée illisible" : "pages scannées restées illisibles"}. Le texte masqué reste temporaire sur cette page.`
          : "CV lu dans le navigateur. Le texte masqué reste temporaire sur cette page.");
      form.reset();
    } catch (cause) {
      setError(cause instanceof OcrError
        ? cause.message
        : cause instanceof Error ? `Lecture impossible : ${cause.message}` : "La lecture du CV a échoué.");
    } finally {
      setPending(false);
      setProgress(null);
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
    setDraft(null);
    setError("");
    setNotice("Le texte a été effacé de cette page.");
  }

  return (
    <section id="cv" className="panel min-w-0 rounded-2xl border border-[#dce3ed] bg-white p-5 shadow-[0_2px_8px_rgba(27,45,79,0.03)] sm:p-7" aria-labelledby="cv-import-heading">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-[#eaf0fc] text-sm font-bold text-[#34589e]">CV</span>
        <div>
          <h2 id="cv-import-heading" className="text-xl font-semibold text-[#26344f]">Importer mon CV</h2>
          <p className="mt-1 text-sm leading-6 text-[#778195]">Aucun compte et aucun envoi à l’API : le fichier est lu directement dans votre navigateur.</p>
        </div>
      </div>

      {!draft && (
        <>
          <div className="mt-5 rounded-xl border border-[#dbe3f0] bg-[#f7f9fd] p-4 text-sm leading-6 text-[#4e5e7b]">
            Formats acceptés : PDF (même scanné), DOCX, PNG et JPEG · {MAX_CV_SIZE_MB} Mo maximum. Les scans et les images sont lus par reconnaissance optique (OCR) dans votre navigateur ; les anciens fichiers DOC nécessitent une conversion préalable.
          </div>
          <form className="mt-5 grid gap-3" onSubmit={importCv} aria-busy={pending}>
            <label htmlFor="cv-file" className="text-sm font-semibold text-[#26344f]">Fichier du CV</label>
            <input id="cv-file" name="cv" type="file" disabled={pending} accept=".pdf,.docx,.png,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,image/jpeg"
              className="w-full min-w-0 rounded-xl border border-[#d6deeb] bg-white p-2 text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-[#eaf0fc] file:px-3 file:py-2 file:font-semibold file:text-[#34589e]" />
            <button type="submit" className="action justify-self-start disabled:opacity-60" disabled={pending}>
              {pending ? (progress === null ? "Lecture en cours…" : `Reconnaissance du texte (OCR)… ${progress}\u00a0%`) : "Lire et masquer le texte"}
            </button>
          </form>
        </>
      )}

      {draft && (
        <div className="mt-5 grid gap-3 border-t border-[#e8ecf2] pt-5">
          <div>
            <h3 className="font-semibold text-[#26344f]">Relire le texte masqué</h3>
            {draft.pageCount !== null && <p className="mt-1 text-sm text-[#778195]">{draft.pageCount} {draft.pageCount === 1 ? "page lue" : "pages lues"}{draft.ocr ? ` · ${describeOcr(draft.ocr, draft.pageCount)}` : null}</p>}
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
          <p className="text-xs leading-5 text-[#778195]">Le CV reste dans la mémoire de cette page. Rechargez-la ou cliquez sur « Effacer » pour le retirer.</p>
        </div>
      )}

      {error && <p role="alert" className="mt-4 rounded-lg bg-[#fff0ef] p-3 text-sm text-[#9b3c37]">{error}</p>}
      {notice && <p role="status" className="mt-4 text-sm text-[#39765f]">{notice}</p>}
    </section>
  );
}
