/**
 * Fills the gaps Wiktionary leaves, for Hungarian. Run after dict:import.
 *
 *   FreeDict hun-eng (GPL 2, Attila Vonyó and Pol Bui): https://freedict.org → hun-eng, "src" → hun-eng.tei
 *   pnpm dict:supplement hun-eng.tei [--dry]
 *
 * scripts/extra-words.hu.tsv holds entries written for this app: word, part of speech, translations.
 */
import { readFileSync } from "node:fs";
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
const file = process.argv[2], dry = process.argv.includes("--dry");
if (!file) throw new Error("usage: import-supplement <hun-eng.tei> [--dry]");
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL!.replace("-pooler", "").replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();

const key = (s: string) => s.normalize("NFC").toLocaleLowerCase("hu");
const wiki = (await client.query("select key, pos, senses from dict_entries where language = 'hu' and source = 'wiktionary'")).rows as
  { key: string; pos: string; senses: { gloss: string }[] }[];
const have = new Set(wiki.map((e) => e.key));

// How common an English word is, and what it can be, judged from Wiktionary's own definitions.
const common = new Map<string, number>(), role = new Map<string, Record<string, number>>();
for (const e of wiki) for (const s of e.senses) {
  for (const w of s.gloss.toLowerCase().match(/[a-z]+/g) ?? []) common.set(w, (common.get(w) ?? 0) + 1);
  for (const p of s.gloss.replace(/\(.*?\)/g, "").split(/[,;]/)) {
    const t = p.trim().toLowerCase();
    if (/^[a-z-]+$/.test(t)) { const r = role.get(t) ?? {}; r[e.pos] = (r[e.pos] ?? 0) + 1; role.set(t, r); }
  }
}

const unescape = (s: string) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");
const tidy = (q: string) => unescape(q).replace(/`/g, "’").replace(/\s+/g, " ").trim()
  // "to freeze, froze, frozen"
  .replace(/^(to [a-z]+)(?:, [a-z]+){1,2}$/, "$1");

const raw = new Map<string, Set<string>>();
for (const [e] of readFileSync(file, "utf8").matchAll(/<entry[\s\S]*?<\/entry>/g)) {
  const word = unescape(e.match(/<orth>([\s\S]*?)<\/orth>/)?.[1] ?? "").normalize("NFC").trim();
  if (!/^\p{L}[\p{L}-]*\p{L}$/u.test(word)) continue;
  const set = raw.get(word) ?? new Set<string>();
  for (const [, q] of e.matchAll(/<quote>([\s\S]*?)<\/quote>/g)) if (tidy(q)) set.add(tidy(q));
  raw.set(word, set);
}
const shared = new Map<string, number>();
for (const set of raw.values()) for (const q of set) shared.set(q, (shared.get(q) ?? 0) + 1);

/** Well-known English words first, but not the ones that translate everything ("to run", "to set"). */
const score = (q: string) => {
  const words = q.replace(/^to /, "").toLowerCase().match(/[a-z]+/g) ?? ["?"];
  const rare = Math.min(...words.map((w) => common.get(w) ?? 0));
  return Math.log(1 + Math.min(rare, 40)) - 0.75 * Math.log(shared.get(q)!) - (words.length - 1) * 0.45;
};
const guess = (word: string, glosses: string[]): string => {
  if (glosses.filter((g) => /^to /.test(g)).length * 2 > glosses.length) return "verb";
  const tally: Record<string, number> = {};
  for (const g of glosses) for (const [p, n] of Object.entries(role.get(g.toLowerCase()) ?? {})) if (/^(?:noun|adj|adv)$/.test(p)) tally[p] = (tally[p] ?? 0) + n / (1 + n);
  if (/(?:[aeoö]s|[úűi]|t[ae]l[ae]n|tl[ae]n|[oeö]tt|ható|hető)$/.test(word)) tally.adj = (tally.adj ?? 0) + 0.6;
  if (/(?:ság|ség|ás|és)$/.test(word)) tally.noun = (tally.noun ?? 0) + 2;
  return Object.entries(tally).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "noun";
};

type Row = { word: string; pos: string; senses: { gloss: string }[]; source: string };
const rows: Row[] = [];
for (const [word, set] of raw) {
  if (have.has(key(word)) || !set.size) continue;
  const pos = guess(word, [...set]);
  let glosses = [...set].filter((g) => pos === "verb" ? /^to /.test(g) : !/^to /.test(g)).sort((a, b) => score(b) - score(a));
  const brief = glosses.filter((g) => g.split(" ").length <= 5);
  if (brief.length) glosses = brief;
  glosses = glosses.slice(0, 5);
  if (!glosses.length) continue;
  rows.push({ word, pos, source: "freedict", senses: [{ gloss: glosses.map((g, i) => (i && pos === "verb" ? g.replace(/^to /, "") : g)).join(", ") }] });
}
for (const line of readFileSync(new URL("./extra-words.hu.tsv", import.meta.url), "utf8").split("\n")) {
  const [word, pos, ...glosses] = line.split("\t").map((x) => x.trim());
  if (word && !word.startsWith("#") && pos && glosses[0]) rows.push({ word, pos, source: "own", senses: glosses.filter(Boolean).map((gloss) => ({ gloss })) });
}
const own = new Set(rows.filter((r) => r.source === "own").map((r) => key(r.word)));
for (let i = rows.length - 1; i >= 0; i--) if (rows[i].source === "freedict" && own.has(key(rows[i].word))) rows.splice(i, 1);
console.log({ freedict: rows.filter((r) => r.source === "freedict").length, own: rows.filter((r) => r.source === "own").length });
if (dry) {
  for (const w of process.argv.slice(3).filter((x) => x !== "--dry")) console.log(JSON.stringify(rows.filter((r) => r.word === w)));
} else {
  await client.query("begin");
  await client.query("delete from dict_entries where language = 'hu' and source in ('freedict', 'own')");
  const { rows: [{ id }] } = await client.query("select coalesce(max(id), 0)::int id from dict_entries");
  for (let i = 0; i < rows.length; i += 5000)
    await client.query(`insert into dict_entries (id, language, word, key, pos, ipa, senses, source)
      select ${id + i} + ord, 'hu', r->>'word', r->>'key', r->>'pos', null, r->'senses', r->>'source'
        from jsonb_array_elements($1::jsonb) with ordinality as x(r, ord)`,
      [JSON.stringify(rows.slice(i, i + 5000).map((r) => ({ ...r, key: key(r.word) })))]);
  await client.query("commit");
  await client.query("analyze dict_entries");
  console.log((await client.query("select source, count(*)::int n from dict_entries group by 1")).rows);
}
await client.end();
