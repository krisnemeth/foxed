import { desc, eq } from "drizzle-orm";
import type { Metadata } from "next";
import { Words } from "@/components/words";
import { books, db, savedWords } from "@/db";
import { requireUser } from "@/lib/auth-server";

export const metadata: Metadata = { title: "Words" };

export default async function WordsPage() {
  const user = await requireUser();
  const rows = await db.select({
    id: savedWords.id, surface: savedWords.surface, lemma: savedWords.lemma, pos: savedWords.pos, ipa: savedWords.ipa,
    senses: savedWords.senses, context: savedWords.context, learned: savedWords.learned, language: savedWords.language, book: books.title,
  }).from(savedWords).leftJoin(books, eq(books.id, savedWords.bookId))
    .where(eq(savedWords.userId, user.id)).orderBy(desc(savedWords.createdAt));
  return <Words initial={rows} />;
}
