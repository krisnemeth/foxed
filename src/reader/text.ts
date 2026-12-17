import type { Book } from "./epub";
import { textNodes } from "./section";

const cache = new WeakMap<Book, Map<number, Promise<string>>>();

/** A section's text exactly as the page lays it out, so positions in it are reading positions. */
export function sectionText(book: Book, n: number): Promise<string> {
  let texts = cache.get(book);
  if (!texts) cache.set(book, (texts = new Map()));
  if (!texts.has(n)) texts.set(n, book.sections[n].load().then(({ html }) =>
    textNodes(new DOMParser().parseFromString(html, "text/html").body).map((t) => t.data).join("")));
  return texts.get(n)!;
}
