"use client";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import { SayButton } from "./say-button";
import { DEFAULT_THEME, THEMES } from "@/lib/themes";
import { Emblem } from "./wordmark";

const watch = (fn: () => void) => {
  const o = new MutationObserver(fn);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-pair"] });
  return () => o.disconnect();
};
export const useRootData = (key: "theme" | "pair", fallback: string) =>
  useSyncExternalStore(watch, () => document.documentElement.dataset[key] ?? fallback, () => fallback);

const mark = (c: string): CSSProperties => ({ background: `var(--${c})` });

/** One sheet of paper that takes on whichever theme is picked. The rest of the page stays as it is. */
export function LandingThemes() {
  const [id, setId] = useState(DEFAULT_THEME);
  return (
    <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr] lg:gap-8">
      <div data-theme={id} className="framed relative flex min-h-[340px] flex-col justify-between overflow-hidden rounded-4xl border-(length:--stroke) border-ink bg-page p-7 text-ink transition-colors duration-300 md:p-12">
        <p lang="hu" className="font-[family-name:var(--font-literata)] text-[clamp(1.35rem,1rem+1.5vw,2.1rem)] leading-[1.55]">
          Egy <span className="marked" style={mark("adj")}>piros</span> köpenyeges, <span className="marked" style={mark("adj")}>szőke</span> <span className="marked" style={mark("noun")}>dalia</span> <span className="marked" style={mark("verb")}>lovagol</span> <span className="marked" style={mark("other")}>elöl</span>. Darutoll a <span className="marked" style={mark("noun")}>süvegén</span>.
        </p>
        <p className="mt-8 flex items-center gap-3 text-[15px] text-soft"><Emblem className="size-11 text-ink" />{THEMES.find((t) => t.id === id)!.name}</p>
      </div>
      <div className="grid grid-cols-2 content-center gap-2.5 lg:grid-cols-1 xl:grid-cols-2" role="radiogroup" aria-label="Theme">
        {THEMES.map((t) => (
          <button
            key={t.id} type="button" role="radio" aria-checked={t.id === id} onClick={() => setId(t.id)} data-theme={t.id}
            className="press flex h-14 items-center justify-between gap-2 rounded-full border-(length:--stroke) border-line bg-page px-5 text-left text-[14px] leading-4 text-ink aria-checked:border-ink aria-checked:font-semibold aria-checked:outline-2 aria-checked:outline-offset-2 aria-checked:outline-[#222]"
          >
            {t.name}
            <span aria-hidden className="grid shrink-0 grid-cols-2 gap-[3px]">{[t.noun, t.verb, t.adj, t.other].map((c) => <i key={c} className="size-2 rounded-full" style={{ background: c }} />)}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function SayIt({ text, lang = "hu" }: { text: string; lang?: string }) {
  return (
    <SayButton text={text} lang={lang} className="size-12 border-(length:--stroke) border-ink bg-page text-ink" />
  );
}
