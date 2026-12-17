import type { PDFDocumentProxy, PDFPageProxy } from "pdfjs-dist";
import { buildEpub, type Asset } from "./build-epub";
import { detectLanguage } from "./language";
import type { Photo } from "./scan";
import { BOOK_CSS, chapterHtml, reflow, type Mark, type PdfPage, type Scrap } from "./pdf-text";

async function readPage(page: PDFPageProxy): Promise<PdfPage> {
  // Building the drawing list is what loads the fonts, and their names say which are italic.
  await page.getOperatorList();
  const { items } = await page.getTextContent();
  const styles = new Map<string, { italic: boolean; bold: boolean }>();
  const style = (id: string) => {
    if (!styles.has(id)) {
      let name = "";
      try { name = page.commonObjs.get(id)?.name ?? ""; } catch {}
      styles.set(id, { italic: /ital|obliq/i.test(name), bold: /bold|black|heavy|demi/i.test(name) });
    }
    return styles.get(id)!;
  };
  const view = page.getViewport({ scale: 1 });
  const scraps: Scrap[] = [];
  for (const i of items) {
    if (!("str" in i)) continue;
    const [a, b, , d, x, y] = i.transform as number[];
    if (Math.abs(b) > Math.abs(a) * 0.1) continue; // sideways text is never the story
    scraps.push({ text: i.str.normalize("NFC"), x, y, width: i.width, size: Math.abs(d) || Math.abs(a), ...style(i.fontName) });
  }
  return { width: view.width, height: view.height, scraps };
}

async function readOutline(doc: PDFDocumentProxy): Promise<Mark[]> {
  const marks: Mark[] = [];
  type Node = Awaited<ReturnType<PDFDocumentProxy["getOutline"]>>[number];
  const walk = async (nodes: Node[], depth: number) => {
    for (const n of nodes) {
      try {
        const dest = typeof n.dest === "string" ? await doc.getDestination(n.dest) : n.dest;
        if (dest) {
          const page = typeof dest[0] === "number" ? dest[0] : await doc.getPageIndex(dest[0]);
          const y = dest[1]?.name === "XYZ" ? dest[3] : dest[1]?.name === "FitH" ? dest[2] : null;
          marks.push({ title: n.title, page, y: typeof y === "number" && y > 0 ? y : null, depth });
        }
      } catch {}
      if (n.items?.length) await walk(n.items, depth + 1);
    }
  };
  await walk((await doc.getOutline().catch(() => null)) ?? [], 0);
  return marks;
}

/** The first page, if it looks like a cover. A white page of text makes a poorer one than we can draw. */
async function readCover(page: PDFPageProxy): Promise<Asset | undefined> {
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: 900 / base.width });
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(viewport.width);
  canvas.height = Math.min(2400, Math.round(viewport.height));
  const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
  await page.render({ canvas, canvasContext: ctx, viewport, background: "#fff" }).promise;
  const { data } = ctx.getImageData(0, 0, canvas.width, canvas.height);
  let inked = 0, n = 0;
  for (let i = 0; i < data.length; i += 4 * 37, n++) if (Math.min(data[i], data[i + 1], data[i + 2]) < 236) inked++;
  if (inked / n < 0.14) return;
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.88));
  return blob ? { path: "cover.jpg", type: "image/jpeg", data: new Uint8Array(await blob.arrayBuffer()) } : undefined;
}

/** No text in the file, only pictures of pages: read them the way a scanned book is read. */
async function readScan(
  doc: PDFDocumentProxy, meta: { title: string; author: string }, cover: Asset | undefined, onProgress: (share: number) => void,
) {
  const { scanToEpub } = await import("./scan");
  const photos: Photo[] = Array.from({ length: doc.numPages }, (_, i) => async () => {
    const page = await doc.getPage(i + 1), base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: (base.width > base.height * 1.12 ? 2400 : 1300) / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport, background: "#fff" }).promise;
    page.cleanup();
    return { image: canvas, width: canvas.width, height: canvas.height, done: () => { canvas.width = 0; } };
  });
  return scanToEpub(photos, { ...meta, cover: cover && new Blob([cover.data as BlobPart], { type: cover.type }) }, onProgress);
}

const JUNK = /^(untitled|névtelen|document\d*|microsoft word.*|.*\.(docx?|indd|qxd|pdf|rtf|tex|pmd|odt|html?))$/i;

export async function pdfToEpub(
  bytes: Uint8Array, fallback: { title: string; author: string }, onProgress: (share: number) => void,
): Promise<Uint8Array> {
  const pdfjs = await import("pdfjs-dist/legacy/build/pdf.mjs");
  pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
  const task = pdfjs.getDocument({
    data: bytes, verbosity: 0,
    cMapUrl: "/pdfjs/cmaps/", standardFontDataUrl: "/pdfjs/standard_fonts/", wasmUrl: "/pdfjs/wasm/", iccUrl: "/pdfjs/iccs/",
  });
  try {
    let doc: PDFDocumentProxy;
    try { doc = await task.promise; } catch (e) {
      throw new Error((e as Error).name === "PasswordException"
        ? "This PDF is locked with a password. Remove the password and add it again."
        : "This file isn't a readable PDF.");
    }
    const info = ((await doc.getMetadata().catch(() => null))?.info ?? {}) as { Title?: string; Author?: string };
    const title = info.Title?.trim() ?? "";
    const named = { title: title && !JUNK.test(title) ? title : fallback.title, author: info.Author?.trim() || fallback.author };
    const cover = await doc.getPage(1).then(readCover).catch(() => undefined);
    const pages: PdfPage[] = [];
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n);
      pages.push(await readPage(page));
      page.cleanup();
      if (n === 12 && !pages.some((p) => p.scraps.some((x) => /\p{L}{3}/u.test(x.text)))) return await readScan(doc, named, cover, onProgress);
      onProgress(n / doc.numPages);
    }
    const text = pages.map((p) => p.scraps.map((s) => s.text).join(" ")).join(" ");
    if ((text.match(/\p{L}/gu)?.length ?? 0) < Math.max(40, pages.length * 25))
      return await readScan(doc, named, cover, onProgress);

    const chapters = reflow(pages, await readOutline(doc));
    const path = (i: number) => `s${String(i).padStart(4, "0")}.xhtml`;
    return buildEpub({
      ...named,
      language: detectLanguage(text),
      chapters: chapters.map((c, i) => ({ path: path(i), body: `<body>${chapterHtml(c)}</body>`, styles: ["book.css"] })),
      toc: chapters.flatMap((c, i) => c.toc.map((t) => ({ label: t.label, href: path(i), depth: t.depth }))),
      assets: [{ path: "book.css", type: "text/css", data: new TextEncoder().encode(BOOK_CSS) }],
      cover,
    });
  } finally {
    await task.destroy();
  }
}
