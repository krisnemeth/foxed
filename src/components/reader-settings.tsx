"use client";
import { ArrowLeftRight, Check, ChevronLeft, ChevronRight, MoonStar, RectangleHorizontal, Settings2, Sun, SunDim, SunMedium, UnfoldVertical, WholeWord } from "lucide-react";
import { useEffect, useId, useState, type ReactNode } from "react";
import { RoundButton, Sheet } from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { speak } from "@/lib/speech";
import { VoicePicker } from "@/components/voice-picker";
import { availableFonts, fontById, READER_FONTS } from "@/lib/reader-fonts";
import { DEFAULT_SETTINGS, LIMITS, NOTES, TURNS, withTheme, type ReaderSettings, type Turn } from "@/lib/settings";
import { themeById, THEMES } from "@/lib/themes";

type Open = { open: boolean; onOpenChange: (open: boolean) => void };
type Props = { value: ReaderSettings; onChange: (next: ReaderSettings) => void };

function TurnIcon({ id }: { id: Turn }) {
  const page = { fill: "none", stroke: "currentColor", strokeWidth: 1.5, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 32 32" className="size-8" aria-hidden>
      {id === "curl" && <><path {...page} d="M8 5h16v13l-8 9H8z" /><path {...page} fill="var(--other)" d="M24 18c-4-1-7 0-8.5 1.5C14 21 15 25 16 27z" /></>}
      {id === "slide" && <><rect {...page} x="3" y="6" width="14" height="20" rx="1" /><rect {...page} fill="var(--noun)" x="17" y="6" width="12" height="20" rx="1" /></>}
      {id === "fade" && <><rect {...page} x="5" y="5" width="15" height="20" rx="1" strokeDasharray="2 2.4" /><rect {...page} fill="var(--adj)" x="11" y="8" width="15" height="20" rx="1" /></>}
      {id === "scroll" && <><path {...page} d="M8 3v26M24 3v26" /><path {...page} d="M12 9h8M12 13h8M16 18v8m-3-3 3 3 3-3" /></>}
      {id === "none" && <rect {...page} x="8" y="5" width="16" height="22" rx="1" />}
    </svg>
  );
}

export function ThemeGrid({ value, onPick, children }: { value: string; onPick: (id: string) => void; children?: ReactNode }) {
  return (
    <div className="grid grid-cols-2 gap-2 [&>:last-child:nth-child(odd)]:col-span-2" role="radiogroup" aria-label="Theme">
      {THEMES.map((t) => (
        <button
          key={t.id} type="button" role="radio" aria-checked={t.id === value} onClick={() => onPick(t.id)} data-theme={t.id}
          className="round press relative h-[68px] rounded-full border-(length:--stroke) border-line bg-page px-[18px] py-1.5 text-left text-ink aria-checked:border-ink aria-checked:outline-(length:--stroke) aria-checked:outline-ink"
        >
          <span className="block font-[family-name:var(--font-literata)] text-[21px] leading-7 font-medium">Aa</span>
          <span className="block truncate text-[12px] leading-4">{t.name}</span>
          <span className="absolute top-[17px] right-5 flex gap-[3px]" aria-hidden>
            {[t.noun, t.verb, t.adj, t.other].map((c) => <i key={c} className="size-2 rounded-[2px]" style={{ background: c }} />)}
          </span>
        </button>
      ))}
      {children}
    </div>
  );
}

/** The card for quick changes. The page stays in view above it. */
export function ThemesCard({ open, onOpenChange, value: s, onChange, dim, onDim, onCustomise, book, fixed }: Open & Props & {
  /** two pages are open: no scrolling, and room in the margins to write */
  book?: boolean;
  /** no scrolling here, and no writing in the margins either */
  fixed?: boolean;
  dim: number; onDim: (v: number) => void; onCustomise: () => void;
}) {
  const [turns, setTurns] = useState(false);
  const [min, max] = LIMITS.fontSize;
  const size = (by: number) => onChange({ ...s, fontSize: Math.max(min, Math.min(max, s.fontSize + by)) });
  const pill = "flex h-12 overflow-hidden rounded-full border-(length:--stroke) border-ink";
  const half = "grid flex-1 place-items-center active:bg-other disabled:opacity-35 aria-expanded:bg-other";
  const dark = themeById(s.theme).dark;
  return (
    <Sheet open={open} onOpenChange={(o) => { onOpenChange(o); if (!o) setTurns(false); }} title="Themes & Settings" kind="card">
      <div className="rim-4 pt-1">
        <div className="grid grid-cols-[3fr_2fr] gap-2.5">
          <div className={`${pill} divide-x-(length:--stroke) divide-ink`}>
            <button type="button" aria-label="Smaller text" disabled={s.fontSize <= min} onClick={() => size(-1)} className={`${half} text-[15px] font-semibold`}>A</button>
            <button type="button" aria-label="Larger text" disabled={s.fontSize >= max} onClick={() => size(1)} className={`${half} text-[23px] font-semibold`}>A</button>
          </div>
          <div className={pill}>
            <button type="button" aria-label="Page turn" aria-expanded={turns} onClick={() => setTurns(!turns)} className={half}><TurnIcon id={s.turn} /></button>
            <button type="button" aria-label={dark ? "Switch to light" : "Switch to dark"} onClick={() => onChange(withTheme(s, s.altTheme))} className={half}>
              {dark ? <Sun className="size-[22px]" strokeWidth={1.75} /> : <MoonStar className="size-[22px]" strokeWidth={1.75} />}
            </button>
          </div>
        </div>

        {turns && (
          <div className={`mt-3 grid gap-1 ${book || fixed ? "grid-cols-4" : "grid-cols-5"}`} role="radiogroup" aria-label="Page turn">
            {TURNS.filter((t) => !(book || fixed) || t.id !== "scroll").map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={s.turn === t.id} onClick={() => onChange({ ...s, turn: t.id })}
                className="press flex flex-col items-center gap-0.5 rounded-full border-(length:--stroke) border-transparent py-1.5 text-[12px] leading-4 text-soft aria-checked:border-ink aria-checked:font-semibold aria-checked:text-ink">
                <TurnIcon id={t.id} />{t.name}
              </button>
            ))}
          </div>
        )}

        <div className="my-1.5 flex items-center gap-3">
          <SunDim className="size-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
          <Slider aria-label="Brightness" min={0.2} max={1} step={0.01} value={1 - dim} onValueChange={(v) => onDim(1 - v)} />
          <SunMedium className="size-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
        </div>

        <div className="mb-3 flex items-center gap-3">
          <span className="flex-1 text-[15px]">Voice</span>
          {/* Said at once, so the choice can be made by ear. Signed-out visitors can only hear the demo's own words. */}
          <VoicePicker onPick={() => void speak(fixed ? "zarándok" : "Jó olvasást!", "hu").catch(() => {})} />
        </div>

        {book && (
          <div className="mb-3 flex items-center gap-3">
            <span className="flex-1 text-[15px]">Margin notes</span>
            <div className="flex rounded-full border-(length:--stroke) border-ink rim-1" role="radiogroup" aria-label="Margin notes">
              {NOTES.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={s.notes === n} onClick={() => onChange({ ...s, notes: n })}
                  className="h-9 rounded-full px-4 text-[14px] capitalize aria-checked:bg-ink aria-checked:text-page"
                  style={n === "off" ? undefined : { font: `18px/1 var(--font-${n}), cursive` }}>{n}</button>
              ))}
            </div>
          </div>
        )}

        <ThemeGrid value={s.theme} onPick={(id) => onChange(withTheme(s, id))}>
        <button type="button" onClick={onCustomise} className="press flex h-[68px] items-center justify-center gap-2 rounded-full border-(length:--stroke) border-ink text-[16px] font-semibold">
          <Settings2 className="size-5" strokeWidth={1.75} />Customise
        </button>
        </ThemeGrid>
      </div>
    </Sheet>
  );
}

const Group = ({ title, children }: { title: string; children: ReactNode }) => (
  <section className="px-4 pt-6">
    <h3 className="mb-2 px-1 text-[17px] font-semibold tracking-[-0.01em]">{title}</h3>
    <div className="divide-y divide-line rounded-2xl border-(length:--stroke) border-ink px-4">{children}</div>
  </section>
);

const SLIDERS = [
  { key: "lineHeight", label: "Line spacing", Icon: UnfoldVertical },
  { key: "letterSpacing", label: "Character spacing", Icon: ArrowLeftRight },
  { key: "wordSpacing", label: "Word spacing", Icon: WholeWord },
  { key: "margin", label: "Margins", Icon: RectangleHorizontal },
] as const;
const shown = (key: (typeof SLIDERS)[number]["key"], v: number) => {
  if (key === "lineHeight") return v.toFixed(2);
  if (key === "margin" || Math.abs(v) < 0.001) return `${Math.round(v * 100)}%`;
  return `${v < 0 ? "−" : ""}${Number(Math.abs(v * 100).toFixed(1))}%`;
};

/** Works on a copy: the tick keeps it, the cross or a swipe leaves everything as it was. */
export function CustomiseSheet({ open, onOpenChange, value, onChange, sample, language }: Open & Props & { sample: () => Promise<string>; language: string }) {
  const [s, setDraft] = useState(value);
  const [picking, setPicking] = useState(false);
  const [was, setWas] = useState(open);
  if (open !== was) { setWas(open); if (open) { setDraft(value); setPicking(false); } }
  const [fonts] = useState(() => (typeof document === "undefined" ? READER_FONTS : availableFonts()));
  const [text, setText] = useState("");
  const uid = useId();
  const set = <K extends keyof ReaderSettings>(k: K, v: ReaderSettings[K]) => setDraft({ ...s, [k]: v });
  useEffect(() => {
    let live = true;
    if (open) void sample().then((t) => { if (live) setText(t); });
    return () => { live = false; };
  }, [open, sample]);

  const toggle = (k: "bold" | "justify" | "hyphenate" | "showSaved", label: string) => (
    <label className="flex min-h-[52px] items-center justify-between gap-4 text-[16px]">
      {label}<Switch checked={s[k]} onCheckedChange={(v) => set(k, v)} />
    </label>
  );
  const font = fontById(s.font);
  return (
    <Sheet
      open={open} onOpenChange={onOpenChange} title={picking ? "Font" : "Customise Theme"}
      leading={picking ? <RoundButton aria-label="Back" onClick={() => setPicking(false)}><ChevronLeft className="size-6" strokeWidth={1.75} /></RoundButton> : undefined}
      trailing={<RoundButton aria-label="Keep changes" onClick={() => { onChange(s); onOpenChange(false); }} className="bg-ink text-page"><Check className="size-5" strokeWidth={2.25} /></RoundButton>}
      pinned={
        <div aria-hidden className="h-[176px] shrink-0 overflow-hidden border-b-(length:--stroke) border-ink [&>p]:[mask-image:linear-gradient(#000_55%,transparent_98%)]" style={{ paddingInline: `${Math.max(4, s.margin * 100)}%` }}>
          <p lang={language} className="h-full overflow-hidden pt-1" style={{
            fontFamily: font.stack || "Georgia, serif", fontSize: s.fontSize, lineHeight: s.lineHeight, fontWeight: s.bold ? 600 : 400,
            letterSpacing: `${s.letterSpacing}em`, wordSpacing: `${s.wordSpacing}em`, textAlign: s.justify ? "justify" : "start",
            hyphens: s.hyphenate ? "auto" : "manual", WebkitHyphens: s.hyphenate ? "auto" : "manual",
          }}>{text}</p>
        </div>
      }
    >
      {picking ? (
        <div role="radiogroup" aria-label="Font" className="divide-y divide-line px-2">
          {fonts.map((f) => (
            <button key={f.id} type="button" role="radio" aria-checked={s.font === f.id} onClick={() => set("font", f.id)}
              className="flex min-h-[54px] w-full items-center justify-between px-4 text-left text-[19px] active:bg-other" style={{ fontFamily: f.stack || "Georgia, serif" }}>
              {f.name}{s.font === f.id && <Check className="size-5" strokeWidth={2.25} aria-hidden />}
            </button>
          ))}
        </div>
      ) : (
        <>
          <Group title="Text">
            <button type="button" onClick={() => setPicking(true)} className="flex min-h-[52px] w-full items-center text-left text-[16px]">
              <span className="flex-1">Font</span>
              <span className="text-soft" style={{ fontFamily: font.stack || "Georgia, serif" }}>{font.name}</span>
              <ChevronRight className="-mr-1 ml-1 size-5 text-soft" strokeWidth={1.75} />
            </button>
            {toggle("bold", "Bold text")}
          </Group>
          <Group title="Layout">
            {SLIDERS.map(({ key, label, Icon }) => (
              <div key={key} className="pt-2.5 pb-1">
                <p id={uid + key} className="text-[14px] text-soft">{label}</p>
                <div className="flex items-center gap-4">
                  <Icon className="size-[22px] shrink-0" strokeWidth={1.75} aria-hidden />
                  <Slider aria-labelledby={uid + key} min={LIMITS[key][0]} max={LIMITS[key][1]} step={LIMITS[key][2]} value={s[key]} onValueChange={(v) => set(key, v)} />
                  <span className="w-12 shrink-0 text-right text-[16px] text-soft tabular-nums">{shown(key, s[key])}</span>
                </div>
              </div>
            ))}
            <div className="hidden min-h-[60px] items-center justify-between gap-4 text-[16px] md:flex">
              Columns
              <div className="flex rounded-full border-(length:--stroke) border-ink rim-1" role="radiogroup" aria-label="Columns">
                {(["auto", "one", "two"] as const).map((c) => (
                  <button key={c} type="button" role="radio" aria-checked={s.columns === c} onClick={() => set("columns", c)}
                    className="h-9 rounded-full px-4 text-[14px] capitalize aria-checked:bg-ink aria-checked:text-page">{c}</button>
                ))}
              </div>
            </div>
            {toggle("justify", "Justify text")}
            {toggle("hyphenate", "Hyphenate")}
            {toggle("showSaved", "Highlight saved words")}
          </Group>
          <div className="px-4 pt-6">
            <button type="button" onClick={() => setDraft({ ...DEFAULT_SETTINGS, theme: s.theme, altTheme: s.altTheme, turn: s.turn, notes: s.notes, goal: s.goal })}
              className="round press h-12 w-full rounded-full border-(length:--stroke) border-ink text-[16px] text-(--danger)">Reset Theme</button>
          </div>
        </>
      )}
    </Sheet>
  );
}
