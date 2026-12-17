/**
 * Takes a Hungarian word apart: meg|roggyan|t, doboz|á|ban, fa|doboz.
 * Produces every reading the grammar allows; the dictionary then decides which of them are real words.
 * Nothing here touches the database, so it can be tested on its own.
 */

export type Person = "1s" | "2s" | "3s" | "1p" | "2p" | "3p" | "1>2";
export type Feat =
  // on verbs
  | { t: "pres" | "past" | "cond" | "imp"; p: Person } | { t: "inf"; p?: Person }
  | { t: "can" | "cause" | "often" | "while" | "having" | "pre"; pre?: string }
  // verb to noun or adjective
  | { t: "act" | "doer" | "done" | "tobe" | "able" | "unable" | "undone" }
  // on nouns and adjectives
  | { t: "pl" | "own" } | { t: "poss"; p: Person; many?: boolean } | { t: "case"; c: Case }
  | { t: "adv" | "more" | "most" | "ness" | "of" | "with" | "without" | "little" | "sized" | "kind" | "mrs" | "folk" | "ask" };
export type Case =
  | "object" | "to-for" | "with" | "for" | "into-being" | "upto" | "as" | "in" | "on" | "at" | "into" | "onto" | "to"
  | "outof" | "off" | "from" | "time";

/** `kind` is what the dictionary word has to be for the reading to hold: a verb, or a noun, adjective and so on. */
export type Reading = { key: string; kind: "v" | "n" | "any"; feats: Feat[]; cost: number };

const VOWEL = /[aáeéiíoóöőuúüű]/;
const BACK = /[aáoóuú]/, FRONT = /[eöőüű]/;

/** These never change: ház|ért, kéz|ért. */
const SAME = new Set(["ért", "kor", "ként", "ig", "i", "é", "ék", "né", "beli", "nyi", "féle", "nék"]);
/** Endings agree with the vowels of the word before them, which rules out most accidental matches. */
function agrees(stem: string, ending: string) {
  if (SAME.has(ending)) return true;
  if (/[aáoóuú]/.test(ending)) return BACK.test(stem) || !FRONT.test(stem);
  if (/[eéöőüű]/.test(ending)) {
    const last = [...stem].reverse().find((c) => BACK.test(c) || FRONT.test(c));
    return !last || FRONT.test(last) || /[eéií][^aáeéiíoóöőuúüű]*$/.test(stem);
  }
  return true;
}

const cut = (w: string, ending: string) =>
  w.endsWith(ending) && w.length - ending.length >= 2 && agrees(w.slice(0, -ending.length), ending) ? w.slice(0, -ending.length) : null;

const LONG: Record<string, string> = { a: "á", e: "é", i: "í", o: "ó", u: "ú", ü: "ű", ö: "ő" };
const lastVowel = (s: string) => s.match(/[aáeéiíoóöőuúüű](?=[^aáeéiíoóöőuúüű]*$)/)?.[0] ?? "";
/** Spellings a noun may have on its own when it looks like `s` before an ending. */
function nounStems(s: string): [string, number][] {
  const out: [string, number][] = [[s, 0]];
  // almá|ban → alma
  if (/[áé]$/.test(s)) out.unshift([s.slice(0, -1) + (s.endsWith("á") ? "a" : "e"), 0]);
  // bokr|ot → bokor, tükr|öt → tükör, álm|ot → álom
  const m = s.match(/^(.*[aáeéiíoóöőuúüű])(sz|gy|ly|ny|cs|zs|[^aáeéiíoóöőuúüű])([^aáeéiíoóöőuúüű]|sz|gy|ly|ny)$/);
  if (m) for (const v of BACK.test(lastVowel(m[1])) ? ["o", "a", "e"] : ["e", "ö", "o"]) out.push([m[1] + m[2] + v + m[3], 1]);
  // ere|je → erő, tete|je → tető
  if (/..e$/.test(s)) out.push([`${s.slice(0, -1)}ő`, 1]);
  // szav|ak → szó, kőv|ön → kő, füv|et → fű
  const v = s.match(/^(.+)(av|ov|öv|üv)$/);
  if (v) out.push([v[1] + { av: "ó", ov: "ó", öv: "ő", üv: "ű" }[v[2]], 1]);
  // madar|ak → madár, kez|em → kéz
  const short = s.match(/^(.*)([aeiuü])([^aáeéiíoóöőuúüű]{1,2})$/);
  if (short) out.push([short[1] + LONG[short[2]] + short[3], 1]);
  return out;
}

const CASES: [Case, string[]][] = [
  ["in", ["ban", "ben"]], ["outof", ["ból", "ből"]], ["into", ["ba", "be"]], ["off", ["ról", "ről"]], ["onto", ["ra", "re"]],
  ["at", ["nál", "nél"]], ["from", ["tól", "től"]], ["to", ["hoz", "hez", "höz"]], ["to-for", ["nak", "nek"]],
  ["for", ["ért"]], ["upto", ["ig"]], ["as", ["ként"]], ["time", ["kor"]],
  ["on", ["on", "en", "ön", "n"]], ["object", ["ot", "et", "öt", "at", "t"]],
];

/** -val/-vel and -vá/-vé take on the consonant before them: doboz|zal, kés|sel, kavics|csal. */
function melted(w: string): [string, Case][] {
  const out: [string, Case][] = [];
  for (const [c, ends] of [["with", ["al", "el"]], ["into-being", ["á", "é"]]] as const) for (const e of ends) {
    if (!w.endsWith(e)) continue;
    const r = w.slice(0, -e.length);
    const two = r.match(/(sz|zs|cs|gy|ny|ty|ly)$/)?.[0];
    let stem: string | null = null;
    if (two) stem = r.slice(0, -2).endsWith(two[0]) ? r.slice(0, -3) + two : null;
    else if (r.endsWith("v") && VOWEL.test(r.at(-2) ?? "")) stem = r.slice(0, -1);
    if (!stem && r.length > 2 && r.at(-1) === r.at(-2) && !VOWEL.test(r.at(-1)!)) stem = r.slice(0, -1);
    if (stem && stem.length >= 2 && agrees(stem, e)) out.push([stem, c]);
    // nagyobb|á: the consonant was already double.
    if (/bb$/.test(r)) out.push([r, c]);
  }
  return out;
}

const OWNERS: [string[], Person, boolean][] = [
  [["om", "em", "öm", "am", "m"], "1s", false], [["od", "ed", "öd", "ad", "d"], "2s", false], [["ja", "je", "a", "e"], "3s", false],
  [["unk", "ünk", "nk"], "1p", false], [["otok", "etek", "ötök", "atok", "tok", "tek", "tök"], "2p", false], [["juk", "jük", "uk", "ük"], "3p", false],
  [["jaim", "jeim", "aim", "eim", "im"], "1s", true], [["jaid", "jeid", "aid", "eid", "id"], "2s", true], [["jai", "jei", "ai", "ei", "i"], "3s", true],
  [["jaink", "jeink", "aink", "eink", "ink"], "1p", true], [["jaitok", "jeitek", "aitok", "eitek", "itok", "itek"], "2p", true], [["jaik", "jeik", "aik", "eik", "ik"], "3p", true],
];

const DERIVED: [Feat, string[], number][] = [
  [{ t: "without" }, ["atlan", "etlen", "talan", "telen", "tlan", "tlen"], 1.5],
  [{ t: "ness" }, ["ság", "ség"], 1.5],
  [{ t: "little" }, ["ocska", "ecske", "öcske", "acska", "cska", "cske", "ka", "ke"], 2],
  [{ t: "kind" }, ["féle", "szerű"], 1.5], [{ t: "sized" }, ["nyi"], 1.5], [{ t: "mrs" }, ["né"], 3],
  [{ t: "of" }, ["beli", "i"], 2],
  [{ t: "with" }, ["jú", "jű", "ú", "ű", "os", "es", "ös", "as", "s"], 2],
];

export const PREFIXES = [
  "keresztül", "vissza", "széjjel", "tönkre", "tovább", "végig", "körül", "körbe", "össze", "félre", "félbe", "hozzá", "utána", "belé", "agyon", "közbe",
  "szembe", "előre", "hátra", "észre", "helyre", "ketté", "külön", "össz", "haza", "bele", "neki", "szét", "fölé", "ellen", "újra", "mellé", "abba", "közre",
  "itt", "ott", "alá", "elő", "oda", "ide", "rá", "át", "túl", "meg", "fel", "föl", "el", "ki", "be", "le",
];

/* ── Verbs ─────────────────────────────────────────────────────────────── */

const PAST: [string, Person][] = [
  ["", "3s"], ["am", "1s"], ["em", "1s"], ["ál", "2s"], ["él", "2s"], ["unk", "1p"], ["ünk", "1p"], ["atok", "2p"], ["etek", "2p"], ["ak", "3p"], ["ek", "3p"],
  ["ad", "2s"], ["ed", "2s"], ["a", "3s"], ["e", "3s"], ["uk", "1p"], ["ük", "1p"], ["átok", "2p"], ["étek", "2p"], ["ák", "3p"], ["ék", "3p"], ["alak", "1>2"], ["elek", "1>2"],
];
const PRESENT: [string, Person][] = [
  ["ok", "1s"], ["ek", "1s"], ["ök", "1s"], ["om", "1s"], ["em", "1s"], ["öm", "1s"], ["asz", "2s"], ["esz", "2s"], ["sz", "2s"], ["ol", "2s"], ["el", "2s"], ["öl", "2s"],
  ["od", "2s"], ["ed", "2s"], ["öd", "2s"], ["unk", "1p"], ["ünk", "1p"], ["juk", "1p"], ["jük", "1p"], ["játok", "2p"], ["itek", "2p"], ["otok", "2p"], ["etek", "2p"], ["ötök", "2p"],
  ["tok", "2p"], ["tek", "2p"], ["tök", "2p"], ["anak", "3p"], ["enek", "3p"], ["nak", "3p"], ["nek", "3p"], ["ják", "3p"], ["ik", "3p"], ["ja", "3s"], ["i", "3s"], ["lak", "1>2"], ["lek", "1>2"], ["alak", "1>2"], ["elek", "1>2"],
];
const CONDITIONAL: [string, Person][] = [
  ["nék", "1s"], ["nál", "2s"], ["nél", "2s"], ["na", "3s"], ["ne", "3s"], ["nánk", "1p"], ["nénk", "1p"], ["nátok", "2p"], ["nétek", "2p"], ["nának", "3p"], ["nének", "3p"],
  ["nám", "1s"], ["ném", "1s"], ["nád", "2s"], ["néd", "2s"], ["ná", "3s"], ["né", "3s"], ["nák", "3p"], ["nálak", "1>2"], ["nélek", "1>2"],
];
const IMPERATIVE: [string, Person][] = [
  ["", "2s"], ["ak", "1s"], ["ek", "1s"], ["ál", "2s"], ["él", "2s"], ["on", "3s"], ["en", "3s"], ["ön", "3s"], ["unk", "1p"], ["ünk", "1p"], ["atok", "2p"], ["etek", "2p"], ["anak", "3p"], ["enek", "3p"],
  ["am", "1s"], ["em", "1s"], ["ad", "2s"], ["ed", "2s"], ["d", "2s"], ["a", "3s"], ["e", "3s"], ["uk", "1p"], ["ük", "1p"], ["átok", "2p"], ["étek", "2p"], ["ák", "3p"], ["ék", "3p"], ["alak", "1>2"], ["elek", "1>2"],
];
const INFINITIVE: [string, Person | undefined][] = [
  ["ni", undefined], ["nom", "1s"], ["nem", "1s"], ["nöm", "1s"], ["nod", "2s"], ["ned", "2s"], ["nöd", "2s"], ["nia", "3s"], ["nie", "3s"],
  ["nunk", "1p"], ["nünk", "1p"], ["notok", "2p"], ["netek", "2p"], ["nötök", "2p"], ["niuk", "3p"], ["niük", "3p"],
];

/** The short verbs that change their stem. Each line: dictionary form, past, before -ni/-na, before the imperative endings, other present stems. */
const IRREGULAR: [string, string, string, string, string?][] = [
  ["tesz", "tett", "ten", "tegy"], ["vesz", "vett", "ven", "vegy"], ["visz", "vitt", "vin", "vigy"], ["hisz", "hitt", "hin", "higgy"],
  ["eszik", "ett", "en", "egy"], ["eszik", "evett", "en", "egy"], ["iszik", "ivott", "in", "igy"], ["lesz", "lett", "len", "legy"], ["van", "volt", "vol", "legy"],
  ["megy", "ment", "men", "menj"], ["jön", "jött", "jön", "jöjj", "jöv"], ["alszik", "aludt", "alud", "aludj"], ["fekszik", "feküdt", "feküd", "feküdj"],
  ["nyugszik", "nyugodott", "nyugod", "nyugodj"], ["nő", "nőtt", "nő", "nőj", "növ"], ["lő", "lőtt", "lő", "lőj", "löv"], ["sző", "szőtt", "sző", "szőj", "szöv"],
  ["ró", "rótt", "ró", "rój", "rov"], ["fő", "főtt", "fő", "főj", "föv"], ["hív", "hívott", "hív", "hívj"], ["sír", "sírt", "sír", "sírj"],
];
const WHOLE: Record<string, [string, Feat]> = {
  vagyok: ["van", { t: "pres", p: "1s" }], vagy: ["van", { t: "pres", p: "2s" }], vagyunk: ["van", { t: "pres", p: "1p" }], vagytok: ["van", { t: "pres", p: "2p" }], vannak: ["van", { t: "pres", p: "3p" }],
  mész: ["megy", { t: "pres", p: "2s" }], mégy: ["megy", { t: "pres", p: "2s" }], mennek: ["megy", { t: "pres", p: "3p" }], mentek: ["megy", { t: "past", p: "3p" }],
  jössz: ["jön", { t: "pres", p: "2s" }], menni: ["megy", { t: "inf" }], gyere: ["jön", { t: "imp", p: "2s" }], gyertek: ["jön", { t: "imp", p: "2p" }], légy: ["lesz", { t: "imp", p: "2s" }],
  tégy: ["tesz", { t: "imp", p: "2s" }], végy: ["vesz", { t: "imp", p: "2s" }], vidd: ["visz", { t: "imp", p: "2s" }], tedd: ["tesz", { t: "imp", p: "2s" }], vedd: ["vesz", { t: "imp", p: "2s" }],
  idd: ["iszik", { t: "imp", p: "2s" }], edd: ["eszik", { t: "imp", p: "2s" }], hidd: ["hisz", { t: "imp", p: "2s" }],
};

/** Before -hat/-het: me|het, te|het, al|hat. */
const CAN: Record<string, string> = { me: "megy", te: "tesz", ve: "vesz", vi: "visz", hi: "hisz", e: "eszik", i: "iszik", le: "lesz", jö: "jön", al: "alszik", fek: "fekszik", nyug: "nyugszik" };

/** Dictionary forms a verb may have when it looks like `s` before an ending. */
export function verbStems(s: string): [string, number][] {
  const out: [string, number][] = [[s, 0], [`${s}ik`, 0.1]];
  // forg|ott → forog, érz|ett → érez, ugr|ott → ugrik
  const m = s.match(/^(.*[aáeéiíoóöőuúüű])(sz|gy|ly|ny|cs|zs|[^aáeéiíoóöőuúüű])([^aáeéiíoóöőuúüű])$/);
  if (m) for (const v of BACK.test(m[1]) ? ["o"] : ["e", "ö", "o"]) out.push([m[1] + m[2] + v + m[3], 0.4]);
  // vereked|ett → verekszik
  if (/[^aáeéiíoóöőuúüű][oeöuü]d$/.test(s)) out.push([`${s.slice(0, -2)}szik`, 0.4]);
  return out;
}

/** Undoes what -j does to the end of a verb: néz|z, olvas|s, lát → láss, tanít → taníts. */
function beforeJ(s: string): string[] {
  const out: string[] = [];
  if (s.endsWith("j")) out.push(s.slice(0, -1));
  if (s.endsWith("ssz")) out.push(`${s.slice(0, -3)}sz`);
  else if (s.endsWith("ss")) out.push(s.slice(0, -1), `${s.slice(0, -2)}t`);
  else if (s.endsWith("zz")) out.push(s.slice(0, -1));
  else if (s.endsWith("ts")) out.push(s.slice(0, -1));
  else if (s.endsWith("ddz")) out.push(`${s.slice(0, -3)}dz`);
  return out.filter((x) => x.length >= 2);
}

type Open = { stem: string; feats: Feat[]; cost: number; whole?: boolean };

function finite(w: string): Open[] {
  const out: Open[] = [];
  const add = (stem: string | null, f: Feat, cost: number, whole = false) => {
    if (stem && stem.length >= 2 && VOWEL.test(stem)) out.push({ stem, feats: [f], cost, whole });
  };
  for (const [tail, p] of PAST) {
    const r = tail ? cut(w, tail) : w;
    if (!r) continue;
    for (const t of ["ott", "ett", "ött", "tt", "t"]) {
      const s = cut(r, t);
      if (!s) continue;
      // "-t" only follows l, r, n, j, ny, ly and d; "-tt" a vowel; the rest take a vowel of their own.
      // With a personal ending after it, "-t" follows almost anything: csipog|t|a, lát|t|ák.
      if (t === "t" && !(tail ? /[^aáeéiíoóöőuúüű]$/ : /(?:[lrnjd]|ny|ly)$/).test(s)) continue;
      if (t === "tt" && !VOWEL.test(s.at(-1)!)) continue;
      add(s, { t: "past", p }, t === "t" ? 1.1 : 1);
    }
    for (const [lemma, past] of IRREGULAR) if (r === past) add(lemma, { t: "past", p }, tail ? 0.5 : -0.2, true);
  }
  for (const [tail, p] of PRESENT) {
    const r = cut(w, tail);
    if (!r) continue;
    add(r, { t: "pres", p }, 1);
    for (const x of IRREGULAR) if (x[4] === r) add(x[0], { t: "pres", p }, 0.5, true);
  }
  // The definite endings melt into s, sz and z: olvas|sa, néz|zük.
  for (const [tail, p] of [["a", "3s"], ["ák", "3p"], ["uk", "1p"], ["ük", "1p"], ["átok", "2p"]] as [string, Person][]) {
    const r = cut(w, tail);
    if (r && /(?:ss|zz|ssz)$/.test(r)) add(r.endsWith("ssz") ? `${r.slice(0, -3)}sz` : r.slice(0, -1), { t: "pres", p }, 1);
  }
  for (const [tail, p] of CONDITIONAL) {
    const r = cut(w, tail);
    if (!r) continue;
    add(r, { t: "cond", p }, 1);
    if (/[^aáeéiíoóöőuúüű][ae]$/.test(r)) add(r.slice(0, -1), { t: "cond", p }, 1);
    for (const [lemma, , n] of IRREGULAR) if (r === n) add(lemma, { t: "cond", p }, 0.5, true);
  }
  for (const [tail, p] of IMPERATIVE) {
    const r = tail ? cut(w, tail) : w;
    if (!r) continue;
    for (const s of beforeJ(r)) add(s, { t: "imp", p }, 1.6);
    for (const [lemma, , , j] of IRREGULAR) if (r === j) add(lemma, { t: "imp", p }, 0.5, true);
  }
  // The short command: néz|d, őriz|d, felvehes|d.
  const short = cut(w, "d");
  if (short && !VOWEL.test(short.at(-1)!)) {
    add(short, { t: "imp", p: "2s" }, 1.2);
    if (/[^aáeéiíoóöőuúüű]?[ae]s$/.test(short)) add(`${short.slice(0, -1)}t`, { t: "imp", p: "2s" }, 1.4);
  }
  for (const [tail, p] of INFINITIVE) {
    const r = cut(w, tail);
    if (!r) continue;
    const f: Feat = p ? { t: "inf", p } : { t: "inf" };
    add(r, f, tail === "ni" ? 0.6 : 1.4);
    if (/[^aáeéiíoóöőuúüű][ae]$/.test(r)) add(r.slice(0, -1), f, tail === "ni" ? 0.6 : 1.4);
    for (const [lemma, , n] of IRREGULAR) if (r === n) add(lemma, f, 0.5, true);
  }
  for (const [ends, t] of [[["va", "ve"], "while"], [["ván", "vén"], "having"]] as const) for (const e of ends) {
    const r = cut(w, e);
    if (r) { add(r, { t }, 1); for (const [lemma, past] of IRREGULAR) if (r === past.slice(0, -2)) add(lemma, { t }, 0.5, true); }
  }
  if (WHOLE[w]) out.push({ stem: WHOLE[w][0], feats: [WHOLE[w][1]], cost: -0.1, whole: true });
  return out;
}

/** Nouns and adjectives made from verbs: ugrál|ás, dübörg|ő, meg|kop|ott, el|olvas|ható. */
function fromVerb(w: string): Open[] {
  const out: Open[] = [];
  const add = (ends: string[], t: "act" | "doer" | "done" | "tobe" | "able" | "unable" | "undone", cost: number) => {
    for (const e of ends) { const r = cut(w, e); if (r) out.push({ stem: r, feats: [{ t }], cost }); }
  };
  add(["ás", "és"], "act", 1.5);
  add(["hatatlan", "hetetlen"], "unable", 1.5);
  add(["ható", "hető"], "able", 1.5);
  add(["andó", "endő"], "tobe", 1.8);
  add(["atlan", "etlen"], "undone", 1.8);
  add(["ott", "ett", "ött"], "done", 1.6);
  for (const e of ["t", "tt"]) { const r = cut(w, e); if (r && (e === "t" ? /(?:[lrnjd]|ny|ly)$/ : /[aáeéiíoóöőuúüű]$/).test(r)) out.push({ stem: r, feats: [{ t: "done" }], cost: 1.7 }); }
  add(["ó", "ő"], "doer", 1.5);
  return out;
}

/** -hat/-het (can), -tat/-tet (make someone), -gat/-get (keep on). */
function inner(o: Open): Open[] {
  const out = [o];
  if (o.whole) return out;
  const insert = (f: Feat) => (o.feats[0]?.t === "pre" ? [o.feats[0], f, ...o.feats.slice(1)] : [f, ...o.feats]);
  const step = (ends: string[], t: "can" | "cause" | "often", cost: number) => {
    for (const e of ends) { const r = cut(o.stem, e); if (r && VOWEL.test(r)) out.push({ stem: r, feats: insert({ t }), cost: o.cost + cost }); }
  };
  step(["hat", "het"], "can", 0.8);
  const can = o.stem.match(/^(.+)h[ae]t$/)?.[1];
  if (can && CAN[can]) out.push({ stem: CAN[can], feats: insert({ t: "can" }), cost: o.cost + 0.3, whole: true });
  step(["tat", "tet", "at", "et"], "cause", 2.2);
  step(["ogat", "eget", "öget", "gat", "get"], "often", 2);
  return out;
}

/** Every way to read the word. Costs grow with the number of steps and how unusual they are. */
export function readings(word: string): Reading[] {
  const best = new Map<string, Reading>();
  const add = (key: string, kind: Reading["kind"], feats: Feat[], cost: number) => {
    if (key.length < 2 && key !== word) return;
    const id = `${kind} ${key} ${JSON.stringify(feats)}`;
    if (!best.has(id) || best.get(id)!.cost > cost) best.set(id, { key, kind, feats, cost });
  };
  const verb = (o: Open) => {
    const at = (stem: string, feats: Feat[], cost: number) => {
      for (const [k, c] of o.whole ? [[stem, 0] as [string, number]] : verbStems(stem)) {
        add(k, "v", feats, cost + c);
        // Many prefixed verbs have an entry of their own, which beats adding the prefix by rule.
        if (feats[0]?.t === "pre") add(feats[0].pre! + k, "v", feats.slice(1), cost + c - 1.2);
      }
    };
    for (const x of inner(o)) at(x.stem, x.feats, x.cost);
  };
  const verbs = (w: string, outer: Feat[] = [], cost = 0) => {
    const each = (s: string, pre: Feat[], extra: number) => {
      const wrap = (o: Open) => verb({ ...o, feats: [...pre, ...o.feats, ...outer], cost: o.cost + cost + extra - (outer.length ? 0 : 0.15) });
      if (outer.length === 0) {
        finite(s).forEach(wrap);
        if (pre.length) { add(s, "v", [...pre, { t: "pres", p: "3s" }], extra); }
        const can = cut(s, "hat") ?? cut(s, "het"), short = s.match(/^(.+)h[ae]t$/)?.[1];
        if (short && CAN[short]) verb({ stem: CAN[short], feats: [...pre, { t: "can" }, { t: "pres", p: "3s" }], cost: 0.5 + extra, whole: true });
        if (can) verb({ stem: can, feats: [...pre, { t: "can" }, { t: "pres", p: "3s" }], cost: 1 + extra });
      }
      fromVerb(s).forEach(wrap);
    };
    each(w, [], 0);
    for (const p of PREFIXES) if (w.startsWith(p) && w.length - p.length >= 3 && VOWEL.test(w.slice(p.length))) each(w.slice(p.length), [{ t: "pre", pre: p }], 1.2);
  };

  const nominal = (w: string, outer: Feat[], cost: number, depth: number) => {
    for (const [s, c] of outer.length ? nounStems(w) : [[w, 0] as [string, number]]) {
      add(s, outer.length ? "n" : "any", outer, cost + c);
      if (outer.length && c === 0) verbs(s, outer, cost + 0.3);
      if (depth >= 2 || c) continue;
      for (const [f, ends, extra] of DERIVED) for (const e of ends) {
        const r = cut(s, e);
        if (r) nominal(r, [f, ...outer], cost + extra + (e.length === 1 ? 0.5 : 0), depth + 1);
      }
      // nagy|obb, leg|nagy|obb
      const more = s.match(/^(leg)?(.{2,}?)[oeöa]?bb$/);
      if (more) nominal(more[2], [{ t: more[1] ? "most" : "more" }, ...outer], cost + 1, depth + 1);
    }
  };
  const owned = (w: string, outer: Feat[], cost: number) => {
    nominal(w, outer, cost, 0);
    // doboz|á|ban: the owner's -a and -e lengthen too.
    if (outer.length && /[áé]$/.test(w)) {
      const r = w.slice(0, -1), j = r.endsWith("j") ? r.slice(0, -1) : null;
      for (const s of [r, j]) if (s && s.length >= 2 && agrees(s, w.at(-1)!)) nominal(s, [{ t: "poss", p: "3s" }, ...outer], cost + 1, 0);
    }
    for (const e of ["ok", "ek", "ök", "ak", "k"]) { const r = cut(w, e); if (r && (e !== "k" || VOWEL.test(r.at(-1)!))) nominal(r, [{ t: "pl" }, ...outer], cost + 1, 0); }
    for (const [ends, p, many] of OWNERS) for (const e of ends) {
      const r = cut(w, e);
      // The bare endings only follow a vowel: kapu|m, but doboz|om.
      if (r && /^(?:[mdk]|nk|i|im|id|ink|itok|itek|ik)$/.test(e) && !VOWEL.test(r.at(-1)!)) continue;
      if (r) nominal(r, [{ t: "poss", p, ...(many && { many }) }, ...outer], cost + 1 + (many ? 0.2 : 0), 0);
    }
    const folk = cut(w, "ék");
    if (folk) nominal(folk, [{ t: "folk" }, ...outer], cost + 1.8, 0);
    const own = cut(w, "é");
    if (own && !outer.length) nominal(own, [{ t: "own" }], cost + 2.5, 0);
  };

  owned(word, [], 0);
  verbs(word);
  for (const [c, ends] of CASES) for (const e of ends) { const r = cut(word, e); if (r) owned(r, [{ t: "case", c }], 1); }
  for (const [r, c] of melted(word)) owned(r, [{ t: "case", c }], c === "with" ? 1 : 2);
  // dühös|en, gyors|an, udvariatlan|ul
  for (const e of ["an", "en", "on", "ul", "ül", "n"]) { const r = cut(word, e); if (r) nominal(r, [{ t: "adv" }], 1.1, 0); }
  if (word.endsWith("-e")) for (const r of readings(word.slice(0, -2))) add(r.key, r.kind, [...r.feats, { t: "ask" }], r.cost + 0.2);
  return [...best.values()].sort((a, b) => a.cost - b.cost);
}

/* ── Wiktionary's own grammar tags, in the same terms ──────────────────── */

const TAG_CASE: Record<string, Case> = {
  accusative: "object", dative: "to-for", instrumental: "with", "causal-final": "for", translative: "into-being", terminative: "upto",
  "essive-formal": "as", inessive: "in", superessive: "on", adessive: "at", illative: "into", sublative: "onto", allative: "to",
  elative: "outof", delative: "off", ablative: "from", temporal: "time",
};

/** Null means the tags say nothing useful, as in most verb tables. */
export function fromTags(tags: string[] | null, pos: string): Feat[] | null {
  const t = new Set(tags ?? []);
  if (t.has("noun-from-verb")) return [{ t: "act" }];
  const n = t.has("first-person") ? "1" : t.has("second-person") ? "2" : t.has("third-person") ? "3" : "";
  const person = n && (`${n}${t.has("plural") ? "p" : "s"}` as Person);
  if (pos === "verb") {
    if (t.has("participle")) return t.has("past") ? [{ t: "done" }] : t.has("adverbial") ? [{ t: "while" }] : t.has("present") ? [{ t: "doer" }] : t.has("future") ? [{ t: "tobe" }] : null;
    if (t.has("infinitive")) return [{ t: "inf", ...(person && { p: person }) }];
    if (!person) return null;
    const can: Feat[] = t.has("potential") ? [{ t: "can" }] : [];
    for (const [tag, f] of [["conditional", "cond"], ["subjunctive", "imp"], ["imperative", "imp"], ["past", "past"], ["present", "pres"]] as const)
      if (t.has(tag)) return [...can, { t: f, p: person }];
    return null;
  }
  const out: Feat[] = [];
  if (t.has("comparative")) out.push({ t: "more" });
  if (t.has("superlative")) out.push({ t: "most" });
  if (t.has("possessive") && person) out.push({ t: "poss", p: person, ...(t.has("possessed-many") && { many: true }) });
  else if (t.has("plural")) out.push({ t: "pl" });
  if (t.has("essive-modal")) out.push({ t: "adv" });
  const c = Object.keys(TAG_CASE).find((k) => t.has(k));
  if (c) out.push({ t: "case", c: TAG_CASE[c] });
  return out.length ? out : null;
}

/* ── What it's called, for the line under the word ─────────────────────── */

const WHO: Record<Person, string> = { "1s": "I", "2s": "you", "3s": "he, she, it", "1p": "we", "2p": "you, plural", "3p": "they", "1>2": "I … you" };
const WHOSE: Record<Person, string> = { "1s": "my", "2s": "your", "3s": "his, her, its", "1p": "our", "2p": "your, plural", "3p": "their", "1>2": "my" };
const CASE_NAME: Record<Case, string> = {
  object: "object", "to-for": "to, for", with: "with", for: "for", "into-being": "turning into", upto: "up to", as: "as", in: "in", on: "on", at: "at",
  into: "into", onto: "onto", to: "to", outof: "out of", off: "off, about", from: "from", time: "at the time of",
};
const NAME: Partial<Record<Feat["t"], string>> = {
  can: "can, may", cause: "making it happen", often: "again and again", while: "-ing, -ed (how)", having: "having done", act: "the act of", doer: "-ing, doing it", done: "past participle",
  tobe: "to be done", able: "can be done", unable: "can't be done", undone: "not done", pl: "plural", own: "belonging to", adv: "how", more: "more", most: "most", ness: "-ness",
  of: "of, from", with: "having", without: "without", little: "small", sized: "the size of", kind: "-like", mrs: "wife of", folk: "and the others", ask: "question",
};
export function describe(feats: Feat[]): string {
  return feats.map((f) => {
    switch (f.t) {
      case "pres": return `present · ${WHO[f.p]}`;
      case "past": return `past · ${WHO[f.p]}`;
      case "cond": return `would · ${WHO[f.p]}`;
      case "imp": return `command or wish · ${WHO[f.p]}`;
      case "inf": return f.p ? `infinitive · ${WHO[f.p]}` : "infinitive";
      case "poss": return f.many ? `${WHOSE[f.p]} · plural` : WHOSE[f.p];
      case "case": return CASE_NAME[f.c];
      case "pre": return "";
      default: return NAME[f.t] ?? "";
    }
  }).filter(Boolean).join(" · ");
}
