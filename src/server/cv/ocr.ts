import "server-only";
import { copyFile, mkdir, rename, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { PDFPageProxy } from "pdfjs-dist/types/src/display/api";
import Tesseract from "tesseract.js";
import type { CvExtraction } from "@/features/cv/import";
import {
  arrangeOcrText, cleanOcrText, hasReadableText, MAX_IMAGE_PIXELS, MIN_IMAGE_SIDE, readImageInfo, type OcrWord,
} from "@/features/cv/ocr";
import { CvImportError } from "./errors";

// Reconnaissance optique de caractères avec Tesseract (tesseract.js), en français et en anglais.
// Les modèles sont lus dans node_modules : aucune image ni aucun texte ne quitte le serveur.
const { createWorker, OEM, PSM } = Tesseract;
const languages = ["fra", "eng"];
const timeoutMs = 120_000;
/** Largeur visée pour une image de CV : un A4 à environ 290 dpi. */
const targetWidth = 2_400;
/** Résolution du rendu des pages PDF scannées. */
const renderDpi = 250;
const maxRenderPixels = 12_000_000;

export type OcrResult = { texts: string[]; confidence: number };

function languageFile(code: string) {
  return join(process.cwd(), "node_modules", "@tesseract.js-data", code, "4.0.0_best_int", `${code}.traineddata.gz`);
}

let languageDirectory: Promise<string> | null = null;

/**
 * tesseract.js lit tous les modèles dans un même dossier (`langPath`), alors que chaque langue
 * est installée dans son propre paquet : les modèles sont copiés une fois dans un dossier temporaire.
 */
function prepareLanguages() {
  languageDirectory ??= (async () => {
    const directory = join(tmpdir(), "skilltrack-tessdata");
    await mkdir(directory, { recursive: true });
    for (const code of languages) {
      const source = languageFile(code);
      const target = join(directory, `${code}.traineddata.gz`);
      const [installed, copied] = await Promise.all([stat(source), stat(target).catch(() => null)]);
      if (copied?.size !== installed.size) {
        const partial = `${target}.${process.pid}.part`;
        await copyFile(source, partial);
        await rename(partial, target);
      }
    }
    return directory;
  })().catch((error: unknown) => {
    languageDirectory = null;
    throw error;
  });
  return languageDirectory;
}

let canvasModule: Promise<typeof import("@napi-rs/canvas") | null> | null = null;

/** @napi-rs/canvas, si son module natif est disponible sur cette machine. */
function loadCanvas() {
  canvasModule ??= import("@napi-rs/canvas")
    .then((canvas) => {
      canvas.createCanvas(1, 1);
      return canvas;
    })
    .catch(() => null);
  return canvasModule;
}

/** Mots reconnus, ligne par ligne, avec leur position dans l'image. */
function wordLines(page: Tesseract.Page): OcrWord[][] {
  return (page.blocks ?? [])
    .flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines))
    .map((line) => line.words
      .filter((word) => word.text.trim())
      .map(({ text, bbox }) => ({ text: text.trim(), x0: bbox.x0, y0: bbox.y0, x1: bbox.x1, y1: bbox.y1 })))
    .filter((words) => words.length);
}

/**
 * Reconnaît le texte d'images PNG ou JPEG, une par page, dans l'ordre.
 * `firstPageIsCvStart` : la première image est la première page du CV, où figure le nom.
 */
export async function recognizeImages(images: Uint8Array[], { firstPageIsCvStart = false } = {}): Promise<OcrResult> {
  let langPath;
  try {
    langPath = await prepareLanguages();
  } catch {
    throw new CvImportError("La reconnaissance de texte n’est pas installée sur ce serveur. Lancez npm install.", 503);
  }

  let worker: Tesseract.Worker;
  try {
    worker = await createWorker(languages, OEM.LSTM_ONLY, {
      langPath,
      gzip: true,
      cacheMethod: "none",
      errorHandler: () => {},
    });
  } catch {
    throw new CvImportError("La reconnaissance de texte n’a pas pu démarrer. Réessayez.", 503);
  }

  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    void worker.terminate().catch(() => {});
  }, timeoutMs);
  try {
    await worker.setParameters({
      tessedit_pageseg_mode: PSM.AUTO,
      preserve_interword_spaces: "1",
      user_defined_dpi: "300",
    });
    const texts: string[] = [];
    let weightedConfidence = 0;
    let length = 0;
    for (const [index, image] of images.entries()) {
      const { data } = await worker.recognize(Buffer.from(image), {}, { text: true, blocks: true });
      // Texte reconstitué d'après la position des mots (colonnes, titre) ; sinon, texte brut de Tesseract.
      const lines = wordLines(data);
      const text = lines.length
        ? arrangeOcrText(lines, { putTitleFirst: index === 0 && firstPageIsCvStart })
        : cleanOcrText(data.text);
      texts.push(text);
      weightedConfidence += data.confidence * text.length;
      length += text.length;
    }
    return { texts, confidence: length ? Math.round(weightedConfidence / length) : 0 };
  } catch {
    throw new CvImportError(timedOut
      ? "La reconnaissance du texte a pris trop de temps. Importez moins de pages ou une image plus légère."
      : "La reconnaissance du texte a échoué. Importez une image plus nette ou le fichier d’origine.", 422);
  } finally {
    clearTimeout(timer);
    await worker.terminate().catch(() => {});
  }
}

/**
 * Fond blanc (les zones transparentes restent lisibles) et agrandissement des petites images,
 * qui améliore nettement la lecture. Sans module de dessin, Tesseract lit l'image telle quelle.
 */
async function prepareImage(data: Uint8Array, width: number, height: number) {
  const canvasModule = await loadCanvas();
  if (!canvasModule) return data;
  try {
    const image = await canvasModule.loadImage(Buffer.from(data));
    const scale = Math.max(1, Math.min(3, targetWidth / width, Math.sqrt(MAX_IMAGE_PIXELS / (width * height))));
    const canvas = canvasModule.createCanvas(Math.round(width * scale), Math.round(height * scale));
    const context = canvas.getContext("2d");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return new Uint8Array(await canvas.encode("png"));
  } catch {
    return data;
  }
}

/** Texte d'un CV fourni en image PNG ou JPEG (photo, capture ou scan). */
export async function extractImageCvText(data: Uint8Array): Promise<CvExtraction> {
  const info = readImageInfo(data);
  if (!info) {
    throw new CvImportError("Le fichier choisi doit être une image PNG ou JPEG valide.", 415);
  }
  if (info.width * info.height > MAX_IMAGE_PIXELS) {
    throw new CvImportError("L’image est trop grande. Réduisez-la sous 40 mégapixels.", 422);
  }
  if (Math.min(info.width, info.height) < MIN_IMAGE_SIDE) {
    throw new CvImportError(`L’image est trop petite pour être lue : ${MIN_IMAGE_SIDE} pixels de côté au minimum.`, 422);
  }

  const { texts, confidence } = await recognizeImages([await prepareImage(data, info.width, info.height)], {
    firstPageIsCvStart: true,
  });
  const text = texts[0] ?? "";
  if (!hasReadableText(text)) {
    throw new CvImportError("Aucun texte lisible n’a été reconnu. Importez une image plus nette ou mieux cadrée.", 422);
  }
  return { text, pageCount: 1, ocr: { pages: 1, confidence } };
}

/** Rend une page PDF en PNG, sur fond blanc, pour la reconnaissance de texte. */
export async function renderPdfPage(page: PDFPageProxy) {
  const canvasModule = await loadCanvas();
  if (!canvasModule) {
    throw new CvImportError(
      "Ce PDF ne contient pas de texte lisible et le rendu des pages n’est pas disponible sur ce serveur.",
      503,
    );
  }
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(renderDpi / 72, Math.sqrt(maxRenderPixels / (base.width * base.height)));
  const viewport = page.getViewport({ scale });
  const canvas = canvasModule.createCanvas(Math.ceil(viewport.width), Math.ceil(viewport.height));
  try {
    await page.render({ canvas: canvas as unknown as HTMLCanvasElement, viewport, background: "#ffffff" }).promise;
    return new Uint8Array(await canvas.encode("png"));
  } finally {
    canvas.width = 0;
    canvas.height = 0;
  }
}
