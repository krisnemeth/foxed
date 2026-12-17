"use client";
import { Check, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRootData } from "@/components/landing-bits";
import { DEFAULT_PAIR, PAIRS, type Pair } from "@/lib/pairs";
import { applyTheme, DEFAULT_THEME, THEMES, themeVars } from "@/lib/themes";
import { Wordmark } from "./wordmark";

const pick = (p: Pair) => {
  document.documentElement.dataset.pair = p.id;
  try { localStorage.setItem("marginalia-pair", p.id); } catch {}
};
const vars = (p: Pair) => ({
  "--display": p.display, "--text": p.text, "--display-weight": p.weight,
  "--display-tracking": p.tracking, "--display-leading": p.leading,
}) as React.CSSProperties;

/** Where the defaults get chosen. Picks apply to the whole site in this browser. */
export function Lab() {
  const pair = useRootData("pair", DEFAULT_PAIR), theme = useRootData("theme", DEFAULT_THEME);
  const chosen = PAIRS.find((p) => p.id === pair) ?? PAIRS[0], paper = THEMES.find((t) => t.id === theme) ?? THEMES[0];

  return (
    <div className="pb-32">
      <header className="pt-safe">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 md:px-10">
          <Wordmark />
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-5 md:px-10">
        <h1 className="display mt-8 text-[clamp(2.25rem,1.5rem+2.8vw,3.5rem)]">Pick a paper and a voice</h1>

        <div className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Default theme">
          {THEMES.map((t) => (
            <button key={t.id} type="button" role="radio" aria-checked={t.id === theme} onClick={() => applyTheme(t.id)}
              className="press rounded-lg border-(length:--stroke) p-3 text-left text-[13px] leading-4"
              style={{ background: t.page, color: t.ink, borderColor: t.id === theme ? "var(--ink)" : t.line }}>
              <span className="mb-6 flex gap-1">{[t.noun, t.verb, t.adj, t.other].map((c) => <i key={c} className="size-3 rounded-[3px]" style={{ background: c }} />)}</span>
              {t.name}
            </button>
          ))}
        </div>

        <div className="mt-12 grid gap-4 lg:grid-cols-2" role="radiogroup" aria-label="Default fonts">
          {PAIRS.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={p.id === pair} onClick={() => pick(p)} style={vars(p)}
              className="relative overflow-hidden rounded-xl border-(length:--stroke) border-line bg-page p-6 text-left font-sans transition-colors aria-checked:border-ink md:p-8">
              <span className="display block pr-8 text-[clamp(2.25rem,1.4rem+2.6vw,3.5rem)]">Read in Hungarian. Keep the words.</span>
              <span className="mt-4 block max-w-[46ch] text-[17px] leading-[1.55]">Open an EPUB, MOBI or PDF. Hold a word you don&apos;t know and its English meaning appears beside it.</span>
              <span lang="hu" className="mt-5 block text-[17px]">
                <span className="display mr-3 text-[26px]">Őszi tükörfúró</span>árvíztűrő, gyűjtő, különös
              </span>
              <span className="mt-6 block border-t border-line pt-4 text-[14px] leading-5 text-soft"><b className="font-semibold text-ink">{p.name}.</b> {p.note}</span>
              {p.id === pair && <Check className="absolute top-6 right-6 size-6" strokeWidth={2.25} aria-hidden />}
            </button>
          ))}
        </div>

        <h2 className="display mt-20 text-[32px]">{paper.name}, in detail</h2>
        <div className="mt-6 grid grid-cols-3 overflow-hidden rounded-xl border-(length:--stroke) border-ink sm:grid-cols-9">
          {Object.entries(themeVars(paper)).map(([k, v]) => (
            <div key={k} className="flex h-28 flex-col justify-end p-3 text-[12px] leading-4" style={{ background: v, color: k === "--ink" || k === "--soft" ? paper.page : paper.ink }}>
              <b className="font-semibold">{k.slice(2)}</b>{v}
            </div>
          ))}
        </div>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t-(length:--stroke) border-ink bg-page pb-safe">
        <div className="mx-auto flex max-w-[1240px] items-center gap-3 px-5 py-3 md:px-10">
          <p className="min-w-0 flex-1 truncate text-[14px]"><b className="font-semibold">{paper.name}</b> with <b className="font-semibold">{chosen.name}</b></p>
          <button type="button" aria-label="Back to the defaults" onClick={() => { applyTheme(DEFAULT_THEME); pick(PAIRS.find((p) => p.id === DEFAULT_PAIR)!); }}
            className="press grid size-11 place-items-center rounded-lg"><RotateCcw className="size-5" strokeWidth={1.75} /></button>
          <Link href="/" className="press inline-flex h-11 items-center rounded-lg bg-ink px-5 text-[15px] font-semibold text-page">See it live</Link>
        </div>
      </div>
    </div>
  );
}
