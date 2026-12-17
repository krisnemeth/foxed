/**
 * Every book is kept as an EPUB. MOBI and PDF files are turned into one here, on the
 * reader's own device, so the rest of the app only ever deals with one format.
 */
export const ACCEPT = ".epub,.mobi,.azw,.azw3,.prc,.pdf,application/epub+zip,application/pdf,application/x-mobipocket-ebook,application/vnd.amazon.ebook";
export const bareName = (name: string) => name.replace(/\.(epub|mobi|azw3?|prc|pdf)$/i, "");

/** "Gárdonyi Géza - Egri csillagok.pdf" is how most people name these. */
function fromName(name: string) {
  const clean = bareName(name).replace(/_/g, " ").replace(/\s+/g, " ").trim();
  const [author, ...rest] = clean.split(/\s[-–—]\s/);
  return rest.length ? { author, title: rest.join(" - ") } : { author: "", title: clean || "Untitled" };
}

export async function toEpub(file: File, bytes: Uint8Array, onProgress: (share: number) => void): Promise<Uint8Array> {
  const ascii = (from: number, to: number) => new TextDecoder("latin1").decode(bytes.subarray(from, to));
  const open = async (epub: Uint8Array) => {
    const { parseEpub } = await import("@/reader/epub");
    const book = await parseEpub(epub);
    try {
      const { photosOf, scanToEpub } = await import("./scan");
      const photos = await photosOf(book);
      return photos ? await scanToEpub(photos, { title: book.title, author: book.author, cover: await book.cover() }, onProgress) : epub;
    } finally { book.destroy(); }
  };
  if (ascii(0, 2) === "PK") return open(bytes);
  if (ascii(0, 1024).includes("%PDF-")) return (await import("./pdf")).pdfToEpub(bytes.slice(), fromName(file.name), onProgress);
  if (ascii(60, 68) === "BOOKMOBI") return open(await (await import("./mobi")).mobiToEpub(file, fromName(file.name)));
  if (/\.(azw|kfx)$/i.test(file.name)) throw new Error("This Kindle format can't be opened here. Try an EPUB, MOBI or PDF.");
  throw new Error("That file isn't an EPUB, MOBI or PDF.");
}
