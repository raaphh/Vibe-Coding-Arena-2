import assert from "node:assert/strict";
import test from "node:test";
import { arrangeOcrText, cleanOcrText, hasReadableText, needsOcr, readImageInfo } from "./ocr.ts";

function pngHeader(width, height) {
  const data = new Uint8Array(33);
  data.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52]);
  const view = new DataView(data.buffer);
  view.setUint32(16, width);
  view.setUint32(20, height);
  return data;
}

function jpegHeader(width, height) {
  return new Uint8Array([
    0xff, 0xd8,
    0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01, 0x01, 0x00, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00,
    0xff, 0xc0, 0x00, 0x11, 0x08, height >> 8, height & 0xff, width >> 8, width & 0xff, 0x03, 0x01, 0x22, 0x00,
  ]);
}

test("reads the type and size of PNG and JPEG images from their header", () => {
  assert.deepEqual(readImageInfo(pngHeader(1240, 1754)), { type: "png", width: 1240, height: 1754 });
  assert.deepEqual(readImageInfo(jpegHeader(2480, 3508)), { type: "jpeg", width: 2480, height: 3508 });
  assert.equal(readImageInfo(new TextEncoder().encode("%PDF-1.7 pas une image")), null);
  assert.equal(readImageInfo(new Uint8Array([0xff, 0xd8, 0xff, 0xd9])), null);
});

test("sends pages without readable text to OCR", () => {
  const readable = "Développeuse full-stack : TypeScript, React, PostgreSQL, tests automatisés et CI/CD.";
  assert.equal(needsOcr(readable), false);
  assert.equal(needsOcr(""), true);
  assert.equal(needsOcr("Page 1 / 2"), true);
  assert.equal(needsOcr(" ".repeat(12)), true);
  assert.equal(needsOcr("\u0003\u0011\u0004\u0012".repeat(12)), true);
  assert.equal(needsOcr("•••• ———— •••• ———— •••• ———— •••• ———— Python"), true);
});

test("cleans OCR noise while keeping the paragraphs", () => {
  const raw = "  Expériences   professionnelles \n|\n—\n\n\n\nDéveloppeur  web  chez Octave\n© ®\n2021 – 2024";
  assert.equal(cleanOcrText(raw), "Expériences professionnelles\n\nDéveloppeur web chez Octave\n2021 – 2024");
  assert.equal(hasReadableText("Python SQL Git"), false);
  assert.equal(hasReadableText("Développeur web, Python et SQL depuis 2021"), true);
});

// Mots d'une ligne, placés à partir de x avec une hauteur de caractère h.
function line(text, x, y, h = 30) {
  let cursor = x;
  return text.split(" ").map((word) => {
    const box = { text: word, x0: cursor, y0: y, x1: cursor + word.length * h * 0.5, y1: y + h };
    cursor = box.x1 + h * 0.3;
    return box;
  });
}

// Lignes fusionnées par l'OCR : deux colonnes lues comme une seule ligne.
function merged(left, right, y, h = 30) {
  return [...line(left, 60, y, h), ...line(right, 900, y, h)];
}

test("reads a two-column CV column by column, with the name first", () => {
  const lines = [
    [...line("Contact", 60, 100), ...line("Camille Martin", 900, 90, 60)],
    line("camille@exemple.fr", 60, 140),
    merged("Lille", "Développeuse full-stack", 180),
    merged("Compétences", "Expériences", 250),
    merged("Python, TypeScript", "2021 – 2024 : Octave Numérique", 290),
    merged("Docker, Git", "Conception d’une API REST", 330),
    line("Tests end-to-end et CI", 900, 370),
  ];
  assert.equal(arrangeOcrText(lines, { putTitleFirst: true }), [
    "Camille Martin",
    "",
    "Contact",
    "camille@exemple.fr",
    "Lille",
    "",
    "Compétences",
    "Python, TypeScript",
    "Docker, Git",
    "",
    "Développeuse full-stack",
    "",
    "Expériences",
    "2021 – 2024 : Octave Numérique",
    "Conception d’une API REST",
    "Tests end-to-end et CI",
  ].join("\n"));
});

test("finds the name even when light text on a dark sidebar has taller boxes", () => {
  const contact = line("Contact", 60, 100).map((word) => ({ ...word, y1: word.y1 + 40 }));
  const lines = [
    [...contact, ...line("Camille Martin", 900, 90, 50)],
    line("camille@exemple.fr", 60, 160),
    merged("Lille", "Développeuse full-stack", 200),
    merged("Compétences", "Expériences", 270),
    merged("Python, TypeScript", "2021 – 2024 : Octave Numérique", 310),
  ];
  assert.match(arrangeOcrText(lines, { putTitleFirst: true }), /^Camille Martin\n\nContact\n/);
});

test("keeps a single-column CV in reading order, dates on the same line", () => {
  const lines = [
    line("Camille Martin", 100, 80, 60),
    line("Développeuse full-stack chez Octave Numérique depuis 2021", 100, 180),
    [...line("Développeuse web", 100, 220), ...line("2019 – 2021", 1500, 222)],
    line("Intégration d’interfaces React et TypeScript accessibles", 100, 260),
    line("Formation", 100, 340),
    line("Master informatique, Université de Lille", 100, 380),
  ];
  assert.equal(arrangeOcrText(lines, { putTitleFirst: true }), [
    "Camille Martin",
    "",
    "Développeuse full-stack chez Octave Numérique depuis 2021",
    "Développeuse web",
    "2019 – 2021",
    "Intégration d’interfaces React et TypeScript accessibles",
    "",
    "Formation",
    "Master informatique, Université de Lille",
  ].join("\n"));
  assert.equal(arrangeOcrText([]), "");
});
