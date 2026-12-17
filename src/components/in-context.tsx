import { wordClass } from "@/lib/word-class";

/** The sentence a word was found in, with the word highlighted. */
export function InContext({ text, word, pos }: { text: string; word: string; pos: string }) {
  const at = text.indexOf(word);
  if (at < 0) return <>{text}</>;
  return <>{text.slice(0, at)}<span className="marked text-ink" style={{ background: `var(--${wordClass(pos)})` }}>{word}</span>{text.slice(at + word.length)}</>;
}
