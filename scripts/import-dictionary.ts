/**
 * Loads a kaikki.org Wiktionary extract into Neon.
 *
 *   curl -O https://kaikki.org/dictionary/Hungarian/kaikki.org-dictionary-Hungarian.jsonl
 *   pnpm dict:import hu kaikki.org-dictionary-Hungarian.jsonl
 *
 * Any other language from kaikki.org works the same way: pass its code and file.
 * Replaces that language's rows; saved words are copies, so they are unaffected.
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { config } from "dotenv";
import pg from "pg";
import { from as copyFrom } from "pg-copy-streams";

config({ path: ".env.local", quiet: true });
const [language, file] = process.argv.slice(2);
if (!language || !file) throw new Error("usage: import-dictionary <lang> <file.jsonl>");

type Raw = {
  word: string; pos: string;
  senses?: { glosses?: string[]; raw_glosses?: string[]; tags?: string[]; form_of?: { word: string }[]; alt_of?: { word: string }[] }[];
  forms?: { form?: string; tags?: string[] }[];
  sounds?: { ipa?: string }[];
};

const SKIP_POS = new Set(["character", "symbol", "punct", "suffix", "prefix", "interfix", "proverb", "phrase"]);
const DROP_TAGS = new Set(["form-of", "informal", "canonical", "class", "table-tags", "inflection-template"]);
const WORD = /^[\p{L}][\p{L}'’-]*$/u;
const key = (s: string) => s.normalize("NFC").toLocaleLowerCase(language);

type Entry = { id: number; word: string; key: string; pos: string; ipa: string | null; senses: { gloss: string; note?: string }[] };
/** Some entries only say "third-person singular single-possession possessive of X", without linking X. */
const PROSE_FORM = /^(?!alternative)[^“”"()]*\b(?:possessive|possession|participle|singular|plural|conditional|subjunctive|infinitive)\b[^“”"()]* of ([\p{L}-]+)(?:[\s(.,:].*)?$/u;
const proseTags = (gloss: string) => {
  const t = gloss.split(" of ")[0].toLowerCase();
  const tags = ["first-person", "second-person", "third-person", "singular", "plural", "participle", "past", "conditional", "subjunctive"].filter((x) => t.includes(x));
  if (/possess/.test(t)) tags.push("possessive", /multiple/.test(t) ? "possessed-many" : "possessed-single");
  return tags;
};

const entries: Entry[] = [];
const byWord = new Map<string, Entry[]>();
const links: { form: string; lemma: string; pos: string; tags: string[]; entry?: Entry }[] = [];

const usable = (tags: string[] = []) =>
  // The extractor misaligns Hungarian verb tables and says so; trust the spelling, not the tags.
  tags.includes("noun-from-verb") ? ["noun-from-verb"] : tags.includes("error-unrecognized-form") ? [] : tags.filter((t) => !DROP_TAGS.has(t)).sort();

for await (const line of createInterface({ input: createReadStream(file) })) {
  const d = JSON.parse(line) as Raw;
  if (SKIP_POS.has(d.pos) || !WORD.test(d.word)) continue;

  const senses: Entry["senses"] = [];
  for (const s of d.senses ?? []) {
    const gloss = s.glosses?.at(-1)?.trim();
    if (!gloss) continue;
    const target = s.form_of?.[0]?.word;
    if (target && WORD.test(target) && target !== d.word) {
      links.push({ form: d.word, lemma: target, pos: d.pos, tags: usable(s.tags) });
      continue;
    }
    const prose = gloss.match(PROSE_FORM)?.[1];
    if (prose && prose !== d.word) {
      links.push({ form: d.word, lemma: prose, pos: d.pos, tags: usable(proseTags(gloss)) });
      continue;
    }
    const note = s.raw_glosses?.at(-1)?.match(/^\(([^)]{1,60})\)/)?.[1];
    if (senses.length < 8) senses.push(note && !gloss.startsWith("(") ? { gloss, note } : { gloss });
  }
  if (!senses.length) continue;

  const entry: Entry = {
    id: entries.length + 1, word: d.word, key: key(d.word), pos: d.pos,
    ipa: d.sounds?.find((x) => x.ipa)?.ipa ?? null, senses,
  };
  entries.push(entry);
  byWord.set(d.word, [...(byWord.get(d.word) ?? []), entry]);

  for (const f of d.forms ?? []) {
    if (!f.form || /table-tags|inflection-template|class/.test((f.tags ?? []).join())) continue;
    // Cells such as "illva (illván)" hold two spellings; notes and phrases are skipped.
    const parts = f.form.match(/^(\S+) \((\S+)\)$/)?.slice(1) ?? [f.form];
    for (const p of parts) if (WORD.test(p) && p !== d.word) links.push({ form: p, lemma: d.word, pos: d.pos, entry,
      // Verb tables are the misaligned ones, even where no error is flagged.
      tags: d.pos === "verb" && !f.tags?.includes("noun-from-verb") ? [] : usable(f.tags) });
  }
}

const tagsets = new Map<string, number>();
const tagId = (tags: string[]) => {
  const k = tags.join(" ");
  if (!tagsets.has(k)) tagsets.set(k, tagsets.size + 1);
  return tagsets.get(k)!;
};
const forms = new Map<string, number[]>();
for (const l of links) {
  const all = byWord.get(l.lemma) ?? [];
  const same = all.filter((e) => e.pos === l.pos);
  const targets = l.entry ? [l.entry] : same.length ? same : all;
  const f = key(l.form);
  const refs = forms.get(f) ?? [];
  for (const e of targets) {
    const at = refs.findIndex((v, i) => i % 2 === 0 && v === e.id);
    if (at < 0) refs.push(e.id, tagId(l.tags));
    else if (l.tags.length && refs[at + 1] === tagId([])) refs[at + 1] = tagId(l.tags);
  }
  if (refs.length) forms.set(f, refs);
}
console.log({ entries: entries.length, forms: forms.size, tagsets: tagsets.size });

const esc = (v: unknown) =>
  v === null ? "\\N" : String(v).replace(/\\/g, "\\\\").replace(/\t/g, " ").replace(/\r?\n/g, " ");
const client = new pg.Client({
  connectionString: process.env.DATABASE_URL!.replace("-pooler", "").replace("sslmode=require", "sslmode=verify-full"),
});
await client.connect();
const copy = async (sql: string, rows: Iterable<unknown[]>) => {
  function* lines() {
    let buf = "";
    for (const r of rows) {
      buf += r.map(esc).join("\t") + "\n";
      if (buf.length > 1 << 16) { yield buf; buf = ""; }
    }
    if (buf) yield buf;
  }
  await pipeline(Readable.from(lines()), client.query(copyFrom(sql)));
};

// Ids are global across languages, so shift past whatever other languages already use.
await client.query("begin");
await client.query("delete from dict_forms where language = $1", [language]);
await client.query("delete from dict_entries where language = $1", [language]);
await client.query("delete from dict_tagsets where not exists (select 1 from dict_forms)");
const { rows: [base] } = await client.query(
  "select coalesce((select max(id) from dict_entries),0)::int e, coalesce((select max(id) from dict_tagsets),0)::int t");
await copy("copy dict_tagsets (id, tags) from stdin",
  [...tagsets].map(([t, id]) => [id + base.t, `{${t.split(" ").filter(Boolean).map((x) => `"${x}"`).join(",")}}`]));
await copy("copy dict_entries (id, language, word, key, pos, ipa, senses) from stdin",
  entries.map((e) => [e.id + base.e, language, e.word, e.key, e.pos, e.ipa, JSON.stringify(e.senses)]));
await copy("copy dict_forms (language, form, refs) from stdin", (function* () {
  for (const [f, refs] of forms) yield [language, f, `{${refs.map((v, i) => v + (i % 2 ? base.t : base.e)).join(",")}}`];
})());
await client.query("commit");
// Hand back the space of the rows just replaced; the free plan has 1 GB in all.
for (const t of ["dict_forms", "dict_entries", "dict_tagsets"]) await client.query(`vacuum (full, analyze) ${t}`);
const { rows } = await client.query("select pg_size_pretty(pg_database_size(current_database())) size");
console.log(rows[0]);
await client.end();
