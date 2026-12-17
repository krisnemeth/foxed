import { and, desc, eq, gt, or } from "drizzle-orm";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Reader } from "@/components/reader";
import { bookmarks, books, db, readerSettings, readingProgress, savedWords } from "@/db";
import { listStart, requireUser } from "@/lib/auth-server";
import { ownBook } from "@/lib/own-book";
import { cleanSettings } from "@/lib/settings";
import { jot } from "@/lib/straight";

export const metadata: Metadata = { title: "Reading" };

export default async function ReadPage({ params }: PageProps<"/read/[id]">) {
  const user = await requireUser();
  const book = await ownBook((await params).id, user.id);
  if (!book?.ready) notFound();
  // Today's words go in the reader's own list, whichever book they came from. The browser knows when its 03:00 was.
  const since = await listStart();
  const [[progress], [settings], words, marks] = await Promise.all([
    db.select().from(readingProgress).where(eq(readingProgress.bookId, book.id)),
    db.select().from(readerSettings).where(eq(readerSettings.userId, user.id)),
    db.select({
      id: savedWords.id, surface: savedWords.surface, lemma: savedWords.lemma, pos: savedWords.pos, ipa: savedWords.ipa, language: savedWords.language,
      bookId: savedWords.bookId, book: books.title, context: savedWords.context, senses: savedWords.senses, createdAt: savedWords.createdAt,
    }).from(savedWords).leftJoin(books, eq(books.id, savedWords.bookId))
      .where(and(eq(savedWords.userId, user.id), eq(savedWords.learned, false), or(eq(savedWords.language, book.language), gt(savedWords.createdAt, since))))
      .orderBy(desc(savedWords.createdAt)),
    db.select({ id: bookmarks.id, section: bookmarks.section, offset: bookmarks.charOffset, fraction: bookmarks.fraction, snippet: bookmarks.snippet })
      .from(bookmarks).where(and(eq(bookmarks.bookId, book.id), eq(bookmarks.userId, user.id))),
  ]);
  return (
    <Reader
      book={book} marks={marks}
      saved={words.filter((w) => w.language === book.language).map(({ id, surface, lemma, pos, senses }) => ({ id, surface, lemma, pos, note: jot(senses) }))}
      today={words.filter((w) => w.createdAt > since).map((w) => ({ ...w, createdAt: w.createdAt.getTime() }))}
      settings={cleanSettings(settings?.data)}
      start={{ section: progress?.section ?? 0, offset: progress?.charOffset ?? 0, fraction: progress?.fraction ?? 0 }}
    />
  );
}
