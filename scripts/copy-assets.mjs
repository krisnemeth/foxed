// pdf.js and Tesseract load their workers and decoders by URL, so they live in public/.
import { cpSync, existsSync, mkdirSync, rmSync } from "node:fs";
const pdf = "node_modules/pdfjs-dist";
if (existsSync(pdf)) {
  rmSync("public/pdfjs", { recursive: true, force: true });
  mkdirSync("public/pdfjs", { recursive: true });
  cpSync(`${pdf}/legacy/build/pdf.worker.min.mjs`, "public/pdfjs/pdf.worker.min.mjs");
  for (const dir of ["cmaps", "standard_fonts", "wasm", "iccs"]) cpSync(`${pdf}/${dir}`, `public/pdfjs/${dir}`, { recursive: true });
}
// public/ocr/hun.traineddata is checked in: tessdata_best from github.com/tesseract-ocr (Apache 2.0).
if (existsSync("node_modules/tesseract.js")) {
  mkdirSync("public/ocr", { recursive: true });
  cpSync("node_modules/tesseract.js/dist/worker.min.js", "public/ocr/worker.min.js");
  // This build in particular: the "relaxed SIMD" one can't run the accurate model.
  cpSync("node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js", "public/ocr/core.wasm.js");
}
