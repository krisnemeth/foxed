"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { LookupEntry, LookupResult } from "@/lib/dictionary";
import { glue, tokens } from "@/lib/phrase";
import { pretendReading } from "@/lib/reading-timer";
import { cleanSettings, type ReaderSettings } from "@/lib/settings";
import { hush } from "@/lib/speech";
import { DEMO_SECTIONS } from "@/lib/demo-text";
import { inlineBook } from "@/reader/epub";
import { PagedView } from "@/reader/paged";
import { sectionText } from "@/reader/text";
import type { BookView, Count, Locator, Place } from "@/reader/types";
import { Glass, ReaderChrome, type PanelName } from "./reader-chrome";
import { CustomiseSheet, ThemesCard } from "./reader-settings";
import { chapterAt, ContentsSheet, type Mark } from "./reader-sheets";
import { TimeCard } from "./time-card";
import { BarContext, PhoneContext } from "./ui/sheet";
import { sameWord, useBookView } from "./use-book-view";
import { WordCard } from "./word-card";
import { WordsSheet, type DayWord } from "./words-sheet";

const START = { section: 0, offset: 0 };
const lookup = async (word: string): Promise<LookupResult> => {
  const known = (await import("@/lib/demo-lookups.json")).default as unknown as Record<string, LookupResult>;
  const one = (w: string) => known[w] ?? { word: w, entries: [] }, several = tokens(word);
  const whole = several.length > 1 && glue(word, several.map(one));
  return whole ? { word, entries: [whole] } : one(word);
};

const kept = (lemma: string, pos: string, gloss: string, context: string): DayWord =>
  ({ id: lemma, lemma, surface: lemma, pos, ipa: null, senses: [{ gloss }], context, language: "hu", bookId: "demo", book: null, createdAt: 0 });
/** Already saved when the page opens, so there is something to see under Learn and on the page. */
const KEPT = [
  kept("bozontos", "adj", "shaggy, bushy", "Eleinte az út közepén ment, de hogy a nagy, bozontos kutyák mindegyre szaporodtak, óvatosan nekihátrált egy sövénynek."),
  kept("óvatosan", "adv", "cautiously, carefully", "Óvatosan nekihátrált egy L alakban megszögellő sövénynek."),
];
const WEEK = [12, 20, 0, 16, 9, 22] as const;

/** The real reader with its real controls, reading a real novel, in a picture of a phone. */
export function LandingDemo() {
  const book = useMemo(() => ({
    ...inlineBook("Egri csillagok", "Gárdonyi Géza", "hu", DEMO_SECTIONS),
    toc: [{ label: "A zarándok", section: 0, depth: 0 }, { label: "Dobó István", section: 1, depth: 0 }],
  }), []);
  const [settings, setSettings] = useState<ReaderSettings>(() => cleanSettings({ fontSize: 17, margin: 0.07, goal: 15 }));
  const [words, setWords] = useState(KEPT);
  const [panel, setPanel] = useState<PanelName | null>(null);
  const [chrome, setChrome] = useState(true);
  const [marks, setMarks] = useState<Mark[]>([]);
  const [place, setPlace] = useState<Place>({ ...START, fraction: 0 });
  const [count, setCount] = useState<Count | null>(null);
  const [scrub, setScrub] = useState<number | null>(null);
  const [dim, setDim] = useState(0);
  const [screen, setScreen] = useState<HTMLDivElement | null>(null);
  const screenRef = useRef<HTMLDivElement | null>(null);
  const touched = useRef(false);

  const { container, view, word, closeWord, paintWord, shiftPage, isOpen } = useBookView({
    book, settings, saved: words, start: START, compact: true,
    onPlace: setPlace, onCount: setCount, onTap: () => setChrome((c) => !c), onTurn: () => setChrome(false),
  });

  useEffect(() => pretendReading(11), []);
  useEffect(() => hush, []);
  // Show the idea once, unprompted, unless someone has already started reading.
  useEffect(() => {
    if (!isOpen) return;
    const t = setTimeout(() => {
      const box = container.current?.getBoundingClientRect();
      if (box && box.top >= 0 && box.top < innerHeight / 2 && !touched.current && view.current instanceof PagedView) view.current.peek("zarándokot");
    }, 1600);
    return () => clearTimeout(t);
  }, [isOpen, container, view]);

  const save = useCallback(async (e: LookupEntry) => {
    const { word: surface, context } = word!;
    setWords((all) => [{ id: `${e.word}-${e.pos}`, lemma: e.word, surface, pos: e.pos, ipa: e.ipa, senses: e.senses, context, language: "hu", bookId: "demo", book: null, createdAt: 0 }, ...all]);
  }, [word]);
  const unsave = useCallback(async (e: LookupEntry) => setWords((all) => all.filter((w) => !sameWord(e)(w))), []);
  const drop = async (w: DayWord) => setWords((all) => all.filter((x) => x.id !== w.id));

  const total = count?.total ?? 0;
  const before = (section: number) => count!.sections.slice(0, section).reduce((a, b) => a + b, 0);
  const page = count && place.page !== undefined ? before(place.section) + place.page : null;
  const value = scrub ?? page ?? place.fraction;
  const position = page !== null ? `${Math.round(value) + 1} of ${total}` : `${Math.round(value * 100)}%`;
  const left = (place.pages ?? 1) - (place.page ?? 0) - 1;
  const status = left > 0 ? `${left} ${left === 1 ? "page" : "pages"} left in chapter` : "Last page of chapter";
  const go = (to: Parameters<BookView["open"]>[0]) => { setPanel(null); return view.current?.open(to); };
  const seek = (v: number) => {
    const at = Math.round(v);
    let section = 0;
    while (count && section < count.sections.length - 1 && before(section + 1) <= at) section++;
    void go(count ? { section, within: (at - before(section) + 0.5) / count.sections[section] } : { fraction: v })?.then(() => setScrub(null));
  };

  const here = (m: Locator) => m.section === place.section && m.offset >= place.offset && m.offset < (place.end ?? place.offset + 1);
  const toggleMark = async () => {
    if (marks.some(here)) return setMarks((all) => all.filter((m) => !here(m)));
    const { section, offset, fraction } = place;
    const snippet = (await sectionText(book, section)).slice(offset, offset + 120).trim();
    setMarks((all) => [...all, { id: `${section}-${offset}`, section, offset, fraction, snippet }]);
  };
  const toggle = (p: PanelName) => ({ open: panel === p, onOpenChange: (o: boolean) => setPanel((now) => (o ? p : now === p ? null : now)) });
  const pick = (p: PanelName | "read") => {
    if (p === "read" && !panel) return setChrome(false);
    setPanel(p === "read" || p === panel ? null : p);
  };

  return (
    <figure className="[--phone:clamp(300px,min(86vw,calc((100svh-128px)*.485)),372px)]">
      <div className="phone mx-auto">
        <div
          ref={(el) => { screenRef.current = el; setScreen(el); }} data-theme={settings.theme} data-chrome={chrome || undefined}
          onPointerDownCapture={() => { touched.current = true; }} className="phone-screen"
        >
          <PhoneContext value={true}>
          <BarContext value={screenRef}>
            <div ref={container} className="absolute inset-0 transition-opacity duration-300" style={{ opacity: isOpen ? 1 : 0 }} />
            {isOpen && (
              <>
                <Glass edge="top" shown={chrome && !word} /><Glass edge="bottom" shown={chrome && !word} />
                <ReaderChrome
                  shown={(chrome || !!panel) && !word} status={status} position={position}
                  value={value} max={count ? Math.max(1, total - 1) : 1} step={count ? 1 : 0.001}
                  marked={marks.some(here)} words={words.length} canReturn={false}
                  onMark={() => void toggleMark()} onReturn={() => {}} onScrub={setScrub} onSeek={seek} panel={panel} onPick={pick}
                  onClose={() => { setPanel(null); setChrome(false); }}
                />
              </>
            )}
            {word && screen && (
              <WordCard
                key={word.id} open={word} docked inside={screen} onShift={shiftPage} language="hu" lookup={lookup}
                isSaved={(e) => words.some(sameWord(e))} onSave={save} onUnsave={unsave} onClass={paintWord} onClose={closeWord}
              />
            )}
            <ContentsSheet
              {...toggle("contents")} book={book} language="hu" position={page !== null ? `Page ${position}` : position} count={count}
              current={chapterAt(book, place.section)} marks={marks} onGo={(to) => void go(to)} onUnmark={(id) => setMarks((all) => all.filter((m) => m.id !== id))}
            />
            <WordsSheet {...toggle("words")} demo bookId="demo" words={words} onLearned={drop} onDelete={drop} onUndo={async (w) => setWords((all) => [w, ...all])} />
            <ThemesCard {...toggle("themes")} fixed value={settings} onChange={setSettings} dim={dim} onDim={setDim} onCustomise={() => setPanel("customise")} />
            <CustomiseSheet {...toggle("customise")} value={settings} onChange={setSettings} sample={async () => (await sectionText(book, place.section)).slice(0, 500)} language="hu" />
            <TimeCard {...toggle("time")} goal={settings.goal} onGoal={(goal) => setSettings((s) => ({ ...s, goal }))} sample={WEEK} />
            {dim > 0 && <div aria-hidden className="pointer-events-none absolute inset-0 z-[100] bg-black" style={{ opacity: dim }} />}
          </BarContext>
          </PhoneContext>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element -- a frame over live content, already the right size */}
        <img src="/iphone.webp" alt="" width={960} height={1978} fetchPriority="high" />
      </div>
      <figcaption className="mt-5 text-center text-[14px] leading-5">It&apos;s the real thing. Hold a word, drag a page, try the buttons.</figcaption>
    </figure>
  );
}
