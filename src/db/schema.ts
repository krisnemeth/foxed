import { sql } from "drizzle-orm";
import {
  boolean, customType, date, index, integer, jsonb, pgTable, primaryKey, real,
  smallint, text, timestamp, uniqueIndex, uuid,
} from "drizzle-orm/pg-core";

/** neon-http hands bytea back as a `\x…` hex string, so normalise both ways. */
const bytea = customType<{ data: Buffer; driverData: string | Buffer }>({
  dataType: () => "bytea",
  toDriver: (value) => `\\x${value.toString("hex")}`,
  fromDriver: (value) =>
    typeof value === "string" ? Buffer.from(value.replace(/^\\x/, ""), "hex") : Buffer.from(value),
});

const now = () => timestamp("created_at", { withTimezone: true }).notNull().defaultNow();

export const books = pgTable("books", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  title: text("title").notNull(),
  author: text("author").notNull().default(""),
  language: text("language").notNull().default("hu"),
  sha256: text("sha256").notNull(),
  size: integer("size").notNull(),
  chunkCount: integer("chunk_count").notNull(),
  /** false until every chunk has landed, so half-finished uploads never show */
  ready: boolean("ready").notNull().default(false),
  cover: bytea("cover"),
  coverType: text("cover_type"),
  createdAt: now(),
  openedAt: timestamp("opened_at", { withTimezone: true }),
}, (t) => [uniqueIndex("books_user_sha").on(t.userId, t.sha256)]);

export const bookChunks = pgTable("book_chunks", {
  bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "cascade" }),
  idx: integer("idx").notNull(),
  data: bytea("data").notNull(),
}, (t) => [primaryKey({ columns: [t.bookId, t.idx] })]);

export const readingProgress = pgTable("reading_progress", {
  bookId: uuid("book_id").primaryKey().references(() => books.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  section: integer("section").notNull(),
  /** character offset inside the section: survives any font or margin change */
  charOffset: integer("char_offset").notNull(),
  fraction: real("fraction").notNull().default(0),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const bookmarks = pgTable("bookmarks", {
  id: uuid("id").primaryKey().defaultRandom(),
  bookId: uuid("book_id").notNull().references(() => books.id, { onDelete: "cascade" }),
  userId: text("user_id").notNull(),
  section: integer("section").notNull(),
  charOffset: integer("char_offset").notNull(),
  fraction: real("fraction").notNull().default(0),
  /** the first words on the page, shown in the list */
  snippet: text("snippet").notNull().default(""),
  createdAt: now(),
}, (t) => [index("bookmarks_book").on(t.bookId)]);

/** Time spent reading. One row per book, reading day and sitting; the browser counts and sends the running total. */
export const readingSessions = pgTable("reading_sessions", {
  id: uuid("id").primaryKey(),
  userId: text("user_id").notNull(),
  bookId: uuid("book_id").references(() => books.id, { onDelete: "set null" }),
  /** the reader's own day, which starts at 03:00 on their clock */
  day: date("day", { mode: "string" }).notNull(),
  seconds: integer("seconds").notNull(),
  createdAt: now(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
}, (t) => [index("reading_sessions_user_day").on(t.userId, t.day)]);

export type Sense = { gloss: string; note?: string };

export const savedWords = pgTable("saved_words", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").notNull(),
  bookId: uuid("book_id").references(() => books.id, { onDelete: "set null" }),
  language: text("language").notNull().default("hu"),
  surface: text("surface").notNull(),
  lemma: text("lemma").notNull(),
  pos: text("pos").notNull().default(""),
  ipa: text("ipa"),
  senses: jsonb("senses").$type<Sense[]>().notNull().default(sql`'[]'::jsonb`),
  context: text("context").notNull().default(""),
  learned: boolean("learned").notNull().default(false),
  createdAt: now(),
}, (t) => [
  uniqueIndex("saved_words_unique").on(t.userId, t.language, t.lemma, t.pos),
  index("saved_words_user").on(t.userId, t.createdAt),
]);

export const readerSettings = pgTable("reader_settings", {
  userId: text("user_id").primaryKey(),
  data: jsonb("data").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/* ── Dictionary (Wiktionary via kaikki.org, CC BY-SA) ───────────────────── */

export const dictEntries = pgTable("dict_entries", {
  id: integer("id").primaryKey(),
  language: text("language").notNull(),
  word: text("word").notNull(),
  key: text("key").notNull(),
  pos: text("pos").notNull(),
  ipa: text("ipa"),
  senses: jsonb("senses").$type<Sense[]>().notNull(),
  /** wiktionary, freedict, or own (written for this app); Wiktionary is trusted most */
  source: text("source").notNull().default("wiktionary"),
}, (t) => [index("dict_entries_key").on(t.language, t.key)]);

/** One row per inflected spelling. `refs` is [entryId, tagsetId, entryId, tagsetId, …] */
export const dictForms = pgTable("dict_forms", {
  language: text("language").notNull(),
  form: text("form").notNull(),
  refs: integer("refs").array().notNull(),
}, (t) => [primaryKey({ columns: [t.language, t.form] })]);

export const dictTagsets = pgTable("dict_tagsets", {
  id: smallint("id").primaryKey(),
  tags: text("tags").array().notNull(),
});
