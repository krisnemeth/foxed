"use client";
import { useSyncExternalStore } from "react";

const HOUR = 3;

/** The last 03:00 on this device's clock. Someone reading past midnight is still having the same evening. */
export function dayStart(now = Date.now()) {
  const d = new Date(now);
  if (d.getHours() < HOUR) d.setDate(d.getDate() - 1);
  return d.setHours(HOUR, 0, 0, 0);
}

/* Checked every half minute and whenever the app comes back, since a sleeping iPad runs no timers. */
const watch = (fn: () => void) => {
  const t = setInterval(fn, 30_000);
  document.addEventListener("visibilitychange", fn);
  return () => { clearInterval(t); document.removeEventListener("visibilitychange", fn); };
};
/** Moves on at 03:00 by itself. Infinity on the server, which can't know the reader's clock. */
export const useDayStart = () => useSyncExternalStore(watch, () => dayStart(), () => Infinity);
