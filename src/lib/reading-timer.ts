"use client";
import { useSyncExternalStore } from "react";
import { api } from "./api";
import { dayStart } from "./today";

/**
 * How long this sitting has lasted. It counts while a book is open and on screen: a locked phone or a closed
 * app hides the page, which stops it. On a computer the window must also be the one in use, and since a web page
 * can't see the screen dim, five minutes without touching anything counts as having walked away.
 */
const IDLE = 5 * 60_000;
/** A shorter break than this carries on the same sitting. */
const BREAK = 10 * 60_000;
/** Timers stop while a laptop sleeps. A longer gap than this between two beats was sleep, not reading. */
const SLEPT = 5_000;
const KEY = "marginalia-sitting";

type Row = { id: string; bookId: string; day: string; ms: number };
type Sitting = { ms: number; last: number; row: Row | null };

let now: Sitting = { ms: 0, last: 0, row: null };
const watchers = new Set<() => void>();

/** A reading day as YYYY-MM-DD: today, or some days ago. */
export const readingDay = (ago = 0) => {
  const d = new Date(dayStart());
  d.setDate(d.getDate() - ago);
  return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, "0")).join("-");
};
const load = (): Sitting => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) ?? "") as Sitting;
    if (s.ms >= 0 && Date.now() - s.last < BREAK) return s;
  } catch {}
  return { ms: 0, last: 0, row: null };
};
const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(now)); } catch {} };
export const forgetSitting = () => { try { localStorage.removeItem(KEY); } catch {} };

/** Starts counting for a book; returns what stops it. */
export function timeReading(bookId: string) {
  const computer = matchMedia("(hover: hover) and (pointer: fine)");
  let beat = Date.now(), touched = beat, kept = 0, sent = 0, sentAt = beat;
  now = load();
  watchers.forEach((f) => f());

  const send = (leaving = false) => {
    const row = now.row, seconds = Math.floor((row?.ms ?? 0) / 1000);
    sentAt = Date.now();
    if (!row || seconds < 10 || seconds === sent) return;
    const json = { id: row.id, bookId: row.bookId, day: row.day, seconds };
    sent = seconds;
    if (leaving) navigator.sendBeacon("/api/reading", new Blob([JSON.stringify(json)], { type: "application/json" }));
    // Every report holds the whole sitting so far, so the next one makes up for one that got lost.
    else void api("/api/reading", { method: "POST", json }).catch(() => { if (now.row === row) sent = 0; });
  };
  const reading = (t: number) =>
    document.visibilityState === "visible" && (!computer.matches || (document.hasFocus() && t - touched < IDLE));

  const tick = () => {
    const t = Date.now(), passed = t - beat;
    beat = t;
    if (passed < 0 || passed > SLEPT || !reading(t)) return;
    if (now.last && t - now.last > BREAK) { send(); now = { ms: 0, last: 0, row: null }; }
    const day = readingDay();
    if (now.row && (now.row.bookId !== bookId || now.row.day !== day)) { send(); now.row = null; }
    if (!now.row) { now.row = { id: crypto.randomUUID(), bookId, day, ms: 0 }; sent = 0; }
    const shown = Math.floor(now.ms / 1000);
    now.ms += passed;
    now.row.ms += passed;
    now.last = t;
    if (t - kept > 5_000) { kept = t; keep(); }
    if (t - sentAt > 60_000) send();
    if (Math.floor(now.ms / 1000) !== shown) watchers.forEach((f) => f());
  };
  const touch = () => { touched = Date.now(); };
  const pause = () => { if (document.visibilityState === "hidden") { keep(); send(true); } };

  const abort = new AbortController(), on = { signal: abort.signal, capture: true, passive: true };
  for (const e of ["pointerdown", "pointermove", "keydown", "wheel", "focus"]) addEventListener(e, touch, on);
  document.addEventListener("visibilitychange", pause, on);
  addEventListener("pagehide", () => { keep(); send(true); }, on);
  const timer = setInterval(tick, 500);
  return () => { clearInterval(timer); abort.abort(); keep(); send(true); };
}

/** For the landing page: the clock runs from some minutes in, and nothing is kept or sent. Returns what stops it. */
export function pretendReading(minutes: number) {
  let beat = Date.now();
  now = { ms: minutes * 60_000, last: beat, row: { id: "", bookId: "", day: readingDay(), ms: minutes * 60_000 } };
  watchers.forEach((f) => f());
  const timer = setInterval(() => {
    const t = Date.now();
    if (document.visibilityState === "visible" && t - beat < SLEPT) { now.ms += t - beat; now.row!.ms += t - beat; watchers.forEach((f) => f()); }
    beat = t;
  }, 500);
  return () => { clearInterval(timer); now = { ms: 0, last: 0, row: null }; };
}

const watch = (f: () => void) => { watchers.add(f); return () => { watchers.delete(f); }; };
/** Whole seconds, or whole minutes where a running second hand would distract. */
export const useSitting = (unit: 1 | 60 = 1) => useSyncExternalStore(watch, () => Math.floor(now.ms / 1000 / unit), () => 0);
/** The stretch being read now, as the server knows it, and how long it is if it belongs to today. */
export const currentRow = () => now.row?.id;
export const useRowSeconds = () => useSyncExternalStore(watch, () => (now.row?.day === readingDay() ? Math.floor(now.row.ms / 1000) : 0), () => 0);
