import { fontById } from "@/lib/reader-fonts";
import type { ReaderSettings } from "@/lib/settings";
import { wordClass, type WordClass } from "@/lib/word-class";

export type SavedWord = { surface: string; lemma: string; pos: string; /** its translation, for the margin */ note?: string };
export type Saved = { cls: WordClass; note?: string };
/** A saved word as painted: where its last line is, measured from the flow. */
export type Spot = { key: string; note: string; cls: WordClass; left: number; right: number; top: number; bottom: number };
export type WordHit = { word: string; context: string; range: Range };

/** Reader styles. They come after the book's own, and win where a setting applies. */
export function readerCss(s: ReaderSettings, language: string, flow: string) {
  const font = fontById(s.font);
  return `
:host{all:initial;display:block;color:var(--ink);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none}
*{box-sizing:border-box}
.flow{${flow}}
.bk-html{font-family:Georgia,serif;font-size:${s.fontSize}px;line-height:${s.lineHeight};
  letter-spacing:${s.letterSpacing}em;word-spacing:${s.wordSpacing}em;font-weight:${s.bold ? 600 : 400};
  -webkit-text-size-adjust:none;text-size-adjust:none;font-kerning:normal;font-variant-ligatures:common-ligatures;
  font-optical-sizing:auto;text-rendering:optimizeLegibility;hanging-punctuation:first;
  -webkit-hyphens:${s.hyphenate ? "auto" : "manual"};hyphens:${s.hyphenate ? "auto" : "manual"};
  hyphenate-limit-chars:7 3 3;overflow-wrap:break-word;orphans:2;widows:2}
.bk-body{margin:0!important;padding:0!important;width:auto!important;max-width:none!important;font-size:1em!important;background:none!important}
.bk-body,.bk-body *{color:inherit!important;background-color:transparent!important;line-height:inherit!important;
  letter-spacing:inherit!important;word-spacing:inherit!important}
${font.stack ? `.bk-html,.bk-body,.bk-body *:not(code):not(pre):not(kbd):not(samp){font-family:${font.stack}!important}` : ""}
${s.bold ? ".bk-body p,.bk-body li,.bk-body span,.bk-body div{font-weight:600}" : ""}
.bk-body [data-al=s]{text-align:${s.justify ? "justify" : "start"}!important}
.bk-body h1,.bk-body h2,.bk-body h3,.bk-body h4{line-height:1.2!important;-webkit-hyphens:manual;hyphens:manual;break-after:avoid;break-inside:avoid;text-wrap:balance}
.bk-body img,.bk-body svg,.bk-body image{max-width:100%!important;max-height:var(--col-h,80vh)!important;object-fit:contain;break-inside:avoid}
.bk-body img{height:auto}
.bk-body img.ink{filter:var(--ink-flip,none)}
${language && `.bk-body :is(table,pre){max-width:100%;overflow:hidden;white-space:normal}`}
a{color:inherit;text-decoration:underline;text-decoration-color:var(--soft);text-decoration-thickness:1px;text-underline-offset:.18em}
.saved{position:absolute;left:0;top:0;width:0;height:0;transform-origin:0 0}
.saved i{position:absolute;border-radius:4px;box-shadow:var(--word-line,none)}
.flow{position:relative}
`;
}

/** Marks ordinary running text, so justification never touches centred titles or verse. */
export function tagAlignment(flow: HTMLElement) {
  for (const el of Array.from(flow.querySelectorAll<HTMLElement>("p,li,blockquote,dd,div"))) {
    if (el.localName === "div" && el.querySelector("p,div,li,blockquote,h1,h2,h3")) continue;
    const a = getComputedStyle(el).textAlign;
    if (a === "start" || a === "left" || a === "justify" || a === "-webkit-auto") el.dataset.al = "s";
  }
}

export function textNodes(root: Node): Text[] {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const out: Text[] = [];
  while (walker.nextNode()) if ((walker.currentNode as Text).length) out.push(walker.currentNode as Text);
  return out;
}

/** Character offset of the first text that satisfies `visible`. Text runs in reading order, so bisect. */
export function firstOffset(flow: HTMLElement, visible: (rect: DOMRect) => boolean): number {
  const nodes = textNodes(flow);
  const range = document.createRange();
  const last = (node: Text, from: number, to: number) => {
    range.setStart(node, from); range.setEnd(node, to);
    const rects = range.getClientRects();
    return rects.length ? rects[rects.length - 1] : null;
  };
  let lo = 0, hi = nodes.length;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    let probe = mid, rect = null;
    while (probe < hi && !(rect = last(nodes[probe], 0, nodes[probe].length))) probe++;
    if (!rect) hi = mid;
    else if (visible(rect)) hi = mid;
    else lo = probe + 1;
  }
  let offset = 0;
  for (let i = 0; i < Math.min(lo, nodes.length); i++) offset += nodes[i].length;
  const node = nodes[lo];
  if (!node) return Math.max(0, offset - 1);
  let a = 0, b = node.length - 1;
  while (a < b) {
    const mid = (a + b) >> 1;
    const rect = last(node, mid, mid + 1);
    if (rect && !visible(rect)) a = mid + 1;
    else b = mid;
  }
  return offset + a;
}

/** The range covering `length` characters from an offset. */
export function rangeOver(flow: HTMLElement, offset: number, length: number): Range | null {
  const start = rangeAt(flow, offset), end = rangeAt(flow, offset + Math.max(1, length) - 1);
  if (!start || !end) return null;
  start.setEnd(end.endContainer, end.endOffset);
  return start;
}

export function rangeAt(flow: HTMLElement, offset: number): Range | null {
  let left = offset;
  const nodes = textNodes(flow);
  for (const node of nodes) {
    if (left < node.length) {
      const r = document.createRange();
      r.setStart(node, left); r.setEnd(node, left + 1);
      return r;
    }
    left -= node.length;
  }
  return null;
}

/** Same setting, a touch larger on an iPad, which is held further away. */
export const sizedFor = (s: ReaderSettings, shortSide: number): ReaderSettings =>
  shortSide >= 700 ? { ...s, fontSize: Math.round(s.fontSize * 1.12 * 2) / 2 } : s;

const segmenters = new Map<string, Intl.Segmenter>();
const segmenter = (lang: string, granularity: "word" | "sentence") => {
  const k = lang + granularity;
  if (!segmenters.has(k)) segmenters.set(k, new Intl.Segmenter(lang, { granularity }));
  return segmenters.get(k)!;
};

/** Words as a reader sees them: Bunsen-lampa and tárva-nyitva are one each, not two. */
function wordsIn(text: string, language: string) {
  const out: { index: number; segment: string }[] = [];
  let joined = false;
  for (const { index, segment, isWordLike } of segmenter(language, "word").segment(text)) {
    const last = out[out.length - 1];
    if (isWordLike && /\p{L}/u.test(segment)) {
      if (joined && last) last.segment = text.slice(last.index, index + segment.length);
      else out.push({ index, segment });
      joined = false;
    } else joined = /^[-\u2010\u2011]$/.test(segment) && !!last && last.index + last.segment.length === index;
  }
  return out;
}

const BLOCK = "p,li,blockquote,dd,dt,td,th,h1,h2,h3,h4,h5,h6,figcaption,pre,div";

/** An expression, not a sentence. */
const MOST = 6;

/** A word being held, and the words next to it once the finger moves on. */
export type Selection = {
  hit: () => WordHit;
  /** Stretches to the word nearest this point. False when nothing changed. */
  to: (x: number, y: number) => boolean;
};

/**
 * The word under a point. Reads the text a block at a time, so a word split by
 * markup (a drop cap, say) is still one word. Uses element hit-testing and
 * rects because caret-from-point doesn't reach into shadow roots in Safari.
 * `page` is the part of the text that can be seen: a drag never leaves it, nor the sentence.
 */
export function selectAt(root: ShadowRoot, x: number, y: number, language: string, page: () => DOMRect): Selection | null {
  const el = root.elementFromPoint(x, y);
  const block = el?.closest(BLOCK);
  if (!block || !root.contains(block)) return null;
  const nodes = textNodes(block);
  const full = nodes.map((n) => n.data).join("");
  const starts: number[] = [];
  nodes.reduce((sum, n) => { starts.push(sum); return sum + n.length; }, 0);
  const locate = (offset: number, end: boolean): [Text, number] => {
    let i = starts.length - 1;
    while (i > 0 && (end ? starts[i] >= offset : starts[i] > offset)) i--;
    return [nodes[i], offset - starts[i]];
  };
  const over = (from: number, to: number) => {
    const r = document.createRange();
    r.setStart(...locate(from, false));
    r.setEnd(...locate(to, true));
    return r;
  };
  const inside = (r: DOMRect) => x >= r.left - 2 && x <= r.right + 2 && y >= r.top - 1 && y <= r.bottom + 1;
  const words = wordsIn(full, language).map(({ index, segment }) => ({ from: index, to: index + segment.length }));

  const held = words.findIndex((w) => Array.from(over(w.from, w.to).getClientRects()).some(inside));
  if (held < 0) return null;
  const sentence = [...segmenter(language, "sentence").segment(full)]
    .find((s) => s.index <= words[held].from && s.index + s.segment.length > words[held].from);
  const within = (w: { from: number; to: number }) => !sentence || (w.from >= sentence.index && w.to <= sentence.index + sentence.segment.length);
  let a = held, b = held;
  return {
    hit: () => ({
      word: full.slice(words[a].from, words[b].to).replace(/\u00ad/g, "").replace(/\s+/g, " "),
      context: (sentence?.segment ?? "").replace(/\u00ad/g, "").replace(/\s+/g, " ").trim().slice(0, 400),
      range: over(words[a].from, words[b].to),
    }),
    to: (px, py) => {
      const box = page();
      let near = held, least = Infinity;
      for (let i = Math.max(0, held - MOST + 1); i < Math.min(words.length, held + MOST); i++) {
        if (!within(words[i])) continue;
        for (const r of Array.from(over(words[i].from, words[i].to).getClientRects())) {
          if (r.width < 1 || r.left < box.left - 2 || r.right > box.right + 2) continue;
          // The line first, then the word on it.
          const far = Math.max(r.top - py, py - r.bottom, 0) * 50 + Math.max(r.left - px, px - r.right, 0);
          if (far < least) { least = far; near = i; }
        }
      }
      const from = Math.min(held, near), to = Math.max(held, near);
      if (from === a && to === b) return false;
      a = from; b = to;
      return true;
    },
  };
}

/* ── Saved words, tinted in the text by word class ───────────────────────── */

/**
 * Draws a block behind every saved word. Plain elements rather than the CSS
 * Highlight API, which Safari doesn't paint inside shadow roots.
 */
export function paintSaved(flow: HTMLElement, words: Map<string, Saved>, language: string): Spot[] {
  const spots: Spot[] = [];
  const layer = flow.parentNode!.querySelector(".saved")!;
  layer.replaceChildren();
  if (!words.size) return spots;
  const at = flow.getBoundingClientRect();
  const range = document.createRange();
  const out = document.createDocumentFragment();
  const nodes = textNodes(flow);
  const paint = ({ cls, note }: Saved, key: string) => {
    const rects = Array.from(range.getClientRects()).filter((r) => r.width >= 2), end = rects[rects.length - 1];
    if (note && end) spots.push({ key, note, cls, left: end.left - at.left, right: end.right - at.left, top: end.top - at.top, bottom: end.bottom - at.top });
    for (const r of rects) {
      const mark = document.createElement("i");
      mark.style.cssText = `left:${r.left - at.left - 2}px;top:${r.top - at.top + r.height * 0.05}px;width:${r.width + 4}px;height:${r.height}px;background:var(--${cls})`;
      out.append(mark);
    }
  };
  // Expressions first, so that a word saved by itself shows on top of them. They can run across italics.
  const phrases = [...words].filter(([w]) => w.includes(" "));
  if (phrases.length) {
    const full = nodes.map((n) => n.data).join("");
    const place = (offset: number): [Text, number] => {
      let i = 0;
      while (i < nodes.length - 1 && offset > nodes[i].length) offset -= nodes[i++].length;
      return [nodes[i], offset];
    };
    for (const [w, saved] of phrases) {
      const body = [...w].map((c) => (c === " " ? "\\s+" : `${c.replace(/[^\p{L}\p{N}]/gu, "\\$&")}\u00ad?`)).join("");
      for (const m of full.matchAll(new RegExp(`(?<!\\p{L})${body}(?!\\p{L})`, "giu"))) {
        range.setStart(...place(m.index));
        range.setEnd(...place(m.index + m[0].length));
        paint(saved, w);
      }
    }
  }
  for (const node of nodes) {
    const known = (w: string) => words.get(w.replace(/\u00ad/g, "").toLocaleLowerCase(language));
    // A saved Bunsen-lampa is one block; a saved half of it still shows by itself.
    const spans = [...node.data.matchAll(/[\p{L}\u00ad]+(?:[-\u2010\u2011][\p{L}\u00ad]+)*/gu)].flatMap((m) =>
      known(m[0]) ? [m] : [...m[0].matchAll(/[\p{L}\u00ad]+/gu)].map((x) => Object.assign(x, { index: x.index + m.index })));
    for (const m of spans) {
      const saved = known(m[0]);
      if (!saved) continue;
      range.setStart(node, m.index);
      range.setEnd(node, m.index + m[0].length);
      paint(saved, saved.note ?? "");
    }
  }
  layer.append(out);
  return spots;
}

export function savedIndex(words: SavedWord[], language: string) {
  const map = new Map<string, Saved>();
  for (const w of words)
    for (const k of [w.surface, w.lemma]) map.set(k.toLocaleLowerCase(language), { cls: wordClass(w.pos), note: w.note });
  return map;
}
