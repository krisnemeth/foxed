"use client";
import { Slider as SliderPrimitive } from "@base-ui/react/slider";
import { Bookmark, Ellipsis, Languages, Search, TableOfContents, Undo2, X } from "lucide-react";
import Link from "next/link";
import { PILL_BAR, PILL_KEY } from "@/lib/pill";
import { cn } from "@/lib/utils";

export type PanelName = "contents" | "words" | "search" | "themes" | "customise";

const KEYS = [
  { id: "contents", label: "Contents", colour: "var(--verb)", Icon: TableOfContents },
  { id: "words", label: "Words", colour: "var(--noun)", Icon: Languages },
  { id: "search", label: "Search", colour: "var(--other)", Icon: Search },
  { id: "themes", label: "Settings", colour: "var(--adj)", Icon: Ellipsis },
] as const;

const KEY = "key press pointer-events-auto flex h-12 shrink-0 items-center justify-center rounded-full bg-ink text-page";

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
export function ReaderChrome({ shown, status, position, value, max, step, marked, words, canReturn, onMark, onReturn, onScrub, onSeek, panel, onPick, noWords }: {
  shown: boolean; status: string; position: string;
  value: number; max: number; step: number;
  marked: boolean; words: number; canReturn: boolean;
  onMark: () => void; onReturn: () => void;
  onScrub: (v: number) => void; onSeek: (v: number) => void; noWords?: boolean; panel: PanelName | null; onPick: (p: PanelName) => void;
}) {
  const layer = "pointer-events-none absolute inset-x-0 z-30 transition-[opacity,visibility,transform] duration-[260ms] ease-[cubic-bezier(.2,.85,.25,1)]";
  return (
    <>
      <header inert={!shown} className={cn(layer, "top-[max(env(safe-area-inset-top),10px)] flex items-center gap-3 px-4 md:px-6", !shown && "invisible -translate-y-2 opacity-0")}>
        <Link href="/library" aria-label="Close book" className={cn(KEY, "size-11")}><X className="size-[22px]" strokeWidth={2} /></Link>
        <p className="tag min-w-0 flex-1 truncate text-center text-[14px] text-ink tabular-nums">{status}</p>
        <button type="button" aria-label={marked ? "Remove bookmark" : "Bookmark this page"} aria-pressed={marked} onClick={onMark} className={cn(KEY, "size-11")}>
          <Bookmark className="size-[21px]" strokeWidth={2} fill={marked ? "currentColor" : "none"} />
        </button>
      </header>

      <footer inert={!shown} className={cn(layer, "inset-x-[21px] bottom-[21px] mx-auto max-w-[440px]", !shown && "invisible translate-y-3 opacity-0")}>
        <div className="pointer-events-auto mb-2 flex items-center gap-3 px-2">
          {canReturn && (
            <button type="button" aria-label="Back to where you were" onClick={onReturn} className="press -my-2 -ml-2 grid size-11 shrink-0 place-items-center">
              <Undo2 className="size-[22px]" strokeWidth={2} />
            </button>
          )}
          <Scrubber value={value} max={max} step={step} onScrub={onScrub} onSeek={onSeek} />
          <p className="tag shrink-0 text-[13px] tabular-nums">{position}</p>
        </div>
        <nav aria-label="Reading" className="pointer-events-auto h-[68px]">
          <div className={cn(PILL_BAR, noWords ? "grid-cols-3" : "grid-cols-4")}>
            {KEYS.filter((k) => !noWords || k.id !== "words").map(({ id, label, colour, Icon }) => (
              <button key={id} type="button" onClick={() => onPick(id)} aria-label={id === "words" ? `Words, ${words} saved today` : undefined} aria-current={panel === id || undefined} className={cn(PILL_KEY, "group active:text-ink")}>
                <span aria-hidden className="seg absolute inset-0 rounded-full opacity-0 transition-opacity duration-300 group-active:opacity-100 group-active:duration-0 group-aria-[current]:opacity-100 group-aria-[current]:duration-0" style={{ backgroundColor: colour }} />
                <span className="relative">
                  <Icon className="size-[22px]" strokeWidth={1.75} />
                  {id === "words" && words > 0 && <span className="absolute -top-1 left-[15px] min-w-[18px] rounded-full bg-(--bar-ink) px-1 text-center text-[11px] leading-[18px] font-semibold text-(--bar) tabular-nums">{words}</span>}
                </span>
                <span className="relative">{label}</span>
              </button>
            ))}
          </div>
        </nav>
      </footer>
    </>
  );
}
