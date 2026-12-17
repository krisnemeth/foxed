"use client";
import { Bookmark, BookOpen, Highlighter, PanelLeft, PanelRight, SlidersHorizontal, TableOfContents, UserRound, X } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { RoundButton } from "@/components/ui/sheet";
import { GAP, SIDE } from "@/lib/use-viewport";
import { cn } from "@/lib/utils";
import { useSitting } from "@/lib/reading-timer";
import { Scrubber, tone, type PanelName } from "./reader-chrome";
import { Wordmark } from "./wordmark";

/** A sheet of its own beside the book. Closed, it waits just off the screen. */
export function Side({ side, open, label, width = SIDE, children }: { side: "left" | "right"; open: boolean; label: string; width?: number; children: ReactNode }) {
  return (
    <aside
      aria-label={label} inert={!open}
      className="fixed z-40 transition-[transform,visibility] duration-[420ms] ease-[cubic-bezier(.2,.85,.25,1)]"
      style={{ width, [side]: GAP, top: `max(${GAP}px, env(safe-area-inset-top))`, bottom: GAP, transform: open ? "none" : `translateX(${side === "left" ? "-" : ""}${width + 2 * GAP}px)`, visibility: open ? "visible" : "hidden" }}
    >
      <div className="framed flex h-full flex-col overflow-hidden rounded-4xl border-(length:--stroke) border-ink bg-page text-ink">{children}</div>
    </aside>
  );
}

export function SideHead({ children, onClose, side }: { children: ReactNode; onClose: () => void; side: "left" | "right" }) {
  return (
    <div className={cn("flex shrink-0 items-center gap-2 rim-2.5", side === "left" ? "pl-5" : "flex-row-reverse pr-5")}>
      <div className="min-w-0 flex-1">{children}</div>
      <RoundButton aria-label="Close sidebar" onClick={onClose}><X className="size-5" strokeWidth={1.75} /></RoundButton>
    </div>
  );
}

/** This sitting in whole minutes: the desk is always in view, and running seconds would pull the eye off the page. */
function DeskTime({ onClick }: { onClick: () => void }) {
  const minutes = useSitting(60), long = minutes >= 60;
  return (
    <button type="button" aria-label={`Reading for ${minutes} minutes. Daily goal`} onClick={onClick} className="key desk-time press flex size-12 flex-col items-center justify-center rounded-full" style={tone("verb")}>
      <span className="text-[15px] leading-[17px] font-semibold tabular-nums">{long ? `${Math.floor(minutes / 60)}:${String(minutes % 60).padStart(2, "0")}` : minutes}</span>
      <span className="text-[10px] leading-3 font-medium">{long ? "hrs" : "min"}</span>
    </button>
  );
}

/** What stays on the desk when the sidebars are closed. */
export function DeskButtons({ shown, left, right, words, marked, onLeft, onRight, onMark, onTime }: {
  shown: boolean; left: boolean; right: boolean; words: number | null; marked: boolean; onLeft: () => void; onRight: () => void; onMark: () => void; onTime: () => void;
}) {
  const at = "fixed z-20 top-[max(env(safe-area-inset-top),18px)] flex flex-col gap-2 transition-[opacity,visibility] duration-300";
  const off = "invisible opacity-0";
  return (
    <>
      <div className={cn(at, "left-[18px]", (!shown || left) && off)}>
        <RoundButton aria-label="Open menu" aria-expanded={left} onClick={onLeft} className="key" style={tone("noun")}><PanelLeft className="size-5" strokeWidth={1.75} /></RoundButton>
      </div>
      <div className={cn("fixed bottom-4 left-4 z-20 transition-[opacity,visibility] duration-300", (!shown || left) && off)}><DeskTime onClick={onTime} /></div>
      <div className={cn(at, "right-[18px]", (!shown || right) && off)}>
        {words !== null && (
          <RoundButton aria-label={`Learn, ${words} words saved today`} aria-expanded={right} onClick={onRight} className="key relative" style={tone("other")}>
            <PanelRight className="size-5" strokeWidth={1.75} />
            {words > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] rounded-full bg-ink px-1 text-center text-[11px] leading-[18px] font-semibold text-page tabular-nums">{words}</span>}
          </RoundButton>
        )}
        <RoundButton aria-label={marked ? "Remove bookmark" : "Bookmark this page"} aria-pressed={marked} onClick={onMark} className="key" style={tone("adj")}><Bookmark className={cn("size-5", marked && "fill-current")} strokeWidth={1.75} /></RoundButton>
      </div>
    </>
  );
}

const ROW = "press flex h-11 w-full items-center gap-3.5 rounded-full px-3 text-[16px] active:bg-other";

export function MenuSide({ open, onClose, title, author, language, status, position, onPick, ...scrub }: {
  open: boolean; onClose: () => void; title: string; author: string; language: string; status: string; position: string; onPick: (p: PanelName) => void;
  value: number; max: number; step: number; onScrub: (v: number) => void; onSeek: (v: number) => void;
}) {
  const icon = { className: "size-5 shrink-0", strokeWidth: 1.75 };
  return (
    <Side side="left" open={open} label="Menu">
      <SideHead side="left" onClose={onClose}><Wordmark href="/library" /></SideHead>
      <nav aria-label="Main" className="px-2 pt-2">
        <Link href="/library" className={ROW}><BookOpen {...icon} />Library</Link>
        <Link href="/words" className={ROW}><Highlighter {...icon} />Words</Link>
        <Link href="/profile" className={ROW}><UserRound {...icon} />Profile</Link>
      </nav>
      <div className="mx-5 my-4 border-t border-line" />
      <div className="px-5">
        <p lang={language} className="line-clamp-3 font-[family-name:var(--font-literata)] pb-1 text-[20px] leading-[26px] font-semibold tracking-[-0.01em] text-balance">{title}</p>
        <p className="mt-1 truncate text-[14px] leading-5 text-soft">{author}</p>
      </div>
      <nav aria-label="This book" className="px-2 pt-3">
        <button type="button" onClick={() => onPick("contents")} className={ROW}><TableOfContents {...icon} />Contents</button>
        <button type="button" onClick={() => onPick("themes")} className={ROW}><SlidersHorizontal {...icon} />Themes &amp; Settings</button>
      </nav>
      <div className="mt-auto px-5 pb-6">
        <div className="flex"><Scrubber {...scrub} /></div>
        <p className="tag flex justify-between gap-3 text-[13px] text-soft tabular-nums"><span className="truncate">{status}</span><span className="shrink-0">{position}</span></p>
      </div>
    </Side>
  );
}
