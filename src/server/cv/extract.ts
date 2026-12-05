import "server-only";
import { join, sep } from "node:path";
import { getDocument, PasswordException } from "pdfjs-dist/legacy/build/pdf.mjs";
import type { TextContent } from "pdfjs-dist/types/src/display/api";
import type { CvExtraction } from "@/features/cv/import";

const MAX_PAGES = 25;
const MAX_TEXT_LENGTH = 200_000;
const pdfAssets = join(process.cwd(), "node_modules", "pdfjs-dist");

export class CvImportError extends Error {
  constructor(message: string, public readonly status: number) {
    super(message);
  }
}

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

    const text = pages.filter(Boolean).join("\n\n");
    if (!text) {
      throw new CvImportError(
        "Aucun texte n’a été trouvé. Utilisez un PDF dont le texte peut être sélectionné.",
        422,
      );
    }
    return { text, pageCount: pdf.numPages };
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
