/**
 * Adds the expressions of a kaikki.org Wiktionary extract ("részt vesz", "jó napot") to the dictionary.
 * Run it after dict:import, which replaces everything:
 *
 *   pnpm dict:expressions hu kaikki.org-dictionary-Hungarian.jsonl
 */
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { config } from "dotenv";
import pg from "pg";

config({ path: ".env.local", quiet: true });
const [language, file] = process.argv.slice(2);
if (!language || !file) throw new Error("usage: import-expressions <lang> <file.jsonl>");
type Raw = { word: string; pos: string; senses?: { glosses?: string[]; form_of?: unknown[] }[]; sounds?: { ipa?: string }[] };
const rows: object[] = [];
for await (const line of createInterface({ input: createReadStream(file) })) {
  const d = JSON.parse(line) as Raw;
  if (!d.word.includes(" ") || ["character", "symbol", "punct"].includes(d.pos)) continue;
  const key = d.word.normalize("NFC").toLocaleLowerCase(language).replace(/[,.!?…]/g, "").replace(/\s+/g, " ").trim();
  if (!/^[\p{L}'’ -]+$/u.test(key) || key.split(" ").length > 6 || !key.includes(" ")) continue;
  const senses = (d.senses ?? []).filter((s) => !s.form_of).flatMap((s) => { const gloss = s.glosses?.at(-1)?.trim(); return gloss ? [{ gloss }] : []; }).slice(0, 8);
  if (senses.length) rows.push({ word: d.word, key, pos: d.pos, ipa: d.sounds?.find((x) => x.ipa)?.ipa ?? null, senses });
}
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();
await client.query("begin");
await client.query("delete from dict_entries where language = $1 and source = 'expression'", [language]);
const { rows: [{ id }] } = await client.query("select coalesce(max(id), 0)::int id from dict_entries");
await client.query(`insert into dict_entries (id, language, word, key, pos, ipa, senses, source)
  select $3::int + ord, $1, r->>'word', r->>'key', r->>'pos', r->>'ipa', r->'senses', 'expression'
    from jsonb_array_elements($2::jsonb) with ordinality as x(r, ord)`, [language, JSON.stringify(rows), id]);
await client.query("commit");
await client.end();
console.log({ expressions: rows.length });
