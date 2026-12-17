import { and, count, eq, sql } from "drizzle-orm";
import type { Metadata } from "next";
import { Profile } from "@/components/profile";
import { books, db, readerSettings, readingSessions, savedWords } from "@/db";
import { requireUser } from "@/lib/auth-server";
import { cleanSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser();
  const [[b], [w], [l], [r], [s]] = await Promise.all([
    db.select({ n: count() }).from(books).where(and(eq(books.userId, user.id), eq(books.ready, true))),
    db.select({ n: count() }).from(savedWords).where(eq(savedWords.userId, user.id)),
    db.select({ n: count() }).from(savedWords).where(and(eq(savedWords.userId, user.id), eq(savedWords.learned, true))),
    db.select({ n: sql<number>`coalesce(sum(${readingSessions.seconds}), 0)::int` }).from(readingSessions).where(eq(readingSessions.userId, user.id)),
    db.select().from(readerSettings).where(eq(readerSettings.userId, user.id)),
  ]);
  return <Profile name={user.name} email={user.email} stats={{ books: b.n, words: w.n, seconds: r.n, learned: l.n }} settings={cleanSettings(s?.data)} />;
}
