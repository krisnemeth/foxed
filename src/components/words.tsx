"use client";
import { Figure } from "@/components/figure";
import { Check, Play, RotateCcw, Square, Trash2, Volume2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Switch } from "@/components/ui/switch";
import type { Sense } from "@/db/schema";
import { api } from "@/lib/api";
import { hush, prepare, speak, useVoice, wake } from "@/lib/speech";
import { CLASS_LABEL, posName, wordClass, type WordClass } from "@/lib/word-class";
import { InContext } from "./in-context";
import { VoicePicker } from "./voice-picker";

type Word = {
  id: string; surface: string; lemma: string; pos: string; ipa: string | null; senses: Sense[];
  context: string; learned: boolean; language: string; book: string | null;
};

/** What to say in English: the first meaning, without its explanation in brackets. */
const brief = (w: Word) => (w.senses[0]?.gloss ?? "").replace(/\([^)]*\)/g, "").split(/[;:]/)[0].trim();

export function Words({ initial }: { initial: Word[] }) {
  const [words, setWords] = useState(initial);
  const [learned, setLearned] = useState(false);
  const [filter, setFilter] = useState<WordClass | null>(null);
  const [english, setEnglish] = useState(true);
  const [playing, setPlaying] = useState<string | null>(null);
  const run = useRef(0);
  const items = useRef(new Map<string, HTMLLIElement>());

  const voice = useVoice();
  useEffect(() => { wake(); const r = run; return () => { r.current++; hush(); }; }, []);

  const tab = words.filter((w) => w.learned === learned);
  const shown = tab.filter((w) => !filter || wordClass(w.pos) === filter);

  const stop = () => { run.current++; hush(); setPlaying(null); };
  const play = async (list: Word[], withEnglish: boolean) => {
    const me = ++run.current;
    try {
      for (const [i, w] of list.entries()) {
        if (me !== run.current) return;
        // The next one is fetched while this one is said.
        const after = list[i + 1];
        if (after) { void prepare(after.lemma, after.language); if (withEnglish && brief(after)) void prepare(brief(after), "en"); }
        if (withEnglish && brief(w)) void prepare(brief(w), "en");
        setPlaying(w.id);
        if (list.length > 1) items.current.get(w.id)?.scrollIntoView({ block: "center", behavior: "smooth" });
        await speak(w.lemma, w.language);
        if (withEnglish && brief(w) && me === run.current) {
          await new Promise((r) => setTimeout(r, 350));
          if (me === run.current) await speak(brief(w), "en", 1);
        }
        if (list.length > 1) await new Promise((r) => setTimeout(r, 700));
      }
    } catch (e) { toast.error((e as Error).message); }
    if (me === run.current) setPlaying(null);
  };

  // Each word is fetched as it scrolls into view, so its button plays at once.
  const ids = shown.map((w) => w.id).join();
  useEffect(() => {
    const o = new IntersectionObserver((all) => all.forEach((e) => {
      if (!e.isIntersecting) return;
      o.unobserve(e.target);
      const w = shown.find((x) => x.id === (e.target as HTMLElement).dataset.id);
      if (w) void prepare(w.lemma, w.language);
    }), { rootMargin: "300px" });
    items.current.forEach((li) => o.observe(li));
    return () => o.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the list as shown, by its words, not by each render's new array
  }, [ids, voice]);

  const mark = async (w: Word) => {
    const set = (v: boolean) => setWords((all) => all.map((x) => (x.id === w.id ? { ...x, learned: v } : x)));
    set(!w.learned);
    try { await api(`/api/words/${w.id}`, { method: "PATCH", json: { learned: !w.learned } }); }
    catch (e) { set(w.learned); toast.error((e as Error).message); }
  };
  const remove = async (w: Word) => {
    const before = words;
    setWords((all) => all.filter((x) => x.id !== w.id));
    try { await api(`/api/words/${w.id}`, { method: "DELETE" }); }
    catch (e) { setWords(before); toast.error((e as Error).message); }
  };

  const reading = playing !== null;
  const iconButton = "press grid size-11 place-items-center rounded-full";

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4">
        <h1 className="display text-[36px] md:text-[44px]">Words</h1>
        {words.length > 0 && (
          <div className="flex rounded-full border-(length:--stroke) border-ink rim-1" role="tablist" aria-label="Which words">
            {[false, true].map((v) => (
              <button key={String(v)} type="button" role="tab" aria-selected={learned === v} onClick={() => { stop(); setLearned(v); setFilter(null); }}
                className="h-10 rounded-full px-4 text-[14px] aria-selected:bg-ink aria-selected:font-semibold aria-selected:text-page">
                {v ? "Learned" : "Learning"} <span className="tabular-nums opacity-70">{words.filter((w) => w.learned === v).length}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {!words.length && (
        <div className="mt-8 rounded-2xl border-(length:--stroke) border-ink bg-noun px-6 py-14 md:px-14 md:py-20">
          <Figure of="cards" className="-mt-6 mb-6 max-w-[300px]" />
          <h2 className="display max-w-[16ch] text-[clamp(2rem,1.4rem+2.6vw,3.25rem)]">No words saved yet</h2>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.55]">While you read, hold any word to see what it means, then tap Save. It will be here with the sentence you found it in.</p>
        </div>
      )}

      {tab.length > 0 && (
        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Filter by kind of word">
          {(["noun", "verb", "adj", "other"] as const).map((c) => {
            const n = tab.filter((w) => wordClass(w.pos) === c).length;
            return n > 0 && (
              <button key={c} type="button" aria-pressed={filter === c} onClick={() => { stop(); setFilter(filter === c ? null : c); }}
                className="press h-11 rounded-full border-(length:--stroke) px-3.5 text-[14px] text-ink aria-pressed:font-semibold"
                style={{ background: `var(--${c})`, borderColor: filter === c ? "var(--ink)" : "transparent" }}>
                {CLASS_LABEL[c]} <span className="tabular-nums">{n}</span>
              </button>
            );
          })}
        </div>
      )}

      {shown.length > 0 && (
        <div className="sticky top-[calc(env(safe-area-inset-top)+8px)] z-20 mt-5 flex items-center justify-between gap-4 rounded-full border-(length:--stroke) border-ink bg-page rim-1.5 pr-4!">
          <button type="button" onClick={() => (reading ? stop() : play(shown, english))} className="press inline-flex h-11 items-center gap-2.5 rounded-full bg-ink pr-5 pl-4 text-[15px] font-semibold text-page">
            {reading ? <Square className="size-4 fill-current" /> : <Play className="size-4 fill-current" />}{reading ? "Stop" : "Read aloud"}
          </button>
          <label className="flex items-center gap-3 text-[14px]">With English<Switch checked={english} onCheckedChange={setEnglish} /></label>
        </div>
      )}

      {shown.length > 0 && <div className="mt-3 flex items-center justify-between gap-4 pl-1 text-[14px]">Voice<VoicePicker onPick={stop} /></div>}

      {words.length > 0 && !tab.length && (
        <p className="mt-10 max-w-[46ch] text-[17px] leading-[1.55]">{learned ? "Nothing here yet. Tick a word when you know it, and it moves here and loses its highlight in your books." : "You've learned every word you saved. Time for another chapter."}</p>
      )}

      <ul className="mt-5 divide-y divide-line border-y border-line">
        {shown.map((w) => (
          <li key={w.id} data-id={w.id} ref={(el) => { if (el) items.current.set(w.id, el); else items.current.delete(w.id); }}
            className={`grid grid-cols-[1fr_auto] gap-x-3 py-4 transition-colors md:grid-cols-[minmax(200px,1fr)_2fr_auto] md:gap-x-8 ${playing === w.id ? "bg-page" : ""}`}>
            <div className="min-w-0">
              <p lang={w.language} className="font-[family-name:var(--font-literata)] text-[24px] leading-8 font-semibold tracking-[-0.015em] break-words">
                <span className="marked" style={{ background: `var(--${wordClass(w.pos)})` }}>{w.lemma}</span>
              </p>
              <p className="mt-1 text-[13px] leading-5 text-soft"><span className="tag">{posName(w.pos)}</span>{w.ipa && <span className="ml-2">{w.ipa}</span>}</p>
            </div>
            <div className="col-span-2 row-start-2 mt-2 min-w-0 md:col-span-1 md:col-start-2 md:row-start-1 md:mt-1">
              <p className="text-[16px] leading-[23px]">{w.senses.slice(0, 3).map((s) => s.gloss).join("; ")}</p>
              {w.context && (
                <p lang={w.language} className="mt-2 line-clamp-3 font-[family-name:var(--font-literata)] text-[15px] leading-[23px] text-soft">
                  <InContext text={w.context} word={w.surface} pos={w.pos} />
                </p>
              )}
            </div>
            <div className="col-start-2 row-start-1 -mt-1 flex md:col-start-3">
              <button type="button" aria-label={`Hear ${w.lemma}`} onClick={() => { stop(); void play([w], false); }} className={iconButton}><Volume2 className="size-5" strokeWidth={1.75} /></button>
              <button type="button" aria-label={w.learned ? `Move ${w.lemma} back to learning` : `Mark ${w.lemma} as learned`} onClick={() => mark(w)} className={iconButton}>
                {w.learned ? <RotateCcw className="size-5" strokeWidth={1.75} /> : <Check className="size-5" strokeWidth={1.75} />}
              </button>
              <button type="button" aria-label={`Remove ${w.lemma}`} onClick={() => remove(w)} className={`${iconButton} text-soft`}><Trash2 className="size-[18px]" strokeWidth={1.75} /></button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
