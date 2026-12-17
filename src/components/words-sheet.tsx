"use client";
import { Check, Trash2 } from "lucide-react";
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion, useTransform, type PanInfo } from "motion/react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Sheet } from "@/components/ui/sheet";
import type { Sense } from "@/db/schema";
import { straight } from "@/lib/straight";
import { posName, wordClass } from "@/lib/word-class";
import { InContext } from "./in-context";
import { Empty, type Open } from "./reader-sheets";
import { SayButton } from "./say-button";
import { Senses } from "./senses";

export type DayWord = {
  id: string; lemma: string; surface: string; pos: string; ipa: string | null; senses: Sense[]; context: string;
  language: string; bookId: string | null; book: string | null; createdAt: number;
};

/** Two 64px buttons wait under the right-hand end of each row. */
const REACH = 128;

function Row({ word: w, here, open, expanded, onOpen, onExpand, onLearned, onDelete }: {
  word: DayWord; here: boolean; open: boolean; expanded: boolean; onOpen: (open: boolean) => void;
  onExpand: () => void; onLearned: () => void; onDelete: () => void;
}) {
  const x = useMotionValue(0);
  // The word itself stays where it is, so it can still be read while the row slides off the buttons.
  const stay = useTransform(x, (v) => -v);
  const under = useTransform(x, (v) => (v < -0.5 ? 1 : 0));
  const still = useReducedMotion();
  const dragged = useRef(false);
  const settle = (to: number, velocity = 0) => animate(x, to, still ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.32, velocity });
  useEffect(() => {
    const a = animate(x, open ? -REACH : 0, still ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.32 });
    return () => a.stop();
  }, [open, x, still]);

  const end = (_: unknown, { velocity }: PanInfo) => {
    // Where the flick would have carried it decides, not where the finger let go.
    const to = x.get() + velocity.x * 0.12 < -REACH / 2;
    settle(to ? -REACH : 0, velocity.x);
    onOpen(to);
    setTimeout(() => { dragged.current = false; }, 0);
  };
  const action = "grid w-16 place-items-center focus-visible:-outline-offset-4";
  const text = (
    <motion.span style={{ x: stay }} className="min-w-0 flex-1">
      <span lang={w.language} className="marked font-[family-name:var(--font-literata)] text-[18px] leading-6 font-medium" style={{ background: `var(--${wordClass(w.pos)})` }}>{w.lemma}</span>
      <span className="mt-1 line-clamp-2 text-[15px] leading-5 text-soft">{straight(w.senses.map((s) => s.gloss))}</span>
      {!here && w.book && <span lang={w.language} className="mt-1 block truncate text-[13px] leading-[18px] text-soft italic">{w.book}</span>}
    </motion.span>
  );
  const body = "flex min-h-[52px] min-w-0 flex-1 items-center px-3 py-3 text-left";

  return (
    <li>
      <div className="relative overflow-hidden">
      {/* Reachable by keyboard and VoiceOver too: landing on one slides the row open. */}
      <motion.div style={{ opacity: under }} className="absolute inset-y-0 right-0 flex" onFocus={() => onOpen(true)}>
        <button type="button" onClick={onLearned} aria-label={`I know ${w.lemma}`} className={`${action} bg-ink text-page`}><Check className="size-6" strokeWidth={2.25} /></button>
        <button type="button" onClick={onDelete} aria-label={`Delete ${w.lemma}`} className={`${action} bg-[var(--danger)] text-white`}><Trash2 className="size-[21px]" strokeWidth={1.75} /></button>
      </motion.div>
      <motion.div
        data-base-ui-swipe-ignore="x" drag="x" dragDirectionLock dragConstraints={{ left: -REACH, right: 0 }} dragElastic={{ left: 0.18, right: 0 }} dragMomentum={false}
        style={{ x, touchAction: "pan-y" }} onDragStart={() => { dragged.current = true; }} onDragEnd={end}
        onClickCapture={(e) => {
          // The end of a slide is not a tap, and a tap on an open row only closes it.
          if (dragged.current || open) { e.preventDefault(); e.stopPropagation(); if (!dragged.current) onOpen(false); }
        }}
        className="relative flex items-center overflow-hidden bg-page select-none"
      >
        <button type="button" onClick={onExpand} aria-expanded={expanded} aria-controls={`entry-${w.id}`} className={body}>
          {text}
        </button>
        <SayButton text={w.lemma} lang={w.language} className="relative size-12 rounded-none bg-page" />
      </motion.div>
      </div>
      <AnimatePresence initial={false}>
        {expanded && (
          <motion.div
            id={`entry-${w.id}`} className="overflow-hidden"
            initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }}
            transition={still ? { duration: 0 } : { type: "spring", bounce: 0, duration: 0.34 }}
          >
            <div className="px-3 pt-0.5 pb-4">
              <p className="mb-2 text-[13px] leading-5 text-soft"><span className="tag">{posName(w.pos)}</span>{w.ipa && <span className="ml-2">{w.ipa}</span>}</p>
              <Senses senses={w.senses} />
              {w.context && (
                <p lang={w.language} className="mt-3 border-t border-line pt-3 font-[family-name:var(--font-literata)] text-[15px] leading-[23px] text-soft">
                  <InContext text={w.context} word={w.surface} pos={w.pos} />
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </li>
  );
}

type ListProps = {
  bookId: string; words: DayWord[];
  onLearned: (w: DayWord) => Promise<void>; onDelete: (w: DayWord) => Promise<void>; onUndo: (w: DayWord) => Promise<void>;
  /** on the landing page, where there is no list to go to yet */
  demo?: boolean;
};

/** The words saved since three this morning, from any book. The Words tab keeps them all. */
export function WordsList({ bookId, words, onLearned, onDelete, onUndo, demo }: ListProps) {
  const [slid, setSlid] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<string | null>(null);
  const [gone, setGone] = useState<{ word: DayWord; how: "Learned" | "Deleted" } | null>(null);

  const take = (word: DayWord, how: "Learned" | "Deleted") => {
    setSlid(null);
    setGone({ word, how });
    (how === "Learned" ? onLearned : onDelete)(word).catch((e: Error) => { setGone(null); toast.error(e.message); });
  };
  const undo = () => {
    if (!gone) return;
    setGone(null);
    onUndo(gone.word).catch((e: Error) => toast.error(e.message));
  };

  return (
      <div className="px-2">
        {words.length ? (
          <ul className="divide-y divide-line">
            {words.map((w) => (
              <Row
                key={w.id} word={w} here={w.bookId === bookId} open={slid === w.id} expanded={expanded === w.id}
                onOpen={(o) => { setSlid((s) => (o ? w.id : s === w.id ? null : s)); if (o) setExpanded(null); }}
                onExpand={() => { setSlid(null); setExpanded((x) => (x === w.id ? null : w.id)); }}
                onLearned={() => take(w, "Learned")} onDelete={() => take(w, "Deleted")}
              />
            ))}
          </ul>
        ) : !gone && <Empty>No words yet today. Hold a word on the page, then tap Save.</Empty>}
        {gone && (
          <div role="status" className="sticky bottom-[var(--foot,max(8px,env(safe-area-inset-bottom)))] z-10 mt-3 flex min-h-12 items-center gap-3 rounded-full bg-other py-1 pr-1 pl-4 text-[15px] leading-5">
            <span className="min-w-0 flex-1 break-words">{gone.how}: <span lang={gone.word.language} className="font-[family-name:var(--font-literata)] font-medium">{gone.word.lemma}</span></span>
            <button type="button" onClick={undo} className="press h-11 rounded-full px-4 font-semibold">Undo</button>
          </div>
        )}
        {!demo && <><Link href="/words" className="round press mx-2 mt-4 flex h-12 items-center justify-center rounded-full border-(length:--stroke) border-ink text-[16px] font-semibold">All saved words</Link>
        <p className="mx-auto mt-3 max-w-[300px] text-center text-[13px] leading-[18px] text-soft text-balance">
          {words.length > 0 && "Tap a word for its full entry. Slide it left to tick it off or delete it. "}This list clears at 03:00. All saved words keeps everything.
        </p></>}
      </div>
  );
}

export const savedToday = (words: DayWord[]) => (words.length ? `${words.length} saved today` : undefined);

/** The same list on a phone, or an iPad held upright. */
export function WordsSheet({ open, onOpenChange, ...list }: Open & ListProps) {
  return <Sheet open={open} onOpenChange={onOpenChange} title="Learn" subtitle={savedToday(list.words)}><WordsList {...list} /></Sheet>;
}
