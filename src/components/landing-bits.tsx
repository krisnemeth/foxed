"use client";
import { useSyncExternalStore } from "react";
import { SayButton } from "./say-button";
import { applyTheme, DEFAULT_THEME, THEMES, themeVars } from "@/lib/themes";

const watch = (fn: () => void) => {
  const o = new MutationObserver(fn);
  o.observe(document.documentElement, { attributes: true, attributeFilter: ["data-theme", "data-pair"] });
  return () => o.disconnect();
};
export const useRootData = (key: "theme" | "pair", fallback: string) =>
  useSyncExternalStore(watch, () => document.documentElement.dataset[key] ?? fallback, () => fallback);

export function LandingThemes() {
  const current = useRootData("theme", DEFAULT_THEME);
  return (
    <div className="grid grid-cols-2 gap-3 md:grid-cols-4" role="radiogroup" aria-label="Theme">
      {THEMES.map((t) => (
        <button
          key={t.id} type="button" role="radio" aria-checked={t.id === current} onClick={() => applyTheme(t.id)}
          className="press flex min-h-[148px] flex-col justify-between rounded-lg border-(length:--stroke) p-4 text-left md:min-h-[190px] md:p-5"
          style={{ ...themeVars(t), background: t.page, color: t.ink, borderColor: t.id === current ? "var(--ink)" : t.line }}
        >
          <span lang="hu" className="font-[family-name:var(--font-literata)] text-[17px] leading-[1.6] md:text-[21px]">
            A <span className="marked" style={{ background: t.noun }}>nap</span> <span className="marked" style={{ background: t.adj }}>tüzesen</span> <span className="marked" style={{ background: t.verb }}>sütött</span>.
          </span>
          <span className="flex items-center justify-between text-[14px]">
            {t.name}
            <span aria-hidden className={`size-2.5 rounded-full ${t.id === current ? "" : "opacity-0"}`} style={{ background: t.ink }} />
          </span>
        </button>
      ))}
    </div>
  );
}

export function SayIt({ text, lang = "hu" }: { text: string; lang?: string }) {
  return (
    <SayButton text={text} lang={lang} className="size-12 border-(length:--stroke) border-ink bg-page text-ink" />
  );
}
