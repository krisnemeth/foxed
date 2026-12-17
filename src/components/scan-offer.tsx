"use client";
import { Figure } from "@/components/figure";
import { X } from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { readScannedBook } from "@/lib/book-client";
import type { Book } from "@/reader/epub";

/** Shown over a book whose pages are photographs, until it has been turned into text. */
export function ScanOffer({ id, book, fraction, onLater }: { id: string; book: Book; fraction: number; onLater: () => void }) {
  const [share, setShare] = useState<number | null>(null);
  const [error, setError] = useState("");
  const start = async () => {
    setError(""); setShare(0);
    try { location.replace(`/read/${await readScannedBook(id, book, fraction, setShare)}`); }
    catch (e) { setError((e as Error).message); setShare(null); }
  };
  const pct = Math.round((share ?? 0) * 100);
  return (
    <div className="absolute inset-0 z-40 grid place-items-center bg-page px-6">
      {share === null && (
        <Link href="/library" aria-label="Close book" className="press absolute top-[max(env(safe-area-inset-top),10px)] left-4 grid size-11 place-items-center rounded-full bg-ink text-page md:left-6"><X className="size-[22px]" strokeWidth={2} /></Link>
      )}
      <div className="w-full max-w-[380px]">
        <Figure of="page" play={share !== null} className="mb-4 max-w-[260px]" />
        <h1 className="display text-[30px]">{share === null ? "This book is a scan" : "Reading the pages"}</h1>
        {share === null ? (
          <>
            <p className="mt-3 text-[16px] leading-6">Its pages are photographs, so you can&apos;t resize the text or look up words. The words can be read out of the photos and laid out as a proper book, drawings included.</p>
            <p className="mt-3 text-[15px] leading-[22px] text-soft">It takes a few minutes. The text version takes the place of the scan in your library.</p>
            {error && <p role="alert" className="mt-4 text-[15px] leading-[22px] text-(--danger)">{error}</p>}
            <button type="button" onClick={start} className="round press mt-6 h-12 w-full rounded-full bg-ink text-[16px] font-semibold text-page">Turn it into text</button>
            <button type="button" onClick={onLater} className="press mt-2 h-12 w-full rounded-full text-[16px]">Read the scan for now</button>
          </>
        ) : (
          <>
            <p className="mt-3 text-[16px] leading-6">Keep this page open until it&apos;s done.</p>
            <div role="progressbar" aria-label="Reading the pages" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-6 h-3 overflow-hidden rounded-full border-(length:--stroke) border-ink">
              <div className="h-full origin-left bg-noun transition-transform duration-500 ease-out" style={{ transform: `scaleX(${share})` }} />
            </div>
            <p className="mt-2 text-[14px] text-soft tabular-nums">{pct}%</p>
          </>
        )}
      </div>
    </div>
  );
}
