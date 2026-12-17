export type WordClass = "noun" | "verb" | "adj" | "other";

export const wordClass = (pos: string): WordClass =>
  pos === "noun" || pos === "name" ? "noun" : pos === "verb" ? "verb" : pos === "adj" || pos === "num" ? "adj" : "other";

const POS: Record<string, string> = {
  adj: "adjective", adv: "adverb", conj: "conjunction", det: "determiner", intj: "interjection",
  name: "proper noun", num: "numeral", postp: "postposition", prep: "preposition", pron: "pronoun", phrase: "expression", words: "word by word",
};
export const posName = (pos: string) => POS[pos] ?? pos;

export const CLASS_LABEL: Record<WordClass, string> = {
  noun: "Nouns", verb: "Verbs", adj: "Adjectives", other: "Everything else",
};
