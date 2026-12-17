import { eq } from "drizzle-orm";
import { books, db } from "@/db";
import { withUser } from "@/lib/auth-server";
import { notFound, ownBook } from "@/lib/own-book";

export const DELETE = withUser<RouteContext<"/api/books/[id]">>(async (_req, { params }, userId) => {
  const book = await ownBook((await params).id, userId);
  if (!book) return notFound();
  await db.delete(books).where(eq(books.id, book.id));
  return new Response(null, { status: 204 });
});
