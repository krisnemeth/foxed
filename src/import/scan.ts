import type { Page, Worker } from "tesseract.js";
import type { Book } from "@/reader/epub";
import { buildEpub, esc, sniff, type Asset } from "./build-epub";
import { detectLanguage } from "./language";
import { BOOK_CSS, chapterHtml, reflow, type PdfPage } from "./pdf-text";
import { cleanCanvas, cutOut, findFigures, splitSheet, type Box } from "./scan-page";

export type Photo = () => Promise<{ image: CanvasImageSource; width: number; height: number; done?: () => void }>;

/** The photos a book is made of, if that's all it is. Null for a book with real text. */
export async function photosOf(book: Book): Promise<Photo[] | null> {
  const urls: string[] = [];
  let letters = 0;
  for (const s of book.sections) {
    if (s.weight > 400_000 && !urls.length) return null;
    const doc = new DOMParser().parseFromString((await s.load()).html, "text/html");
    letters += doc.body.textContent?.match(/\p{L}/gu)?.length ?? 0;
    if (letters > 20_000 && letters > urls.length * 200) return null;
    for (const el of Array.from(doc.querySelectorAll("img, image"))) urls.push(el.getAttribute("src") ?? el.getAttribute("href") ?? "");
  }
  if (urls.length < 5 || letters / urls.length > 80) return null;
  return urls.map((url) => async () => {
    const image = new Image();
    image.src = url;
    await image.decode();
    return { image, width: image.naturalWidth, height: image.naturalHeight };
  });
}

type Line = { box: Box; text: string; x0: number; x1: number; y: number; height: number; conf: number };
type Read = { lines: Line[]; figures: { y: number; name: string }[]; leading: number; height: number };

const median = (v: number[]) => [...v].sort((a, b) => a - b)[v.length >> 1] ?? 0;
const letters = (s: string) => s.match(/\p{L}/gu)?.length ?? 0;

/** tesseract.js starts in this layout mode: one block of text. */
const MODE = "6";

async function workers() {
  const { createWorker } = (await import("tesseract.js")).default;
  const touch = navigator.maxTouchPoints > 0;
  const n = Math.max(1, Math.min(touch ? 2 : 4, (navigator.hardwareConcurrency || 4) - 1));
  return Promise.all(Array.from({ length: n }, () => createWorker("hun", 1, {
    workerPath: "/ocr/worker.min.js", corePath: "/ocr/core.wasm.js", langPath: "/ocr", gzip: false, workerBlobURL: false,
  })));
}

/** Hungarian sets dialogue with spaced en dashes, and a lone ő is easily taken for a capital. */
const tidy = (s: string) => s.replace(/(^|\s)[-—–]+(?=\s|$)/g, "$1–")
  .replace(/([^\s.!?:…–"”“„»«()]\s)([ŐÓÖÚÜSÉ])(?=[\s,.!?;:]|$)/gu, (_m, before, one) => before + one.toLocaleLowerCase("hu"));

/** Dust and the shadow of the page edge, read as a letter beside the line. None of these is a Hungarian word. */
const SPECK = /^[I|!ilí\]\[{}\\/_*•·]$/u;
type Word = { text: string; confidence: number; bbox: Box };
function trim(words: Word[]) {
  const speck = (w?: Word) => !!w && (SPECK.test(w.text) || (/^\d$/.test(w.text) && w.confidence < 80));
  let a = 0, b = words.length;
  while (a < b && speck(words[a])) a++;
  while (b > a && speck(words[b - 1])) b--;
  return words.slice(a, b);
}

const within = (a: Box, b: Box) => {
  const w = Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0);
  return w > 0 && h > 0 ? (w * h) / Math.max(1, (a.x1 - a.x0) * (a.y1 - a.y0)) : 0;
};

function linesFrom(page: Page, k: number): Line[] {
  const lines: Line[] = [];
  for (const block of page.blocks ?? []) for (const p of block.paragraphs) for (const l of p.lines) {
    const words = trim(l.words);
    const text = words.map((w) => w.text).join(" ").replace(/\s+/g, " ").trim();
    if (!text) continue;
    const conf = words.reduce((n, w) => n + w.confidence * w.text.length, 0) / Math.max(1, words.reduce((n, w) => n + w.text.length, 0));
    // Marks read out of a drawing. The drawing itself is kept as a picture.
    if (!/[\p{L}\d]/u.test(text) ? conf < 70 || text.length < 2 : conf < 35 && letters(text) < 12) continue;
    const { y0, y1 } = l.bbox, x0 = words[0].bbox.x0, x1 = words[words.length - 1].bbox.x1;
    if ((y1 - y0) > (x1 - x0) * 3) continue;
    lines.push({ box: { x0: x0 / k, y0: y0 / k, x1: x1 / k, y1: y1 / k }, text: tidy(text), conf, x0: x0 / k, x1: x1 / k, y: (l.baseline.y0 + l.baseline.y1) / 2 / k, height: (l.rowAttributes?.rowHeight || y1 - y0) / k });
  }
  // Straighten: a tilted photo pushes the margin sideways line by line.
  const tilts = (page.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines))
    .filter((l) => l.bbox.x1 - l.bbox.x0 > 200 * k && l.baseline.x1 > l.baseline.x0)
    .map((l) => (l.baseline.y1 - l.baseline.y0) / (l.baseline.x1 - l.baseline.x0));
  const tilt = tilts.length > 3 ? median(tilts) : 0;
  if (Math.abs(tilt) < 0.08) for (const l of lines) { l.x0 += l.y * tilt; l.x1 += l.y * tilt; }
  return lines.sort((a, b) => a.y - b.y);
}

/** Lettering inside what looks like a drawing: a short title set close to an ornament. */
const isTitle = (l: Line) => l.conf >= 30 && letters(l.text) >= 5 && /^[\p{L}\d\s.,!?–-]+$/u.test(l.text) && isCaps(l.text);
const isCaps = (t: string) => /\p{Lu}{2}/u.test(t) && t === t.toLocaleUpperCase("hu");
const NUMBERED = /^\d{1,3}\.?\s*\p{Lu}+\.?$|^\p{Lu}+\s+\d{1,3}\.?$/u;

/** "14. FEJEZET" and the lines of capitals under it, as sizes the paragraph builder reads as one heading. */
function titleSizes(lines: Line[]) {
  const sizes = new Map<Line, number>();
  const from = lines.findIndex((l) => NUMBERED.test(l.text));
  if (from < 0 || from > 2) return sizes;
  sizes.set(lines[from], 13);
  for (let i = from + 1; i < Math.min(lines.length, from + 5) && isCaps(lines[i].text); i++) sizes.set(lines[i], 16);
  return sizes;
}

/** Puts every page on one scale, with its left margin at zero, however it lay on the scanner. */
function align(reads: Read[]): PdfPage[] {
  const leading = median(reads.filter((r) => r.lines.length > 8).map((r) => r.leading)) || 38;
  const unit = 10 / (leading / 1.55);
  const edges = reads.map((r) => {
    const right = r.lines.map((l) => l.x1).sort((a, b) => a - b), tol = leading * 0.2;
    const left = r.lines.map((l) => l.x0).sort((a, b) => a - b);
    return {
      left: left.find((x) => left.filter((o) => Math.abs(o - x) < tol).length >= Math.max(2, left.length * 0.2)) ?? left[0] ?? 0,
      right: right[Math.floor(right.length * 0.85)] ?? 0,
    };
  });
  const column = median(edges.filter((_, i) => reads[i].lines.length > 12).map((e) => e.right - e.left));
  // A page number is a lone number at the top or bottom that keeps step with the pages.
  const numberOf = (l?: Line) => Number(l?.text.match(/^\D{0,3}(\d{1,4})\D{0,3}$/)?.[1] ?? NaN);
  const steps = new Map<number, number>();
  reads.forEach((r, i) => { const n = numberOf(r.lines[r.lines.length - 1]); if (n) steps.set(n - i, (steps.get(n - i) ?? 0) + 1); });
  const common = [...steps].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 0;

  return reads.map((r, i) => {
    const e = edges[i];
    let left = e.left;
    // Nothing but indented dialogue: trust the right margin and the usual width instead.
    if (r.lines.length > 6 && column && e.right - e.left < column - leading * 0.3) left = Math.min(left, Math.max(left - leading, e.right - column));
    const usual = r.lines.length > 5 ? median(r.lines.map((l) => l.height)) : median(reads.flatMap((x) => x.lines.map((l) => l.height)));
    const lines = r.lines.filter((l, n) => {
      const value = numberOf(l), edge = n >= r.lines.length - 2 || n === 0;
      if (edge && value && Math.abs(value - i - common) <= 3) return false;
      // A single mark alone on a line is dust unless it was read without any doubt.
      return (l.text.match(/[\p{L}\d]/gu)?.length ?? 0) > 1 || (n < 2 && l.conf >= 90 && l.height >= usual * 0.9);
    });
    const titles = titleSizes(lines);
    return {
      width: column * unit, height: r.height * unit,
      scraps: lines.map((l) => ({
        text: l.text, x: (l.x0 - left) * unit, width: (l.x1 - l.x0) * unit, y: (r.height - l.y) * unit,
        // Running text is never a heading, whatever its measured height.
        size: titles.get(l) ?? (/^–\s|-$/.test(l.text) || Math.abs(l.height / usual - 1) < 0.25 ? 10 : Math.max(6, Math.round((l.height / usual) * 10))), italic: false, bold: false,
      })),
      figures: r.figures.map((f) => ({ y: (r.height - f.y) * unit, html: `<img${f.name.endsWith(".png") ? ' class="ink"' : ""} src="${f.name}" alt=""/>` })),
    };
  });
}

export async function scanToEpub(
  photos: Photo[], meta: { title: string; author: string; cover?: Blob | null }, onProgress: (share: number) => void,
): Promise<Uint8Array> {
  const lock = await navigator.wakeLock?.request("screen").catch(() => null);
  const team = await workers();
  const assets: Asset[] = [], reads: Read[][] = photos.map(() => []);
  let next = 0, finished = 0;
  const keep = async (cut: Awaited<ReturnType<typeof cutOut>>, name: string) => {
    if (!cut) return null;
    assets.push({ path: `${name}.${cut.ext}`, type: cut.type, data: cut.data });
    return `${name}.${cut.ext}`;
  };
  const work = async (worker: Worker) => {
    while (next < photos.length) {
      const n = next++;
      const photo = await photos[n]();
      const sheets = splitSheet(photo.image, photo.width, photo.height);
      photo.done?.();
      for (const [side, s] of sheets.entries()) {
        const all = { x0: 0, y0: 0, x1: s.width, y1: s.height }, id = `i${n}-${side}`;
        if (s.picture) {
          const name = await keep(await cutOut(s, all, false), id);
          reads[n].push({ lines: [], leading: 0, height: s.height, figures: name ? [{ y: 0, name }] : [] });
          continue;
        }
        const clean = cleanCanvas(s);
        const { data } = await worker.recognize(clean, {}, { text: false, blocks: true });
        const found = linesFrom(data, clean.width / s.width);
        // Doubtful lines don't hide a drawing; if one lies inside a drawing, it was read out of it.
        const drawings = findFigures(s, found.filter((l) => l.conf >= 72 && letters(l.text) > 2).map((l) => l.box))
          .filter((b) => !found.some((l) => l.conf >= 45 && letters(l.text) >= 6 && within(b, l.box) > 0.5))
          .filter((b) => !found.some((l) => isTitle(l) && within(b, l.box) > 0.5));
        let lines = found.filter((l) => l.conf >= 72 && letters(l.text) > 2 || isTitle(l) || !drawings.some((b) => within(l.box, b) > 0.4));
        const figures: Read["figures"] = [];
        // Nothing may go missing. Ink in the text area that no line covers is read again on its own,
        // and if it still can't be read, that piece of the photo is kept instead.
        const scraps: Box[] = [];
        findFigures(s, lines.map((l) => l.box), scraps);
        const tall = median(lines.map((l) => l.box.y1 - l.box.y0));
        const area = { x0: Math.min(...lines.map((l) => l.x0)), x1: Math.max(...lines.map((l) => l.x1)), y0: lines[0]?.y - tall * 2, y1: lines[lines.length - 1]?.y + tall * 2 };
        const read = new Set<Box>();
        const missed = lines.length < 4 ? [] : [...scraps, ...drawings.filter((d) => d.y1 - d.y0 < tall * 2.2)].filter((b) =>
          b.x0 >= area.x0 - tall && b.x1 <= area.x1 + tall && b.y0 >= area.y0 && b.y1 <= area.y1 &&
          b.y1 - b.y0 > tall * 0.6 && b.y1 - b.y0 < tall * 2.6 && b.x1 - b.x0 > tall * 0.9 &&
          !drawings.some((d) => d !== b && within(b, d) > 0.2) && !lines.some((l) => within(b, l.box) > 0.4));
        for (const [i, b] of missed.entries()) {
          let got: Line[] = [];
          // Enlarged, with white around it: a short word tight against the edge of a crop is hard to read.
          const k = clean.width / s.width, zoom = 2, rim = 40;
          for (const pad of [tall * 0.12, tall * 0.3, 0]) {
          if (got.length) break;
          const w = b.x1 - b.x0 + pad * 2, h = b.y1 - b.y0 + pad * 2;
          const crop = document.createElement("canvas");
          crop.width = Math.round(w * zoom) + rim * 2; crop.height = Math.round(h * zoom) + rim * 2;
          const ctx = crop.getContext("2d")!;
          ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, crop.width, crop.height);
          ctx.imageSmoothingQuality = "high";
          ctx.drawImage(clean, (b.x0 - pad) * k, (b.y0 - pad) * k, w * k, h * k, rim, rim, w * zoom, h * zoom);
          await worker.setParameters({ tessedit_pageseg_mode: "7" as never });
          const again = await worker.recognize(crop, {}, { text: false, blocks: true });
          await worker.setParameters({ tessedit_pageseg_mode: MODE as never });
          crop.width = 0;
          const ox = b.x0 - pad - rim / zoom, oy = b.y0 - pad - rim / zoom;
          got = linesFrom(again.data, zoom).filter((l) => l.conf >= (drawings.includes(b) ? 75 : 50) && letters(l.text) > 1).map((l) => ({
            ...l, x0: l.x0 + ox, x1: l.x1 + ox, y: l.y + oy, height: tall,
            box: { x0: l.box.x0 + ox, x1: l.box.x1 + ox, y0: l.box.y0 + oy, y1: l.box.y1 + oy },
          }));
          }
          if (got.length) { read.add(b); lines = [...lines, ...got].sort((x, y) => x.y - y.y); continue; }
          if (drawings.includes(b)) continue;
          const name = await keep(await cutOut(s, b, true), `${id}-m${i}`);
          if (name) figures.push({ y: b.y0, name });
        }
        for (const [i, b] of drawings.filter((d) => !read.has(d)).entries()) {
          const name = await keep(await cutOut(s, b, true), `${id}-${i}`);
          if (name) figures.push({ y: b.y0, name });
        }
        // If a page couldn't be read well, its photo follows the text so nothing is lost.
        const sure = lines.reduce((t, l) => t + l.conf, 0) / Math.max(1, lines.length);
        if (lines.length > 3 && sure < 65) {
          const name = await keep(await cutOut(s, all, false), id);
          if (name) figures.push({ y: s.height, name });
        }
        const gaps = lines.slice(1).map((l, i) => l.y - lines[i].y).filter((d) => d > 8);
        reads[n].push({ lines, figures, leading: median(gaps), height: s.height });
        clean.width = 0;
      }
      for (const s of sheets) s.canvas.width = 0;
      onProgress(++finished / photos.length);
    }
  };
  try {
    await Promise.all(team.map(work));
  } finally {
    void lock?.release();
    await Promise.all(team.map((w) => w.terminate()));
  }

  const pages = reads.flat();
  const text = pages.flatMap((p) => p.lines.map((l) => l.text)).join(" ");
  if (letters(text) < pages.length * 40) throw new Error("There isn't enough text in these pictures to read. It may be a comic or a picture book.");
  const chapters = reflow(align(pages), []);
  // Accents on large display capitals are the hardest to see. The title is already known.
  const bare = (t: string) => t.normalize("NFD").replace(/[^\p{L}]/gu, "").toLowerCase();
  for (const c of chapters) {
    for (const b of c.blocks) if (b.kind === "h" && bare(b.text) === bare(meta.title)) b.html = esc(meta.title);
    for (const t of c.toc) if (bare(t.label) === bare(meta.title)) t.label = meta.title;
  }
  const path = (i: number) => `s${String(i).padStart(4, "0")}.xhtml`;
  const raw = meta.cover && new Uint8Array(await meta.cover.arrayBuffer()), kind = raw && sniff(raw);
  return buildEpub({
    title: meta.title, author: meta.author, language: detectLanguage(text),
    chapters: chapters.map((c, i) => ({ path: path(i), body: `<body>${chapterHtml(c)}</body>`, styles: ["book.css"] })),
    toc: chapters.flatMap((c, i) => c.toc.map((t) => ({ label: t.label, href: path(i), depth: t.depth }))),
    assets: [{ path: "book.css", type: "text/css", data: new TextEncoder().encode(BOOK_CSS) }, ...assets],
    cover: raw && kind ? { path: `cover.${kind.ext}`, type: kind.type, data: raw } : undefined,
  });
}
