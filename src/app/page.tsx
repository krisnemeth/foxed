import { Figure } from "@/components/figure";
import Link from "next/link";
import { LandingDemo } from "@/components/landing-demo";
import { LandingThemes, SayIt } from "@/components/landing-bits";
import { LandingSentence } from "@/components/landing-sentence";
import { LandingNav } from "@/components/landing-nav";
import { VoicePicker } from "@/components/voice-picker";
import { Emblem, Wordmark } from "@/components/wordmark";

const cta = "press inline-flex h-12 items-center rounded-full bg-ink px-6 text-[16px] font-semibold text-page";

const KEPT = [
  { hu: "zarándok", en: "pilgrim", cls: "noun" },
  { hu: "csillog", en: "to shine, glitter, sparkle", cls: "verb" },
  { hu: "bozontos", en: "shaggy, uncombed, bushy", cls: "adj" },
  { hu: "óvatosan", en: "cautiously, carefully", cls: "other" },
];

export default function Home() {
  return (
    <div data-landing className="overflow-x-clip">
      <div className="pt-[calc(env(safe-area-inset-top)+12px)]" />
      <LandingNav />

      <main>
        <section className="relative">
          {/* The colour block runs off the right edge on wide screens, and under the page on phones. */}
          <div aria-hidden className="absolute inset-x-0 bottom-0 h-[560px] bg-noun lg:-top-[calc(72px+env(safe-area-inset-top))] lg:bottom-0 lg:left-[54%] lg:h-auto" />
          <div className="relative mx-auto grid max-w-[1240px] gap-14 px-5 pt-12 pb-14 md:px-10 lg:grid-cols-[1.08fr_1fr] lg:items-center lg:gap-10 lg:pt-8 lg:pb-10">
            <div className="mx-auto max-w-[560px] text-center lg:mx-0 lg:text-left">
              <h1 className="display text-[clamp(2.75rem,1.6rem+5vw,5.25rem)]">Learn Hungarian by the book</h1>
              <p className="mx-auto mt-6 max-w-[44ch] lg:mx-0 text-[18px] leading-[1.55] text-balance md:text-[19px]">
                Bring a book you want to read. Hold any word to see what it means, save the ones worth keeping, and hear them read back to you.
              </p>
              <div className="mt-8 flex flex-wrap items-center justify-center lg:justify-start gap-x-6 gap-y-4">
                <Link href="/auth/sign-up" className={cta}>Start learning</Link>
              </div>
            </div>
            <div className="flex justify-center"><LandingDemo /></div>
          </div>
        </section>

        <section id="words" className="scroll-mt-12 border-t-(length:--stroke) border-ink bg-page">
          <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-10 md:py-24">
            <div className="mb-10 grid gap-x-12 gap-y-4 md:grid-cols-[1fr_1.1fr] md:items-end">
              <h2 className="display text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)]">The colour tells you what a word does</h2>
              <p className="max-w-[52ch] text-[17px] leading-[1.6] text-pretty">
                Hold a word to see what it means. Save it, and it stays highlighted in your book. Each kind of word has its own colour, so you start to see how a sentence is built.
              </p>
            </div>
            <LandingSentence />
            <p className="mt-10 max-w-[62ch] text-[17px] leading-[1.6] text-pretty">
              Hungarian packs a lot into its endings, and those are explained too. Hold <i lang="hu">süvegén</i> and you get <i lang="hu">süveg</i>, a tall fur hat, with a note that it&apos;s on his.
            </p>
          </div>
        </section>

        <section id="voices" className="scroll-mt-12 bg-other text-ink">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 md:grid-cols-2 md:gap-16 md:px-10 md:py-28">
            <div>
              <h2 className="display text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)]">Hear them said back to you</h2>
              <p className="mt-5 max-w-[46ch] text-[17px] leading-[1.6] text-pretty">
                Play one word, or let the whole list read itself aloud while you cook. Pick the voice you&apos;d rather listen to.
              </p>
              <div className="mt-6"><VoicePicker /></div>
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

        <section id="papers" className="scroll-mt-12 bg-desk">
          <div className="mx-auto max-w-[1240px] px-5 py-20 md:px-10 md:py-28">
            <div className="mb-10 grid gap-x-12 gap-y-4 md:grid-cols-[1fr_1.4fr] md:items-end">
              <h2 className="display text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)]">Eight kinds of paper</h2>
              <p className="max-w-[52ch] text-[17px] leading-[1.6] text-pretty">
                Every theme has its own paper, ink and highlighters. Pick one to see a page in it. Tattoo brings a swallow, Tarot a sun, and at night an owl keeps you company.
              </p>
            </div>
            <LandingThemes />
          </div>
        </section>

        <section id="install" className="scroll-mt-12 border-t-(length:--stroke) border-ink bg-page">
          <div className="mx-auto grid max-w-[1240px] gap-10 px-5 py-20 md:grid-cols-2 md:gap-16 md:px-10 md:py-28">
            <div>
              <h2 className="display text-[clamp(2.25rem,1.5rem+2.8vw,3.75rem)]">At home on your Home Screen</h2>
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

        <section className="border-t-(length:--stroke) border-ink bg-verb">
          <div className="mx-auto flex max-w-[1240px] flex-col items-center px-5 py-24 text-center md:px-10 md:py-32">
            <Emblem className="size-24 md:size-32" />
            <h2 className="display mt-7 text-[clamp(3.25rem,2rem+6vw,7rem)]">All that, free.</h2>
            <p className="mt-5 max-w-[40ch] text-[18px] leading-[1.55] text-pretty">No trial and no subscription. Bring a book, and keep the words.</p>
            <Link href="/auth/sign-up" className={`${cta} mt-9`}>Start learning</Link>
          </div>
        </section>
      </main>

      <footer className="border-t-(length:--stroke) border-ink bg-page pb-safe">
        <div className="mx-auto flex max-w-[1240px] flex-col gap-4 px-5 py-8 text-[13px] leading-5 text-soft md:flex-row md:items-start md:justify-between md:px-10">
          <Wordmark />
          <p className="max-w-[68ch] md:text-right">
            Dictionary from <a className="underline underline-offset-2" href="https://en.wiktionary.org">Wiktionary</a> through <a className="underline underline-offset-2" href="https://kaikki.org">kaikki.org</a>, under <a className="underline underline-offset-2" href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a>. More Hungarian words from <a className="underline underline-offset-2" href="https://freedict.org">FreeDict</a>, by Attila Vonyó and Pol Bui, under the <a className="underline underline-offset-2" href="https://www.gnu.org/licenses/old-licenses/gpl-2.0.html">GPL 2</a>. The sample page is from <i lang="hu">Egri csillagok</i> by Géza Gárdonyi, 1901. Voices by <a className="underline underline-offset-2" href="https://huggingface.co/Supertone/supertonic-3">Supertonic</a>, under <a className="underline underline-offset-2" href="https://huggingface.co/Supertone/supertonic-3/blob/main/LICENSE">OpenRAIL-M</a>. Fox and owl from <a className="underline underline-offset-2" href="https://www.svgrepo.com">SVG Repo</a>. Swallow, sun and chip from <a className="underline underline-offset-2" href="https://www.vecteezy.com">Vecteezy.com</a>. Line figures by <a className="underline underline-offset-2" href="https://hairline.lucasmarkes.com">Hairline</a>.
          </p>
        </div>
      </footer>
    </div>
  );
}
