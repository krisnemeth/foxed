"use client";
import { Check, X } from "lucide-react";
import { motion } from "motion/react";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import type { LookupEntry, LookupResult } from "@/lib/dictionary";
import { straight } from "@/lib/straight";
import { posName, wordClass, type WordClass } from "@/lib/word-class";
import { SayButton } from "./say-button";

/** `page` is the left and right edge of the page the word is on: the bubble is centred on that. */
export type OpenWord = { word: string; context: string; rects: DOMRect[]; page: [number, number] };

type Props = {
  open: OpenWord;
  language: string;
  /** stick to the document and scroll with it, rather than to the screen */
  anchored?: boolean;
  /** fixed at the bottom of the screen, under the thumb, wherever the word is */
  docked?: boolean;
  /** the phone on the landing page: docked to the bottom of this, instead of the screen */
  inside?: HTMLElement | null;
  /** moves the page up by this much, so a word near the bottom still has room for the bubble under it */
  onShift: (px: number) => void;
  lookup: (word: string) => Promise<LookupResult>;
  isSaved: (entry: LookupEntry) => boolean;
  onSave: (entry: LookupEntry) => Promise<void>;
  onUnsave: (entry: LookupEntry) => Promise<void>;
  onClass: (cls: WordClass) => void;
  onClose: () => void;
};

/** shared with the page, so the two move as one */
export const SLIDE = ".32s cubic-bezier(.2,.8,.2,1)";
/** From the screen's edge: 23 + a radius of 32 is the 55 of an iPhone's own corner. */
const DOCK = 23, PHONE_DOCK = 14;
const GAP = 12, EDGE = 12, ARROW = 11, CORNER = 36;

export function WordCard({ open, language, anchored, docked, inside, onShift, lookup, isSaved, onSave, onUnsave, onClass, onClose }: Props) {
  const [result, setResult] = useState<LookupResult | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [place, setPlace] = useState<{ left: number; top: number; arrow: number; shift: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const [origin] = useState(() => (anchored ? { x: scrollX, y: scrollY } : { x: 0, y: 0 }));
  const entry = result?.entries[0];
  const cls = entry ? wordClass(entry.pos) : "other";
  // The meaning is given in the word's own tense and case, so the heading is the word as it stands on the page.
  const title = !entry ? open.word : entry.form?.startsWith("part of") ? entry.word : entry.word.toLowerCase() === open.word.toLowerCase() ? entry.word : entry.pos === "name" ? open.word : open.word.toLocaleLowerCase(language);
  const saved = !!entry && isSaved(entry);

  useEffect(() => {
    let live = true;
    lookup(open.word).then(
      (r) => { if (live) { setResult(r); if (r.entries[0]) onClass(wordClass(r.entries[0].pos)); } },
      (e: Error) => live && setError(e.message),
    );
    return () => { live = false; };
    // One bubble per word: the parent remounts it with a key.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [onClose]);

  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => {
      const w = el.offsetWidth, h = el.offsetHeight;
      if (docked) {
        // The card stays put. The page only moves if the word itself would be under it.
        const low = open.rects[open.rects.length - 1].bottom;
        const box = inside?.getBoundingClientRect() ?? { top: 0, width: innerWidth, height: innerHeight }, top = box.height - (inside ? PHONE_DOCK : DOCK) - h;
        return setPlace({ left: (box.width - w) / 2, top, shift: Math.max(0, low - box.top + GAP - top), arrow: w / 2 });
      }
      // Always under the word, where the thumb is. A hyphenated word has two rects; point at the lower one.
      const word = open.rects[open.rects.length - 1], cx = word.left + word.width / 2;
      const centred = (open.page[0] + open.page[1] - w) / 2;
      // Centred, and only the pointer moves. On an iPad the word can be further out than the pointer
      // reaches; then the bubble follows just far enough.
      const left = Math.max(EDGE, Math.min(innerWidth - w - EDGE, Math.max(cx - w + CORNER, Math.min(cx - CORNER, centred))));
      const top = word.bottom + GAP;
      const foot = Math.max(EDGE, parseFloat(getComputedStyle(el).getPropertyValue("--foot")) || 0);
      setPlace({ left, top, shift: Math.max(0, top + h + foot - innerHeight), arrow: Math.max(CORNER, Math.min(w - CORNER, cx - left)) });
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    return () => ro.disconnect();
  }, [open, docked, inside]);

  // The page and the bubble move together. An anchored bubble rides on the document, so the window scrolls instead.
  const shift = place?.shift ?? 0;
  const move = useRef(onShift);
  useEffect(() => { move.current = onShift; });
  useEffect(() => { move.current(shift); }, [shift]);
  useEffect(() => () => move.current(0), []);

  const toggle = async () => {
    if (!entry || busy) return;
    setBusy(true);
    try { await (saved ? onUnsave(entry) : onSave(entry)); }
    catch (e) { toast.error((e as Error).message); }
    setBusy(false);
  };

  const bubble = (
    <div
      ref={ref}
      className={`cast ${anchored ? "absolute" : "fixed"} z-50 ${inside ? "w-[calc(100%-28px)]" : docked ? "w-[min(440px,calc(100vw-46px))]" : "w-[min(380px,calc(100vw-24px))]"} [--foot:env(safe-area-inset-bottom)]`}
      style={place ? {
        left: place.left + origin.x, top: place.top + origin.y,
        ...(!anchored && !docked && { transform: `translateY(${-shift}px)`, transition: `transform ${SLIDE}` }),
      } : { left: 0, top: 0, visibility: "hidden" }}
    >
      <motion.div
        role="dialog"
        aria-label={`Meaning of ${open.word}`}
        initial={docked ? { opacity: 0, y: 48 } : { opacity: 0, scale: 0.86 }}
        animate={place ? { opacity: 1, scale: 1, y: 0 } : undefined}
        transition={{ type: "spring", bounce: docked ? 0 : 0.12, duration: 0.32 }}
        drag={docked ? "y" : false} dragConstraints={{ top: 0, bottom: 0 }} dragElastic={{ top: 0.04, bottom: 0.7 }}
        onDragEnd={(_, { offset, velocity }) => { if (offset.y + velocity.y * 0.12 > 70) onClose(); }}
        style={{ transformOrigin: place ? `${place.arrow}px -${ARROW}px` : undefined }}
        className="framed relative rounded-4xl border-(length:--stroke) border-ink bg-page text-ink"
      >
        {place && !docked && (
          <svg
            aria-hidden width={ARROW * 2} height={ARROW + 1} viewBox="0 0 22 12"
            className="absolute"
            style={{ left: place.arrow - ARROW - 1.5, top: -ARROW - 0.5, transform: "scaleY(-1)" }}
          >
            <path d="M0 0 11 10.6 22 0Z" fill="var(--page)" />
            <path d="M0.6 0.6 11 10.6 21.4 0.6" fill="none" stroke="var(--ink)" style={{ strokeWidth: "var(--stroke)" }} strokeLinejoin="round" />
          </svg>
        )}

        <button
          type="button" onClick={onClose} aria-label="Close"
          className="press absolute top-[calc(--spacing(2.5)-var(--stroke))] right-[calc(--spacing(2.5)-var(--stroke))] z-10 grid size-11 place-items-center rounded-full text-soft"
        >
          <X className="size-5" strokeWidth={1.75} />
        </button>

        <div className="px-5 pt-4 pr-14">
          <h2 lang={language} className={`font-[family-name:var(--font-literata)] ${inside ? "text-[22px]" : "text-[26px]"} leading-8 font-semibold tracking-[-0.015em] break-words`}>
            {title}
            {entry && <span lang="en" className="font-sans text-[14px] font-normal tracking-normal whitespace-nowrap text-soft"><span aria-hidden className="mx-1.5">·</span><span className="tag">{posName(entry.pos)}</span></span>}
          </h2>
          <div className="mt-1 min-h-6 text-[18px] leading-6" aria-live="polite">
            {!result && !error && <div className="mt-1.5 h-3 w-3/5 animate-pulse rounded-sm bg-line/60" aria-label="Looking it up" />}
            {error && <p className="text-[15px] leading-[22px]">{error}</p>}
            {result && !entry && <p className="text-[15px] leading-[22px]">No translation for this one. It may be a name, or an old spelling.</p>}
            {entry && <p className="break-words">{straight((entry.shown ?? entry.senses.map((x) => x.gloss)).slice(0, entry.id < 0 ? 1 : undefined))}</p>}
          </div>
        </div>

        <div className="flex gap-2 rim-2.5 pt-3.5">
          {(entry || (!result && !error)) && (
            <button
              type="button" onClick={toggle} aria-pressed={saved} disabled={!entry}
              className="press flex h-11 flex-1 items-center justify-center gap-2 rounded-full text-[16px] font-semibold disabled:opacity-40"
              style={saved ? { background: `var(--${cls})`, color: "var(--ink)" } : { background: "var(--ink)", color: "var(--page)" }}
            >
              {saved && <Check className="size-[18px]" strokeWidth={2.25} />}
              {saved ? "Saved" : "Save"}
            </button>
          )}
          <SayButton text={title} lang={language} label="Hear it" className="rounded-full border-(length:--stroke) border-ink" />
        </div>
      </motion.div>
    </div>
  );
  return createPortal(bubble, inside ?? document.body);
}
