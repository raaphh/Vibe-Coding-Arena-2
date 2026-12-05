// Reconnaissance optique de caractères (OCR) des CV, exécutée dans le navigateur avec Tesseract
// (tesseract.js), en français et en anglais. Le moteur et ses modèles sont servis par l’application
// depuis /ocr, où scripts/copy-ocr-assets.mjs les copie : l’image du CV ne quitte pas l’appareil.
import type { PDFDocumentProxy } from "pdfjs-dist";
import type Tesseract from "tesseract.js";
import {
  arrangeOcrText,
  cleanOcrText,
  MAX_IMAGE_PIXELS,
  MAX_OCR_PAGES,
  MIN_IMAGE_SIDE,
  needsOcr,
  readImageInfo,
  type OcrWord,
} from "@/features/cv/ocr";

/** Pages lues par OCR et confiance moyenne de Tesseract, de 0 à 100. */
export type OcrSummary = { pages: number; confidence: number };
/** Avancement de la lecture, en pourcentage. */
export type OcrProgress = (percent: number) => void;

/** Erreur de lecture dont le message s’affiche tel quel. */
export class OcrError extends Error {}

type ImageSource = HTMLCanvasElement | File;

const assets = "/ocr";
const languages = ["fra", "eng"];
/** La première lecture télécharge le moteur et les modèles (environ 7 Mo, ensuite en cache). */
const timeoutMs = 180_000;
/** Largeur visée pour une image de CV : un A4 à environ 290 dpi. */
const targetWidth = 2_400;
/** Taille de canevas acceptée par les navigateurs mobiles. */
const maxCanvasPixels = 16_000_000;
/** Résolution du rendu des pages PDF scannées. */
const renderDpi = 250;
const maxRenderPixels = 12_000_000;
const setupSteps = ["loading tesseract core", "initializing tesseract", "loading language traineddata", "initializing api"];

/** Mots reconnus, ligne par ligne, avec leur position dans l’image. */
function wordLines(page: Tesseract.Page): OcrWord[][] {
  return (page.blocks ?? [])
    .flatMap((block) => block.paragraphs.flatMap((paragraph) => paragraph.lines))
    .map((line) => line.words
      .filter((word) => word.text.trim())
      .map(({ text, bbox }) => ({ text: text.trim(), x0: bbox.x0, y0: bbox.y0, x1: bbox.x1, y1: bbox.y1 })))
    .filter((words) => words.length);
}

/** Vérifie que le moteur est servi par l’application : `npm run dev` et `npm run build` le copient. */
async function checkAssets() {
  const response = await fetch(`${assets}/worker.min.js`, { method: "HEAD", cache: "no-store" }).catch(() => null);
  if (!response) {
    throw new OcrError("La reconnaissance de texte (OCR) n’a pas pu démarrer. Vérifiez votre connexion puis réessayez.");
  }
  if (!response.ok) {
    throw new OcrError("La reconnaissance de texte (OCR) n’est pas installée : lancez npm install puis npm run dev, qui copie ses fichiers dans public/ocr.");
  }
}

function release(image: ImageSource) {
  if (image instanceof HTMLCanvasElement) {
    image.width = 0;
    image.height = 0;
  }
}

/**
 * Reconnaît le texte d’images, une par page, dans l’ordre. Chaque image est préparée juste avant
 * sa lecture, pour limiter la mémoire. `firstPageIsCvStart` : la première image ouvre le CV.
 */
async function recognize(
  images: (() => Promise<ImageSource>)[],
  { firstPageIsCvStart = false, onProgress }: { firstPageIsCvStart?: boolean; onProgress?: OcrProgress } = {},
) {
  const report = (fraction: number) => onProgress?.(Math.min(99, Math.max(0, Math.round(fraction * 100))));
  report(0);
  let page = 0;
  let timedOut = false;
  let fail!: (reason: unknown) => void;
  const failure = new Promise<never>((_, reject) => {
    fail = reject;
  });
  failure.catch(() => {});
  const timer = setTimeout(() => {
    timedOut = true;
    fail(new Error("timeout"));
  }, timeoutMs);

  let worker: Tesseract.Worker | null = null;
  try {
    await checkAssets();
    const { createWorker, OEM, PSM } = (await import("tesseract.js")).default;
    worker = await Promise.race([
      createWorker(languages, OEM.LSTM_ONLY, {
        workerPath: `${assets}/worker.min.js`,
        corePath: `${assets}/core`,
        langPath: `${assets}/lang`,
        gzip: true,
        workerBlobURL: false,
        logger: ({ status, progress }) => {
          const step = setupSteps.indexOf(status);
          if (status === "recognizing text") report(0.2 + (0.8 * (page + progress)) / images.length);
          else if (step >= 0) report((0.2 * (step + progress)) / setupSteps.length);
        },
        // Sans gestionnaire, tesseract.js relance ses erreurs hors de toute promesse.
        errorHandler: (error) => fail(error),
      }),
      failure,
    ]);
    await Promise.race([
      worker.setParameters({
        tessedit_pageseg_mode: PSM.AUTO,
        preserve_interword_spaces: "1",
        user_defined_dpi: "300",
      }),
      failure,
    ]);

    const texts: string[] = [];
    let weightedConfidence = 0;
    let length = 0;
    for (const [index, prepare] of images.entries()) {
      page = index;
      const image = await prepare();
      let data: Tesseract.Page;
      try {
        ({ data } = await Promise.race([worker.recognize(image, {}, { text: true, blocks: true }), failure]));
      } finally {
        release(image);
      }
      // Texte reconstitué d’après la position des mots (colonnes, titre) ; sinon, texte brut de Tesseract.
      const lines = wordLines(data);
      const text = lines.length
        ? arrangeOcrText(lines, { putTitleFirst: index === 0 && firstPageIsCvStart })
        : cleanOcrText(data.text);
      texts.push(text);
      weightedConfidence += data.confidence * text.length;
      length += text.length;
    }
    report(1);
    return { texts, confidence: length ? Math.round(weightedConfidence / length) : 0 };
  } catch (error) {
    if (error instanceof OcrError) throw error;
    throw new OcrError(timedOut
      ? "La reconnaissance du texte a pris trop de temps. Importez moins de pages ou une image plus légère."
      : worker
        ? "La reconnaissance du texte a échoué. Importez une image plus nette ou le fichier d’origine du CV."
        : "La reconnaissance de texte (OCR) n’a pas pu démarrer dans ce navigateur. Rechargez la page puis réessayez.");
  } finally {
    clearTimeout(timer);
    void worker?.terminate().catch(() => {});
  }
}

/**
 * Fond blanc (les zones transparentes restent lisibles) et agrandissement des petites images,
 * qui améliore nettement la lecture. Si le navigateur ne peut pas la dessiner, Tesseract lit l’image telle quelle.
 */
async function prepareImage(file: File): Promise<ImageSource> {
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }
  try {
    const { width, height } = bitmap;
    const upscale = Math.max(1, Math.min(3, targetWidth / width));
    const scale = Math.min(upscale, Math.sqrt(maxCanvasPixels / (width * height)));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(width * scale);
    canvas.height = Math.round(height * scale);
    const context = canvas.getContext("2d");
    if (!context) return file;
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.imageSmoothingQuality = "high";
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    return canvas;
  } finally {
    bitmap.close();
  }
}

/** Rend une page PDF sur fond blanc, pour la reconnaissance de texte. */
async function renderPdfPage(pdf: PDFDocumentProxy, pageNumber: number) {
  const page = await pdf.getPage(pageNumber);
  const base = page.getViewport({ scale: 1 });
  const scale = Math.min(renderDpi / 72, Math.sqrt(maxRenderPixels / (base.width * base.height)));
  const viewport = page.getViewport({ scale });
  const canvas = document.createElement("canvas");
  canvas.width = Math.ceil(viewport.width);
  canvas.height = Math.ceil(viewport.height);
  try {
    await page.render({ canvas, viewport, background: "#ffffff" }).promise;
    return canvas;
  } catch (error) {
    release(canvas);
    throw error;
  } finally {
    page.cleanup();
  }
}

/** Lit un CV fourni en image PNG ou JPEG : photo, capture d’écran ou scan. */
export async function recognizeImageCv(file: File, onProgress?: OcrProgress): Promise<{ text: string; ocr: OcrSummary }> {
  const info = readImageInfo(new Uint8Array(await file.arrayBuffer()));
  if (!info) {
    throw new OcrError("Le fichier choisi doit être une image PNG ou JPEG valide.");
  }
  if (info.width * info.height > MAX_IMAGE_PIXELS) {
    throw new OcrError("L’image est trop grande. Réduisez-la sous 40 mégapixels.");
  }
  if (Math.min(info.width, info.height) < MIN_IMAGE_SIDE) {
    throw new OcrError(`L’image est trop petite pour être lue : ${MIN_IMAGE_SIDE} pixels de côté au minimum.`);
  }
  const { texts, confidence } = await recognize([() => prepareImage(file)], { firstPageIsCvStart: true, onProgress });
  return { text: texts[0] ?? "", ocr: { pages: 1, confidence } };
}

/**
 * Lit par OCR les pages d’un PDF au texte absent ou illisible : scan, texte vectorisé ou police
 * sans correspondance Unicode. Les autres pages gardent le texte extrait par PDF.js.
 */
export async function recognizeUnreadablePdfPages(
  pdf: PDFDocumentProxy,
  pageTexts: string[],
  onProgress?: OcrProgress,
): Promise<{ texts: string[]; ocr: OcrSummary | null; unreadPages: number }> {
  const texts = [...pageTexts];
  const unreadable = texts.flatMap((text, index) => (needsOcr(text) ? [index] : []));
  if (!unreadable.length) return { texts, ocr: null, unreadPages: 0 };
  if (unreadable.length > MAX_OCR_PAGES) {
    throw new OcrError(`Ce PDF compte ${unreadable.length} pages sans texte lisible. La reconnaissance de texte (OCR) en lit ${MAX_OCR_PAGES} au maximum : importez seulement les pages du CV.`);
  }
  try {
    const { texts: recognized, confidence } = await recognize(
      unreadable.map((index) => () => renderPdfPage(pdf, index + 1)),
      { firstPageIsCvStart: unreadable[0] === 0, onProgress },
    );
    unreadable.forEach((pageIndex, position) => {
      texts[pageIndex] = recognized[position] ?? "";
    });
    return { texts, ocr: { pages: unreadable.length, confidence }, unreadPages: 0 };
  } catch (error) {
    // Sans OCR possible, les pages dont le texte est lisible restent utilisables.
    if (!texts.some((text, index) => !unreadable.includes(index) && text.trim())) throw error;
    unreadable.forEach((pageIndex) => {
      texts[pageIndex] = "";
    });
    return { texts, ocr: null, unreadPages: unreadable.length };
  }
}
