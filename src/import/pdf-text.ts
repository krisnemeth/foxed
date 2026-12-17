/**
 * Turns the loose, positioned scraps of text in a PDF back into paragraphs and chapters.
 * Pure functions, no pdf.js, so this can be run on its own.
 */
export type Scrap = { text: string; x: number; y: number; width: number; size: number; italic: boolean; bold: boolean };
export type PdfPage = { width: number; height: number; scraps: Scrap[]; figures?: { y: number; html: string }[] };
export type Mark = { title: string; page: number; y: number | null; depth: number };
export type Block = { kind: "p" | "h" | "break" | "fig"; html: string; text: string; page: number; y: number };
export type Chapter = { blocks: Block[]; toc: { label: string; depth: number; block: number }[] };

type Run = { text: string; italic: boolean; bold: boolean; sup: boolean };
type Line = { runs: Run[]; text: string; x: number; right: number; y: number; size: number; bold: boolean; page: number };

export const BOOK_CSS = `p{margin:0;text-indent:1.3em}p.f{text-indent:0}p.o,p.g{text-indent:0;text-align:center;margin:1em 0}
h2{font-size:1.35em;text-align:center;margin:1.6em 0 1.1em}h2+h2{margin-top:-.6em}sup{font-size:.7em;vertical-align:super;line-height:0}`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const mode = (values: Iterable<[number, number]>, fallback: number) => {
  const tally = new Map<number, number>();
  for (const [v, w] of values) tally.set(v, (tally.get(v) ?? 0) + w);
  return [...tally].sort((a, b) => b[1] - a[1])[0]?.[0] ?? fallback;
};
const half = (n: number) => Math.round(n * 2) / 2;

function linesOf(page: PdfPage, n: number): Line[] {
  const lines: Line[] = [];
  let cur: Line | null = null;
  for (const s of page.scraps) {
    if (!s.text) continue;
    const blank = !s.text.trim();
    if (cur) {
      const big = Math.max(cur.size, s.size), dy = s.y - cur.y, gap = s.x - cur.right;
      const same = Math.abs(dy) < big * 0.3, near = gap > -big * 0.6 && gap < big * 8;
      const raised = s.size < cur.size * 0.8 && dy > 0 && dy < cur.size * 0.7 && gap < big && gap > -big * 0.6;
      if ((same && near) || raised) {
        const last = cur.runs[cur.runs.length - 1];
        const space = gap > big * 0.16 && !/\s$/.test(last.text) && !/^\s/.test(s.text) && !raised ? " " : "";
        const sup = raised && !blank;
        if (last.italic === s.italic && last.bold === s.bold && last.sup === sup) last.text += space + s.text;
        else { last.text += space; cur.runs.push({ text: s.text, italic: s.italic, bold: s.bold, sup }); }
        cur.right = Math.max(cur.right, s.x + s.width);
        if (!blank && s.size > cur.size) { cur.size = s.size; cur.y = s.y; }
        continue;
      }
    }
    if (blank) continue;
    cur = { runs: [{ text: s.text, italic: s.italic, bold: s.bold, sup: false }], text: "", x: s.x, right: s.x + s.width, y: s.y, size: s.size, bold: false, page: n };
    lines.push(cur);
  }
  for (const l of lines) {
    l.text = l.runs.map((r) => r.text).join("").replace(/\s+/g, " ").trim();
    l.bold = l.runs.every((r) => r.bold || !r.text.trim());
  }
  return lines.filter((l) => l.text);
}

/** Page numbers and running titles: things that sit at the edge of page after page. */
function dropFurniture(pages: Line[][]) {
  const edges = pages.map((lines) => {
    const byY = [...lines].sort((a, b) => b.y - a.y);
    return new Set([...byY.slice(0, 2), ...byY.slice(-2)]);
  });
  const spot = (l: Line) => Math.round(l.y / 6);
  const count = new Map<string, number>(), add = (k: string) => count.set(k, (count.get(k) ?? 0) + 1);
  const numbers = (l: Line) => (l.text.match(/\d+/g) ?? []).map(Number).filter((n) => n < 5000);
  edges.forEach((set) => set.forEach((l) => {
    add(`t${spot(l)}|${l.text}`);
    if (l.text.length < 90) for (const n of new Set(numbers(l))) add(`n${spot(l)}|${n - l.page}|${l.text.replace(/\d+/g, "#").length < 4}`);
  }));
  const seen = (k: string) => count.get(k) ?? 0;
  const numberSpots = new Set([...count].filter(([k, c]) => k[0] === "n" && c >= 4).map(([k]) => k.slice(1).split("|")[0]));
  return pages.map((lines, p) => lines.filter((l) => {
    if (!edges[p].has(l)) return true;
    if (/\p{L}{3}/u.test(l.text) && seen(`t${spot(l)}|${l.text}`) >= 3) return false;
    if (l.text.length < 90 && numbers(l).some((n) => seen(`n${spot(l)}|${n - l.page}|${l.text.replace(/\d+/g, "#").length < 4}`) >= 4)) return false;
    return !(/^[ivxlc]+$/i.test(l.text) && numberSpots.has(String(spot(l))) && l.text === l.text.toLowerCase());
  }));
}

const ENDS = /[.!?…:;][)"'”»’]*$|[–—-]$/u;
const NUMERAL = /^(\d{1,3}|[IVXLC]{1,7})\.?$/;

export function reflow(pages: PdfPage[], marks: Mark[]): Chapter[] {
  const perPage = dropFurniture(pages.map(linesOf));
  const lines = perPage.flat();
  const body = mode(lines.map((l) => [half(l.size), l.text.length]), 11);
  // Line spacing is the tightest common gap. In a page of dialogue the gaps between
  // paragraphs can outnumber it, so the most common gap would be the wrong one.
  const gaps = new Map<number, number>();
  for (const ls of perPage) ls.slice(1).forEach((l, i) => {
    const d = half(ls[i].y - l.y);
    if (d > body * 0.8 && d < body * 2.6) gaps.set(d, (gaps.get(d) ?? 0) + 1);
  });
  const usual = Math.max(0, ...gaps.values()) * 0.2;
  const leading = Math.min(...[...gaps].filter(([, n]) => n >= usual).map(([d]) => d), body * 2.6);

  // Words seen whole, to tell a line-end hyphen that splits a word from one that belongs to it.
  const known = new Set<string>();
  for (const l of lines) for (const w of l.text.toLowerCase().match(/[\p{L}]+(?:-[\p{L}]+)*/gu) ?? []) known.add(w);

  // Margins, measured over all left-hand or right-hand pages: a page of short dialogue has
  // hardly a full line of its own to measure from.
  const main = perPage.map((ls) => ls.filter((l) => Math.abs(l.size - body) < 1));
  const measure = (ls: Line[]) => {
    const rights = ls.map((l) => l.right).sort((x, y) => x - y);
    // Indented first lines can outnumber the rest, so the margin is the leftmost common start.
    const starts = new Map<number, number>();
    for (const l of ls) starts.set(half(l.x), (starts.get(half(l.x)) ?? 0) + 1);
    const usual = Math.max(0, ...starts.values()) * 0.25;
    const left = Math.min(...[...starts].filter(([, n]) => n >= usual).map(([x]) => x), Infinity);
    return { left: Number.isFinite(left) ? left : 0, right: rights[Math.floor(rights.length * 0.9)] ?? 0 };
  };
  const sides = [0, 1].map((side) => measure(main.filter((_, i) => i % 2 === side).flat()));
  const frames = main.map((ls, i) => {
    const own = measure(ls), side = sides[i % 2], shift = own.left - side.left;
    return shift > -2 && shift < body * 5 ? side : own;
  });

  const centred = (l: Line) => {
    const f = frames[l.page];
    const a = l.x - f.left, b = f.right - l.right;
    return a > body * 2 && Math.abs(a - b) < Math.max(body * 2, (a + b) * 0.12);
  };
  const isHeading = (l: Line) => {
    if (l.text.length > 90 || !/[\p{L}\d]/u.test(l.text)) return false;
    if (l.size >= body * 1.15) return true;
    if (!centred(l)) return false;
    const caps = /\p{Lu}{3}/u.test(l.text) && l.text === l.text.toUpperCase();
    return l.bold || caps || NUMERAL.test(l.text);
  };

  const blocks: Block[] = [];
  let runs: Run[] = [], first: Line | null = null, prev: Line | null = null, heading = false;
  const flush = () => {
    if (!first) return;
    const merged: Run[] = [];
    for (const r of runs) {
      const last = merged[merged.length - 1];
      if (last && (!r.text.trim() || (last.italic === r.italic && last.bold === r.bold && last.sup === r.sup))) last.text += r.text;
      else merged.push({ ...r });
    }
    const text = merged.map((r) => r.text).join("").replace(/\s+/g, " ").trim();
    const html = merged.map((r) => {
      let t = esc(r.text.replace(/\s+/g, " "));
      if (r.sup) t = `<sup>${t}</sup>`;
      if (r.italic) t = `<i>${t}</i>`;
      return r.bold && !heading ? `<b>${t}</b>` : t;
    }).join("").trim();
    const ornament = !/[\p{L}\d]/u.test(text);
    if (text) blocks.push({ kind: ornament ? "break" : heading ? "h" : "p", html, text, page: first.page, y: first.y });
    runs = []; first = null;
  };

  // Pictures wait for the end of the paragraph they interrupt.
  const figures = pages.flatMap((p, page) => [...(p.figures ?? [])].sort((a, b) => b.y - a.y).map((f) => ({ ...f, page })));
  const place = (l?: Line) => {
    while (figures.length && (!l || figures[0].page < l.page || (figures[0].page === l.page && figures[0].y > l.y))) {
      const f = figures.shift()!;
      blocks.push({ kind: "fig", html: f.html, text: "", page: f.page, y: f.y });
    }
  };

  for (const l of lines) {
    const f = frames[l.page], h = isHeading(l);
    let fresh = !prev || h !== heading || /^\d+\.\s.*\s\d+$/.test(l.text);
    if (prev && !fresh) {
      const samePage = prev.page === l.page, drop = prev.y - l.y, pf = frames[prev.page];
      const newColumn = samePage && drop < 0;
      const indent = l.x - f.left, prevIndent = prev.x - pf.left;
      const gap = samePage && drop > leading * 1.28 * (h ? Math.max(1, l.size / body) : 1);
      const short = pf.right - prev.right;
      if (gap) fresh = true;
      else if (h) fresh = !samePage || Math.abs(prev.size - l.size) > 1;
      else if (samePage && !newColumn && indent > body * 0.7 && prevIndent < body * 0.7) fresh = true;
      else if (!samePage && indent > body * 0.7 && indent < body * 5 && ENDS.test(prev.text)) fresh = true;
      else if (indent > body * 0.7 && prevIndent > body * 0.7 && ENDS.test(prev.text)) fresh = true;
      else if (short > (pf.right - pf.left) * 0.4) fresh = true;
      else if (short > body * 2.5 && ENDS.test(prev.text) && (short > (pf.right - pf.left) * 0.12 || /^[–—-]\s/.test(l.text))) fresh = true;
      else if (!samePage && ENDS.test(prev.text) && /^[–—-]\s/.test(l.text)) fresh = true;
    }
    if (fresh) { flush(); place(l); first = l; heading = h; runs = l.runs.map((r) => ({ ...r })); }
    else {
      const last = runs[runs.length - 1];
      const tail = last.text.trimEnd();
      const stem = tail.match(/(\p{L}+)[-‐­]$/u)?.[1], head = l.text.match(/^\p{L}+/u)?.[0];
      if (stem && head) {
        const whole = (stem + head).toLowerCase(), kept = `${stem}-${head}`.toLowerCase();
        const split = /­$/.test(tail) || (/^\p{Ll}/u.test(head) && (known.has(whole) || !known.has(kept)));
        // Hungarian writes a long "ssz" out in full when a line ends inside it: "visz-sza" is "vissza".
        const pair = stem.slice(-2).toLowerCase();
        const long = /^(cs|dz|gy|ly|ny|sz|ty|zs)$/.test(pair) && head.toLowerCase().startsWith(pair) && !known.has(whole);
        last.text = split ? tail.slice(0, long ? -2 : -1) : tail;
      } else last.text = `${tail} `;
      const next = l.runs.map((r) => ({ ...r }));
      next[0].text = next[0].text.trimStart();
      runs.push(...next);
    }
    prev = l;
  }
  flush();
  place();
  return chaptersOf(blocks, marks);
}

const LONG = 60_000;

function chaptersOf(blocks: Block[], marks: Mark[]): Chapter[] {
  type Cut = { at: number; label: string; depth: number };
  let cuts: Cut[] = [];
  for (const m of marks) {
    const at = blocks.findIndex((b) => b.page > m.page || (b.page === m.page && (m.y === null || b.y <= m.y + 4)));
    if (at >= 0 && m.title.trim()) cuts.push({ at, label: m.title.replace(/\s+/g, " ").trim(), depth: m.depth });
  }
  if (cuts.length < 2) {
    cuts = [];
    // Headings that follow straight on from each other make one title.
    for (let i = 0; i < blocks.length; i++) {
      if (blocks[i].kind !== "h") continue;
      let end = i;
      while (blocks[end + 1]?.kind === "h" && end - i < 3 && !NUMERAL.test(blocks[end + 1].text)) end++;
      cuts.push({ at: i, label: blocks.slice(i, end + 1).map((b) => b.text).join(" ").slice(0, 120), depth: 0 });
      i = end;
    }
    // A title page or printed contents list isn't a run of chapters.
    if (blocks[blocks.length - 1]?.page > 12) cuts = cuts.filter((c) => blocks[c.at].page > 0);
    cuts = cuts.filter((c, i) => {
      const next = cuts[i + 1]?.at ?? blocks.length;
      return blocks.slice(c.at, next).some((b) => b.kind === "p") || NUMERAL.test(cuts[i + 1]?.label ?? "");
    });
  }
  cuts.sort((a, b) => a.at - b.at);

  const starts = new Set([0, ...cuts.map((c) => c.at)]);
  const chapters: Chapter[] = [];
  let size = 0;
  blocks.forEach((b, i) => {
    if (!chapters.length || starts.has(i) || (size > LONG && b.kind === "p")) { chapters.push({ blocks: [], toc: [] }); size = 0; }
    const c = chapters[chapters.length - 1];
    for (const cut of cuts) if (cut.at === i) c.toc.push({ label: cut.label, depth: cut.depth, block: c.blocks.length });
    c.blocks.push(b);
    size += b.text.length;
  });
  return chapters;
}

export function chapterHtml(c: Chapter): string {
  let after = true;
  return c.blocks.map((b) => {
    const flush = after;
    after = b.kind !== "p";
    if (b.kind === "h") return `<h2>${b.html}</h2>`;
    if (b.kind === "fig") return `<p class="g">${b.html}</p>`;
    if (b.kind === "break") return `<p class="o">${b.html}</p>`;
    return flush ? `<p class="f">${b.html}</p>` : `<p>${b.html}</p>`;
  }).join("\n");
}
