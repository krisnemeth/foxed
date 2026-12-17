import { and, eq } from "drizzle-orm";
import { bookmarks, db } from "@/db";
import { withUser } from "@/lib/auth-server";
import { isUuid, notFound } from "@/lib/own-book";

export const DELETE = withUser<RouteContext<"/api/bookmarks/[id]">>(async (_req, { params }, userId) => {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  await db.delete(bookmarks).where(and(eq(bookmarks.id, id), eq(bookmarks.userId, userId)));
  return new Response(null, { status: 204 });
});
