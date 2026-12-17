import { and, eq } from "drizzle-orm";
import { books, db } from "@/db";
import { withUser } from "@/lib/auth-server";
import { isUuid, notFound } from "@/lib/own-book";

export const GET = withUser<RouteContext<"/api/books/[id]/cover">>(async (_req, { params }, userId) => {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  const [row] = await db.select({ cover: books.cover, type: books.coverType }).from(books)
    .where(and(eq(books.id, id), eq(books.userId, userId)));
  if (!row?.cover) return notFound();
  return new Response(new Uint8Array(row.cover), {
    headers: { "content-type": row.type ?? "image/jpeg", "cache-control": "private, max-age=31536000, immutable" },
  });
});
