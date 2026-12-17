import { and, eq, gte, ne, sql } from "drizzle-orm";
import { db, readingSessions } from "@/db";
import { withUser } from "@/lib/auth-server";
import { notFound, ownBook } from "@/lib/own-book";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const isDay = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));

/** Seconds read per day since `from`. `except` leaves out the sitting the browser is still counting. */
export const GET = withUser(async (req, _ctx, userId) => {
  const q = new URL(req.url).searchParams, from = q.get("from") ?? "", except = q.get("except");
  if (!isDay(from) || (except && !UUID.test(except))) return Response.json({ error: "Bad day." }, { status: 400 });
  const r = readingSessions;
  return Response.json(await db.select({ day: r.day, seconds: sql<number>`sum(${r.seconds})::int` }).from(r)
    .where(and(eq(r.userId, userId), gte(r.day, from), except ? ne(r.id, except) : undefined)).groupBy(r.day));
});

/** The running total of one sitting. Sending it again, or late, never makes it shorter or counts it twice. */
export const POST = withUser(async (req, _ctx, userId) => {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const id = String(b.id), bookId = String(b.bookId), day = String(b.day), seconds = Number(b.seconds);
  if (!UUID.test(id) || !UUID.test(bookId) || !isDay(day) || !Number.isInteger(seconds) || seconds < 1 || seconds > 86_400)
    return Response.json({ error: "Bad reading time." }, { status: 400 });
  if (!(await ownBook(bookId, userId))) return notFound();
  await db.insert(readingSessions).values({ id, userId, bookId, day, seconds }).onConflictDoUpdate({
    target: readingSessions.id, setWhere: eq(readingSessions.userId, userId),
    set: { seconds: sql`greatest(${readingSessions.seconds}, excluded.seconds)`, updatedAt: new Date() },
  });
  return new Response(null, { status: 204 });
});
