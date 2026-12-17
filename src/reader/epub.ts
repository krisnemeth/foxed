import DOMPurify from "dompurify";
import { unzip, type Unzipped } from "fflate";

export type Section = { weight: number; load: () => Promise<{ html: string; css: string }> };
export type TocItem = { label: string; section: number; anchor?: string; depth: number };
export type Book = {
  title: string; author: string; language: string;
  sections: Section[]; toc: TocItem[];
  /** @font-face rules; they only work from the document, not a shadow root */
  fontFaces: () => string;
  /** resolves a link found inside a section */
  resolve: (section: number, href: string) => { section: number; anchor?: string } | null;
  cover: () => Promise<Blob | null>;
  destroy: () => void;
};

const MIME: Record<string, string> = {
  jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", gif: "image/gif", webp: "image/webp", svg: "image/svg+xml",
  otf: "font/otf", ttf: "font/ttf", woff: "font/woff", woff2: "font/woff2",
};

function join(base: string, href: string) {
  let path = href.split("#")[0].split("?")[0];
  try { path = decodeURIComponent(path); } catch {}
  if (path.startsWith("/")) return path.slice(1);
  const parts = base.split("/").slice(0, -1);
  for (const p of path.split("/")) {
    if (p === "..") parts.pop();
    else if (p && p !== ".") parts.push(p);
  }
  return parts.join("/");
}

const first = (doc: Document | Element, name: string) => doc.getElementsByTagNameNS("*", name)[0] as Element | undefined;
const all = (doc: Document | Element, name: string) => Array.from(doc.getElementsByTagNameNS("*", name));

/** Book stylesheets expect html and body; inside the shadow root those are classes. */
function scopeCss(css: string) {
  return css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/@import[^;]+;|@charset[^;]+;/gi, "")
    .replace(/([^{};]+)\{/g, (whole, sel: string) =>
      sel.trim().startsWith("@") ? whole
        : sel.replace(/(^|[\s,>+~(])(html|body|:root)(?![\w-])/gi, (_m, pre, tag) =>
          `${pre}${tag.toLowerCase() === "body" ? ".bk-body" : ".bk-html"}`) + "{");
}

export async function parseEpub(bytes: Uint8Array): Promise<Book> {
  const files = await new Promise<Unzipped>((ok, fail) =>
    unzip(bytes, (err, data) => (err ? fail(new Error("This file isn't a readable EPUB.")) : ok(data))));
  const lower = new Map(Object.keys(files).map((k) => [k.toLowerCase(), k]));
  const read = (path: string) => files[path] ?? files[lower.get(path.toLowerCase()) ?? ""];
  const text = (path: string) => {
    const data = read(path);
    if (!data) return null;
    const head = new TextDecoder("latin1").decode(data.subarray(0, 200));
    const enc = head.match(/encoding=["']([\w-]+)["']/i)?.[1] ?? "utf-8";
    try { return new TextDecoder(enc).decode(data); } catch { return new TextDecoder().decode(data); }
  };
  const xml = (s: string) => new DOMParser().parseFromString(s, "application/xml");

  const container = text("META-INF/container.xml");
  const opfPath = container && first(xml(container), "rootfile")?.getAttribute("full-path");
  const opfText = opfPath && text(opfPath);
  if (!opfPath || !opfText) throw new Error("This file isn't a readable EPUB.");

  const encryption = text("META-INF/encryption.xml");
  const locked = new Set<string>();
  if (encryption) for (const d of all(xml(encryption), "EncryptedData")) {
    const uri = first(d, "CipherReference")?.getAttribute("URI");
    if (uri) locked.add(decodeURIComponent(uri));
  }

  const opf = xml(opfText);
  const meta = (name: string) => first(opf, name)?.textContent?.trim() ?? "";
  type Item = { id: string; path: string; type: string; props: string };
  const items = new Map<string, Item>();
  for (const el of all(opf, "item"))
    items.set(el.getAttribute("id") ?? "", {
      id: el.getAttribute("id") ?? "", path: join(opfPath, el.getAttribute("href") ?? ""),
      type: el.getAttribute("media-type") ?? "", props: el.getAttribute("properties") ?? "",
    });
  const spine = all(opf, "itemref").filter((el) => el.getAttribute("linear") !== "no")
    .map((el) => items.get(el.getAttribute("idref") ?? "")).filter((i): i is Item => !!i && !!read(i.path));
  if (!spine.length) throw new Error("This EPUB has no pages in it.");
  if (spine.some((i) => locked.has(i.path)))
    throw new Error("This book is copy-protected (DRM), so it can't be opened here.");

  const urls = new Map<string, string>();
  const blobUrl = (path: string) => {
    if (locked.has(path)) return null;
    const hit = urls.get(path);
    if (hit) return hit;
    const data = read(path);
    if (!data) return null;
    const type = MIME[path.split(".").pop()?.toLowerCase() ?? ""] ?? "application/octet-stream";
    const url = URL.createObjectURL(new Blob([data as BlobPart], { type }));
    urls.set(path, url);
    return url;
  };
  const cssUrls = (css: string, base: string) =>
    css.replace(/url\(\s*(['"]?)(.*?)\1\s*\)/gi, (_m, _q, href: string) =>
      /^data:(image|font)/i.test(href) ? `url("${href}")` : `url("${blobUrl(join(base, href)) ?? "data:,"}")`);

  const faces = new Set<string>();
  const sheets = new Map<string, string>();
  const processCss = (css: string, base: string) =>
    scopeCss(cssUrls(css, base).replace(/@font-face\s*\{[^}]*\}/gi, (face) => { faces.add(face); return ""; }));
  const sheet = (path: string) => {
    if (!sheets.has(path)) sheets.set(path, processCss(text(path) ?? "", path));
    return sheets.get(path)!;
  };
  for (const i of items.values()) if (i.type === "text/css") sheet(i.path);

  const indexOf = new Map(spine.map((i, n) => [i.path.toLowerCase(), n]));
  const cache = new Map<number, Promise<{ html: string; css: string }>>();

  const load = async (item: Item) => {
    const source = text(item.path) ?? "";
    let doc = new DOMParser().parseFromString(source, "application/xhtml+xml");
    if (doc.getElementsByTagName("parsererror").length) doc = new DOMParser().parseFromString(source, "text/html");
    let css = "";
    for (const el of Array.from(doc.querySelectorAll("link[rel~='stylesheet'], style"))) {
      if (el.localName === "style") css += processCss(el.textContent ?? "", item.path);
      else css += sheet(join(item.path, el.getAttribute("href") ?? ""));
    }
    const body = doc.querySelector("body");
    const holder = document.implementation.createHTMLDocument("").createElement("div");
    holder.innerHTML = DOMPurify.sanitize(body?.innerHTML ?? "", {
      FORBID_TAGS: ["style", "form", "input", "button", "video", "audio", "iframe", "object", "embed"],
      ADD_TAGS: ["image"], ADD_ATTR: ["xlink:href", "epub:type"],
    });
    // Resolve images only after sanitising, so nothing in the book can pick a blob: URL.
    for (const el of Array.from(holder.querySelectorAll("img, image"))) {
      const attr = el.localName === "img" ? "src" : el.hasAttribute("href") ? "href" : "xlink:href";
      const url = blobUrl(join(item.path, el.getAttribute(attr) ?? ""));
      el.removeAttribute("srcset");
      if (url) el.setAttribute(attr === "src" ? "src" : "href", url);
      else el.remove();
    }
    for (const el of Array.from(holder.querySelectorAll("[style]")))
      el.setAttribute("style", cssUrls(el.getAttribute("style") ?? "", item.path));
    const wrap = document.createElement("div");
    wrap.className = `bk-body ${body?.getAttribute("class") ?? ""}`;
    if (body?.id) wrap.id = body.id;
    wrap.innerHTML = holder.innerHTML;
    return { html: wrap.outerHTML, css };
  };

  const target = (base: string, href: string) => {
    const section = indexOf.get((href.startsWith("#") ? base : join(base, href)).toLowerCase());
    return section === undefined ? null : { section, anchor: href.split("#")[1] || undefined };
  };

  const toc: TocItem[] = [];
  const nav = [...items.values()].find((i) => /\bnav\b/.test(i.props));
  const ncx = [...items.values()].find((i) => i.type === "application/x-dtbncx+xml");
  const navDoc = nav && new DOMParser().parseFromString(text(nav.path) ?? "", "text/html");
  const list = navDoc && (navDoc.querySelector('nav[epub\\:type="toc"]') ?? navDoc.querySelector("nav"));
  if (nav && list) {
    for (const a of Array.from(list.querySelectorAll("a[href]"))) {
      let depth = -1;
      for (let p = a.parentElement; p && p !== list; p = p.parentElement) if (p.localName === "ol") depth++;
      const t = target(nav.path, a.getAttribute("href")!);
      const label = a.textContent?.replace(/\s+/g, " ").trim();
      if (t && label) toc.push({ label, depth: Math.max(0, depth), ...t });
    }
  } else if (ncx) {
    for (const p of all(xml(text(ncx.path) ?? ""), "navPoint")) {
      let depth = 0;
      for (let up = p.parentElement; up?.localName === "navPoint"; up = up.parentElement) depth++;
      const t = target(ncx.path, first(p, "content")?.getAttribute("src") ?? "");
      const label = first(p, "text")?.textContent?.replace(/\s+/g, " ").trim();
      if (t && label) toc.push({ label, depth, ...t });
    }
  }

  return {
    title: meta("title") || "Untitled",
    author: all(opf, "creator").map((c) => c.textContent?.trim()).filter(Boolean).join(", "),
    language: (meta("language") || "hu").toLowerCase().split(/[-_]/)[0],
    toc,
    sections: spine.map((item, n) => ({
      weight: read(item.path).length,
      load: () => {
        if (!cache.has(n)) cache.set(n, load(item));
        return cache.get(n)!;
      },
    })),
    fontFaces: () => [...faces].join("\n"),
    resolve: (n, href) => target(spine[n].path, href),
    cover: async () => {
      const coverId = all(opf, "meta").find((m) => m.getAttribute("name") === "cover")?.getAttribute("content");
      const list = [...items.values()];
      const item = list.find((i) => /\bcover-image\b/.test(i.props)) ?? items.get(coverId ?? "") ??
        list.find((i) => i.type.startsWith("image/") && /cover|borito/i.test(i.path));
      const data = item?.type.startsWith("image/") ? read(item.path) : null;
      return data ? new Blob([data as BlobPart], { type: item!.type }) : null;
    },
    destroy: () => urls.forEach((u) => URL.revokeObjectURL(u)),
  };
}

/** A book made of plain HTML, used by the landing page. */
export function inlineBook(title: string, author: string, language: string, sections: string[]): Book {
  return {
    title, author, language, toc: [],
    sections: sections.map((html) => ({ weight: html.length, load: async () => ({ html: `<div class="bk-body">${html}</div>`, css: "" }) })),
    fontFaces: () => "", resolve: () => null, cover: async () => null, destroy: () => {},
  };
}
