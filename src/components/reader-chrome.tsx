"use client";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { Bookmark, Clock, Ellipsis, TableOfContents, Undo2, X } from "lucide-react";
import Link from "next/link";
import { useContext, type CSSProperties } from "react";
import { useSitting } from "@/lib/reading-timer";
import { cn } from "@/lib/utils";
import { PhoneContext } from "./ui/sheet";
import { Emblem } from "./wordmark";

export type PanelName = "contents" | "words" | "themes" | "customise" | "time";

/** Every control in a book has a colour of its own, taken from the theme's four highlighters. */
export const tone = (c: "noun" | "verb" | "adj" | "other") => ({ "--tone": `var(--${c})` }) as CSSProperties;
const KEY = "key press pointer-events-auto flex shrink-0 items-center justify-center rounded-full";

export const clock = (s: number) => {
  const two = (n: number) => String(n).padStart(2, "0"), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60;
  return h ? `${h}:${two(m)}:${two(s % 60)}` : `${m}:${two(s % 60)}`;
};
/** How long this sitting has lasted, beside how far it got. Opens the day's reading against the goal. */
function SittingTime({ open, onClick }: { open: boolean; onClick: () => void }) {
  const seconds = useSitting();
  return (
    <button type="button" aria-expanded={open} aria-label={`Reading for ${Math.floor(seconds / 60)} minutes. Daily goal`} onClick={onClick} className="press tag -my-2 -ml-2 flex h-11 shrink-0 items-center gap-1.5 rounded-full px-2 text-[13px] tabular-nums">
      <Clock aria-hidden className="size-4" strokeWidth={2} />{clock(seconds)}
    </button>
  );
}

/**
 * Read is the page itself, Learn the words saved from it. The pill is the theme's black; only the thumb has a
 * colour, and it slides back to Read by itself when the words are put away. The thumb reaches right up to the
 * pill's border, so its outline is as thin as that of the keys on either side.
 */
function Switch({ learning, words, onPick }: { learning: boolean; words: number; onPick: (p: "read" | "words") => void }) {
  const tab = "relative flex items-center justify-center gap-1.5 rounded-full text-[15px] font-semibold transition-colors duration-300";
  return (
    <nav aria-label="Reading" className={cn(KEY, "h-12 max-w-[212px] min-w-0 flex-1 active:scale-100")} style={{ backgroundColor: "var(--bar)", backgroundImage: "none" }}>
      <div className="relative grid h-full w-full grid-cols-2">
        <span aria-hidden className={cn("seg absolute inset-y-0 left-0 w-1/2 rounded-full transition-[transform,background-color] duration-[380ms] ease-[cubic-bezier(.32,.72,0,1)]", learning && "translate-x-full")} style={{ border: 0, backgroundColor: `var(--${learning ? "other" : "noun"})` }} />
        <button type="button" aria-current={!learning || undefined} onClick={() => onPick("read")} className={cn(tab, learning ? "text-(--bar-ink)" : "text-ink")}>Read</button>
        <button type="button" aria-current={learning || undefined} aria-label={`Learn, ${words} words saved today`} onClick={() => onPick("words")} className={cn(tab, learning ? "text-ink" : "text-(--bar-ink)")}>
          Learn
          {words > 0 && <span className={cn("min-w-[18px] rounded-full px-1 text-center text-[11px] leading-[18px] tabular-nums transition-colors duration-300", learning ? "bg-ink text-page" : "bg-(--bar-ink) text-(--bar)")}>{words}</span>}
        </button>
      </div>
    </nav>
  );
}

/** Blur that deepens towards the edge of the screen: the text melts away instead of being cut off. */
export function Glass({ edge, shown }: { edge: "top" | "bottom"; shown: boolean }) {
  const to = edge === "top" ? "to top" : "to bottom";
  return (
    <div aria-hidden className={cn("glass pointer-events-none absolute inset-x-0 z-20 transition-[opacity,visibility] duration-200", edge === "top" ? "top-0" : "bottom-0", !shown && "invisible opacity-0")}>
      {[[1.5, 0, 22], [4, 14, 38], [10, 30, 60]].map(([blur, from, full]) => (
        <i key={blur} className="absolute inset-0" style={{
          backdropFilter: `blur(${blur}px)`, WebkitBackdropFilter: `blur(${blur}px)`,
          maskImage: `linear-gradient(${to}, transparent ${from}%, #000 ${full}%)`, WebkitMaskImage: `linear-gradient(${to}, transparent ${from}%, #000 ${full}%)`,
        }} />
      ))}
      <i className="absolute inset-0" style={{ background: `linear-gradient(${to}, transparent 4%, color-mix(in srgb, var(--page) 78%, transparent) 38%, color-mix(in srgb, var(--page) 94%, transparent) 70%)` }} />
    </div>
  );
}

type Scrub = { value: number; max: number; step: number; onScrub: (v: number) => void; onSeek: (v: number) => void };
export function Scrubber({ value, max, step, onScrub, onSeek }: Scrub) {
  return (
    <SliderPrimitive.Root<number>
      className="min-w-0 flex-1" value={value} min={0} max={max} step={step} thumbAlignment="edge" aria-label="Position in book"
      onValueChange={(v) => onScrub(v)} onValueCommitted={(v) => onSeek(v)}
    >
      <SliderPrimitive.Control className="group flex h-9 w-full touch-none items-center select-none">
        <SliderPrimitive.Track className="track relative h-[7px] w-full rounded-full bg-line transition-[height] duration-200 group-data-dragging:h-3">
          <SliderPrimitive.Indicator className="rounded-full bg-ink" />
          <SliderPrimitive.Thumb className="size-[7px] rounded-full bg-ink outline-none has-focus-visible:ring-4 has-focus-visible:ring-ink/30" />
        </SliderPrimitive.Track>
      </SliderPrimitive.Control>
    </SliderPrimitive.Root>
  );
}

/**
 * Everything a tap brings up, with the things used most under the thumb. The page underneath
 * never moves, and all of it is gone before a page starts to turn.
 */
export function ReaderChrome({ shown, status, position, value, max, step, marked, words, canReturn, onMark, onReturn, onScrub, onSeek, panel, onPick, onClose }: {
  shown: boolean; status: string; position: string;
  value: number; max: number; step: number;
  marked: boolean; words: number; canReturn: boolean;
  onMark: () => void; onReturn: () => void;
  onScrub: (v: number) => void; onSeek: (v: number) => void; panel: PanelName | null; onPick: (p: PanelName | "read") => void;
  /** instead of going back to the library */
  onClose?: () => void;
}) {
  // The phone on the landing page is narrower than any real one, so there the controls drop what they can spare.
  const small = useContext(PhoneContext);
  const layer = "pointer-events-none absolute inset-x-0 z-30 transition-[opacity,visibility,transform] duration-[260ms] ease-[cubic-bezier(.2,.85,.25,1)]";
  return (
    <>
      <header inert={!shown} className={cn(layer, "top-[max(var(--safe-top),10px)] flex items-center", small ? "gap-1.5 px-3.5" : "gap-3 px-4 md:px-6", !shown && "invisible -translate-y-2 opacity-0")}>
        {onClose
          ? <button type="button" aria-label="Hide the controls" onClick={onClose} className={cn(KEY, "size-11")} style={tone("verb")}><X className="size-[22px]" strokeWidth={2} /></button>
          : <Link href="/library" aria-label="Close book" className={cn(KEY, "size-11")} style={tone("verb")}><X className="size-[22px]" strokeWidth={2} /></Link>}
        <button type="button" aria-label={`Contents. ${status}`} onClick={() => onPick("contents")} className="press pointer-events-auto flex h-11 min-w-0 flex-1 items-center justify-center gap-2 text-[14px] text-ink">
          {!small && <TableOfContents className="size-[18px] shrink-0" strokeWidth={2} />}<span className="tag truncate tabular-nums">{status}</span>
        </button>
        <button type="button" aria-label={marked ? "Remove bookmark" : "Bookmark this page"} aria-pressed={marked} onClick={onMark} className={cn(KEY, "size-11")} style={tone("other")}>
          <Bookmark className="size-[21px]" strokeWidth={2} fill={marked ? "currentColor" : "none"} />
        </button>
      </header>

      <footer inert={!shown} className={cn(layer, small ? "inset-x-3" : "inset-x-4", "bottom-(--bar-foot) z-[60] mx-auto max-w-[448px]", !shown && "invisible translate-y-3 opacity-0")}>
        {/* The place in the book steps aside for a sheet; the keys stay on top of it. */}
        <div inert={!!panel} className={cn("mb-2.5 flex items-center gap-3 px-1 transition-opacity duration-200", panel ? "opacity-0" : "pointer-events-auto")}>
          {canReturn && (
            <button type="button" aria-label="Back to where you were" onClick={onReturn} className="press -my-2 -ml-2 grid size-11 shrink-0 place-items-center">
              <Undo2 className="size-[22px]" strokeWidth={2} />
            </button>
          )}
          <SittingTime open={panel === "time"} onClick={() => onPick("time")} />
          <Scrubber value={value} max={max} step={step} onScrub={onScrub} onSeek={onSeek} />
          <p className="tag shrink-0 text-[13px] tabular-nums">{position}</p>
        </div>
        <div className={cn("flex justify-between", small ? "gap-1.5" : "gap-2")}>
          {onClose
            ? <button type="button" aria-label="Hide the controls" onClick={onClose} className={cn(KEY, "size-12")}><Emblem className="size-8" /></button>
            : <Link href="/library" aria-label="Back to the library" className={cn(KEY, "size-12")}><Emblem className="size-8" /></Link>}
          <Switch learning={panel === "words"} words={words} onPick={onPick} />
          <button type="button" aria-label="Themes and settings" aria-expanded={panel === "themes"} onClick={() => onPick("themes")} className={cn(KEY, "size-12")} style={tone("adj")}>
            <Ellipsis className="size-6" strokeWidth={2} />
          </button>
        </div>
      </footer>
    </>
  );
}
