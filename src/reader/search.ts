import type { Book } from "./epub";
import type { Locator } from "./types";
import { textNodes } from "./section";

export type Match = Locator & { length: number; before: string; hit: string; after: string };

const cache = new WeakMap<Book, Map<number, Promise<string>>>();

/** A section's text exactly as the page lays it out, so positions in it are reading positions. */
export function sectionText(book: Book, n: number): Promise<string> {
  let texts = cache.get(book);
  if (!texts) cache.set(book, (texts = new Map()));
  if (!texts.has(n)) texts.set(n, book.sections[n].load().then(({ html }) =>
    textNodes(new DOMParser().parseFromString(html, "text/html").body).map((t) => t.data).join("")));
  return texts.get(n)!;
}

/** Same length as the original, so positions still line up. */
const fold = (s: string, accents: boolean) =>
  (accents ? s : s.replace(/[À-ɏ]/g, (c) => c.normalize("NFD")[0])).toLowerCase();
const flat = (s: string) => s.replace(/\s+/g, " ");

/** Accents only count once the reader types one: "ido" finds idő, "idő" doesn't find ido. */
export async function search(book: Book, query: string, stopped: () => boolean, limit = 200): Promise<Match[]> {
  const accents = /[À-ɏ]/.test(query);
  const words = fold(query.trim(), accents).split(/\s+/).map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  if (!words[0]) return [];
  const pattern = new RegExp(words.join("\\s+"), "g");
  const out: Match[] = [];
  for (let n = 0; n < book.sections.length && out.length < limit && !stopped(); n++) {
    const text = await sectionText(book, n);
    for (const m of fold(text, accents).matchAll(pattern)) {
      const end = m.index + m[0].length;
      out.push({
        section: n, offset: m.index, length: m[0].length,
        before: flat(text.slice(Math.max(0, m.index - 46), m.index)).replace(/^\S*\s/, ""),
        hit: flat(text.slice(m.index, end)), after: flat(text.slice(end, end + 90)).replace(/\s\S*$/, ""),
      });
      if (out.length >= limit) break;
    }
  }
  return out;
}
