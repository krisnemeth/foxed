"use client";
import { toEpub } from "@/import";
import { parseEpub, type Book } from "@/reader/epub";
import { atFraction } from "@/reader/types";
import { api } from "./api";
import { CHUNK_BYTES, MAX_BOOK_BYTES, MAX_SOURCE_BYTES } from "./limits";

async function digest(bytes: Uint8Array): Promise<string> {
  if (globalThis.crypto?.subtle) {
    const hash = await crypto.subtle.digest("SHA-256", bytes as BufferSource);
    return Array.from(new Uint8Array(hash), (b) => b.toString(16).padStart(2, "0")).join("");
  }
  // Only reached over plain http on the local network, where SubtleCrypto is missing.
  // It just has to tell one person's books apart.
  const h = Uint32Array.from({ length: 8 }, (_, i) => 0x811c9dc5 ^ (i * 0x9e3779b1));
  for (let i = 0; i < bytes.length; i++) h[i & 7] = Math.imul(h[i & 7] ^ bytes[i], 0x01000193) ^ (h[(i + 1) & 7] >>> 13);
  return Array.from(h, (n) => n.toString(16).padStart(8, "0")).join("");
}

/** How much of the progress bar converting a PDF takes up; uploading gets the rest. */
const CONVERTING = 0.7;

/** Covers are stored at shelf size, not print size. */
async function shrink(blob: Blob): Promise<string | undefined> {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    const scale = Math.min(1, 720 / Math.max(1, img.naturalWidth));
    const c = document.createElement("canvas");
    c.width = Math.round(img.naturalWidth * scale) || 720;
    c.height = Math.round(img.naturalHeight * scale) || 1080;
    const ctx = c.getContext("2d")!;
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, c.width, c.height);
    ctx.drawImage(img, 0, 0, c.width, c.height);
    return c.toDataURL("image/jpeg", 0.84).split(",")[1];
  } catch {
    return undefined;
  } finally {
    URL.revokeObjectURL(url);
  }
}

export async function uploadBook(file: File, onProgress: (share: number) => void) {
  if (file.size > MAX_SOURCE_BYTES) throw new Error("That file is too large. Books can be up to 150 MB.");
  const source = new Uint8Array(await file.arrayBuffer());
  const bytes = await toEpub(file, source, (share) => onProgress(share * CONVERTING));
  const before = bytes === source ? 0 : CONVERTING;
  onProgress(before);
  if (bytes.length > MAX_BOOK_BYTES) throw new Error("That book is too large. Books can be up to 60 MB.");
  const { id, title, duplicate } = await store(bytes, await digest(source), (share) => onProgress(before + (1 - before) * share));
  return { id, title, duplicate };
}

/** What the text itself says it's written in: files are often labelled wrongly. */
async function languageOf(book: Book) {
  const { detectLanguage } = await import("@/import/language");
  let text = "";
  for (const s of book.sections) {
    text += ` ${new DOMParser().parseFromString((await s.load()).html, "text/html").body.textContent}`;
    if (text.length > 60_000) break;
  }
  return text.length > 2000 ? detectLanguage(text, book.language) : book.language;
}

async function store(bytes: Uint8Array, sha256: string, onProgress: (share: number) => void, replaces?: string) {
  const book = await parseEpub(bytes);
  try {
    const cover = await book.cover();
    const { id, duplicate } = await api<{ id: string; duplicate?: boolean }>("/api/books", {
      method: "POST",
      json: {
        title: book.title, author: book.author, language: await languageOf(book),
        // Of the file she picked, so adding the same PDF twice is noticed.
        sha256, size: bytes.length, cover: cover && (await shrink(cover)),
      },
    });
    if (duplicate) return { id, title: book.title, duplicate: true };
    const count = Math.ceil(bytes.length / CHUNK_BYTES);
    for (let i = 0; i < count; i++) {
      await api(`/api/books/${id}/chunks/${i}`, { method: "PUT", body: bytes.slice(i * CHUNK_BYTES, (i + 1) * CHUNK_BYTES) });
      onProgress((i + 1) / count);
    }
    await api(`/api/books/${id}/complete`, { method: "POST", json: { replaces } });
    return { id, title: book.title, duplicate: false };
  } finally {
    book.destroy();
  }
}

/**
 * Reads the text out of a book of photographed pages and puts the result in its place.
 * The scan is only removed once the new book has arrived complete.
 */
export async function readScannedBook(id: string, scan: Book, fraction: number, onProgress: (share: number) => void) {
  const { photosOf, scanToEpub } = await import("@/import/scan");
  const photos = await photosOf(scan);
  if (!photos) throw new Error("This book already has text in it.");
  const bytes = await scanToEpub(photos, { title: scan.title, author: scan.author, cover: await scan.cover() }, (s) => onProgress(s * 0.95));
  const made = await store(bytes, await digest(bytes), (s) => onProgress(0.95 + s * 0.05), id);
  if (fraction > 0.02) {
    const text = await parseEpub(bytes);
    const at = atFraction(text, fraction);
    text.destroy();
    await api(`/api/books/${made.id}/progress`, { method: "POST", json: { section: at.section, charOffset: 0, fraction } }).catch(() => {});
  }
  return made.id;
}

/** Fetches a book's bytes, keeping a copy on the device so it opens at once next time. */
export async function fetchBook(id: string, size: number, chunkCount: number) {
  const kept = "caches" in window ? await caches.open("marginalia-books").catch(() => null) : null;
  const parts = await Promise.all(Array.from({ length: chunkCount }, async (_, i) => {
    const url = `/api/books/${id}/chunks/${i}`;
    const hit = await kept?.match(url);
    if (hit) return new Uint8Array(await hit.arrayBuffer());
    const res = await fetch(url).catch(() => null);
    if (!res?.ok) throw new Error("This book couldn't be downloaded. Check your connection and try again.");
    await kept?.put(url, res.clone()).catch(() => {});
    return new Uint8Array(await res.arrayBuffer());
  }));
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const p of parts) { bytes.set(p, at); at += p.length; }
  return bytes;
}

export async function forgetBooks() {
  if ("caches" in window) await caches.delete("marginalia-books").catch(() => {});
}
