"use client";
import { Loader, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { Sheet } from "@/components/ui/sheet";
import type { Book, TocItem } from "@/reader/epub";
import { search, type Match } from "@/reader/search";
import type { Count, Locator } from "@/reader/types";

export type Mark = Locator & { id: string; fraction: number; snippet: string };
export type Open = { open: boolean; onOpenChange: (open: boolean) => void };

export const Empty = ({ children }: { children: ReactNode }) => <p className="mx-auto max-w-[300px] px-5 py-14 text-center text-[15px] leading-[22px] text-soft text-balance">{children}</p>;
const ROW = "flex min-h-[52px] w-full items-center gap-4 rounded-xl px-3 py-3 text-left active:bg-other";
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
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open && tab === "Chapters") requestAnimationFrame(() => here.current?.scrollIntoView({ block: "center" }));
  }, [open, tab]);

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

export function SearchSheet({ open, onOpenChange, book, language, onGo }: Open & { book: Book; language: string; onGo: (m: Match) => void }) {
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; matches: Match[] } | null>(null);
  const q = query.trim();

  useEffect(() => {
    if (q.length < 2) return;
    let stop = false;
    const t = setTimeout(() => void search(book, q, () => stop).then((matches) => { if (!stop) setFound({ query: q, matches }); }), 180);
    return () => { stop = true; clearTimeout(t); };
  }, [book, q]);

  const results = q.length >= 2 && found?.query === q ? found.matches : null;
  return (
    <Sheet
      open={open} onOpenChange={onOpenChange} title="Search Book"
      pinned={
        <div className="shrink-0 px-4 pb-3">
          <label className="flex h-12 items-center gap-3 rounded-full border-(length:--stroke) border-ink px-4">
            <Search className="size-5 shrink-0 text-soft" strokeWidth={1.75} />
            <input
              autoFocus value={query} onChange={(e) => setQuery(e.target.value)} lang={language} placeholder="In this book" aria-label="Search in this book"
              type="search" enterKeyHint="search" autoComplete="off" autoCorrect="off" autoCapitalize="none" spellCheck={false}
              className="min-w-0 flex-1 bg-transparent text-[17px] outline-none placeholder:text-soft [&::-webkit-search-cancel-button]:hidden"
              onKeyDown={(e) => { if (e.key === "Enter") e.currentTarget.blur(); }}
            />
            {query && <button type="button" aria-label="Clear" onClick={() => setQuery("")} className="press -mr-2 grid size-9 place-items-center text-soft"><X className="size-[18px]" strokeWidth={1.75} /></button>}
          </label>
        </div>
      }
    >
      {q.length >= 2 && !results && <div className="grid place-items-center py-14"><Loader className="size-5 animate-spin text-soft" aria-label="Searching" /></div>}
      {results && !results.length && <Empty>“{q}” isn&apos;t in this book.</Empty>}
      {!!results?.length && (
        <div className="px-2">
          <p className="px-3 pb-1 text-[13px] text-soft" role="status">{results.length === 200 ? "First 200 places" : results.length === 1 ? "1 place" : `${results.length} places`}</p>
          <ul lang={language} className="divide-y divide-line">
            {results.map((m) => (
              <li key={`${m.section}-${m.offset}`}>
                <button type="button" onClick={() => onGo(m)} className={ROW}>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] leading-[18px] text-soft">{chapterAt(book, m.section)?.label ?? book.title}</span>
                    <span className="line-clamp-2 font-[family-name:var(--font-literata)] text-[16px] leading-[23px]">{m.before}<mark className="marked bg-other text-ink">{m.hit}</mark>{m.after}</span>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Sheet>
  );
}
