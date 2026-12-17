"use client";
import { Loupe, Query, Riffle, Stack } from "@lucasmarkes/hairline/react";
import { cn } from "@/lib/utils";

const FIGURES = { cards: Riffle, page: Loupe, shelf: Stack, lost: Query };
const LABELS = { cards: "A box of index cards", page: "A magnifier over a page of text", shelf: "A stack", lost: "A question mark" };

/** A line drawing that answers the finger, from Hairline by Lucas Marques (MIT). */
export function Figure({ of, play, className }: { of: keyof typeof FIGURES; play?: boolean; className?: string }) {
  const Drawing = FIGURES[of];
  return <Drawing play={play} aria-label={LABELS[of]} className={cn("figure w-full", className)} />;
}
