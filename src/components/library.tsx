"use client";
import { Figure } from "@/components/figure";
import { Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { toast } from "sonner";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { ACCEPT, bareName } from "@/import";
import { api } from "@/lib/api";
import { uploadBook } from "@/lib/book-client";

type Item = { id: string; title: string; author: string; language: string; hasCover: boolean; opened: boolean; fraction: number | null };
type Upload = { key: string; name: string; share: number };

const COLOURS = ["noun", "verb", "adj", "other"];

function Cover({ book, small }: { book: Item; small?: boolean }) {
  const colour = COLOURS[[...book.title].reduce((n, c) => n + c.charCodeAt(0), 0) % 4];
  return (
    <span className={`relative block aspect-[2/3] self-center overflow-hidden border-ink ${small ? "rounded-[3px] border" : "rounded-sm border-(length:--stroke)"}`} style={{ background: `var(--${colour})` }}>
      {book.hasCover ? (
        // Private, already shelf-sized and cached for good, so the image optimiser has nothing to add.
        // eslint-disable-next-line @next/next/no-img-element
        <img src={`/api/books/${book.id}/cover`} alt="" className="absolute inset-0 size-full object-cover" draggable={false} />
      ) : small ? (
        <span aria-hidden className="absolute inset-0 grid place-items-center font-[family-name:var(--font-literata)] text-[24px] font-semibold text-ink">{[...book.title][0]}</span>
      ) : (
        <span lang={book.language} className="absolute inset-0 flex flex-col justify-between p-[9%] text-ink">
          <span className="font-[family-name:var(--font-literata)] text-[clamp(15px,2.2vw,21px)] leading-[1.15] font-semibold tracking-[-0.015em] break-words">{book.title}</span>
          <span className="line-clamp-2 text-[12px] leading-4">{book.author}</span>
        </span>
      )}
    </span>
  );
}

const Progress = ({ share, className }: { share: number; className?: string }) => (
  <span className={`block h-1.5 overflow-hidden rounded-full bg-line ${className}`}><span className="block h-full bg-ink" style={{ width: `${share}%` }} /></span>
);

const Bin = ({ book, onClick, className }: { book: Item; onClick: () => void; className?: string }) => (
  <button type="button" aria-label={`Remove ${book.title}`} onClick={onClick} className={`press grid size-11 shrink-0 place-items-center rounded-full text-soft ${className}`}><Trash2 className="size-[18px]" strokeWidth={1.75} /></button>
);

export function Library({ books }: { books: Item[] }) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [drag, setDrag] = useState(false);
  const [doomed, setDoomed] = useState<Item | null>(null);
  const [pending, start] = useTransition();

  const add = async (files: File[]) => {
    for (const file of files) {
      const key = `${file.name}${file.size}`;
      setUploads((u) => [...u, { key, name: bareName(file.name), share: 0 }]);
      try {
        const r = await uploadBook(file, (share) => setUploads((u) => u.map((x) => (x.key === key ? { ...x, share } : x))));
        if (r.duplicate) toast(`${r.title} is already in your library.`);
      } catch (e) {
        toast.error((e as Error).message);
      }
      setUploads((u) => u.filter((x) => x.key !== key));
      router.refresh();
    }
  };

  const remove = () => start(async () => {
    if (!doomed) return;
    try { await api(`/api/books/${doomed.id}`, { method: "DELETE" }); setDoomed(null); router.refresh(); }
    catch (e) { toast.error((e as Error).message); }
  });

  const current = books.find((b) => b.opened);
  const rest = books.filter((b) => b !== current);
  const pct = (b: Item) => Math.round((b.fraction ?? 0) * 100);
  const addButton = "press inline-flex h-11 items-center gap-2 rounded-full bg-ink pr-5 pl-4 text-[15px] font-semibold text-page";

  return (
    <div
      onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
      onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node)) setDrag(false); }}
      className={drag ? "rounded-2xl outline-(length:--stroke) outline-offset-8 outline-ink outline-dashed" : undefined}
      onDrop={(e) => { e.preventDefault(); setDrag(false); void add(Array.from(e.dataTransfer.files)); }}
    >
      <input
        ref={input} type="file" accept={ACCEPT} multiple hidden
        onChange={(e) => { void add(Array.from(e.target.files ?? [])); e.target.value = ""; }}
      />
      <div className="flex items-center justify-between gap-4">
        <h1 className="display text-[36px] md:text-[44px]">Library</h1>
        {(books.length > 0 || uploads.length > 0) && (
          <button type="button" onClick={() => input.current?.click()} className={addButton}><Plus className="size-5" strokeWidth={2} />Add book</button>
        )}
      </div>

      {uploads.map((u) => (
        <div key={u.key} className="mt-5 rounded-lg border-(length:--stroke) border-ink bg-page px-4 py-3" role="status">
          <div className="flex justify-between gap-4 text-[15px]"><span className="truncate">{u.name}</span><span className="text-soft tabular-nums">{Math.round(u.share * 100)}%</span></div>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full origin-left bg-ink transition-transform duration-300" style={{ transform: `scaleX(${Math.max(0.03, u.share)})` }} /></div>
        </div>
      ))}

      {!books.length && !uploads.length && (
        <div className={`mt-8 rounded-2xl border-(length:--stroke) border-ink px-6 py-14 md:px-14 md:py-20 ${drag ? "bg-verb" : "bg-other"}`}>
          <Figure of="shelf" className="-mt-6 mb-4 max-w-[280px]" />
          <h2 className="display max-w-[14ch] text-[clamp(2rem,1.4rem+2.6vw,3.25rem)]">Your shelf is ready for its first book</h2>
          <p className="mt-4 max-w-[46ch] text-[17px] leading-[1.55]">Add an EPUB, MOBI or PDF that isn&apos;t copy-protected. It&apos;s stored in your account, so it opens on your iPhone and your iPad.</p>
          <button type="button" onClick={() => input.current?.click()} className={`${addButton} mt-7`}><Plus className="size-5" strokeWidth={2} />Add book</button>
          <p className="mt-7 text-[15px] leading-6">
            Looking for something to read? The <a className="underline underline-offset-3" href="https://mek.oszk.hu/" target="_blank" rel="noopener">Hungarian Electronic Library</a> and <a className="underline underline-offset-3" href="https://www.gutenberg.org/browse/languages/hu" target="_blank" rel="noopener">Project Gutenberg</a> have free Hungarian novels.
          </p>
        </div>
      )}

      {current && (
        <section aria-label="Last read" className="relative mt-7 rounded-3xl md:rounded-4xl border-(length:--stroke) border-ink bg-page">
          <Link href={`/read/${current.id}`} className="grid grid-cols-[128px_1fr] gap-5 rim-5 transition-transform duration-150 active:scale-[0.99] md:grid-cols-[232px_1fr] md:gap-10 md:rim-7">
            <Cover book={current} />
            <span className="flex min-w-0 flex-col justify-center pb-9 md:pb-0">
              <span lang={current.language} className="line-clamp-4 pb-[0.12em] font-[family-name:var(--font-literata)] text-[23px] leading-[1.18] font-semibold tracking-[-0.015em] text-balance md:text-[40px]">{current.title}</span>
              <span className="mt-1.5 line-clamp-2 text-[14px] leading-5 text-soft md:mt-2.5 md:text-[17px] md:leading-6">{current.author}</span>
              <span className="mt-4 flex items-center gap-3 md:mt-8">
                <Progress share={pct(current)} className="flex-1 md:max-w-[320px]" />
                <span className="text-[14px] tabular-nums">{pct(current)}%</span>
              </span>
              <span className="mt-8 hidden h-11 items-center self-start rounded-full bg-ink px-5 text-[15px] font-semibold text-page md:inline-flex">Continue reading</span>
            </span>
          </Link>
          <Bin book={current} onClick={() => setDoomed(current)} className="absolute right-1.5 bottom-1.5 md:right-4 md:bottom-4" />
        </section>
      )}

      {rest.length > 0 && (
        <ul className="mt-8 border-t border-line">
          {rest.map((b) => (
            <li key={b.id} className="flex items-center border-b border-line">
              <Link href={`/read/${b.id}`} className="grid min-w-0 flex-1 grid-cols-[52px_1fr_auto] items-center gap-4 py-3 transition-transform duration-150 active:scale-[0.99] md:grid-cols-[60px_1fr_200px] md:gap-6">
                <Cover book={b} small />
                <span className="min-w-0">
                  <span lang={b.language} className="line-clamp-2 pb-px font-[family-name:var(--font-literata)] text-[17px] leading-[22px] font-semibold tracking-[-0.01em] md:text-[19px] md:leading-6">{b.title}</span>
                  <span className="mt-0.5 block truncate text-[14px] leading-5 text-soft">{b.author}</span>
                </span>
                <span className="flex items-center justify-end gap-3 text-[14px] tabular-nums">
                  {b.opened ? <><Progress share={pct(b)} className="hidden flex-1 md:block" /><span className="text-right md:w-9">{pct(b)}%</span></> : <span className="rounded-[4px] bg-other px-1.5 py-0.5 text-[13px] leading-[18px]">New</span>}
                </span>
              </Link>
              <Bin book={b} onClick={() => setDoomed(b)} className="-mr-3 ml-1 md:ml-4" />
            </li>
          ))}
        </ul>
      )}

      <Dialog open={!!doomed} onOpenChange={(o) => !o && setDoomed(null)}>
        <DialogContent showCloseButton={false} className="gap-0 rounded-3xl border-(length:--stroke) border-ink bg-page rim-4 ring-0">
          <DialogTitle className="mt-1 font-sans text-[19px] leading-6 font-semibold">Remove this book?</DialogTitle>
          <DialogDescription className="mt-2 text-[15px] leading-[22px] text-ink">“{doomed?.title}” and your place in it will be deleted from your account. Words you saved from it stay in your list.</DialogDescription>
          <div className="mt-6 grid grid-cols-2 gap-2">
            <button type="button" onClick={() => setDoomed(null)} className="press h-11 rounded-full border-(length:--stroke) border-ink text-[15px] font-semibold">Keep it</button>
            <button type="button" disabled={pending} onClick={remove} className="press h-11 rounded-full bg-destructive text-[15px] font-semibold text-page disabled:opacity-50">Remove</button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
