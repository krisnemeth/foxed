import { bookmarks, db } from "@/db";
import { withUser } from "@/lib/auth-server";
import { notFound, ownBook } from "@/lib/own-book";

export const POST = withUser<RouteContext<"/api/books/[id]/bookmarks">>(async (req, { params }, userId) => {
  const book = await ownBook((await params).id, userId);
  if (!book) return notFound();
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const [section, offset, fraction] = [b.section, b.offset, b.fraction].map(Number);
  if (!Number.isInteger(section) || !Number.isInteger(offset) || section < 0 || offset < 0 || !(fraction >= 0 && fraction <= 1))
    return Response.json({ error: "Bad position." }, { status: 400 });
  const snippet = typeof b.snippet === "string" ? b.snippet.trim().slice(0, 160) : "";
  const [row] = await db.insert(bookmarks).values({ bookId: book.id, userId, section, charOffset: offset, fraction, snippet })
    .returning({ id: bookmarks.id, section: bookmarks.section, offset: bookmarks.charOffset, fraction: bookmarks.fraction, snippet: bookmarks.snippet });
  return Response.json(row, { status: 201 });
});
