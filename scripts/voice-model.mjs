// Fetches the voice that reads words aloud: Supertonic 3 by Supertone (OpenRAIL-M, free to use), about 400 MB.
// Every file is pinned to one revision and checked, so a build can't pick up anything else.
import { createHash } from "node:crypto";
import { createReadStream, createWriteStream, existsSync, mkdirSync, renameSync, rmSync } from "node:fs";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

const FROM = "https://huggingface.co/Supertone/supertonic-3/resolve/3cadd1ee6394adea1bd021217a0e650ede09a323";
const FILES = {
  "onnx/duration_predictor.onnx": "c3eb91414d5ff8a7a239b7fe9e34e7e2bf8a8140d8375ffb14718b1c639325db",
  "onnx/text_encoder.onnx": "c7befd5ea8c3119769e8a6c1486c4edc6a3bc8365c67621c881bbb774b9902ff",
  "onnx/tts.json": "42078d3aef1cd43ab43021f3c54f47d2d75ceb4e75f627f118890128b06a0d09",
  "onnx/unicode_indexer.json": "9bf7346e43883a81f8645c81224f786d43c5b57f3641f6e7671a7d6c493cb24f",
  "onnx/vector_estimator.onnx": "883ac868ea0275ef0e991524dc64f16b3c0376efd7c320af6b53f5b780d7c61c",
  "onnx/vocoder.onnx": "085de76dd8e8d5836d6ca66826601f615939218f90e519f70ee8a36ed2a4c4ba",
  "voice_styles/F1.json": "bbdec6ee00231c2c742ad05483df5334cab3b52fda3ba38e6a07059c4563dbc2",
  "voice_styles/M2.json": "b76cbf62bac707c710cf0ae5aba5e31eea1a6339a9734bfae33ab98499534a50",
};
const sum = async (path) => {
  const h = createHash("sha256");
  await pipeline(createReadStream(path), h);
  return h.digest("hex");
};

mkdirSync(".voice", { recursive: true });
await Promise.all(Object.entries(FILES).map(async ([file, sha]) => {
  const to = `.voice/${file.split("/").pop()}`, part = `${to}.part`;
  if (existsSync(to) && (await sum(to)) === sha) return;
  const res = await fetch(`${FROM}/${file}`);
  if (!res.ok) throw new Error(`Voice model: ${file} answered ${res.status}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(part));
  if ((await sum(part)) !== sha) { rmSync(part); throw new Error(`Voice model: ${file} is not the file we expect`); }
  renameSync(part, to);
}));
console.log("Voice model ready.");
