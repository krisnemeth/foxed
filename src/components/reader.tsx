"use client";
import { X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { api } from "@/lib/api";
import { fetchBook } from "@/lib/book-client";
import type { LookupEntry, LookupResult } from "@/lib/dictionary";
import type { ReaderSettings } from "@/lib/settings";
import { hush, wake } from "@/lib/speech";
import { applyTheme } from "@/lib/themes";
import { timeReading } from "@/lib/reading-timer";
import { jot } from "@/lib/straight";
import { useDayStart } from "@/lib/today";
import { parseEpub, type Book } from "@/reader/epub";
import type { SavedWord } from "@/reader/section";
import { sectionText } from "@/reader/text";
import type { BookView, Count, Locator, Place } from "@/reader/types";
import { useBookLayout, GAP, KEYS, SIDE } from "@/lib/use-viewport";
import { Glass, ReaderChrome, type PanelName } from "./reader-chrome";
import { CustomiseSheet, ThemesCard } from "./reader-settings";
import { chapterAt, ContentsSheet, type Mark } from "./reader-sheets";
import { DeskButtons, MenuSide, Side, SideHead } from "./reader-sides";
import { TimeCard } from "./time-card";
import { BarContext } from "./ui/sheet";
import { ScanOffer } from "./scan-offer";
import { savedToday, WordsList, WordsSheet, type DayWord } from "./words-sheet";
import { sameWord, useBookView } from "./use-book-view";
import { WordCard } from "./word-card";

type Saved = SavedWord & { id: string };
type Props = {
  book: { id: string; title: string; author: string; language: string; size: number; chunkCount: number };
  start: Locator & { fraction: number };
  settings: ReaderSettings;
  /** every word still being learned in this language: these are highlighted on the page */
  saved: Saved[];
  /** words saved lately from any book: these are in the Words sheet */
  today: DayWord[];
  marks: Mark[];
};

export function Reader({ book: meta, start, settings: initial, saved: initialSaved, today: initialToday, marks: initialMarks }: Props) {
  const [book, setBook] = useState<Book | null>(null);
  const [error, setError] = useState("");
  const [settings, setSettings] = useState(initial);
  const [saved, setSaved] = useState(initialSaved);
  const [today, setToday] = useState(initialToday);
  const since = useDayStart();
  const [chrome, setChrome] = useState(false);
  const [panel, setPanel] = useState<PanelName | null>(null);
  const [marks, setMarks] = useState(initialMarks);
  const [count, setCount] = useState<Count | null>(null);
  const [trail, setTrail] = useState<Locator[]>([]);
  const [scan, setScan] = useState(false);
  const [dim, setDim] = useState(0);
  const [place, setPlace] = useState<Place>(start);
  const [scrub, setScrub] = useState<number | null>(null);
  const [left, setLeft] = useState(false);
  const [right, setRight] = useState(false);
  /** on a desk: the buttons around the book are put away */
  const [bare, setBare] = useState(false);
  const layout = useBookLayout(settings.columns === "one", settings.notes !== "off");
  const noted = layout.open && settings.notes !== "off";
  // An open book isn't scrolled, and only an open book has margins to write in. The choices are kept for other screens.
  const shownAs = useMemo<ReaderSettings>(() => ({
    ...settings, turn: layout.open && settings.turn === "scroll" ? "curl" : settings.turn, notes: layout.open ? settings.notes : "off",
  }), [settings, layout.open]);
  /** the book with its cover; the cover counts as beside the pages */
  const desk = useRef<HTMLDivElement>(null);
  const main = useRef<HTMLElement>(null);
  const placeRef = useRef<Locator>(start);
  const cache = useRef(new Map<string, Promise<LookupResult>>());
  const pending = useRef<Place | null>(null);
  const timer = useRef(0);

  useEffect(() => {
    let live = true, opened: Book | null = null, style: HTMLStyleElement | null = null;
    fetchBook(meta.id, meta.size, meta.chunkCount).then(parseEpub).then(async (file) => {
      const b = { ...file, language: meta.language };
      const { photosOf } = await import("@/import/scan");
      const isScan = !!(await photosOf(b));
      if (!live) return b.destroy();
      setScan(isScan);
      opened = b;
      style = document.createElement("style");
      style.textContent = b.fontFaces();
      document.head.append(style);
      setBook(b);
    }).catch((e: Error) => live && setError(e.message));
    return () => { live = false; opened?.destroy(); style?.remove(); hush(); };
  }, [meta.id, meta.size, meta.chunkCount, meta.language]);

  /* Reading position: saved a moment after each turn, and once more on the way out. */
  const url = `/api/books/${meta.id}/progress`;
  const flush = useCallback((leaving: boolean) => {
    clearTimeout(timer.current);
    const p = pending.current;
    if (!p) return;
    pending.current = null;
    const json = { section: p.section, charOffset: p.offset, fraction: p.fraction };
    if (leaving) navigator.sendBeacon(url, new Blob([JSON.stringify(json)], { type: "application/json" }));
    else void api(url, { method: "POST", json }).catch(() => { pending.current ??= p; });
  }, [url]);
  useEffect(() => {
    const hide = () => document.visibilityState === "hidden" && flush(true);
    document.addEventListener("visibilitychange", hide);
    return () => { document.removeEventListener("visibilitychange", hide); flush(true); };
  }, [flush]);

  const { container, view, word, closeWord, paintWord, shiftPage, isOpen } = useBookView({
    book, settings: shownAs, saved, start,
    onPlace: (p) => {
      setPlace(p);
      placeRef.current = p;
      pending.current = p;
      clearTimeout(timer.current);
      timer.current = window.setTimeout(() => flush(false), 1200);
    },
    onTap: () => {
      if (left || right) { setLeft(false); setRight(false); }
      else if (layout.wide) setBare((b) => !b);
      else setChrome((c) => !c);
    },
    onTurn: () => setChrome(false),
    onCount: setCount,
  });

  useEffect(() => (isOpen ? timeReading(meta.id) : undefined), [isOpen, meta.id]);

  useEffect(() => { applyTheme(settings.theme, layout.open ? "desk" : "page", dim); }, [settings.theme, dim, layout.open]);
  useEffect(() => () => applyTheme(document.documentElement.dataset.theme ?? "", "desk"), []);
  // Wakes the voice while the first pages are read, so the first word held doesn't wait for it.
  useEffect(wake, []);

  useEffect(() => {
    // A web page can't reach the screen's own brightness, so this darkens the page instead. Kept per device.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    try { setDim(Math.min(0.8, Math.max(0, Number(localStorage.getItem("marginalia-dim")) || 0))); } catch {}
  }, []);
  const changeDim = (v: number) => { setDim(v); try { localStorage.setItem("marginalia-dim", String(v)); } catch {} };

  const settingsTimer = useRef(0);
  const change = (next: ReaderSettings) => {
    setSettings(next);
    clearTimeout(settingsTimer.current);
    settingsTimer.current = window.setTimeout(() => {
      api("/api/settings", { method: "PUT", json: next }).catch((e: Error) => toast.error(e.message));
    }, 600);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (panel || (e.target as HTMLElement).closest?.("input,[role=slider]")) return;
      if (e.key === "Escape" && !document.querySelector("[role=dialog]")) {
        if (left || right) { setLeft(false); setRight(false); }
        else if (layout.wide) setBare((b) => !b);
        else setChrome((c) => !c);
      }
      if (e.key === "ArrowRight" || e.key === "PageDown" || e.key === " ") { e.preventDefault(); view.current?.turn(1); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); view.current?.turn(-1); }
    };
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  }, [panel, view, left, right, layout.wide]);

  const lookup = useCallback((w: string) => {
    let p = cache.current.get(w);
    if (!p) {
      p = api<LookupResult>(`/api/lookup?word=${encodeURIComponent(w)}&lang=${meta.language}`);
      p.catch(() => cache.current.delete(w));
      cache.current.set(w, p);
    }
    return p;
  }, [meta.language]);

  const store = async ({ book: from, ...w }: Omit<DayWord, "id" | "createdAt">) => {
    const row = await api<Saved>("/api/words", { method: "POST", json: w });
    const { id } = row;
    if (w.language === meta.language) setSaved((s) => [...s.filter((x) => x.id !== id), { id, surface: row.surface, lemma: row.lemma, pos: row.pos, note: jot(w.senses) }]);
    setToday((t) => [{ ...w, book: from, id, createdAt: Date.now() }, ...t.filter((x) => x.id !== id)]);
  };
  /** Takes a word off the page and out of the sheet, and puts both back if the server says no. */
  const drop = async (id: string, request: Promise<void>) => {
    const before = [saved, today] as const;
    setSaved((s) => s.filter((x) => x.id !== id));
    setToday((t) => t.filter((x) => x.id !== id));
    try { await request; } catch (e) { setSaved(before[0]); setToday(before[1]); throw e; }
  };
  const save = async (e: LookupEntry) => {
    await store({ lemma: e.word, surface: word!.word, pos: e.pos, ipa: e.ipa, senses: e.senses, context: word!.context, language: meta.language, bookId: meta.id, book: meta.title });
  };
  const unsave = async (e: LookupEntry) => {
    const row = saved.find(sameWord(e));
    if (!row) return;
    await drop(row.id, api(`/api/words/${row.id}`, { method: "DELETE" }));
  };

  const scrolling = shownAs.turn === "scroll";
  const words = useMemo(() => today.filter((w) => w.createdAt >= since), [today, since]);

  /* Jumps: every one can be undone with the arrow in the corner. */
  const remember = () => setTrail((t) => [...t.slice(-19), { section: place.section, offset: place.offset }]);
  const go = (to: Parameters<BookView["open"]>[0]) => { remember(); setPanel(null); return view.current?.open(to); };
  const back = () => {
    const to = trail[trail.length - 1];
    if (!to) return;
    setTrail(trail.slice(0, -1));
    void view.current?.open(to);
  };

  const marked = marks.filter((m) => m.section === place.section && (m.offset === place.offset || (m.offset > place.offset && m.offset < (place.end ?? 0))));
  const unmark = async (ids: string[]) => {
    const before = marks;
    setMarks((all) => all.filter((m) => !ids.includes(m.id)));
    try { await Promise.all(ids.map((id) => api(`/api/bookmarks/${id}`, { method: "DELETE" }))); }
    catch (e) { setMarks(before); toast.error((e as Error).message); }
  };
  const toggleMark = async () => {
    if (!book) return;
    if (marked.length) return unmark(marked.map((m) => m.id));
    const at = { section: place.section, offset: place.offset, fraction: place.fraction }, temporary = `new-${Date.now()}`;
    setMarks((all) => [...all, { ...at, id: temporary, snippet: "" }]);
    try {
      const snippet = (await sectionText(book, at.section)).slice(at.offset, at.offset + 200).replace(/\s+/g, " ").trim().slice(0, 120);
      const row = await api<Mark>(`/api/books/${meta.id}/bookmarks`, { method: "POST", json: { ...at, snippet } });
      setMarks((all) => all.map((m) => (m.id === temporary ? row : m)));
    } catch (e) {
      setMarks((all) => all.filter((m) => m.id !== temporary));
      toast.error((e as Error).message);
    }
  };

  /* Where we are, in pages of the whole book once they have been counted, in percent until then. */
  const before = useMemo(() => {
    let n = 0;
    return count?.sections.map((pages) => (n += pages) - pages) ?? null;
  }, [count]);
  const paged = count && before && place.page !== undefined ? { count, before, page: before[place.section] + place.page } : null;
  const sectionOf = (page: number) => paged!.before.findLastIndex((b) => b <= page);
  const value = scrub ?? (paged ? paged.page : place.fraction);
  const position = paged ? `${Math.round(value) + 1} of ${paged.count.total}` : `${Math.round(value * 100)}%`;
  const chapter = !book ? undefined
    : paged ? book.toc[paged.count.toc.findLastIndex((p) => p <= paged.page + 1)] : chapterAt(book, place.section);
  const status = () => {
    if (scrub !== null && book) return chapterAt(book, paged ? sectionOf(Math.round(scrub)) : place.section)?.label ?? meta.title;
    if (place.page === undefined || !place.pages) return chapter?.label ?? meta.title;
    const next = paged?.count.toc.find((p) => p > paged.page + 1);
    const left = Math.max(0, (paged ? (next ? next - 1 : paged.count.total) - paged.page : place.pages - place.page) - (place.spread ?? 1));
    return left === 0 ? "Last page of chapter" : `${left} ${left === 1 ? "page" : "pages"} left in chapter`;
  };
  const seek = (v: number) => {
    const page = Math.round(v), n = paged ? sectionOf(page) : 0;
    void go(paged ? { section: n, within: (page - paged.before[n] + 0.5) / paged.count.sections[n] } : { fraction: v })?.then(() => setScrub(null));
  };
  const sample = useCallback(async () => {
    if (!book) return "";
    const { section, offset } = placeRef.current;
    for (let n = section; n < book.sections.length; n++) {
      const text = (await sectionText(book, n)).slice(n === section ? offset : 0).replace(/\s+/g, " ").trim();
      if (text.length > 200) return text.slice(0, 700);
    }
    return meta.title;
  }, [book, meta.title]);

  const showRight = right && layout.open && !(noted && layout.wide), both = left && showRight && layout.wide;
  // One sidebar moves the book to the middle of what's left. With notes in the margins it stays put.
  const aside = !layout.wide || noted || both ? 0 : ((left ? 1 : 0) - (showRight ? 1 : 0)) * Math.min((SIDE + 2 * GAP) / 2, (innerWidth - layout.width) / 2 - KEYS);
  /** Beside the book: puts away whatever is open, or brings the menu. */
  const tapDesk = () => {
    if (!isOpen) return;
    if (word) closeWord();
    else if (left || right) { setLeft(false); setRight(false); }
    else if (layout.wide) { setBare(false); setLeft(true); }
    else setChrome((c) => !c);
  };
  /** What the bar shows as open, and what its keys do. Read is the page: it puts away whatever lies on it. */
  const current = panel ?? (showRight ? "words" : null);
  const pick = (p: PanelName | "read") => {
    const next = p === "read" || p === current ? null : p;
    if (!next && !current) return setChrome(false);
    setRight(next === "words" && layout.open);
    setPanel(next === "words" && layout.open ? null : next);
  };
  const list = {
    bookId: meta.id, words, onUndo: store,
    onLearned: (w: DayWord) => drop(w.id, api(`/api/words/${w.id}`, { method: "PATCH", json: { learned: true } })),
    onDelete: (w: DayWord) => drop(w.id, api(`/api/words/${w.id}`, { method: "DELETE" })),
  };

  return (
    <BarContext value={layout.wide ? null : main}>
    <main ref={main} data-chrome={chrome || undefined} data-scroll={scrolling || undefined} className={`reader fixed inset-0 overflow-hidden text-ink ${layout.open ? "bg-desk" : "bg-page"}`} onClick={(e) => { if (e.target === e.currentTarget || e.target === desk.current) tapDesk(); }}>
      <div
        ref={desk} className={layout.open ? "book absolute top-1/2 left-1/2 transition-transform duration-[420ms] ease-[cubic-bezier(.2,.85,.25,1)]" : "absolute inset-0"}
        style={layout.open ? { width: layout.width, height: layout.height, transform: `translate(calc(-50% + ${aside}px), -50%)` } : undefined}
      >
        <div className={layout.open ? "absolute inset-0 overflow-hidden rounded-md bg-page" : "absolute inset-0"}>
          <div ref={container} className="absolute inset-0 transition-opacity duration-300" style={{ opacity: isOpen ? 1 : 0 }} />
          {layout.open && !layout.wide && isOpen && <><Glass edge="top" shown={chrome && !word} /><Glass edge="bottom" shown={chrome && !word} /></>}
        </div>
      </div>

      {!isOpen && (
        <div className="absolute inset-0 grid place-items-center p-8 text-center">
          {error ? (
            <div className="max-w-sm">
              <p className="text-[17px] leading-6">{error}</p>
              <Link href="/library" className="press mt-5 inline-flex h-11 items-center rounded-full bg-ink px-5 text-[15px] font-semibold text-page">Back to library</Link>
            </div>
          ) : (
            <div>
              <Link href="/library" aria-label="Close book" className="round press absolute top-[max(env(safe-area-inset-top),10px)] left-4 grid size-11 place-items-center rounded-full border-(length:--stroke) border-ink md:left-6"><X className="size-[22px]" strokeWidth={1.75} /></Link>
              <p lang={meta.language} className="font-[family-name:var(--font-literata)] text-[22px] leading-7 font-medium text-balance">{meta.title}</p>
              <p className="mt-1 text-[15px] text-soft">{meta.author}</p>
            </div>
          )}
        </div>
      )}

      {book && isOpen && (
        <>
        {/* Scrolling text always melts into the edges. Turned pages only get the glass with the controls. */}
        {!layout.open && <><Glass edge="top" shown={(chrome && !word) || scrolling} /><Glass edge="bottom" shown={(chrome || scrolling) && !word} /></>}
        {layout.wide ? (
          <>
            <DeskButtons
              shown={!bare} left={left} right={showRight} words={noted ? null : words.length} marked={marked.length > 0}
              onLeft={() => setLeft(true)} onRight={() => setRight(true)} onMark={toggleMark} onTime={() => setPanel("time")}
            />
            <p className={`tag pointer-events-none fixed inset-x-0 bottom-[11px] text-center text-[13px] text-soft tabular-nums transition-[opacity,transform] duration-[420ms] ${bare ? "opacity-0" : ""}`} style={{ transform: `translateX(${aside}px)` }}>{position}</p>
          </>
        ) : <ReaderChrome
          shown={(chrome || !!current) && !word} status={status()} position={position}
          value={value} max={paged ? Math.max(1, paged.count.total - 1) : 1} step={paged ? 1 : 0.001}
          marked={marked.length > 0} words={words.length} canReturn={trail.length > 0}
          onMark={toggleMark} onReturn={back} onScrub={setScrub} onSeek={seek} panel={current} onPick={pick}
        />}
        </>
      )}

      {word && (
        <WordCard
          key={word.id} docked={!layout.open} open={word} onShift={shiftPage} language={meta.language} lookup={lookup}
          isSaved={(e) => saved.some(sameWord(e))} onSave={save} onUnsave={unsave} onClass={paintWord} onClose={closeWord}
        />
      )}

      {book && (
        <>
          <ContentsSheet
            open={panel === "contents"} onOpenChange={(o) => setPanel((p) => (o ? "contents" : p === "contents" ? null : p))}
            book={book} language={meta.language} position={paged ? `Page ${position}` : position} count={count} current={chapter} marks={marks}
            onGo={(to) => void go(to)} onUnmark={(id) => void unmark([id])}
          />
          {!layout.open && <WordsSheet open={panel === "words"} onOpenChange={(o) => setPanel((p) => (o ? "words" : p === "words" ? null : p))} {...list} />}
          {layout.open && (
            <>
              {/* Both open: nobody is reading now, so the book steps back. On an 11" iPad the panel lies over the page. */}
              <div aria-hidden onClick={() => { setLeft(false); setRight(false); }}
                className={`fixed inset-0 z-30 transition-[opacity,visibility] duration-[420ms] ${both ? "bg-desk/40 backdrop-blur-[14px]" : ""} ${both || (showRight && !layout.wide) ? "" : "invisible opacity-0"}`} />
              {layout.wide && (
                <MenuSide
                  open={left} onClose={() => setLeft(false)} title={meta.title} author={meta.author} language={meta.language} status={status()} position={position} onPick={setPanel}
                  value={value} max={paged ? Math.max(1, paged.count.total - 1) : 1} step={paged ? 1 : 0.001} onScrub={setScrub} onSeek={seek}
                />
              )}
              <Side side="right" open={showRight} label="Learn" width={layout.wide ? SIDE : 320}>
                <SideHead side="right" onClose={() => setRight(false)}>
                  <p className="text-[17px] leading-[22px] font-semibold tracking-[-0.01em]">Learn</p>
                  {words.length > 0 && <p className="text-[13px] leading-[18px] text-soft tabular-nums">{savedToday(words)}</p>}
                </SideHead>
                <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pb-5"><WordsList {...list} /></div>
              </Side>
            </>
          )}
        </>
      )}
      <ThemesCard book={layout.open} open={panel === "themes"} onOpenChange={(o) => setPanel((p) => (o ? "themes" : p === "themes" ? null : p))} value={settings} onChange={change} dim={dim} onDim={changeDim} onCustomise={() => setPanel("customise")} />
      <TimeCard open={panel === "time"} onOpenChange={(o) => setPanel((p) => (o ? "time" : p === "time" ? null : p))} goal={settings.goal} onGoal={(goal) => change({ ...settings, goal })} />
      <CustomiseSheet open={panel === "customise"} onOpenChange={(o) => setPanel((p) => (o ? "customise" : p === "customise" ? null : p))} value={settings} onChange={change} sample={sample} language={meta.language} />

      {scan && book && <ScanOffer id={meta.id} book={book} fraction={place.fraction} onLater={() => setScan(false)} />}
      {/* Outside the book, so it also darkens the cards that open over it on a desk. */}
      {dim > 0 && createPortal(<div aria-hidden className="pointer-events-none fixed inset-x-0 top-[max(env(safe-area-inset-top),4px)] bottom-0 z-[100] bg-black pointer-fine:top-0" style={{ opacity: dim }} />, document.body)}
    </main>
    </BarContext>
  );
}
