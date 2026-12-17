import { and, eq } from "drizzle-orm";
import { db, savedWords } from "@/db";
import { withUser } from "@/lib/auth-server";
import { isUuid, notFound } from "@/lib/own-book";

type Ctx = RouteContext<"/api/words/[id]">;

export const PATCH = withUser<Ctx>(async (req, { params }, userId) => {
  const { id } = await params;
  const body = (await req.json().catch(() => ({}))) as { learned?: unknown };
  if (!isUuid(id) || typeof body.learned !== "boolean") return notFound();
  await db.update(savedWords).set({ learned: body.learned })
    .where(and(eq(savedWords.id, id), eq(savedWords.userId, userId)));
  return new Response(null, { status: 204 });
});

export const DELETE = withUser<Ctx>(async (_req, { params }, userId) => {
  const { id } = await params;
  if (!isUuid(id)) return notFound();
  await db.delete(savedWords).where(and(eq(savedWords.id, id), eq(savedWords.userId, userId)));
  return new Response(null, { status: 204 });
});
