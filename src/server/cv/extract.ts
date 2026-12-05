import "server-only";
import { join, sep } from "node:path";
import { getDocument, PasswordException } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { TextContent } from "pdfjs-dist/types/src/display/api";
import type { CvExtraction } from "@/features/cv/import";
import { hasReadableText, MAX_OCR_PAGES, needsOcr } from "@/features/cv/ocr";
import { CvImportError } from "./errors";
import { recognizeImages, renderPdfPage } from "./ocr";

export { CvImportError } from "./errors";

const MAX_PAGES = 25;
const MAX_TEXT_LENGTH = 200_000;
const pdfAssets = join(process.cwd(), "node_modules", "pdfjs-dist");

export async function extractCvText(data: Uint8Array): Promise<CvExtraction> {
  const header = new TextDecoder().decode(data.subarray(0, 1024));
  if (!header.includes("%PDF-")) {
    throw new CvImportError("Le fichier choisi doit être un PDF valide.", 415);
  }

  const loadingTask = getDocument({
    data,
    cMapUrl: `${pdfAssets}${sep}cmaps${sep}`,
    cMapPacked: true,
    standardFontDataUrl: `${pdfAssets}${sep}standard_fonts${sep}`,
    disableFontFace: true,
    enableXfa: false,
    useWasm: false,
    verbosity: 0,
  });

  try {
    const pdf = await loadingTask.promise;
    if (pdf.numPages > MAX_PAGES) {
      throw new CvImportError(`Le CV doit contenir au maximum ${MAX_PAGES} pages.`, 422);
    }

    const pages = [];
    let textLength = 0;
    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const reader = (page.streamTextContent() as ReadableStream<TextContent>).getReader();
      const parts: string[] = [];
      try {
        for (;;) {
          const { done, value } = await reader.read();
          if (done) break;
          for (const item of value.items) {
            if (!("str" in item)) continue;
            const part = item.str + (item.hasEOL ? "\n" : "");
            textLength += part.length;
            if (textLength > MAX_TEXT_LENGTH) {
              await reader.cancel().catch(() => {});
              throw new CvImportError("Le CV contient trop de texte. Importez un PDF plus court.", 422);
            }
            parts.push(part);
          }
        }
      } finally {
        reader.releaseLock();
        page.cleanup();
      }

      const text = parts
        .join("")
        .normalize("NFC")
        .replaceAll("\0", "")
        .replace(/[\t ]+/g, " ")
        .replace(/ *\n */g, "\n")
        .trim();
      pages.push(text);
    }

    // Pages scannées, texte vectorisé ou police sans correspondance Unicode : lecture par OCR.
    const unreadable = pages.flatMap((text, index) => (needsOcr(text) ? [index] : []));
    let ocr: CvExtraction["ocr"] = null;
    if (unreadable.length > MAX_OCR_PAGES) {
      throw new CvImportError(
        `Ce PDF compte ${unreadable.length} pages sans texte lisible. La reconnaissance de texte lit ${MAX_OCR_PAGES} pages au maximum : importez seulement les pages du CV.`,
        422,
      );
    }
    if (unreadable.length) {
      try {
        const images = [];
        for (const index of unreadable) images.push(await renderPdfPage(await pdf.getPage(index + 1)));
        const { texts, confidence } = await recognizeImages(images, { firstPageIsCvStart: unreadable[0] === 0 });
        unreadable.forEach((pageIndex, position) => {
          pages[pageIndex] = texts[position] ?? "";
        });
        ocr = { pages: unreadable.length, confidence };
      } catch (error) {
        // Sans OCR possible, les pages dont le texte est lisible restent utilisables.
        const readablePages = pages.filter((text, index) => !unreadable.includes(index) && text);
        if (!readablePages.length) throw error;
        unreadable.forEach((pageIndex) => {
          pages[pageIndex] = "";
        });
      }
    }

    const text = pages.filter(Boolean).join("\n\n");
    if (!hasReadableText(text)) {
      throw new CvImportError(
        ocr
          ? "Aucun texte lisible n’a été reconnu dans ce PDF. Importez une version plus nette du CV."
          : "Aucun texte n’a été trouvé dans ce PDF.",
        422,
      );
    }
    return ocr ? { text, pageCount: pdf.numPages, ocr } : { text, pageCount: pdf.numPages };
  } catch (error) {
    if (error instanceof CvImportError) throw error;
    if (error instanceof PasswordException) {
      throw new CvImportError("Le PDF est protégé par un mot de passe. Importez une copie déverrouillée.", 422);
    }
    throw new CvImportError("Impossible de lire ce PDF. Essayez de l’exporter à nouveau.", 422);
  } finally {
    await loadingTask.destroy();
  }
}
