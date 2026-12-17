import { unzlibSync } from "fflate";
import { MOBI, type MobiBook } from "@/vendor/foliate/mobi";
import { buildEpub, sniff, type Asset } from "./build-epub";
import { detectLanguage } from "./language";

const XHTML = "application/xhtml+xml";
const bytesOf = (b: ArrayBuffer | Uint8Array) => (b instanceof Uint8Array ? b : new Uint8Array(b));
const utf8 = (b: Uint8Array) => new TextDecoder().decode(b);
const KINDLE = /kindle:(flow|embed):(\w+)(?:\?mime=(\w+\/[-+.\w]+))?/;

/** MOBI, AZW and AZW3 in, EPUB out. */
export async function mobiToEpub(file: File, fallback: { title: string; author: string }): Promise<Uint8Array> {
  let book: MobiBook;
  try {
    book = await new MOBI({ unzlib: unzlibSync }).open(file);
  } catch (e) {
    throw new Error((e as Error).message === "encrypted"
      ? "This book is copy-protected (DRM), so it can't be opened here."
      : "This file isn't a readable MOBI book.");
  }

  const assets = new Map<string, Asset | null>();
  const resource = async (id: number) => {
    const key = `r${id}`;
    if (!assets.has(key)) {
      const data = await book.mobi.loadResource(id - 1).then(bytesOf).catch(() => null);
      const kind = data && sniff(data);
      assets.set(key, kind ? { path: `${key}.${kind.ext}`, type: kind.type, data: data! } : null);
    }
    return assets.get(key)?.path ?? null;
  };
  const flowText = async (id: number) => {
    const data = await book.loadFlow?.(id);
    return data ? utf8(data) : "";
  };
  /** Swaps kindle: addresses in a stylesheet or SVG for real file names. */
  const rewrite = async (text: string): Promise<string> => {
    let out = "", at = 0;
    for (const m of text.matchAll(new RegExp(KINDLE, "g"))) {
      const id = parseInt(m[2], 32);
      const path = m[1] === "embed" ? await resource(id) : m[3] === "text/css" ? await stylesheet(id) : null;
      out += text.slice(at, m.index) + (path ?? "missing");
      at = m.index + m[0].length;
    }
    return out + text.slice(at);
  };
  const stylesheet = async (id: number) => {
    const key = `f${id}`;
    if (!assets.has(key)) {
      const asset: Asset = { path: `${key}.css`, type: "text/css", data: new Uint8Array() };
      assets.set(key, asset);
      asset.data = new TextEncoder().encode(await rewrite(await flowText(id)));
    }
    return assets.get(key)!.path;
  };

  const docs: (Document | null)[] = [];
  for (const s of book.sections) {
    if (!s.loadText) { docs.push(null); continue; }
    const text = await s.loadText();
    let doc = new DOMParser().parseFromString(text, XHTML);
    if (doc.querySelector("parsererror") || !doc.querySelector("body")) doc = new DOMParser().parseFromString(text, "text/html");
    docs.push(doc);
  }
  const name = (i: number) => `s${String(i).padStart(4, "0")}.xhtml`;

  let marks = 0;
  const locate = async (href: string) => {
    const hit = await Promise.resolve(book.resolveHref(href)).catch(() => undefined);
    const doc = hit && docs[hit.index];
    if (!hit || !doc) return null;
    let el: Element | null = null;
    try { el = hit.anchor(doc); } catch {}
    if (el && !el.id) el.id = `lp${marks++}`;
    return el ? `${name(hit.index)}#${el.id}` : name(hit.index);
  };

  const toc: { label: string; href: string; depth: number }[] = [];
  const walk = async (list: NonNullable<MobiBook["toc"]>, depth: number) => {
    for (const t of list) {
      const href = await locate(t.href);
      const label = t.label?.replace(/\s+/g, " ").trim();
      if (href && label) toc.push({ label, href, depth });
      if (t.subitems) await walk(t.subitems, depth + 1);
    }
  };
  await walk(book.toc ?? [], 0);

  const styles: string[][] = [];
  for (const doc of docs) {
    const sheets: string[] = [];
    styles.push(sheets);
    if (!doc) continue;
    for (const link of Array.from(doc.querySelectorAll("link[href]"))) {
      const m = link.getAttribute("href")!.match(KINDLE);
      if (m?.[1] === "flow") sheets.push(await stylesheet(parseInt(m[2], 32)));
    }
    for (const a of Array.from(doc.querySelectorAll("a[filepos], a[href^='kindle:pos']"))) {
      const pos = a.getAttribute("filepos");
      const href = await locate(pos ? `filepos:${pos}` : a.getAttribute("href")!);
      if (href) a.setAttribute("href", href); else a.removeAttribute("href");
      a.removeAttribute("filepos");
    }
    for (const img of Array.from(doc.querySelectorAll("img, image"))) {
      const rec = img.getAttribute("recindex");
      const attr = img.hasAttribute("src") || img.localName === "img" ? "src" : img.hasAttribute("href") ? "href" : "xlink:href";
      const m = img.getAttribute(attr)?.match(KINDLE);
      if (m?.[1] === "flow") {
        const svg = new DOMParser().parseFromString(await rewrite(await flowText(parseInt(m[2], 32))), "image/svg+xml").documentElement;
        if (svg.localName === "svg") { img.replaceWith(doc.importNode(svg, true)); continue; }
      }
      const path = rec ? await resource(Number(rec)) : m?.[1] === "embed" ? await resource(parseInt(m[2], 32)) : null;
      if (path) img.setAttribute(attr, path); else img.remove();
    }
    // Old MOBI files say how far to indent and space paragraphs in attributes.
    for (const p of Array.from(doc.querySelectorAll("p[width], p[height], div[width], div[height]"))) {
      const w = p.getAttribute("width"), h = p.getAttribute("height");
      const size = (v: string | null) => (v && /^-?[\d.]+(em|pt|px|%)?$/.test(v) ? (/[a-z%]$/.test(v) ? v : `${v}px`) : null);
      const css = [size(w) && `text-indent:${size(w)}`, size(h) && `margin:${size(h)} 0 0`].filter(Boolean).join(";");
      if (css) p.setAttribute("style", `${css};${p.getAttribute("style") ?? ""}`);
      p.removeAttribute("width"); p.removeAttribute("height");
    }
  }

  const serializer = new XMLSerializer();
  const chapters = docs.flatMap((doc, i) => {
    const body = doc?.body ?? doc?.querySelector("body");
    if (!body || (!body.textContent?.trim() && !body.querySelector("img, svg, image"))) return [];
    // A book with no table of contents still gets one, from its headings.
    if (!book.toc?.length) body.querySelectorAll("h1, h2, h3").forEach((h) => {
      const label = h.textContent?.replace(/\s+/g, " ").trim().slice(0, 120);
      if (!label) return;
      h.id ||= `lp${marks++}`;
      toc.push({ label, href: `${name(i)}#${h.id}`, depth: Number(h.localName[1]) - 1 });
    });
    return [{ path: name(i), body: serializer.serializeToString(body), styles: styles[i] }];
  });
  if (!chapters.length) throw new Error("This book has no text in it.");

  const raw = await book.getCover().catch(() => undefined);
  const data = raw && new Uint8Array(await raw.arrayBuffer());
  const kind = data && sniff(data);
  const language = /^[a-z]{2,3}/i.exec(book.metadata.language ?? "")?.[0].toLowerCase()
    ?? detectLanguage(docs.map((d) => d?.body?.textContent ?? "").join(" ").slice(0, 200_000));
  return buildEpub({
    title: book.metadata.title?.trim() || fallback.title,
    author: book.metadata.author?.filter(Boolean).join(", ") || fallback.author,
    language, chapters, toc,
    assets: [...assets.values()].filter((a): a is Asset => !!a),
    cover: kind ? { path: `cover.${kind.ext}`, type: kind.type, data } : undefined,
  });
}
