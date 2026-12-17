import { eq } from "drizzle-orm";
import { books, db, readingProgress } from "@/db";
import { withUser } from "@/lib/auth-server";
import { notFound, ownBook } from "@/lib/own-book";

/** POST rather than PUT, because the last save arrives through navigator.sendBeacon. */
export const POST = withUser<RouteContext<"/api/books/[id]/progress">>(async (req, { params }, userId) => {
  const book = await ownBook((await params).id, userId);
  if (!book) return notFound();
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const [section, charOffset, fraction] = [b.section, b.charOffset, b.fraction].map(Number);
  if (!Number.isInteger(section) || !Number.isInteger(charOffset) || section < 0 || charOffset < 0 || !(fraction >= 0 && fraction <= 1))
    return Response.json({ error: "Bad position." }, { status: 400 });
  const at = new Date();
  const values = { section, charOffset, fraction, updatedAt: at };
  await db.batch([
    db.insert(readingProgress).values({ bookId: book.id, userId, ...values })
      .onConflictDoUpdate({ target: readingProgress.bookId, set: values }),
    db.update(books).set({ openedAt: at }).where(eq(books.id, book.id)),
  ]);
  return new Response(null, { status: 204 });
});
