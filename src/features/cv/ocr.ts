// Outils de la reconnaissance optique de caractères (OCR) des CV : format et taille des images,
// repérage des pages PDF sans texte lisible et nettoyage du texte reconnu.
// Module autonome, sans import, pour être testé directement avec `node --test`.

/** Pages lues par OCR au maximum dans un PDF : un CV scanné en compte rarement plus. */
export const MAX_OCR_PAGES = 5;
/** Garde-fou contre les images démesurées : 40 mégapixels, soit un A4 à 600 dpi. */
export const MAX_IMAGE_PIXELS = 40_000_000;
/** En dessous, les caractères sont trop petits pour être reconnus. */
export const MIN_IMAGE_SIDE = 300;

export type ImageInfo = { type: "png" | "jpeg"; width: number; height: number };

const pngSignature = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

/** Type et dimensions d'une image PNG ou JPEG, lus dans son en-tête sans la décoder. */
export function readImageInfo(data: Uint8Array): ImageInfo | null {
  if (data.length >= 24 && pngSignature.every((byte, index) => data[index] === byte)) {
    // Le premier bloc d'un PNG est IHDR : largeur puis hauteur sur 4 octets chacune.
    if (String.fromCharCode(...data.subarray(12, 16)) !== "IHDR") return null;
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    return { type: "png", width: view.getUint32(16), height: view.getUint32(20) };
  }
  if (data.length < 4 || data[0] !== 0xff || data[1] !== 0xd8) return null;

  // JPEG : parcourt les segments jusqu'à l'en-tête de trame (SOF), qui porte les dimensions.
  let offset = 2;
  while (offset + 9 <= data.length) {
    if (data[offset] !== 0xff) return null;
    const marker = data[offset + 1];
    if (marker === 0xff) {
      offset += 1;
      continue;
    }
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd8)) {
      offset += 2;
      continue;
    }
    if (marker === 0xd9 || marker === 0xda) return null;
    const length = (data[offset + 2] << 8) | data[offset + 3];
    if (length < 2) return null;
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      const height = (data[offset + 5] << 8) | data[offset + 6];
      const width = (data[offset + 7] << 8) | data[offset + 8];
      return { type: "jpeg", width, height };
    }
    offset += 2 + length;
  }
  return null;
}

/**
 * Vrai quand le texte extrait d'une page PDF est absent ou illisible : page scannée, texte vectorisé
 * ou police sans correspondance Unicode (le texte copié-collé donne alors des caractères inconnus).
 */
export function needsOcr(pageText: string) {
  const visible = pageText.replace(/\s+/gu, "");
  if (visible.length < 30) return true;
  const unreadable = visible.match(/[\p{Co}\p{Cn}\p{Cc}�]/gu)?.length ?? 0;
  const lettersAndDigits = visible.match(/[\p{L}\p{N}]/gu)?.length ?? 0;
  return unreadable / visible.length > 0.1 || lettersAndDigits / visible.length < 0.5;
}

/** Nettoie le texte reconnu : espaces, lignes de bruit (bordures, icônes) et lignes vides répétées. */
export function cleanOcrText(text: string) {
  return text
    .normalize("NFC")
    .replaceAll("\0", "")
    .split("\n")
    .map((line) => line.replace(/[\t ]+/g, " ").trim())
    .filter((line) => !line || /[\p{L}\p{N}]{2}/u.test(line))
    .join("\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type OcrWord = { text: string; x0: number; y0: number; x1: number; y1: number };

type Segment = { words: OcrWord[]; x0: number; y0: number; x1: number; y1: number };

function toSegment(words: OcrWord[]): Segment {
  return {
    words,
    x0: Math.min(...words.map(({ x0 }) => x0)),
    y0: Math.min(...words.map(({ y0 }) => y0)),
    x1: Math.max(...words.map(({ x1 }) => x1)),
    y1: Math.max(...words.map(({ y1 }) => y1)),
  };
}

/** Coupe les lignes aux grands espaces : deux colonnes lues sur une même ligne redeviennent deux segments. */
function segmentsOf(lines: OcrWord[][], pageWidth: number) {
  const segments: Segment[] = [];
  for (const words of lines) {
    let current: OcrWord[] = [];
    for (const word of words) {
      const previous = current.at(-1);
      if (previous && word.x0 - previous.x1 > pageWidth * 0.04) {
        segments.push(toSegment(current));
        current = [];
      }
      current.push(word);
    }
    if (current.length) segments.push(toSegment(current));
  }
  return segments.filter(({ words }) => words.some(({ text }) => /[\p{L}\p{N}]/u.test(text)));
}

/** Ordre de lecture : de haut en bas, et de gauche à droite pour deux segments sur la même ligne. */
function byTop(a: Segment, b: Segment) {
  const overlap = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  const sameRow = overlap > 0.5 * Math.min(a.y1 - a.y0, b.y1 - b.y0);
  return sameRow ? a.x0 - b.x0 : a.y0 - b.y0;
}

/** Abscisse séparant deux colonnes, s'il y en a : la zone la moins traversée entre 15 % et 85 % de la largeur. */
function columnSplit(segments: Segment[], pageWidth: number) {
  const buckets = 50;
  const coverage = new Array<number>(buckets).fill(0);
  for (const { x0, x1 } of segments) {
    const last = Math.min(buckets - 1, Math.floor((x1 / pageWidth) * buckets));
    for (let bucket = Math.floor((x0 / pageWidth) * buckets); bucket <= last; bucket++) coverage[bucket]++;
  }
  let best = Math.floor(buckets * 0.15);
  for (let bucket = best; bucket <= Math.floor(buckets * 0.85); bucket++) {
    if (coverage[bucket] < coverage[best]) best = bucket;
  }
  const split = ((best + 0.5) / buckets) * pageWidth;
  const left = segments.filter(({ x1 }) => x1 <= split).length;
  const right = segments.filter(({ x0 }) => x0 >= split).length;
  const spanning = segments.length - left - right;
  return left >= 3 && right >= 3 && spanning <= segments.length * 0.15 ? split : null;
}

// Chasse des lettres d'une police sans empattement courante, en millièmes de cadratin.
const lowercaseWidths = [556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500, 278, 556, 500, 722, 500, 500, 500];
const uppercaseWidths = [667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667, 944, 667, 667, 611];

function emWidth(text: string) {
  let width = 0;
  for (const char of text.normalize("NFD").replace(/\p{M}/gu, "")) {
    const code = char.charCodeAt(0);
    width += code >= 97 && code <= 122 ? lowercaseWidths[code - 97]
      : code >= 65 && code <= 90 ? uppercaseWidths[code - 65]
        : /[.,;:'’!|]/u.test(char) ? 278 : 556;
  }
  return width / 1000;
}

/**
 * Taille de police d'un mot, déduite de sa largeur et de ses lettres : la hauteur de la boîte
 * est faussée pour le texte clair sur fond foncé, fréquent dans les colonnes latérales des CV.
 */
function wordSize({ text, x0, x1 }: OcrWord) {
  return [...text].length >= 3 && /\p{L}{2}/u.test(text) ? (x1 - x0) / emWidth(text) : 0;
}

/**
 * Le plus gros texte du haut de la page, en général le nom, passe en tête : le masquage
 * cherche le nom dans les premières lignes.
 */
function titleFirst(order: Segment[], pageHeight: number) {
  let largest: { segment: Segment; index: number; size: number } | null = null;
  for (const segment of order) {
    if (segment.y0 > pageHeight * 0.4) continue;
    for (const [index, word] of segment.words.entries()) {
      const size = wordSize(word);
      if (size > 0 && (!largest || size > largest.size)) largest = { segment, index, size };
    }
  }
  if (!largest) return order;
  const { segment, index, size } = largest;
  let first = index;
  let last = index;
  const isLarge = (word: OcrWord) => wordSize(word) >= size * 0.75 || [...word.text].length < 3;
  while (first > 0 && isLarge(segment.words[first - 1])) first--;
  while (last < segment.words.length - 1 && isLarge(segment.words[last + 1])) last++;
  if (last - first + 1 > 6) return order;

  const rest = order.flatMap((item) => {
    if (item !== segment) return [item];
    return [segment.words.slice(0, first), segment.words.slice(last + 1)].filter((words) => words.length).map(toSegment);
  });
  return [toSegment(segment.words.slice(first, last + 1)), ...rest];
}

/**
 * Reconstitue le texte d'une page à partir des mots reconnus et de leur position :
 * colonnes lues l'une après l'autre, paragraphes séparés, titre de la page en tête.
 */
export function arrangeOcrText(lines: OcrWord[][], { putTitleFirst = false } = {}) {
  const words = lines.flat();
  if (!words.length) return "";
  const pageWidth = Math.max(...words.map(({ x1 }) => x1));
  const pageHeight = Math.max(...words.map(({ y1 }) => y1));
  const segments = segmentsOf(lines, pageWidth);
  const split = columnSplit(segments, pageWidth);

  // Lecture par bandes : les segments qui traversent la séparation (en-tête, pied de page)
  // délimitent des bandes, lues colonne de gauche puis colonne de droite.
  let order: Segment[] = [...segments].sort(byTop);
  const breaks = new Set<Segment>();
  if (split !== null) {
    const spanning = segments.filter(({ x0, x1 }) => x0 < split && x1 > split).sort(byTop);
    order = [];
    let top = -Infinity;
    for (const boundary of [...spanning, null]) {
      const bottom = boundary?.y0 ?? Infinity;
      for (const inColumn of [({ x1 }: Segment) => x1 <= split, ({ x0 }: Segment) => x0 >= split]) {
        const band = segments.filter((segment) => inColumn(segment) && segment.y0 >= top && segment.y0 < bottom).sort(byTop);
        if (band.length) breaks.add(band[0]);
        order.push(...band);
      }
      if (boundary) {
        breaks.add(boundary);
        order.push(boundary);
        top = boundary.y0;
      }
    }
  }
  if (putTitleFirst) order = titleFirst(order, pageHeight);

  let text = "";
  order.forEach((segment, index) => {
    const previous = order[index - 1];
    const lineHeight = Math.max(segment.y1 - segment.y0, previous ? previous.y1 - previous.y0 : 0);
    const paragraph = previous && (breaks.has(segment) || (index === 1 && putTitleFirst)
      || segment.y0 - previous.y1 > lineHeight * 0.8 || segment.y0 < previous.y0);
    text += (index === 0 ? "" : paragraph ? "\n\n" : "\n") + segment.words.map(({ text: word }) => word).join(" ");
  });
  return cleanOcrText(text);
}

/** Assez de texte pour une relecture : au moins quelques mots. */
export function hasReadableText(text: string) {
  return (text.match(/[\p{L}\p{N}]/gu)?.length ?? 0) >= 20;
}
