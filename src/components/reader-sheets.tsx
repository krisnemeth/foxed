"use client";
import { X } from "lucide-react";
import { useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { PhoneContext, Sheet } from "@/components/ui/sheet";
import type { Book, TocItem } from "@/reader/epub";
import type { Count, Locator } from "@/reader/types";

export type Mark = Locator & { id: string; fraction: number; snippet: string };
export type Open = { open: boolean; onOpenChange: (open: boolean) => void };

export const Empty = ({ children }: { children: ReactNode }) => <p className="mx-auto max-w-[300px] px-5 py-14 text-center text-[15px] leading-[22px] text-soft text-balance">{children}</p>;
const ROW = "flex min-h-[52px] w-full items-center gap-4 rounded-full px-5 py-3 text-left active:bg-other";
export const chapterAt = (book: Book, section: number) => book.toc.findLast((t) => t.section <= section);

const TABS = ["Chapters", "Bookmarks"] as const;

export function ContentsSheet({ open, onOpenChange, book, language, position, count, current, marks, onGo, onUnmark }: Open & {
  book: Book; language: string; position: string; count: Count | null; current?: TocItem;
  marks: Mark[];
  onGo: (to: TocItem | Locator) => void; onUnmark: (id: string) => void;
}) {
  const [tab, setTab] = useState<(typeof TABS)[number]>("Chapters");
  const [was, setWas] = useState(open);
  if (open !== was) { setWas(open); if (open) setTab("Chapters"); }
  const phone = useContext(PhoneContext);
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    // On the landing page this would scroll the window along with the list.
    if (open && !phone && tab === "Chapters") requestAnimationFrame(() => here.current?.scrollIntoView({ block: "center" }));
  }, [open, tab, phone]);

  return (
    <Sheet
      open={open} onOpenChange={onOpenChange} title={book.title} subtitle={position}
      pinned={
        <div className="shrink-0 px-4 pb-3">
          <div role="tablist" aria-label="Contents" className="grid grid-cols-2 rounded-full border-(length:--stroke) border-ink rim-1">
            {TABS.map((t) => (
              <button key={t} type="button" role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
                className="h-9 rounded-full text-[15px] aria-selected:bg-ink aria-selected:font-semibold aria-selected:text-page">{t}</button>
            ))}
          </div>
        </div>
      }
    >
      <div role="tabpanel" aria-label={tab} className="px-2">
        {tab === "Chapters" && (book.toc.length ? (
          <ol lang={language} className="divide-y divide-line">
            {book.toc.map((t, i) => (
              <li key={i} style={{ paddingLeft: t.depth * 18 }}>
                <button type="button" ref={t === current ? here : undefined} aria-current={t === current || undefined} onClick={() => onGo(t)} className={`${ROW} aria-[current]:bg-other`}>
                  <span className={`flex-1 text-[16px] leading-[22px] ${t.depth ? "" : "font-semibold"}`}>{t.label}</span>
                  {count && <span className="text-[15px] text-soft tabular-nums">{count.toc[i]}</span>}
                </button>
              </li>
            ))}
          </ol>
        ) : <Empty>This book doesn&apos;t include a table of contents.</Empty>)}

        {tab === "Bookmarks" && (marks.length ? (
          <ul className="divide-y divide-line">
            {[...marks].sort((a, b) => a.section - b.section || a.offset - b.offset).map((m) => (
              <li key={m.id} className="flex items-center">
                <button type="button" onClick={() => onGo(m)} className={`${ROW} min-w-0 flex-1`}>
                  <span className="min-w-0 flex-1">
                    <span lang={language} className="line-clamp-2 font-[family-name:var(--font-literata)] text-[16px] leading-[22px]">{m.snippet || "A page without text"}</span>
                    <span lang={language} className="mt-0.5 block truncate text-[13px] leading-[18px] text-soft">{chapterAt(book, m.section)?.label ?? book.title}</span>
                  </span>
                  <span className="text-[15px] text-soft tabular-nums">{Math.round(m.fraction * 100)}%</span>
                </button>
                <button type="button" aria-label="Remove bookmark" onClick={() => onUnmark(m.id)} className="press grid size-11 shrink-0 place-items-center text-soft"><X className="size-[18px]" strokeWidth={1.75} /></button>
              </li>
            ))}
          </ul>
        ) : <Empty>No bookmarks yet. Tap a page, then the ribbon in the corner, to keep your place.</Empty>)}
      </div>
    </Sheet>
  );
}
