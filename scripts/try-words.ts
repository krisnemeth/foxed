/** Prints what the dictionary says about some words. pnpm dict:try fadoboz megroggyant, or --file words.txt */
import { readFileSync } from "node:fs";
import { config } from "dotenv";
config({ path: ".env.local", quiet: true });
const { lookup } = await import("../src/lib/dictionary");
const args = process.argv.slice(2);
const words = args[0] === "--file" ? readFileSync(args[1], "utf8").split(/\s+/).filter(Boolean) : args;
for (let i = 0; i < words.length; i += 24) {
  const rs = await Promise.all(words.slice(i, i + 24).map((w) => lookup(w, "hu")));
  for (const r of rs) {
    const [e, ...more] = r.entries;
    console.log(e ? `${r.word}: ${(e.shown ?? e.senses.map((s) => s.gloss)).slice(0, 2).join(" | ").slice(0, 130)}  ⟨${e.form ?? e.word} ${e.pos}⟩${more.length ? `  also ${more.map((m) => `${m.word}/${m.pos}`).join(" ")}` : ""}` : `${r.word}: —`);
  }
}
