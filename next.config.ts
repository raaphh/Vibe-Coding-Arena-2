import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["pdfjs-dist", "word-extractor", "yauzl", "tesseract.js", "@napi-rs/canvas"],
  outputFileTracingIncludes: {
    "/api/cv": [
      "./node_modules/pdfjs-dist/cmaps/**/*",
      "./node_modules/pdfjs-dist/legacy/build/pdf.worker.mjs",
      "./node_modules/pdfjs-dist/standard_fonts/**/*",
      // Reconnaissance optique (OCR) : moteur Tesseract et modèles français et anglais.
      "./node_modules/tesseract.js/src/**/*",
      "./node_modules/tesseract.js-core/*",
      "./node_modules/@tesseract.js-data/fra/4.0.0_best_int/*",
      "./node_modules/@tesseract.js-data/eng/4.0.0_best_int/*",
    ],
  },
};

export default nextConfig;
