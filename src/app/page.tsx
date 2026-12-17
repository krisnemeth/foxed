import { Figure } from "@/components/figure";
import Link from "next/link";
import { LandingDemo } from "@/components/landing-demo";
import { LandingThemes, SayIt } from "@/components/landing-bits";
import { Wordmark } from "@/components/wordmark";

const cta = "press inline-flex h-12 items-center rounded-lg bg-ink px-6 text-[16px] font-semibold text-page";

const SENTENCE: { hu: string; en?: string; cls?: "noun" | "verb" | "adj" | "other" }[] = [
  { hu: "Egy" }, { hu: "piros", en: "red", cls: "adj" }, { hu: "köpenyeges," },
  { hu: "szőke", en: "blond", cls: "adj" }, { hu: "dalia", en: "valiant knight", cls: "noun" },
  { hu: "lovagol", en: "to ride a horse", cls: "verb" }, { hu: "elöl.", en: "in front", cls: "other" },
];

const KEPT = [
  { hu: "zarándok", en: "pilgrim", cls: "noun" },
  { hu: "csillog", en: "to shine, glitter, sparkle", cls: "verb" },
  { hu: "bozontos", en: "shaggy, uncombed, bushy", cls: "adj" },
  { hu: "óvatosan", en: "cautiously, carefully", cls: "other" },
];

export default function Home() {
  return (
    <div className="overflow-x-clip">
      <header className="relative z-10 pt-safe">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center justify-between px-5 md:px-10">
          <Wordmark />
          <nav className="flex items-center gap-1">
            <Link href="/auth/sign-in" className="press inline-flex h-11 items-center rounded-lg px-4 text-[15px] font-medium">Sign in</Link>
          </nav>
        </div>
      </header>

      <main>
        <section className="relative">
          {/* The colour block runs off the right edge on wide screens, and under the page on phones. */}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[520px] bg-noun lg:-top-[calc(64px+env(safe-area-inset-top))] lg:bottom-0 lg:left-[54%] lg:h-auto" />
          <div className="relative mx-auto grid max-w-[1240px] gap-14 px-5 pt-10 pb-16 md:px-10 lg:min-h-[720px] lg:grid-cols-[1.08fr_1fr] lg:items-center lg:gap-10 lg:pt-12 lg:pb-20">
            <div className="max-w-[560px]">
              <h1 className="display text-[clamp(2.75rem,1.6rem+5vw,5.25rem)]">Read in Hungarian. Keep the words.</h1>
              <p className="mt-6 max-w-[44ch] text-[18px] leading-[1.55] text-pretty md:text-[19px]">
                Open an EPUB, MOBI or PDF. Hold a word you don&apos;t know and its English meaning appears beside it. Save it, and it&apos;s waiting in your list, with a voice to read it back.
              </p>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <Link href="/auth/sign-up" className={cta}>Start your library</Link>
              </div>
            </div>
            <div className="flex justify-center lg:justify-end lg:pr-6"><LandingDemo /></div>
          </div>
        </section>

        <section className="border-t-(length:--stroke) border-ink bg-page">
          <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-10 md:py-28">
            <p lang="hu" className="flex flex-wrap gap-x-[0.32em] gap-y-3 font-[family-name:var(--font-literata)] text-[clamp(1.75rem,1rem+3.6vw,3.75rem)] leading-[1.15] font-medium tracking-[-0.02em]">
              {SENTENCE.map((w) => (
                <span key={w.hu} className="inline-flex flex-col">
                  <span className={w.cls ? "marked pb-[0.1em]" : "pb-[0.1em]"} style={w.cls && { background: `var(--${w.cls})` }}>{w.hu}</span>
                  <span lang="en" className="mt-2 font-sans text-[14px] leading-5 font-normal tracking-normal text-soft md:text-[15px]">{w.en ?? " "}</span>
                </span>
              ))}
            </p>
            <div className="mt-12 grid gap-x-12 gap-y-6 md:grid-cols-[1fr_1.4fr] md:items-start">
              <h2 className="display text-[clamp(1.75rem,1.3rem+1.6vw,2.5rem)]">Four highlighters, four kinds of word</h2>
              <p className="max-w-[58ch] text-[17px] leading-[1.6] text-pretty">
                Nouns are blue, verbs orange, adjectives pink, and everything else yellow. They are the four highlighter colours on a Kindle Colorsoft. Hungarian endings are handled for you: hold <i lang="hu">süvegén</i> and you get <i lang="hu">süveg</i>, a tall fur hat, with a note that it&apos;s on his.
              </p>
            </div>
          </div>
        </section>

        <section className="bg-other text-ink">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 md:grid-cols-2 md:gap-16 md:px-10 md:py-28">
            <div>
              <h2 className="display text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)]">Hear them said back to you</h2>
              <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.6] text-pretty">
                Play one word, or let the whole list read itself aloud while you cook. The voice is the one built into your iPhone or iPad, so it works offline.
              </p>
              <Figure of="cards" play className="mt-8 max-w-[360px]" />
            </div>
            <ul className="self-start divide-y-(length:--stroke) divide-ink border-y-(length:--stroke) border-ink">
              {KEPT.map((w) => (
                <li key={w.hu} className="flex items-center gap-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p lang="hu" className="font-[family-name:var(--font-literata)] text-[24px] leading-8 font-semibold tracking-[-0.015em]">{w.hu}</p>
                    <p className="text-[15px] leading-5">{w.en}</p>
                  </div>
                  <SayIt text={w.hu} />
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-desk">
          <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-10 md:py-28">
            <div className="mb-10 grid gap-x-12 gap-y-4 md:grid-cols-[1fr_1.4fr] md:items-end">
              <h2 className="display text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)]">Eight kinds of paper</h2>
              <p className="max-w-[52ch] text-[17px] leading-[1.6] text-pretty">
                A Colorsoft screen can show 4,096 colours. Every shade in these themes is one of them. Pick a paper and this whole page changes with it.
              </p>
            </div>
            <LandingThemes />
          </div>
        </section>

        <section className="border-t-(length:--stroke) border-ink bg-page">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 md:grid-cols-2 md:gap-16 md:px-10 md:py-28">
            <div>
              <h2 className="display text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)]">At home on your Home Screen</h2>
              <Link href="/auth/sign-up" className={`${cta} mt-8`}>Start your library</Link>
            </div>
            <ol className="space-y-5 text-[17px] leading-[1.55]">
              {["Open this page in Safari on your iPhone or iPad.", "Tap Share, then Add to Home Screen.", "Open it from there. No address bar, no tabs, only the book."].map((s, i) => (
                <li key={s} className="grid grid-cols-[2.25rem_1fr] items-baseline">
                  <span className="display text-[22px] tabular-nums">{i + 1}</span>{s}
                </li>
              ))}
            </ol>
          </div>
        </section>
      </main>

      <footer className="border-t-(length:--stroke) border-ink bg-page pb-safe">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-5 py-8 text-[13px] leading-5 text-soft md:flex-row md:items-start md:justify-between md:px-10">
          <Wordmark />
          <p className="max-w-[68ch] md:text-right">
            Dictionary from <a className="underline underline-offset-2" href="https://en.wiktionary.org">Wiktionary</a> through <a className="underline underline-offset-2" href="https://kaikki.org">kaikki.org</a>, under <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. More Hungarian words from <a className="underline underline-offset-2" href="https://freedict.org">FreeDict</a>, by Attila Vonyó and Pol Bui, under the <a className="underline underline-offset-2" href="https://www.gnu.org/licenses/old-licenses/gpl-2.0.html">GPL 2</a>. The sample page is from <i lang="hu">Egri csillagok</i> by Géza Gárdonyi, 1901. Line figures by <a className="underline underline-offset-2" href="https://hairline.lucasmarkes.com">Hairline</a>. Swallow and sun from <a className="underline underline-offset-2" href="https://www.vecteezy.com">Vecteezy.com</a>.
          </p>
        </div>
      </footer>
    </div>
  );
}
