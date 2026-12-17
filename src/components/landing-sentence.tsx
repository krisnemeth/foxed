"use client";
import { RotateCcw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type Kind = "noun" | "verb" | "adj" | "other";
const WORDS: { hu: string; en: string; kind: Kind; end?: string }[] = [
  { hu: "Egy", en: "a", kind: "other" },
  { hu: "piros", en: "red", kind: "adj" },
  { hu: "köpenyeges", en: "cloaked", kind: "adj", end: "," },
  { hu: "szőke", en: "blond", kind: "adj" },
  { hu: "dalia", en: "hero", kind: "noun" },
  { hu: "lovagol", en: "rides a horse", kind: "verb" },
  { hu: "elöl", en: "in front", kind: "other", end: "." },
];
const KINDS: { kind: Kind; name: string; what: string }[] = [
  { kind: "noun", name: "Nouns", what: "people, places, things" },
  { kind: "verb", name: "Verbs", what: "what they do" },
  { kind: "adj", name: "Adjectives", what: "what they are like" },
  { kind: "other", name: "Everything else", what: "how, where, when" },
];
const BEAT = 1100;

/** Marks one sentence word by word, each meaning appearing under its word, while the key below shows which kind it is. */
export function LandingSentence() {
  const box = useRef<HTMLDivElement>(null);
  // Complete until it has been seen, so it can be read without scripts and with motion turned off.
  const [done, setDone] = useState(WORDS.length + 1);
  const [playing, setPlaying] = useState(false);
  const over = done > WORDS.length;

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const o = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting) return setDone(0);
      o.disconnect();
      setDone(0);
      setPlaying(true);
    }, { threshold: 0.6 });
    o.observe(box.current!);
    return () => o.disconnect();
  }, []);
  useEffect(() => {
    if (!playing || over) return;
    const t = setTimeout(() => setDone((n) => n + 1), done ? BEAT : 500);
    return () => clearTimeout(t);
  }, [playing, done, over]);

  const now = playing && !over ? WORDS[done - 1]?.kind : undefined;
  return (
    <>
      <div ref={box}>
        <p lang="hu" className="flex flex-wrap gap-x-[0.3em] gap-y-4 font-[family-name:var(--font-literata)] text-[clamp(1.75rem,1rem+3.6vw,3.75rem)] leading-[1.15] font-medium tracking-[-0.02em]">
          {WORDS.map((w, i) => (
            <span key={w.hu} className="inline-flex flex-col">
              <span className="pb-[0.1em]">
                <span className="stroke-in marked pb-[0.1em]" data-on={i < done || undefined} style={{ backgroundImage: `linear-gradient(var(--${w.kind}), var(--${w.kind}))` }}>{w.hu}</span>{w.end}
              </span>
              <span lang="en" className={`mt-2 font-sans text-[15px] md:mt-3.5 leading-5 font-medium tracking-normal transition-[opacity,translate] delay-200 duration-300 md:text-[17px] md:leading-6 ${i < done ? "" : "-translate-y-1 opacity-0 delay-0!"}`}>{w.en}</span>
            </span>
          ))}
        </p>
        <div className="mt-5 flex min-h-11 flex-wrap items-center justify-between gap-x-6 gap-y-3">
          <p className={`text-[17px] leading-6 transition-opacity duration-500 md:text-[19px] ${over ? "" : "opacity-0"}`}>A blond hero in a red cloak rides in front.</p>
          <button type="button" onClick={() => { setDone(0); setPlaying(true); }} disabled={!over} className="press inline-flex h-11 items-center gap-2 rounded-full border-(length:--stroke) border-ink px-5 text-[15px] font-medium transition-opacity disabled:opacity-0">
            <RotateCcw aria-hidden className="size-4" strokeWidth={2} />Play again
          </button>
        </div>
      </div>
      <ul className="mt-6 grid grid-cols-2 gap-x-4 gap-y-6 border-t-(length:--stroke) border-ink pt-6 lg:grid-cols-4">
        {KINDS.map((k) => (
          <li key={k.kind} className={`transition-opacity duration-300 ${now && now !== k.kind ? "opacity-35" : ""}`}>
            <span className="marked text-[18px] leading-7 font-semibold md:text-[20px]" style={{ background: `var(--${k.kind})` }}>{k.name}</span>
            <span className="mt-1.5 block text-[15px] leading-5">{k.what}</span>
          </li>
        ))}
      </ul>
    </>
  );
}
