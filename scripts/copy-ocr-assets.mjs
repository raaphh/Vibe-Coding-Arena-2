// Copie dans public/ocr le moteur de reconnaissance de texte (OCR) et ses modèles français et
// anglais, que le navigateur charge pour lire les CV en image et les PDF scannés sur l’appareil.
// Lancé par `npm run dev` et `npm run build` ; public/ocr n’est pas versionné.
import { copyFile, mkdir } from "node:fs/promises";

const modules = new URL("../node_modules/", import.meta.url);
const target = new URL("../public/ocr/", import.meta.url);
const files = [
  ["tesseract.js/dist/worker.min.js", "worker.min.js"],
  // Variantes du moteur LSTM : le navigateur charge celle qui correspond à ses instructions WebAssembly.
  ...["lstm", "simd-lstm", "relaxedsimd-lstm"].map((variant) => [
    `tesseract.js-core/tesseract-core-${variant}.wasm.js`,
    `core/tesseract-core-${variant}.wasm.js`,
  ]),
  ...["fra", "eng"].map((code) => [
    `@tesseract.js-data/${code}/4.0.0_best_int/${code}.traineddata.gz`,
    `lang/${code}.traineddata.gz`,
  ]),
];

try {
  for (const [source, destination] of files) {
    const file = new URL(destination, target);
    await mkdir(new URL(".", file), { recursive: true });
    await copyFile(new URL(source, modules), file);
  }
} catch (error) {
  console.error(`Fichiers de la reconnaissance de texte (OCR) introuvables : lancez npm install. (${error.message})`);
  process.exit(1);
}
console.log(`OCR : ${files.length} fichiers copiés dans public/ocr.`);
