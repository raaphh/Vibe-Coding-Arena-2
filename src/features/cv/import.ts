export const MAX_CV_SIZE_MB = 4;
export const CV_ACCOUNT_HEADER = "X-SkillTrack-Account";
export const MAX_CV_BYTES = MAX_CV_SIZE_MB * 1024 * 1024;
export const CV_TOO_LARGE = `Le fichier PDF dépasse ${MAX_CV_SIZE_MB} Mo.`;

export type CvExtraction = {
  text: string;
  pageCount: number;
};

export type ImportedCv = CvExtraction & {
  fileName: string;
  importedAt: string | null;
};
