"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LookupEntry, LookupResult } from "@/lib/dictionary";
import type { ReaderSettings } from "@/lib/settings";
import type { WordClass } from "@/lib/word-class";
import type { Book } from "@/reader/epub";
import { PagedView } from "@/reader/paged";
import { ScrollView } from "@/reader/scroll";
import type { SavedWord, WordHit } from "@/reader/section";
import type { BookView, Count, Locator, Place } from "@/reader/types";
import { SLIDE, type OpenWord } from "./word-card";

export type Lookup = (word: string) => Promise<LookupResult>;
export const sameWord = (e: LookupEntry) => (w: SavedWord) => w.lemma === e.word && w.pos === e.pos;

/** Connects a React screen to the imperative page engine. */
export function useBookView(o: {
  book: Book | null; settings: ReaderSettings; saved: SavedWord[]; start: Locator; compact?: boolean;
  onPlace?: (p: Place) => void; onTap?: () => void; onTurn?: () => void; onCount?: (c: Count | null) => void;
}) {
  const container = useRef<HTMLDivElement>(null);
  const view = useRef<BookView | null>(null);
  const hit = useRef<WordHit | null>(null);
  const place = useRef<Locator>(o.start);
  const latest = useRef(o);
  const [word, setWord] = useState<(OpenWord & { id: number }) | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  useEffect(() => { latest.current = o; });

  const closeWord = useCallback(() => {
    hit.current = null;
    view.current?.clearMark();
    setWord(null);
  }, []);
  const paintWord = useCallback((cls: WordClass) => {
    if (hit.current) view.current?.mark(hit.current.range, cls);
  }, []);

  /** Slides the page up, in step with the bubble, to make room under a low word. */
  const shiftPage = useCallback((px: number) => {
    const el = container.current;
    if (!el) return;
    el.style.transition = `opacity .3s, transform ${SLIDE}`;
    el.style.transform = px ? `translateY(${-px}px)` : "";
  }, []);

  const scrolling = o.settings.turn === "scroll" && !o.compact;
  const { book, compact } = o;
  useEffect(() => {
    if (!book || !container.current) return;
    const View = scrolling ? ScrollView : PagedView;
    const v: BookView = new View(container.current, {
      book, compact, settings: latest.current.settings, saved: latest.current.saved,
      events: {
        onPlace: (p) => { place.current = p; latest.current.onPlace?.(p); },
        onTap: () => latest.current.onTap?.(),
        onTurn: () => latest.current.onTurn?.(),
        onCount: (c) => latest.current.onCount?.(c),
        onLeaveWord: closeWord,
        onWord: (h, rects) => {
          hit.current = h;
          // The page may still be slid up for the last word. It goes back, so measure from where it will be.
          const box = container.current!, up = new DOMMatrix(getComputedStyle(box).transform).m42;
          const at = box.getBoundingClientRect(), x = rects[rects.length - 1].left;
          const half = v instanceof PagedView && v.spread === 2 ? at.width / 2 : at.width;
          const left = at.left + (x - at.left >= half ? half : 0);
          v.mark(h.range, "other");
          setWord({ id: performance.now(), word: h.word, context: h.context, page: [left, left + half], rects: rects.map((r) => new DOMRect(r.x, r.y - up, r.width, r.height)) });
        },
        onLink: (href, section) => {
          const to = book.resolve(section, href);
          if (to) void v.open(to);
          else if (/^https?:/i.test(href)) open(href, "_blank", "noopener");
        },
      },
    });
    view.current = v;
    void v.open(place.current).then(() => setIsOpen(true));
    return () => { v.destroy(); view.current = null; };
  }, [book, compact, scrolling, closeWord]);

  useEffect(() => { view.current?.update(o.settings); }, [o.settings]);
  useEffect(() => { view.current?.setSaved(o.saved); }, [o.saved]);

  return { container, view, word, closeWord, paintWord, shiftPage, isOpen };
}
