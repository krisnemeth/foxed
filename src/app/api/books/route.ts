import { and, eq } from "drizzle-orm";
import { bookChunks, books, db } from "@/db";
import { withUser } from "@/lib/auth-server";
import { CHUNK_BYTES, MAX_BOOK_BYTES } from "@/lib/limits";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

/** Registers a book. Its bytes follow as chunks, then POST …/complete. */
export const POST = withUser(async (req, _ctx, userId) => {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const sha256 = str(b.sha256, 64);
  const size = Number(b.size);
  if (!/^[0-9a-f]{64}$/.test(sha256) || !Number.isInteger(size) || size <= 0)
    return Response.json({ error: "That file could not be read." }, { status: 400 });
  if (size > MAX_BOOK_BYTES) return Response.json({ error: "Books can be up to 60 MB." }, { status: 413 });

  const [existing] = await db.select({ id: books.id, ready: books.ready }).from(books)
    .where(and(eq(books.userId, userId), eq(books.sha256, sha256)));
  if (existing?.ready) return Response.json({ id: existing.id, duplicate: true });
  if (existing) {
    // An upload that was cut off. Start its bytes again.
    await db.delete(bookChunks).where(eq(bookChunks.bookId, existing.id));
    return Response.json({ id: existing.id });
  }

  const cover = typeof b.cover === "string" ? Buffer.from(b.cover, "base64") : null;
  const [row] = await db.insert(books).values({
    userId, sha256, size,
    chunkCount: Math.ceil(size / CHUNK_BYTES),
    title: str(b.title, 300) || "Untitled",
    author: str(b.author, 200),
    language: /^[a-z]{2,3}$/.test(str(b.language, 3)) ? str(b.language, 3) : "hu",
    cover: cover && cover.length < 600_000 ? cover : null,
    coverType: cover ? "image/jpeg" : null,
  }).returning({ id: books.id });
  return Response.json({ id: row.id }, { status: 201 });
});
