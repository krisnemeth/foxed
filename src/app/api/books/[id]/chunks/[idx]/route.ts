import { and, eq } from "drizzle-orm";
import { bookChunks, db } from "@/db";
import { withUser } from "@/lib/auth-server";
import { CHUNK_BYTES } from "@/lib/limits";
import { notFound, ownBook } from "@/lib/own-book";

type Ctx = RouteContext<"/api/books/[id]/chunks/[idx]">;

export const PUT = withUser<Ctx>(async (req, { params }, userId) => {
  const { id, idx } = await params;
  const book = await ownBook(id, userId);
  const n = Number(idx);
  if (!book || book.ready || !Number.isInteger(n) || n < 0 || n >= book.chunkCount) return notFound();
  const data = Buffer.from(await req.arrayBuffer());
  const expected = n === book.chunkCount - 1 ? book.size - n * CHUNK_BYTES : CHUNK_BYTES;
  if (data.length !== expected) return Response.json({ error: "The upload was cut short." }, { status: 400 });
  await db.insert(bookChunks).values({ bookId: book.id, idx: n, data })
    .onConflictDoUpdate({ target: [bookChunks.bookId, bookChunks.idx], set: { data } });
  return new Response(null, { status: 204 });
});

export const GET = withUser<Ctx>(async (_req, { params }, userId) => {
  const { id, idx } = await params;
  const book = await ownBook(id, userId);
  if (!book || !/^\d{1,3}$/.test(idx)) return notFound();
  const [chunk] = await db.select({ data: bookChunks.data }).from(bookChunks)
    .where(and(eq(bookChunks.bookId, book.id), eq(bookChunks.idx, Number(idx))));
  if (!chunk) return notFound();
  return new Response(new Uint8Array(chunk.data), {
    headers: { "content-type": "application/octet-stream", "cache-control": "private, max-age=31536000, immutable" },
  });
});
