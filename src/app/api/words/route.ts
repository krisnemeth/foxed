import { sql } from "drizzle-orm";
import { db, savedWords, type Sense } from "@/db";
import { withUser } from "@/lib/auth-server";
import { isUuid, ownBook } from "@/lib/own-book";

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");

export const POST = withUser(async (req, _ctx, userId) => {
  const b = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const lemma = str(b.lemma, 200);
  if (!lemma) return Response.json({ error: "Missing word." }, { status: 400 });
  const senses: Sense[] = (Array.isArray(b.senses) ? b.senses : []).slice(0, 8).flatMap((s) => {
    const gloss = str(s?.gloss, 500), note = str(s?.note, 120);
    return gloss ? [note ? { gloss, note } : { gloss }] : [];
  });
  const bookId = str(b.bookId, 36);
  const book = isUuid(bookId) ? await ownBook(bookId, userId) : null;
  const values = {
    userId, lemma, senses,
    bookId: book?.id ?? null,
    language: /^[a-z]{2,3}$/.test(str(b.language, 3)) ? str(b.language, 3) : "hu",
    surface: str(b.surface, 200) || lemma,
    pos: str(b.pos, 20),
    ipa: str(b.ipa, 120) || null,
    context: str(b.context, 400),
  };
  const [row] = await db.insert(savedWords).values(values)
    .onConflictDoUpdate({
      target: [savedWords.userId, savedWords.language, savedWords.lemma, savedWords.pos],
      set: { surface: sql`excluded.surface`, context: sql`excluded.context`, bookId: sql`excluded.book_id`, learned: false, createdAt: sql`now()` },
    }).returning();
  return Response.json(row, { status: 201 });
});
