import "server-only";
import { sql } from "drizzle-orm";
import { db, type Sense } from "@/db";
import { bend, join, PREFIX } from "./english";
import { glue, tokens } from "./phrase";
import { describe, fromTags, PREFIXES, readings, verbStems, type Feat, type Reading } from "./hungarian";

export type LookupEntry = {
  id: number;
  /** the dictionary form, and what it means there: this is what gets saved */
  word: string; pos: string; ipa: string | null; senses: Sense[];
  /** the meanings again, in the tense, person and case the word has on the page */
  shown?: string[];
  /** how the word on the page is built, e.g. "meg + roggyan · past · he, she, it" */
  form?: string;
};
export type LookupResult = { word: string; entries: LookupEntry[] };

const NOMINAL = new Set(["noun", "adj", "name", "num", "pron", "det", "adv", "postp"]);
/** Two-letter nouns that do turn up in compounds; any other pair of letters is an accident. */
const TINY = new Set(["fa", "kő", "só", "ló", "nő", "tó", "hó", "tű", "fű", "fő", "ág", "év", "út", "íz", "ár", "ős", "ól", "ék", "ok", "új", "öt", "úr", "űr"]);
const MOTION = /^to (?:fly|run|walk|go|come|step|jump|leap|climb|crawl|creep|slip|slide|rush|dash|hurry|swim|drive|ride|fall|drop|throw|carry|bring|take|pull|push|drag|lean|look|peek|peep|glance|sneak|steal|flutter|float|flow|roll|stroll|wander|travel|march|hop|skip|spring|dart|dive|reach|bend|move|put|lead|chase|lure|sail|gallop|trot|stagger|totter|hobble|limp)\b/;

type Row = { key: string; direct: boolean; id: number; word: string; pos: string; ipa: string | null; senses: Sense[]; source: string; tags: string[] | null };

async function find(language: string, keys: string[], forms = true): Promise<Map<string, Row[]>> {
  const out = new Map<string, Row[]>();
  if (!keys.length) return out;
  const list = sql.join(keys.map((k) => sql`${k}`), sql`, `);
  const { rows } = await db.execute(forms ? sql`
    with c as (select unnest(array[${list}]::text[]) as key),
    r as (
      select c.key, true as direct, e.id, null::int as tagset
        from c join dict_entries e on e.language = ${language} and e.key = c.key
      union all
      select c.key, false, f.refs[i], f.refs[i + 1]
        from c join dict_forms f on f.language = ${language} and f.form = c.key
        cross join lateral generate_series(1, array_length(f.refs, 1), 2) as i
    )
    select r.key, r.direct, e.id, e.word, e.pos, e.ipa, e.senses, e.source, t.tags
      from r join dict_entries e on e.id = r.id
      left join dict_tagsets t on t.id = r.tagset
      order by e.id` : sql`
    select e.key, true as direct, e.id, e.word, e.pos, e.ipa, e.senses, e.source, null as tags
      from dict_entries e where e.language = ${language} and e.key = any(array[${list}]::text[]) order by e.id`);
  for (const r of rows as Row[]) out.set(r.key, [...(out.get(r.key) ?? []), r]);
  return out;
}

type Match = { row: Row; feats: Feat[]; cost: number; unsure?: boolean };
const fits = (kind: Reading["kind"], pos: string) => kind === "any" || (kind === "v" ? pos === "verb" : NOMINAL.has(pos));
const shortness = (n: number) => (n <= 2 ? 2.5 : n === 3 ? 0.7 : 0);

const moves = (r: Row) => r.senses.some((s) => MOTION.test(s.gloss));

function match(reads: Reading[], found: Map<string, Row[]>, surface: string): Match[] {
  const lower = surface === surface.toLowerCase();
  const all: Match[] = [];
  for (const r of reads) for (const row of found.get(r.key) ?? []) {
    let feats = r.feats, cost = r.cost, unsure = false;
    // An entry of ours like "lett: became" is for that one spelling, and is already in its tense.
    const fixed = row.source === "own" && row.pos === "verb" && !row.senses[0].gloss.replace(/^\([^)]*\) /, "").startsWith("to ");
    if (fixed && (!row.direct || feats.length)) continue;
    if (row.direct) {
      if (!fits(r.kind, row.pos)) continue;
      if (!feats.length && row.pos === "verb" && !fixed) feats = [{ t: "pres", p: "3s" }];
      // Only adjectives make adverbs with -an and -en, and compare with -bb.
      if (feats.some((f) => f.t === "more" || f.t === "most" || f.t === "adv") && row.pos !== "adj" && r.kind === "n" && !feats.some((f) => ["with", "without", "done", "doer", "able", "unable", "undone", "kind", "of"].includes(f.t))) continue;
      if (feats.some((f) => f.t === "case" && f.c === "on") && row.pos === "adj") cost += 0.5;
      if (row.pos === "adv" || row.pos === "postp" || row.pos === "det") cost += feats.length ? 1 : 0;
    } else {
      const own = fromTags(row.tags, row.pos);
      if (r.kind === "v") {
        // meg|kopott, where "kopott" itself is listed as a form of kopik
        if (row.pos !== "verb" || !own || r.feats.length !== 2 || r.feats[0].t !== "pre" || r.feats[1].t !== "pres") continue;
        feats = [r.feats[0], ...own]; cost += 0.9;
      } else if (r.kind === "n") {
        if (!own || own.some((f) => f.t === "case" || f.t === "adv") || (row.pos === "verb" && own[0].t !== "act")) continue;
        if (own.some((f) => f.t === "pl" || f.t === "poss") && r.feats.some((f) => f.t !== "case" && f.t !== "own" && f.t !== "ask")) continue;
        feats = [...own, ...r.feats]; cost += 0.8;
      } else {
        cost += own ? 0.8 : 2.4; unsure = !own; feats = [...(own ?? []), ...r.feats];
      }
    }
    // ültek: "they sat" far more often than "you all sit".
    if (feats.some((f) => f.t === "pres" && f.p === "2p") && /tek$/i.test(surface)) cost += 0.6;
    const last = feats.at(-1);
    // fehér|en, kuszá|n: on an adjective that ending says how, not where.
    if (row.pos === "adj" && last?.t === "case" && last.c === "on" && !feats.some((f) => f.t === "pl" || f.t === "poss")) feats = [...feats.slice(0, -1), { t: "adv" }];
    // "látta" has a noun of its own, but on a page it is nearly always the verb.
    if (row.direct && !r.feats.length && row.pos === "noun" && /t[ae]$/.test(r.key)) cost += 1.5;
    if (feats.length && row.direct) cost += row.pos === "verb" ? (row.word.length <= 2 ? 0.6 : 0) : shortness(row.word.length);
    // orr|a, his nose, is far more common than the squeezed spelling of orr|ra.
    if (last?.t === "case" && last.c === "onto" && /rr$/.test(row.word) && !/rrr/.test(lower ? surface.toLowerCase() : surface)) cost += 1.5;
    if (row.source === "freedict") cost += 1;
    // Entries written for this app settle what the others get wrong or put last.
    if (row.source === "own" && (!r.feats.length || ["noun", "verb", "adj"].includes(row.pos))) cost -= 1.2;
    if (lower && row.word !== row.word.toLowerCase()) cost += 6;
    const pre = feats[0]?.t === "pre" && feats[0].pre;
    if (pre && PREFIX[pre] && moves(row)) cost -= 0.6;
    all.push({ row, feats, cost, unsure });
  }
  const best = new Map<string, Match>();
  for (const m of all.sort((a, b) => a.cost - b.cost || a.row.id - b.row.id)) {
    const pre = m.feats[0]?.t === "pre" ? m.feats[0].pre : "";
    const id = `${pre}${m.row.id}`, had = best.get(id);
    // A table that links the form without saying how loses to a rule that can.
    if (!had || (had.unsure && !m.unsure)) best.set(id, m);
  }
  const sorted = [...best.values()].sort((a, b) => a.cost - b.cost || a.row.id - b.row.id);
  return sorted.filter((m) => m.cost <= sorted[0].cost + 1.6).slice(0, 4);
}

function entry(m: Match, surface: string, found: Map<string, Row[]>): LookupEntry {
  const { row } = m, pre = m.feats[0]?.t === "pre" ? m.feats[0].pre! : "";
  const rest = pre ? m.feats.slice(1) : m.feats;
  const plain = pre ? row.senses.map((s) => ({ ...s, gloss: PREFIX[pre] && MOTION.test(s.gloss) ? `to ${bend(s.gloss, row.pos, [m.feats[0]]).replace(/^to /, "")}` : s.gloss })) : row.senses;
  const shown = rest.length ? plain.map((s) => bend(s.gloss, row.pos, rest)) : undefined;
  const word = pre + row.word, same = word.toLocaleLowerCase() === surface.toLocaleLowerCase();
  // megroggyan has an entry of its own; say how it's built all the same, if what's left is a verb too.
  const front = !pre && row.pos === "verb" && PREFIXES.find((p) => row.word.startsWith(p) && found.get(row.word.slice(p.length))?.some((x) => x.direct && x.pos === "verb"));
  const form = [front ? `${front} + ${row.word.slice(front.length)}` : pre ? `${pre} + ${row.word}` : same ? "" : `from ${row.word}`, m.unsure ? "" : describe(rest)].filter(Boolean).join(" · ");
  return {
    id: pre ? -(row.id * 64 + (pre.length * 7 + pre.charCodeAt(0)) % 64) : row.id, word, pos: row.pos, ipa: pre ? null : row.ipa, senses: plain,
    ...(shown?.some((g, i) => g !== plain[i].gloss) && { shown }), ...(form && { form }),
  };
}

/** fa|doboz|ában: the longest real word at the end, with another real word in front of it. */
async function compound(reads: Reading[], language: string): Promise<LookupEntry[]> {
  const bases = reads.filter((r) => r.kind !== "v" && r.key.length >= 5 && r.cost < 3.6 && !r.feats.some((f) => f.t === "pre"));
  const keys = new Set<string>();
  const cuts: { r: Reading; a: string; b: string }[] = [];
  for (const r of bases) for (let i = 2; i <= r.key.length - 2; i++) {
    const a = r.key.slice(0, i), b = r.key.slice(i);
    if ((a.length === 2 && !TINY.has(a)) || (b.length === 2 && !TINY.has(b))) continue;
    cuts.push({ r, a, b }); keys.add(a); keys.add(b);
    if (/..[óő]$/.test(a)) for (const [k] of verbStems(a.slice(0, -1))) keys.add(k);
  }
  const found = await find(language, [...keys], false);
  const pick = (k: string, right: boolean) => (found.get(k) ?? [])
    .filter((x) => ["noun", "adj", "num"].includes(x.pos) && !(right && x.pos === "num" && x.word.length < 5))
    .sort((x, y) => Number(x.source === "freedict") - Number(y.source === "freedict") || (right ? Number(y.pos === "noun") - Number(x.pos === "noun") : Number(y.pos === "adj") - Number(x.pos === "adj")))[0];
  /** menekülő|út: the first half can be made from a verb. */
  const doing = (k: string): Row | undefined => {
    if (!/..[óő]$/.test(k)) return;
    for (const [stem] of verbStems(k.slice(0, -1))) {
      const v = found.get(stem)?.find((x) => x.pos === "verb");
      if (v) return { ...v, word: k, pos: "adj", ipa: null, senses: v.senses.map((s) => ({ ...s, gloss: bend(s.gloss, "verb", [{ t: "doer" }]) })) };
    }
  };
  let best: { r: Reading; a: Row; b: Row; cost: number } | null = null;
  for (const c of cuts) {
    const named = pick(c.a, false), a = (named?.source === "wiktionary" ? named : undefined) ?? doing(c.a) ?? named, b = pick(c.b, true);
    if (!a || !b) continue;
    const cost = c.r.cost + (a.source === "freedict" ? 0.7 : 0) + (b.source === "freedict" ? 0.7 : 0)
      + (c.a.length === 3 ? 0.5 : 0) + (c.b.length <= 3 ? 1 : 0) + (b.pos === "adj" ? 0.4 : 0) - c.b.length * 0.02;
    if (!best || cost < best.cost) best = { r: c.r, a, b, cost };
  }
  if (!best) return [];
  const { r, a, b } = best;
  const senses = b.senses.slice(0, 3).flatMap((s) => { const g = join({ word: a.word, pos: a.pos, gloss: a.senses[0].gloss }, s.gloss); return g ? [{ gloss: g }] : []; });
  const word = a.word + b.word, how = describe(r.feats);
  const whole: LookupEntry = {
    id: -b.id, word, pos: b.pos, ipa: null, senses, form: [`${a.word} + ${b.word}`, how].filter(Boolean).join(" · "),
    ...(r.feats.length && { shown: senses.map((s) => bend(s.gloss, b.pos, r.feats)) }),
  };
  const part = (x: Row): LookupEntry => ({ id: x.id, word: x.word, pos: x.pos, ipa: x.ipa, senses: x.senses, form: `part of ${word}` });
  return [...(senses.length ? [whole] : []), part(b), part(a)];
}

/** Gerdá|nak, Kiki|vel: a name no dictionary has, but whose ending still says something. */
function named(word: string): LookupEntry | null {
  if (!/^\p{Lu}\p{Ll}{3,}$/u.test(word)) return null;
  const key = word.toLocaleLowerCase("hu");
  const r = readings(key).find((x) => x.kind === "n" && x.feats.length === 1 && (x.feats[0].t === "folk" || (x.feats[0].t === "case" && (key.length - x.key.length > 1 || /[áé]t$/.test(key)))));
  if (!r) return null;
  const base = r.key[0].toLocaleUpperCase("hu") + r.key.slice(1);
  return { id: -1, word: base, pos: "name", ipa: null, senses: [{ gloss: base }], shown: [bend(base, "name", r.feats)], form: `from ${base} · ${describe(r.feats)}` };
}

const readsOf = (key: string, language: string): Reading[] => (language === "hu" ? readings(key) : [{ key, kind: "any", feats: [], cost: 0 }]);

/**
 * "vett részt": finds részt vesz, whatever its words' order and endings. Every word of the
 * expression has to be in the selection, as it stands or as the dictionary form of a word there.
 */
async function expression(words: string[], language: string): Promise<LookupEntry[]> {
  const reads = words.map((w) => readsOf(w.toLocaleLowerCase(language), language));
  const found = await find(language, [...new Set(reads.flat().map((r) => r.key))]);
  const forms = words.map((w, i) => {
    const by = new Map<string, Feat[]>();
    for (const m of match(reads[i], found, w)) {
      const pre = m.feats[0]?.t === "pre" ? m.feats[0].pre! : "", k = pre + m.row.word.toLocaleLowerCase(language);
      if (!by.has(k)) by.set(k, pre ? m.feats.slice(1) : m.feats);
    }
    by.set(w.toLocaleLowerCase(language), by.get(w.toLocaleLowerCase(language)) ?? []);
    return by;
  });
  const all = sql.join([...new Set(forms.flatMap((f) => [...f.keys()]))].map((k) => sql`${k}`), sql`, `);
  const { rows } = await db.execute(sql`
    select id, word, key, pos, ipa, senses from dict_entries
     where language = ${language} and position(' ' in key) > 0 and string_to_array(key, ' ') <@ array[${all}]::text[] order by id`);
  const hits = (rows as Row[]).flatMap((row) => {
    const parts = row.key.split(" "), left = new Set(forms.keys());
    let feats: Feat[] = [];
    for (const [n, part] of parts.entries()) {
      const at = [...left].find((i) => forms[i].has(part));
      if (at === undefined) return [];
      left.delete(at);
      if (n === parts.length - 1) feats = words[at].toLocaleLowerCase(language) === part && row.pos !== "verb" ? [] : forms[at].get(part)!;
    }
    return [{ row, feats, left: left.size }];
  }).sort((a, b) => a.left - b.left || a.row.id - b.row.id);
  return hits.slice(0, 3).map(({ row, feats }) => {
    const bends = feats.length > 0 && ["verb", "noun", "adj"].includes(row.pos), shown = bends ? row.senses.map((s) => bend(s.gloss, row.pos, feats)) : undefined;
    return { id: row.id, word: row.word, pos: row.pos, ipa: row.ipa, senses: row.senses, ...(shown?.some((g, i) => g !== row.senses[i].gloss) && { shown }) };
  });
}

export async function lookup(raw: string, language: string): Promise<LookupResult> {
  const word = raw.normalize("NFC").replace(/[\u2010\u2011]/g, "-").trim(), key = word.toLocaleLowerCase(language);
  const several = tokens(word);
  if (several.length > 1) {
    const entries = await expression(several, language);
    const whole = entries.length ? null : glue(word, await Promise.all(several.map((w) => lookup(w, language))));
    return { word, entries: whole ? [whole] : entries };
  }
  const reads = readsOf(key, language);
  const keys = new Set(reads.map((r) => r.key));
  if (language === "hu") for (const k of [...keys]) for (const p of PREFIXES) if (k.length >= p.length + 3 && k.startsWith(p)) keys.add(k.slice(p.length));
  const found = await find(language, [...keys]);
  const matches = match(reads, found, word);
  // A far-fetched reading of the whole word is worth less than two plain words side by side.
  if (language === "hu" && key.length >= 5 && !key.includes("-") && (!matches.length || matches[0].cost > 3.4)) {
    const parts = await compound(reads, language);
    if (parts.length) return { word, entries: parts };
  }
  // Gerda-veréb, with no entry of its own: each half by itself.
  if (!matches.length && /\p{L}-\p{L}/u.test(word)) {
    const whole = glue(word, await Promise.all(word.split("-").map((h) => lookup(h, language))));
    if (whole) return { word, entries: [whole] };
  }
  const name = !matches.length && language === "hu" && named(word);
  return { word, entries: name ? [name] : matches.map((m) => entry(m, word, found)) };
}
