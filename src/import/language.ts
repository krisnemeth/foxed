/** Everyday words that give a language away. Used when a file doesn't say what it's written in. */
const COMMON: Record<string, string> = {
  hu: "a az és hogy nem egy is volt meg ez csak mint már de ha még azt akkor vagy ki",
  en: "the and of to a in that was it he his with for had you not is at her on",
  de: "der die und das nicht ist sie er ich es ein zu den mit war auf sich dem von",
  fr: "le la de et les des un une que il elle dans pour pas était est qui ne se du",
  es: "el la de que y en los se un las por con no una su para es al lo había",
  it: "il di che e la un non per una era si le con gli del sono ma come lo mi",
};

/** `fallback` is kept for languages that aren't in the list above. */
export function detectLanguage(text: string, fallback?: string): string {
  const words = text.toLowerCase().match(/\p{L}+/gu)?.slice(0, 20_000) ?? [];
  let best = "hu", top = 0;
  for (const [language, list] of Object.entries(COMMON)) {
    const set = new Set(list.split(" "));
    const score = words.reduce((n, w) => n + (set.has(w) ? 1 : 0), 0);
    if (score > top) { top = score; best = language; }
  }
  // A page in a known language is at least a tenth everyday words.
  return fallback && (!COMMON[fallback] || top < words.length * 0.1) && !(COMMON[fallback] === undefined && top > words.length * 0.2) ? fallback : best;
}
