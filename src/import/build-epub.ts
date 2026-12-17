import { strToU8, zipSync, type Zippable } from "fflate";

export type Asset = { path: string; type: string; data: Uint8Array };
export type Draft = {
  title: string; author: string; language: string;
  /** one file per chapter; `body` is well-formed XHTML */
  chapters: { path: string; body: string; styles?: string[] }[];
  toc: { label: string; href: string; depth: number }[];
  assets: Asset[];
  cover?: Asset;
};

export const esc = (s: string) =>
  s.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f￾￿]/g, "")
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export function sniff(data: Uint8Array): { ext: string; type: string } | null {
  const at = (n: number, ...b: number[]) => b.every((x, i) => data[n + i] === x);
  if (at(0, 0xff, 0xd8)) return { ext: "jpg", type: "image/jpeg" };
  if (at(0, 0x89, 0x50, 0x4e, 0x47)) return { ext: "png", type: "image/png" };
  if (at(0, 0x47, 0x49, 0x46)) return { ext: "gif", type: "image/gif" };
  if (at(8, 0x57, 0x45, 0x42, 0x50)) return { ext: "webp", type: "image/webp" };
  if (at(0, 0x4f, 0x54, 0x54, 0x4f)) return { ext: "otf", type: "font/otf" };
  if (at(0, 0, 1, 0, 0)) return { ext: "ttf", type: "font/ttf" };
  return null;
}

/** Writes a plain EPUB 3, so every format reaches the reader as the same thing. */
export function buildEpub(d: Draft): Uint8Array {
  const files: Zippable = {
    mimetype: [strToU8("application/epub+zip"), { level: 0 }],
    "META-INF/container.xml": strToU8(`<?xml version="1.0"?><container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="book.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`),
  };
  const assets = d.cover ? [...d.assets.filter((a) => a.path !== d.cover!.path), d.cover] : d.assets;
  for (const a of assets) files[a.path] = a.type.startsWith("image/") && a.type !== "image/svg+xml" ? [a.data, { level: 0 }] : a.data;
  for (const c of d.chapters)
    files[c.path] = strToU8(`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xml:lang="${esc(d.language)}"><head><title>${esc(d.title)}</title>${(c.styles ?? []).map((s) => `<link rel="stylesheet" type="text/css" href="${esc(s)}"/>`).join("")}</head>${c.body}</html>`);

  let nav = "", open = 0;
  for (const t of d.toc) {
    const depth = Math.min(t.depth, open); // never skip a level on the way down
    while (open > depth + 1) { nav += "</li></ol>"; open--; }
    nav += open === depth ? "<ol>" : "</li>";
    open = depth + 1;
    nav += `<li><a href="${esc(t.href)}">${esc(t.label)}</a>`;
  }
  while (open-- > 0) nav += "</li></ol>";
  files["nav.xhtml"] = strToU8(`<?xml version="1.0" encoding="utf-8"?><html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops"><head><title>Contents</title></head><body><nav epub:type="toc">${nav}</nav></body></html>`);

  files["book.opf"] = strToU8(`<?xml version="1.0" encoding="utf-8"?><package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="id"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:identifier id="id">marginalia-import</dc:identifier><dc:title>${esc(d.title)}</dc:title>${d.author ? `<dc:creator>${esc(d.author)}</dc:creator>` : ""}<dc:language>${esc(d.language)}</dc:language></metadata><manifest><item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>${
    d.chapters.map((c, i) => `<item id="c${i}" href="${esc(c.path)}" media-type="application/xhtml+xml"/>`).join("")}${
    assets.map((a, i) => `<item id="a${i}" href="${esc(a.path)}" media-type="${a.type}"${a === d.cover ? ' properties="cover-image"' : ""}/>`).join("")}</manifest><spine>${
    d.chapters.map((_c, i) => `<itemref idref="c${i}"/>`).join("")}</spine></package>`);
  return zipSync(files, { level: 6 });
}
