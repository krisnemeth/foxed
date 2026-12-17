import { count, eq } from "drizzle-orm";
import { bookChunks, books, db, savedWords } from "@/db";
import { withUser } from "@/lib/auth-server";
import { notFound, ownBook } from "@/lib/own-book";

/** Finishes an upload. With `replaces`, the new book takes the place of an older one in the same step. */
export const POST = withUser<RouteContext<"/api/books/[id]/complete">>(async (req, { params }, userId) => {
  const book = await ownBook((await params).id, userId);
  if (!book) return notFound();
  const [{ n }] = await db.select({ n: count() }).from(bookChunks).where(eq(bookChunks.bookId, book.id));
  if (n !== book.chunkCount) return Response.json({ error: "The upload was cut short." }, { status: 409 });
  const body = (await req.json().catch(() => null)) as { replaces?: unknown } | null;
  const old = typeof body?.replaces === "string" ? await ownBook(body.replaces, userId) : null;
  if (old && old.id !== book.id) {
    await db.batch([
      db.update(savedWords).set({ bookId: book.id }).where(eq(savedWords.bookId, old.id)),
      db.delete(books).where(eq(books.id, old.id)),
      // Keeps the fingerprint of the file that was first added, so adding it again is still noticed.
      db.update(books).set({ ready: true, sha256: old.sha256, title: old.title, author: old.author, openedAt: new Date() }).where(eq(books.id, book.id)),
    ]);
  } else await db.update(books).set({ ready: true }).where(eq(books.id, book.id));
  return Response.json({ id: book.id });
});
