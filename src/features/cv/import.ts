export const MAX_CV_SIZE_MB = 10;
export const CV_ACCOUNT_HEADER = "X-SkillTrack-Account";
export const MAX_CV_BYTES = MAX_CV_SIZE_MB * 1_000_000;
export const CV_TOO_LARGE = `Le fichier dépasse la limite de ${MAX_CV_SIZE_MB} Mo.`;
export const CV_NO_FILE = "Aucun CV à importer. Choisissez un fichier non vide.";
export const CV_INVALID_FILE = "Format de fichier invalide. Choisissez un PDF, un DOC, un DOCX ou une image PNG ou JPEG.";
export const CV_MIME_TYPES = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
} as const;

export type CvFormat = keyof typeof CV_MIME_TYPES;

export function isCvFormat(value: string | undefined): value is CvFormat {
  return value !== undefined && Object.hasOwn(CV_MIME_TYPES, value);
}

/** Lecture par reconnaissance optique : nombre de pages lues et confiance moyenne sur 100. */
export type CvOcr = { pages: number; confidence: number };

export type CvExtraction = {
  text: string;
  pageCount: number | null;
  ocr?: CvOcr | null;
};

export type ImportedCv = CvExtraction & {
  fileName: string;
  importedAt: string | null;
};

export type CvReview = CvExtraction & { reviewed: true };

export type CvRetrieval = {
  cv: ImportedCv | null;
  draft: CvExtraction | null;
};
