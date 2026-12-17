import type { ReaderSettings } from "@/lib/settings";
import type { WordClass } from "@/lib/word-class";
import type { Book } from "./epub";
import type { SavedWord, WordHit } from "./section";

export type Locator = { section: number; offset: number };
export type Place = Locator & {
  fraction: number; page?: number; pages?: number; spread?: number;
  /** offset where the next page starts */
  end?: number;
};
/** Pages in each section at the current size, and the book page each contents entry falls on. */
export type Count = { sections: number[]; toc: number[]; total: number };

export type ViewEvents = {
  onPlace: (place: Place) => void;
  onTap: () => void;
  onWord: (hit: WordHit, rects: DOMRect[]) => void;
  onLink: (href: string, section: number) => void;
  /** the reader is turning or scrolling away from this page */
  onTurn: () => void;
  /** null while pages are being counted again after a change of size or font */
  onCount: (count: Count | null) => void;
  /** a page is about to move, or the reader touched outside the open word */
  onLeaveWord: () => void;
};

export type ViewOptions = {
  book: Book; settings: ReaderSettings; events: ViewEvents; saved: SavedWord[];
  /** landing page: no header or footer furniture, tighter insets */
  compact?: boolean;
};

export interface BookView {
  open(at: Locator | { section: number; anchor?: string } | { section: number; within: number } | { fraction: number }): Promise<void>;
  turn(dir: 1 | -1): void;
  update(settings: ReaderSettings): void;
  setSaved(words: SavedWord[]): void;
  mark(range: Range, cls: WordClass): void;
  clearMark(): void;
  /** Goes to a stretch of text and highlights it. */
  show(at: Locator, length: number): Promise<void>;
  destroy(): void;
}

export const fractionOf = (book: Book, section: number, within: number) => {
  const total = book.sections.reduce((n, s) => n + s.weight, 0) || 1;
  const before = book.sections.slice(0, section).reduce((n, s) => n + s.weight, 0);
  return Math.min(1, (before + book.sections[section].weight * within) / total);
};

export const atFraction = (book: Book, fraction: number) => {
  const total = book.sections.reduce((n, s) => n + s.weight, 0) || 1;
  let left = Math.max(0, Math.min(0.99999, fraction)) * total;
  for (let i = 0; i < book.sections.length; i++) {
    if (left < book.sections[i].weight) return { section: i, within: left / book.sections[i].weight };
    left -= book.sections[i].weight;
  }
  return { section: book.sections.length - 1, within: 1 };
};
