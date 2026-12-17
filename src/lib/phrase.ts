import type { LookupEntry, LookupResult } from "./dictionary";
import { straight } from "./straight";

/** The words of a selection; Bunsen-lampa is one. */
export const tokens = (text: string) => text.match(/\p{L}+(?:[-'’]\p{L}+)*/gu) ?? [];

/** No entry for the whole, so the best word for each part: "red + apple". Null if no part is known. */
export function glue(whole: string, parts: LookupResult[], pos = "words"): LookupEntry | null {
  if (!parts.some((p) => p.entries.length)) return null;
  const gloss = parts.map(({ word, entries: [e] }) =>
    (e ? straight((e.shown ?? e.senses.map((s) => s.gloss)).slice(0, e.id < 0 ? 1 : undefined)).split(",")[0] : word)).join(" + ");
  return { id: -2, word: whole, pos, ipa: null, senses: [{ gloss }] };
}
