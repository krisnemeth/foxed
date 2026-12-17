"use client";
import { Loupe, Query, Riffle } from "@lucasmarkes/hairline/react";
import { Bookshelf } from "@/components/figures/bookshelf";
import { cn } from "@/lib/utils";

const FIGURES = { cards: Riffle, page: Loupe, shelf: Bookshelf, lost: Query };
const LABELS = { cards: "A box of index cards", page: "A magnifier over a page of text", shelf: "A bookshelf with room for one more", lost: "A question mark" };

/** A line drawing that answers the finger, from Hairline by Lucas Marques (MIT). The shelf is our own, on its engine. */
export function Figure({ of, play, className }: { of: keyof typeof FIGURES; play?: boolean; className?: string }) {
  const Drawing = FIGURES[of];
  return <Drawing play={play} aria-label={LABELS[of]} className={cn("figure w-full", className)} />;
}
