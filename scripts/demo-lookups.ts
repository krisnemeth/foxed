/** Regenerates the landing page's built-in dictionary. Run: pnpm demo:lookups */
import { writeFileSync } from "node:fs";
import { config } from "dotenv";

config({ path: ".env.local", quiet: true });
const { lookup } = await import("../src/lib/dictionary");
const { DEMO_SECTIONS } = await import("../src/lib/demo-text");

const words = new Set<string>();
for (const s of DEMO_SECTIONS) for (const m of s.replace(/<[^>]+>/g, " ").matchAll(/\p{L}+/gu)) words.add(m[0]);
const out: Record<string, unknown> = {};
let missing = 0;
for (const w of words) {
  const r = await lookup(w, "hu");
  if (!r.entries.length) { missing++; console.log("no entry:", w); continue; }
  out[w] = { ...r, entries: r.entries.slice(0, 3).map((e) => ({ ...e, senses: e.senses.slice(0, 4), shown: e.shown?.slice(0, 4) })) };
}
writeFileSync("src/lib/demo-lookups.json", JSON.stringify(out));
console.log(`${words.size} words, ${missing} without an entry`);
