/** Puts an English definition into the form the Hungarian word is in: "to limp" + past → "limped", "box" + my + in → "in my box". */
import type { Case, Feat, Person } from "./hungarian";

const IRREGULAR = new Map<string, [string, string]>(`
arise arose arisen|awake awoke awoken|be was been|bear bore borne|beat beat beaten|become became become|begin began begun|bend bent bent|bet bet bet|bind bound bound|bite bit bitten
bleed bled bled|blow blew blown|break broke broken|breed bred bred|bring brought brought|build built built|burst burst burst|buy bought bought|cast cast cast|catch caught caught|choose chose chosen
cling clung clung|come came come|cost cost cost|creep crept crept|cut cut cut|deal dealt dealt|dig dug dug|do did done|draw drew drawn|drink drank drunk|drive drove driven|eat ate eaten|fall fell fallen
feed fed fed|feel felt felt|fight fought fought|find found found|flee fled fled|fling flung flung|fly flew flown|forbid forbade forbidden|forget forgot forgotten|forgive forgave forgiven|freeze froze frozen
get got got|give gave given|go went gone|grind ground ground|grow grew grown|hang hung hung|have had had|hear heard heard|hide hid hidden|hit hit hit|hold held held|hurt hurt hurt|keep kept kept|kneel knelt knelt
know knew known|lay laid laid|lead led led|leave left left|lend lent lent|let let let|lie lay lain|light lit lit|lose lost lost|make made made|mean meant meant|meet met met|mistake mistook mistaken|mow mowed mown
overcome overcame overcome|overtake overtook overtaken|pay paid paid|put put put|quit quit quit|read read read|rend rent rent|ride rode ridden|ring rang rung|rise rose risen|run ran run|say said said|see saw seen
seek sought sought|sell sold sold|send sent sent|set set set|sew sewed sewn|shake shook shaken|shed shed shed|shine shone shone|shoot shot shot|show showed shown|shrink shrank shrunk|shut shut shut|sing sang sung
sink sank sunk|sit sat sat|sleep slept slept|slide slid slid|sling slung slung|slink slunk slunk|slit slit slit|sow sowed sown|speak spoke spoken|spend spent spent|spin spun spun|spit spat spat|split split split|spread spread spread
spring sprang sprung|stand stood stood|steal stole stolen|stick stuck stuck|sting stung stung|stink stank stunk|stride strode stridden|strike struck struck|string strung strung|strive strove striven|swear swore sworn
sweep swept swept|swell swelled swollen|swim swam swum|swing swung swung|take took taken|teach taught taught|tear tore torn|tell told told|think thought thought|throw threw thrown|thrust thrust thrust|tread trod trodden
understand understood understood|undo undid undone|uphold upheld upheld|upset upset upset|wake woke woken|wear wore worn|weave wove woven|weep wept wept|win won won|wind wound wound|withdraw withdrew withdrawn|withhold withheld withheld|withstand withstood withstood|wring wrung wrung|write wrote written
can could could|foresee foresaw foreseen|rebuild rebuilt rebuilt|retell retold retold|redo redid redone|rewrite rewrote rewritten|oversleep overslept overslept|outrun outran outrun|undergo underwent undergone|bid bid bid|behold beheld beheld|broadcast broadcast broadcast|misunderstand misunderstood misunderstood
`.trim().split(/[\n|]/).map((l) => { const [a, b, c] = l.split(" "); return [a, [b, c]]; }));

// Two syllables with the weight on the second, so the last letter doubles as in "stopped".
const DOUBLES = /^(admit|commit|permit|submit|omit|refer|prefer|occur|regret|forget|begin|control|compel|expel|propel|rebel|equip|transfer|defer|confer|deter|upset|unzip|unwrap|unplug|input|output)$/;
const doubled = (w: string) =>
  DOUBLES.test(w) || (/^[^aeiou]*(?:qu)?[aeiou][bdfgklmnprstvz]$/.test(w) && w.length > 2) ? w + w.at(-1) : w;

const thirdPerson = (w: string) =>
  w === "be" ? "is" : w === "have" ? "has" : w === "can" ? "can" : /(?:s|x|z|ch|sh|[^aeiou]o)$/.test(w) ? `${w}es` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ies` : `${w}s`;
const regularPast = (w: string) => /e$/.test(w) ? `${w}d` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ied` : /c$/.test(w) ? `${w}ked` : `${doubled(w)}ed`;
const pastOf = (w: string) => IRREGULAR.get(w)?.[0] ?? regularPast(w);
const doneOf = (w: string) => IRREGULAR.get(w)?.[1] ?? regularPast(w);
const ingOf = (w: string) =>
  w === "be" ? "being" : /ie$/.test(w) ? `${w.slice(0, -2)}ying` : /[^eoy]e$/.test(w) ? `${w.slice(0, -1)}ing` : /c$/.test(w) ? `${w}king` : `${doubled(w)}ing`;

const ODD_PLURAL: Record<string, string> = {
  man: "men", woman: "women", child: "children", foot: "feet", tooth: "teeth", goose: "geese", mouse: "mice", person: "people", ox: "oxen",
  leaf: "leaves", wife: "wives", life: "lives", knife: "knives", half: "halves", shelf: "shelves", wolf: "wolves", thief: "thieves", calf: "calves", loaf: "loaves", self: "selves",
  sheep: "sheep", fish: "fish", deer: "deer", potato: "potatoes", tomato: "tomatoes", hero: "heroes", echo: "echoes", trousers: "trousers", scissors: "scissors", glasses: "glasses", series: "series",
  this: "these", that: "those", furniture: "furniture", knowledge: "knowledge", information: "information", advice: "advice", hair: "hair", money: "money", equipment: "equipment", luggage: "luggage",
  food: "food", water: "water", news: "news", clothes: "clothes", people: "people", music: "music", weather: "weather", homework: "homework", evidence: "evidence", rubbish: "rubbish", jewellery: "jewellery", poultry: "poultry",
};
const pluralWord = (w: string): string => {
  const l = w.toLowerCase();
  if (ODD_PLURAL[l]) return ODD_PLURAL[l];
  for (const k of ["woman", "man", "child", "foot", "tooth", "wife", "leaf", "shelf", "knife", "person"]) if (l.endsWith(k) && l.length > k.length + 1) return w.slice(0, -k.length) + ODD_PLURAL[k];
  return /(?:s|x|z|ch|sh)$/.test(l) ? `${w}es` : /[^aeiou]y$/.test(l) ? `${w.slice(0, -1)}ies` : `${w}s`;
};

const comparable = (w: string) => /^(?:[^aeiou]*[aeiou]{1,2}[^aeiou]+e?|[a-z]{2,4}[^aeiou]y)$/.test(w);
const ODD_MORE: Record<string, [string, string]> = { good: ["better", "best"], bad: ["worse", "worst"], far: ["farther", "farthest"], many: ["more", "most"], much: ["more", "most"], little: ["less", "least"] };
const degree = (w: string, most: boolean) => {
  if (ODD_MORE[w]) return ODD_MORE[w][most ? 1 : 0];
  if (!comparable(w)) return `${most ? "most" : "more"} ${w}`;
  const end = most ? "est" : "er";
  return /y$/.test(w) ? `${w.slice(0, -1)}i${end}` : /e$/.test(w) ? w + end.slice(1) : doubled(w) + end;
};
const adverb = (w: string) =>
  w === "good" ? "well" : /^(?:fast|hard|late|early|high|low|long|straight|well|far)$/.test(w) ? w
  : /\s|ly$/.test(w) ? `in a ${w} way` : /ic$/.test(w) ? `${w}ally` : /[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}ily` : /[^aeiou]le$/.test(w) ? `${w.slice(0, -1)}y` : /ue$/.test(w) ? `${w.slice(0, -1)}ly` : /ll$/.test(w) ? `${w}y` : `${w}ly`;

const THE: Partial<Record<Case, string>> = {
  "to-for": "to", with: "with", for: "for", upto: "up to", in: "in", on: "on", at: "at", into: "into", onto: "onto", to: "to", outof: "out of", off: "about", from: "from", time: "at the time of",
};
const MY: Record<Person, string> = { "1s": "my", "2s": "your", "3s": "his/her/its", "1p": "our", "2p": "your", "3p": "their", "1>2": "my" };
const I: Partial<Record<Person, string>> = { "1s": "I ", "2s": "you ", "1p": "we ", "2p": "you ", "1>2": "I " };
const ME: Record<Person, string> = { "1s": "me", "2s": "you", "3s": "him/her/it", "1p": "us", "2p": "you", "3p": "them", "1>2": "me" };

/** What the verb prefixes add, when the dictionary only has the plain verb. `meg` and `el` mostly say the thing got done. */
export const PREFIX: Record<string, string> = {
  ki: "out", be: "in", fel: "up", föl: "up", le: "down", vissza: "back", át: "across", haza: "home", oda: "there", ide: "here", össze: "together", szét: "apart", széjjel: "apart",
  körül: "around", körbe: "around", végig: "all the way", tovább: "on", elő: "forth", előre: "forward", hátra: "back", rá: "onto it", bele: "into it", alá: "under it", fölé: "above it",
  hozzá: "to it", neki: "into it", utána: "after it", túl: "beyond", keresztül: "through", közbe: "in between", félre: "aside", ketté: "in two", mellé: "beside it", itt: "here", ott: "there", újra: "again", agyon: "to death", szembe: "opposite",
};

type Kind = "v" | "n" | "mass" | "adj" | "adv";
/** One meaning while it is being bent into shape. `rest` is whatever follows the word that changes, such as "… around". */
type Piece = { kind: Kind; text: string; more?: string; plural?: boolean; owned?: boolean };

const PARTICLE = /^(?:up|down|out|in|off|on|away|back|over|around|about|along|through|apart|together|forth|aside|to|at|into|of|for|with|from|by|against|after|upon|across|onto|under|behind|one's|oneself|something|someone|somebody)$/;
const head = (s: string): [string, string] => { const i = s.search(/\s/); return i < 0 ? [s, ""] : [s.slice(0, i), s.slice(i)]; };
const verbal = (s: string, f: (w: string) => string) => {
  const [w, rest] = head(s);
  // "sit or lie", "hiss and spit": both verbs change.
  const two = rest.match(/^( (?:or|and) )([a-z]+)$/);
  return f(w) + (two && !PARTICLE.test(two[2]) ? two[1] + f(two[2]) : rest);
};
const oneself = (s: string, p: Person) => {
  const [self, ones] = { "1s": ["myself", "my"], "2s": ["yourself", "your"], "3s": ["himself/herself/itself", "his/her/its"], "1p": ["ourselves", "our"], "2p": ["yourselves", "your"], "3p": ["themselves", "their"], "1>2": ["myself", "my"] }[p];
  return s.replace(/\boneself\b/g, self).replace(/\bone[’'`]s\b/g, ones);
};

function nounPlural(s: string) {
  // "son of a king" → "sons of a king"
  const m = s.match(/^(.+?)( (?:of|for|in|on|with|from|to|made|used|that|who|which|at|by)\b.*)$/);
  const [a, b] = m ? [m[1], m[2]] : [s, ""];
  const i = a.lastIndexOf(" ") + 1;
  return a.slice(0, i) + pluralWord(a.slice(i)) + b;
}

function apply(x: Piece, f: Feat, next: Feat[]): Piece {
  const v = x.kind === "v", w = x.text;
  switch (f.t) {
    case "pre": {
      const add = PREFIX[f.pre!];
      if (!add || !v) return x;
      const [a, b] = head(w);
      return { ...x, text: b && PARTICLE.test(b.trim().split(" ")[0]) ? w : `${a} ${add}${b}` };
    }
    case "can": return v ? { ...x, text: `\u0001${w}` } : x;
    case "often": return v ? { ...x, text: `keep ${verbal(w, ingOf)}` } : x;
    case "cause": return v ? { ...x, text: `make someone ${w}` } : x;
    case "pres": case "past": case "cond": case "imp": {
      if (!v) return x;
      const can = w.startsWith("\u0001"), base = can ? w.slice(1) : w, who = I[f.p] ?? "", you = f.p === "1>2" ? " you" : "";
      const be = { pres: f.p[0] === "1" && f.p !== "1p" ? "am" : f.p === "3s" ? "is" : "are", past: f.p === "1s" || f.p === "3s" ? "was" : "were" };
      const one = (t: string) => `${who}${oneself(t, f.p)}${you}`;
      const tail: Pick<Piece, "kind" | "owned"> = { kind: "adv" };
      if (f.t === "cond") return { ...tail, text: one(can ? `could ${base}` : `would ${base}`) };
      if (f.t === "imp") return { ...tail, text: f.p[0] === "2" ? `${oneself(base, f.p)}!` : f.p === "1p" ? `let’s ${oneself(base, f.p)}` : one(`should ${base}`) };
      if (can) return { ...tail, text: one(`${f.t === "past" ? "could" : "can"} ${base}`) };
      if (head(base)[0] === "be") return { ...tail, text: one((f.t === "past" ? be.past : be.pres) + head(base)[1]) };
      return { ...tail, text: one(f.t === "past" ? verbal(base, pastOf) : f.p === "3s" ? verbal(base, thirdPerson) : base) };
    }
    case "inf": return v ? { kind: "adv", text: `${f.p ? `for ${ME[f.p]} ` : ""}to ${w.startsWith("\u0001") ? `be able to ${w.slice(1)}` : w}` } : x;
    case "while": return v ? { kind: "adv", text: verbal(w, ingOf), more: verbal(w, doneOf) } : x;
    case "having": return v ? { kind: "adv", text: `having ${verbal(w, doneOf)}` } : x;
    case "act": return v ? { kind: "mass", text: verbal(w.replace("\u0001", ""), ingOf) } : x;
    case "doer": return v ? (next.length ? { kind: "n", text: `one ${verbal(w, ingOf)}` } : { kind: "adj", text: verbal(w, ingOf) }) : x;
    case "done": return v ? { kind: "adj", text: verbal(w, doneOf) } : x;
    case "tobe": return v ? { kind: "adj", text: `to be ${verbal(w, doneOf)}` } : x;
    case "able": return v ? { kind: "adj", text: `able to be ${verbal(w, doneOf)}` } : x;
    case "unable": return v ? { kind: "adj", text: `impossible to ${w}` } : x;
    case "undone": return v ? { kind: "adj", text: `not ${verbal(w, doneOf)}` } : x;
    case "ask": return { ...x, text: `${w}?` };
    default:
  }
  if (v) return x;
  switch (f.t) {
    case "pl": return x.kind === "n" ? { ...x, text: nounPlural(w), plural: true } : x.kind === "adj" ? { ...x, text: `${w} ones`, kind: "n", plural: true } : x;
    case "poss": return { ...x, kind: x.kind === "adj" ? "n" : x.kind, text: `${MY[f.p]} ${f.many && x.kind === "n" ? nounPlural(w) : x.kind === "adj" ? `${w} one${f.many ? "s" : ""}` : w}`, owned: true };
    case "own": return { ...x, text: `${x.owned ? "" : "the "}${w}’s`, owned: true };
    case "case": {
      if (f.c === "object") return x;
      const noun = x.kind === "adj" ? `${w} one` : w;
      if (f.c === "into-being") return { ...x, kind: "adv", text: `into ${x.kind === "n" && !x.owned && !x.plural ? a(noun) : w}` };
      if (f.c === "as") return { ...x, kind: "adv", text: `as ${x.kind === "n" && !x.owned && !x.plural ? a(noun) : noun}` };
      const the = x.owned || x.kind === "mass" || /^(?:the|this|that|these|those|each|every|all|my|what|who|one) |^(?:this|that|who|what|everything|something|nothing|I|you|he|we|they|it|myself|himself)\b|^[A-Z]/.test(noun) ? "" : "the ";
      return { ...x, kind: "adv", text: `${THE[f.c]} ${the}${noun}` };
    }
    case "adv": return x.kind === "adj" ? { kind: "adv", text: adverb(w) } : x;
    case "more": return x.kind === "adj" ? { ...x, text: degree(w, false) } : x;
    case "most": return x.kind === "adj" ? { ...x, text: degree(w, true) } : x;
    case "ness": return { kind: "mass", text: x.kind === "adj" && !/[\s-]/.test(w) ? `${/[^aeiou]y$/.test(w) ? `${w.slice(0, -1)}i` : w}ness` : `being ${x.kind === "adj" ? w : a(w)}` };
    case "of": return { kind: "adj", text: `of the ${w}` };
    case "with": return { kind: "adj", text: `with ${w}` };
    case "without": return { kind: "adj", text: `without ${w}` };
    case "little": return { ...x, text: `little ${w}` };
    case "sized": return { kind: "adj", text: `the size of ${a(w)}` };
    case "kind": return { kind: "adj", text: `${w}-like` };
    case "folk": return { ...x, text: `${w} and the others`, owned: true };
    case "mrs": return { ...x, text: `wife of ${w}` };
    default: return x;
  }
}
const a = (s: string) => /^(?:a|an|the|my|your|his|her|our|their)\b/.test(s) ? s : `${/^(?:[aeio]|u(?!ni|se|su))/i.test(s) ? "an" : "a"} ${s}`;

/** Splits "to bounce, leap (about), jump" at its own commas, not at those inside brackets. */
function pieces(gloss: string): { text: string; after: string }[] {
  const out: { text: string; after: string }[] = [];
  let depth = 0, from = 0;
  for (let i = 0; i <= gloss.length; i++) {
    const c = gloss[i];
    if (c === "(" || c === "[") depth++;
    else if (c === ")" || c === "]") depth--;
    else if (i === gloss.length || (depth <= 0 && /[,;]/.test(c))) {
      const bit = gloss.slice(from, i).trim(), m = bit.match(/^([^([]*?)\s*((?:[([].*)?)$/);
      if (bit) out.push({ text: (m?.[1] ?? bit).trim(), after: m?.[2] ?? "" });
      from = i + 1;
    }
  }
  return out;
}

const VERBISH = /^to (?!the\b|a\b|an\b|this\b|that\b|it\b|him\b|her\b|me\b|you\b|us\b|them\b)/;

/**
 * Returns the gloss in the shape the features ask for, or unchanged where it is an explanation rather than a translation.
 */
export function bend(gloss: string, pos: string, feats: Feat[]): string {
  if (!feats.length) return gloss;
  // Wiktionary notes which case a verb takes, "(with -ra/-re)". In a translation that is only in the way.
  gloss = gloss.replace(/\s*\([^()]*-[\p{L}]+\/-[^()]*\)/gu, "");
  if (pos === "verb") gloss = gloss.replace(/^can, to be able/, "to be able").replace(/^there to be\b/, "to be there");
  const verb = pos === "verb";
  if (verb && !VERBISH.test(gloss)) return gloss;
  if (pos === "pron" && feats[0].t === "pl" && !/^th(?:is|at)\b/.test(gloss)) return gloss;
  if (!verb && (/^(?:used |expressing|indicat|synonym|alternative|abbreviation|initialism|see |a .{30}|the .{30}|any of|one of)/i.test(gloss) || /[:=“”]/.test(gloss))) return gloss;
  const parts = pieces(gloss);
  if (!parts.length || parts.some((p) => !p.text || p.text.split(" ").length > 7)) return gloss;
  const kind: Kind = verb ? "v" : pos === "adj" ? "adj" : pos === "adv" ? "adv" : pos === "num" && !feats.some((f) => f.t === "pl" || f.t === "poss") ? "adj" : "n";
  const done = parts.map(({ text, after }) => {
    let x: Piece = { kind, text: verb ? text.replace(/^to /, "") : text.replace(/^(?:an?|the) (?=\S)/, "") };
    feats.forEach((f, i) => { x = apply(x, f, feats.slice(i + 1)); });
    return { x: { ...x, text: x.text.replace("\u0001", "can ") }, after };
  });
  // Say "in my" and "I" once: "in my box, case", not "in my box, in my case".
  const lead = done.length > 1 ? common(done.map((d) => d.x.text)) : "";
  return done.map(({ x, after }, i) => (i && lead ? x.text.slice(lead.length) : x.text) + (after ? ` ${after}` : "")).join(", ").replace(/!(?=, )/g, "");
}
function common(all: string[]) {
  const first = all[0].split(" ");
  let n = 0;
  while (n < first.length - 1 && all.every((s) => { const w = s.split(" "); return w.length > n + 1 && w[n] === first[n]; })) n++;
  return n ? `${first.slice(0, n).join(" ")} ` : "";
}

/* ── Compounds ─────────────────────────────────────────────────────────── */

const MADE_OF: Record<string, string> = { fa: "wooden", arany: "golden", ezüst: "silver", vas: "iron", acél: "steel", réz: "copper", bőr: "leather", gyapjú: "woollen", üveg: "glass", papír: "paper", kő: "stone", agyag: "clay", selyem: "silk" };
/** The first plain word or two of a definition, good enough to stand before another noun. */
export function short(gloss: string): string | null {
  const p = pieces(gloss)[0];
  if (!p) return null;
  const t = p.text.replace(/^(?:an?|the|to) /, "");
  return t && t.split(" ").length <= 3 && !/[:“”=]/.test(t) ? t : null;
}
/** fa + doboz → "wooden box"; agyag + páva → "clay peacock". */
export function join(left: { word: string; pos: string; gloss: string }, right: string): string | null {
  const l = MADE_OF[left.word] ?? short(left.gloss), parts = pieces(right);
  if (!l || !parts.length || parts.some((p) => p.text.split(" ").length > 4)) return null;
  return parts.map((p, i) => `${i ? "" : `${l} `}${p.text.replace(/^(?:an?|the) /, "")}${p.after ? ` ${p.after}` : ""}`).join(", ");
}
