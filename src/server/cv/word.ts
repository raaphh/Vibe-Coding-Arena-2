import "server-only";
import { Worker } from "node:worker_threads";
import WordExtractor from "word-extractor";
import { fromBufferPromise, type Entry, type ZipFile } from "yauzl";
import type { CvExtraction } from "@/features/cv/import";
import { CvImportError } from "./extract";

const oleSignature = Buffer.from([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]);
const zipSignature = Buffer.from([0x50, 0x4b, 0x03, 0x04]);
const docxMainType = "application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml";
const maxExpandedBytes = 50 * 1024 * 1024;
const maxArchiveEntries = 2_000;
const maxManifestBytes = 256 * 1024;
const maxTextLength = 200_000;
const legacyReadTimeoutMs = 5_000;

const wordParts = [
  ["getHeaders", { includeFooters: false }],
  ["getBody"],
  ["getTextboxes"],
  ["getFooters"],
  ["getFootnotes"],
  ["getEndnotes"],
] as const;

// Keep malformed legacy documents from blocking the server's event loop.
const legacyReader = `
  const { parentPort, workerData } = require("node:worker_threads");
  const WordExtractor = require("word-extractor");
  new WordExtractor().extract(Buffer.from(workerData.bytes)).then((document) => {
    parentPort.postMessage(workerData.parts.map(([method, options]) => document[method](options)));
  }).catch(() => parentPort.postMessage(null));
`;

function invalidWordFormat(format: "doc" | "docx") {
  return new CvImportError(`Le fichier choisi doit être un document Word ${format.toUpperCase()} valide.`, 415);
}

async function readManifest(archive: ZipFile, entry: Entry) {
  if (entry.uncompressedSize > maxManifestBytes) {
    throw new CvImportError("Le contenu interne du document Word est trop volumineux.", 422);
  }
  const input = await archive.openReadStreamPromise(entry);
  const contents: Buffer[] = [];
  for await (const chunk of input) {
    contents.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const bytes = Buffer.concat(contents);
  const encoding = bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le"
    : bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be"
      : "utf-8";
  return new TextDecoder(encoding).decode(bytes);
}

async function validateDocx(data: Buffer) {
  if (!data.subarray(0, zipSignature.length).equals(zipSignature)) throw invalidWordFormat("docx");

  const archive = await fromBufferPromise(data, { lazyEntries: true, validateEntrySizes: true, strictFileNames: true });
  try {
    if (archive.entryCount > maxArchiveEntries) {
      throw new CvImportError("Le document Word contient trop d’éléments.", 422);
    }

    let expandedBytes = 0;
    let validManifest = false;
    const names = new Set<string>();
    for await (const entry of archive.eachEntry()) {
      if (names.has(entry.fileName)) throw invalidWordFormat("docx");
      names.add(entry.fileName);
      expandedBytes += entry.uncompressedSize;
      if (!Number.isSafeInteger(expandedBytes) || expandedBytes > maxExpandedBytes) {
        throw new CvImportError("Le contenu interne du document Word est trop volumineux.", 422);
      }
      if (entry.fileName === "[Content_Types].xml") {
        validManifest = (await readManifest(archive, entry)).includes(docxMainType);
      }
    }

    if (!validManifest || !names.has("word/document.xml")) throw invalidWordFormat("docx");
  } finally {
    archive.close();
  }
}

function validateDoc(data: Buffer) {
  if (data.length < 512 || !data.subarray(0, oleSignature.length).equals(oleSignature)) {
    throw invalidWordFormat("doc");
  }
  const majorVersion = data.readUInt16LE(26);
  const sectorShift = data.readUInt16LE(30);
  if (data.readUInt16LE(28) !== 0xfffe ||
    (majorVersion !== 3 || sectorShift !== 9) && (majorVersion !== 4 || sectorShift !== 12)) {
    throw invalidWordFormat("doc");
  }
}

async function readLegacyDocument(data: Buffer) {
  const worker = new Worker(legacyReader, {
    eval: true,
    env: {},
    workerData: { bytes: data, parts: wordParts },
    resourceLimits: { maxOldGenerationSizeMb: 96, maxYoungGenerationSizeMb: 16 },
  });
  let timeout: ReturnType<typeof setTimeout> | undefined;
  try {
    return await new Promise<string[]>((resolve, reject) => {
      timeout = setTimeout(() => reject(new CvImportError("Le document Word prend trop de temps à lire.", 422)), legacyReadTimeoutMs);
      worker.once("message", (parts: string[] | null) => parts ? resolve(parts) : reject(invalidWordFormat("doc")));
      worker.once("error", reject);
      worker.once("exit", () => reject(invalidWordFormat("doc")));
    });
  } finally {
    clearTimeout(timeout);
    await worker.terminate();
  }
}

export async function extractWordCvText(data: Uint8Array, format: "doc" | "docx"): Promise<CvExtraction> {
  const buffer = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
  try {
    let parts: string[];
    if (format === "doc") {
      validateDoc(buffer);
      parts = await readLegacyDocument(buffer);
    } else {
      await validateDocx(buffer);
      const document = await new WordExtractor().extract(buffer);
      parts = wordParts.map(([method, options]) =>
        method === "getHeaders" ? document.getHeaders(options) : document[method](),
      );
    }

    const text = parts
      .map((part) => part.normalize("NFC").replaceAll("\0", "").replace(/\r\n?/g, "\n").trim())
      .filter(Boolean)
      .join("\n\n");
    if (!text) {
      throw new CvImportError("Aucun texte n’a été trouvé. Utilisez un document Word dont le texte peut être sélectionné.", 422);
    }
    if (text.length > maxTextLength) {
      throw new CvImportError("Le CV contient trop de texte. Importez un document plus court.", 422);
    }
    return { text, pageCount: null };
  } catch (error) {
    if (error instanceof CvImportError) throw error;
    throw new CvImportError("Impossible de lire ce document Word. Essayez de l’exporter à nouveau.", 422);
  }
}
