CREATE TABLE "book_chunks" (
	"book_id" uuid NOT NULL,
	"idx" integer NOT NULL,
	"data" "bytea" NOT NULL,
	CONSTRAINT "book_chunks_book_id_idx_pk" PRIMARY KEY("book_id","idx")
);
--> statement-breakpoint
CREATE TABLE "books" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"title" text NOT NULL,
	"author" text DEFAULT '' NOT NULL,
	"language" text DEFAULT 'hu' NOT NULL,
	"sha256" text NOT NULL,
	"size" integer NOT NULL,
	"chunk_count" integer NOT NULL,
	"ready" boolean DEFAULT false NOT NULL,
	"cover" "bytea",
	"cover_type" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"opened_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "dict_entries" (
	"id" integer PRIMARY KEY NOT NULL,
	"language" text NOT NULL,
	"word" text NOT NULL,
	"key" text NOT NULL,
	"pos" text NOT NULL,
	"ipa" text,
	"senses" jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dict_forms" (
	"language" text NOT NULL,
	"form" text NOT NULL,
	"refs" integer[] NOT NULL,
	CONSTRAINT "dict_forms_language_form_pk" PRIMARY KEY("language","form")
);
--> statement-breakpoint
CREATE TABLE "dict_tagsets" (
	"id" smallint PRIMARY KEY NOT NULL,
	"tags" text[] NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reader_settings" (
	"user_id" text PRIMARY KEY NOT NULL,
	"data" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reading_progress" (
	"book_id" uuid PRIMARY KEY NOT NULL,
	"user_id" text NOT NULL,
	"section" integer NOT NULL,
	"char_offset" integer NOT NULL,
	"fraction" real DEFAULT 0 NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "saved_words" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"book_id" uuid,
	"language" text DEFAULT 'hu' NOT NULL,
	"surface" text NOT NULL,
	"lemma" text NOT NULL,
	"pos" text DEFAULT '' NOT NULL,
	"ipa" text,
	"senses" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"context" text DEFAULT '' NOT NULL,
	"learned" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "book_chunks" ADD CONSTRAINT "book_chunks_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reading_progress" ADD CONSTRAINT "reading_progress_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "saved_words" ADD CONSTRAINT "saved_words_book_id_books_id_fk" FOREIGN KEY ("book_id") REFERENCES "public"."books"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "books_user_sha" ON "books" USING btree ("user_id","sha256");--> statement-breakpoint
CREATE INDEX "dict_entries_key" ON "dict_entries" USING btree ("language","key");--> statement-breakpoint
CREATE UNIQUE INDEX "saved_words_unique" ON "saved_words" USING btree ("user_id","language","lemma","pos");--> statement-breakpoint
CREATE INDEX "saved_words_user" ON "saved_words" USING btree ("user_id","created_at");