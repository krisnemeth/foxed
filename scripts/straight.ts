/** Prints the short translation the bubble gives. Run: pnpm -s dict:straight word… or --file words.txt */
import { readFileSync } from "node:fs";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const { lookup } = await import("../src/lib/dictionary");
const { straight } = await import("../src/lib/straight");
const args = process.argv.slice(2);
const words = args[0] === "--file" ? readFileSync(args[1], "utf8").split(/\s+/).filter(Boolean) : args;
for (let i = 0; i < words.length; i += 12) {
  const found = await Promise.all(words.slice(i, i + 12).map((w) => lookup(w, "hu")));
  for (const { word, entries: [e] } of found) console.log(`${word}\t${e ? straight((e.shown ?? e.senses.map((s) => s.gloss)).slice(0, e.id < 0 ? 1 : undefined)) : "—"}\t${e?.word ?? ""}`);
}
