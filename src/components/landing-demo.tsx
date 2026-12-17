"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LookupEntry, LookupResult } from "@/lib/dictionary";
import { glue, tokens } from "@/lib/phrase";
import { DEFAULT_SETTINGS, TURNS, type Turn } from "@/lib/settings";
import { DEMO_SECTIONS } from "@/lib/demo-text";
import { inlineBook } from "@/reader/epub";
import { PagedView } from "@/reader/paged";
import type { SavedWord } from "@/reader/section";
import { sameWord, useBookView } from "./use-book-view";
import { WordCard } from "./word-card";

const START = { section: 0, offset: 0 };
const lookup = async (word: string): Promise<LookupResult> => {
  const known = (await import("@/lib/demo-lookups.json")).default as unknown as Record<string, LookupResult>;
  const one = (w: string) => known[w] ?? { word: w, entries: [] }, several = tokens(word);
  const whole = several.length > 1 && glue(word, several.map(one));
  return whole ? { word, entries: [whole] } : one(word);
};

/** The real reader, with a page of a real novel in it. */
export function LandingDemo() {
  const book = useMemo(() => inlineBook("Egri csillagok", "Gárdonyi Géza", "hu", DEMO_SECTIONS), []);
  const [turn, setTurn] = useState<Turn>("curl");
  const [saved, setSaved] = useState<SavedWord[]>([]);
  const settings = useMemo(() => ({ ...DEFAULT_SETTINGS, turn, fontSize: 18, lineHeight: 1.5, margin: 0.08 }), [turn]);
  const touched = useRef(false);
  const { container, view, word, closeWord, paintWord, isOpen } = useBookView({ book, settings, saved, start: START, compact: true });

  // Show the idea once, unprompted, unless someone has already started reading.
  useEffect(() => {
    if (!isOpen || touched.current) return;
    const t = setTimeout(() => {
      const box = container.current?.getBoundingClientRect();
      const inView = box && box.top >= 0 && box.bottom <= innerHeight + 80;
      if (inView && !touched.current && view.current instanceof PagedView) view.current.peek("zarándokot");
    }, 900);
    return () => clearTimeout(t);
  }, [isOpen, container, view]);

  const save = useCallback(async (e: LookupEntry) => setSaved((s) => [...s, { surface: word!.word, lemma: e.word, pos: e.pos }]), [word]);
  const unsave = useCallback(async (e: LookupEntry) => setSaved((s) => s.filter((w) => !sameWord(e)(w))), []);

  return (
    <div className="w-full max-w-[400px]">
      <div
        onPointerDownCapture={() => { touched.current = true; }}
        className="relative h-[540px] overflow-hidden rounded-md border-(length:--stroke) border-ink bg-page"
      >
        <div ref={container} className="absolute inset-0 transition-opacity duration-300" style={{ opacity: isOpen ? 1 : 0 }} />
      </div>
      <div className="mt-3 flex items-center justify-between gap-3">
        <div className="flex gap-1" role="radiogroup" aria-label="Page turn">
          {TURNS.filter((t) => t.id === "curl" || t.id === "slide" || t.id === "fade").map((t) => (
            <button
              key={t.id} type="button" role="radio" aria-checked={t.id === turn}
              onClick={() => { setTurn(t.id); touched.current = true; closeWord(); requestAnimationFrame(() => view.current?.turn(1)); }}
              className="press h-11 rounded-lg border-(length:--stroke) border-transparent px-3 text-[14px] text-ink aria-checked:border-ink aria-checked:font-semibold"
            >{t.name}</button>
          ))}
        </div>
        <p className="text-right text-[13px] leading-[18px] text-ink">Hold a word.<br />Drag a page.</p>
      </div>
      {word && (
        <WordCard
          key={word.id} open={word} anchored onShift={(px) => { if (px && touched.current) scrollBy({ top: px, behavior: "smooth" }); }} language="hu" lookup={lookup} isSaved={(e) => saved.some(sameWord(e))}
          onSave={save} onUnsave={unsave} onClass={paintWord} onClose={closeWord}
        />
      )}
    </div>
  );
}
