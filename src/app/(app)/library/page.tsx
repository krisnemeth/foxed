import { and, desc, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Library } from "@/components/library";
import { books, db, readingProgress } from "@/db";
import { requireUser } from "@/lib/auth-server";

export const metadata: Metadata = { title: "Library" };

export default async function LibraryPage() {
  const user = await requireUser();
  const rows = await db.select({
    id: books.id, title: books.title, author: books.author, language: books.language,
    hasCover: sql<boolean>`${books.cover} is not null`, opened: sql<boolean>`${books.openedAt} is not null`,
    fraction: readingProgress.fraction,
  }).from(books).leftJoin(readingProgress, eq(readingProgress.bookId, books.id))
    .where(and(eq(books.userId, user.id), eq(books.ready, true)))
    .orderBy(desc(sql`coalesce(${books.openedAt}, ${books.createdAt})`));
  return <Library books={rows} />;
}
