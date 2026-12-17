import "server-only";
import { and, eq } from "drizzle-orm";
import { books, db } from "@/db";

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

/** Resolves a book only if it belongs to this user. */
export async function ownBook(id: string, userId: string) {
  if (!UUID.test(id)) return null;
  const [book] = await db.select({
    id: books.id, title: books.title, author: books.author, language: books.language,
    size: books.size, chunkCount: books.chunkCount, ready: books.ready, sha256: books.sha256,
  }).from(books).where(and(eq(books.id, id), eq(books.userId, userId)));
  return book ?? null;
}
export const isUuid = (s: string) => UUID.test(s);
export const notFound = () => Response.json({ error: "Not found." }, { status: 404 });
