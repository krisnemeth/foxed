"use client";
import { useSyncExternalStore } from "react";

const watch = (fn: () => void) => { addEventListener("resize", fn); return () => removeEventListener("resize", fn); };

/** Sidebars, and the gap between one of them and the screen's edge and the book. */
export const SIDE = 272, GAP = 12;
/** What the round buttons at the edge of the desk take up. */
export const KEYS = 72;

export type BookLayout = {
  /** two facing pages on a desk; without it, one page fills the screen */
  open: boolean;
  /** room for sidebars next to the book */
  wide: boolean;
  width: number; height: number;
};

/**
 * Sideways on an iPad, or on a computer, the book lies open. It stops growing once a page is a comfortable
 * size: a larger screen shows more of the desk instead. On a 13" iPad it leaves room for one sidebar, unless
 * notes are written in the margins: those need the room, and the book stays where it is.
 */
export function useBookLayout(single: boolean, notes: boolean): BookLayout {
  const size = useSyncExternalStore(watch, () => `${innerWidth}x${innerHeight}`, () => "0x0");
  const [W, H] = size.split("x").map(Number);
  const open = !single && W > H && W >= 900 && H >= 560, wide = open && W >= 1280;
  const height = Math.min(1000, H - (wide ? 80 : 32));
  const most = wide ? (notes ? W - 136 : W - SIDE - 2 * GAP - KEYS) : W - 48;
  return { open, wide, width: Math.round(Math.min(most, 1.4 * height) / 2) * 2, height };
}
