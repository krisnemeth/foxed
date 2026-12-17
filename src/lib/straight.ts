/** The pieces of a definition between commas, without the explanations in brackets. */
const terms = (gloss: string) => {
  let g = gloss;
  for (let was = ""; was !== g;) { was = g; g = g.replace(/\s*[([][^()[\]]*[)\]]/g, ""); }
  return g.split(/[,;]/).map((t) => t.replace(/\s+/g, " ").replace(/[?…]+$/, "").trim())
    .filter((t) => t && !/^(?:e\.g\.|i\.e\.|etc|especially|usually|often)\b/i.test(t) && !/\b(?:synonym|form|ellipsis|misspelling) of\b/.test(t) && !/(^|\s)-\p{L}|-$/u.test(t));
};

/**
 * Just the translation: the two best words of the first meaning and the best of the second,
 * so that "nap" is still both day and sun. The whole entry is in the Words sheet.
 */
export function straight(glosses: string[]): string {
  const [first = [], second = []] = glosses.map(terms).filter((t) => t.length);
  const out = first.slice(0, 2);
  for (const t of second.slice(0, 1)) if (!out.some((o) => t.startsWith(o) || o.startsWith(t)) && [...out, t].join(", ").length <= 60) out.push(t);
  return out.join(", ") || glosses[0] || "";
}

/** As much of the translation as anyone would squeeze into a margin. */
export function jot(senses: { gloss: string }[]): string {
  const [first, ...rest] = straight(senses.map((s) => s.gloss)).split(", ");
  return rest.reduce((all, t) => (all.length + t.length <= 26 ? `${all}, ${t}` : all), first);
}
