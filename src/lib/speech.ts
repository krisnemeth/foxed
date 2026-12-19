"use client";
import { useSyncExternalStore } from "react";

const CODES: Record<string, string> = { hu: "hu-HU", en: "en-US", de: "de-DE", fr: "fr-FR", es: "es-ES", it: "it-IT" };

const synth = () => ("speechSynthesis" in globalThis ? speechSynthesis : null);
// The first time anyone asks, the list is empty and only starts loading. Ask now, so it's there for the first tap.
synth()?.getVoices();

/** The list can take a second or two to arrive, so keep looking rather than trust one event. */
async function voices(): Promise<SpeechSynthesisVoice[]> {
  for (let i = 0; i < 30 && !speechSynthesis.getVoices().length; i++) await new Promise((r) => setTimeout(r, 100));
  return speechSynthesis.getVoices();
}

const voiceIn = (list: SpeechSynthesisVoice[], lang: string) => {
  const rank = (v: SpeechSynthesisVoice) => (/premium|enhanced|natural/i.test(v.voiceURI + v.name) ? 2 : 0) + (v.localService ? 1 : 0);
  return list.filter((v) => v.lang.toLowerCase().replace("_", "-").startsWith(lang)).sort((a, b) => rank(b) - rank(a))[0];
};

export const NO_VOICE = "This device has no voice for that language. On iPhone and iPad, add one in Settings › Accessibility › Read & Speak › Voices.";
const SILENT = "The device didn't start speaking. Check the volume and try again.";

/** Held here because browsers drop an utterance nobody refers to, and its end never comes. */
let current: SpeechSynthesisUtterance | null = null;

/** One try. Resolves true when it has been spoken (or stopped), false if the device never started. */
function utter(text: string, lang: string, rate: number, voice: SpeechSynthesisVoice | undefined, patience: number) {
  return new Promise<boolean>((ok, fail) => {
    const u = new SpeechSynthesisUtterance(text);
    if (voice) u.voice = voice;
    u.lang = voice?.lang || CODES[lang] || lang;
    u.rate = rate;
    const late = setTimeout(() => { if (current === u) current = null; ok(false); }, patience);
    const done = (r: boolean) => { clearTimeout(late); if (current === u) current = null; ok(r); };
    u.onstart = () => clearTimeout(late);
    u.onend = () => done(true);
    u.onerror = (e) => {
      // Stopped by us, for another word. If we didn't stop it, the device dropped it: let the caller try again.
      if (e.error === "canceled" || e.error === "interrupted") return done(current !== u);
      clearTimeout(late);
      fail(new Error(e.error === "language-unavailable" || e.error === "voice-unavailable" ? NO_VOICE : "Couldn't read that aloud. Try again."));
    };
    current = u;
    speechSynthesis.speak(u);
  });
}

let turn = 0;

/** The voice built into the device: for when there's no connection, or ours can't be reached. */
async function device(text: string, lang: string, rate: number, me: number): Promise<void> {
  const s = synth();
  if (!s) throw new Error("This browser can't read aloud.");
  const busy = s.speaking || s.pending;
  current = null;
  if (busy) s.cancel();
  // Left paused by a trip to another app, it would queue forever.
  s.resume();
  // With the voices already known there's no waiting here: Safari only speaks straight from a tap.
  let list = s.getVoices();
  if (!list.length) list = await voices();
  if (me !== turn) return;
  const voice = voiceIn(list, lang);
  if (list.length && !voice) throw new Error(NO_VOICE);
  // Speaking in the same breath as a cancel can be swallowed, so give that a moment.
  if (busy) await new Promise((r) => setTimeout(r, 60));
  if (me !== turn) return;
  if (await utter(text, lang, rate, voice, 1500) || me !== turn) return;
  s.cancel();
  await new Promise((r) => setTimeout(r, 120));
  if (me !== turn) return;
  if (!(await utter(text, lang, rate, voice, 3000)) && me === turn) throw new Error(SILENT);
}

export type Voice = "female" | "male";
const KEY = "marginalia-voice";
const watchers = new Set<() => void>();
const chosen = (): Voice => { try { return localStorage.getItem(KEY) === "male" ? "male" : "female"; } catch { return "female"; } };
export const chooseVoice = (v: Voice) => { try { localStorage.setItem(KEY, v); } catch {} watchers.forEach((f) => f()); };
/** Who reads aloud. Kept per device. */
export const useVoice = () => useSyncExternalStore((f) => { watchers.add(f); return () => { watchers.delete(f); }; }, chosen, () => "female" as Voice);

const spoken = (lang: string, text: string) => (lang === "hu" || lang === "en") && text.length <= 160 && /\p{L}/u.test(text);
const address = (text: string, lang: string, voice: Voice) => `/api/say?${new URLSearchParams({ text, lang, voice })}`;

/**
 * Words already fetched, as sound kept in memory. A tap that finds its word here plays at once, without the
 * network. The model needs most of a second for a new word, so every word on screen is asked for before its tap.
 */
const kept = new Map<string, string>();
const coming = new Map<string, Promise<string | null>>();
const KEEP = 80;
let busy = 0;
const queue: (() => void)[] = [];
const next = () => { busy--; queue.shift()?.(); };

/** Fetches a word's sound ahead of its tap. Three at a time, so a long list doesn't crowd out a tapped word. */
export function prepare(text: string, lang: string, voice: Voice = chosen()): Promise<string | null> | undefined {
  if (typeof window === "undefined" || !spoken(lang, text) || !navigator.onLine) return;
  const key = `${voice}|${lang}|${text}`;
  if (kept.has(key)) return Promise.resolve(kept.get(key)!);
  if (coming.has(key)) return coming.get(key);
  const go = () => fetch(address(text, lang, voice)).then((r) => (r.ok ? r.blob() : null)).catch(() => null).finally(next);
  const sound = new Promise<Blob | null>((ok) => { const start = () => { busy++; ok(go()); }; if (busy < 3) start(); else queue.push(start); })
    .then((blob) => {
      coming.delete(key);
      if (!blob?.size) return null;
      const url = URL.createObjectURL(blob);
      kept.set(key, url);
      // The oldest go first. One of them may still be in the player, so let it finish before letting go.
      while (kept.size > KEEP) { const [k, u] = kept.entries().next().value!; kept.delete(k); setTimeout(() => URL.revokeObjectURL(u), 30_000); }
      return url;
    });
  coming.set(key, sound);
  return sound;
}

let woken = 0;
/** The first word after a quiet spell waits seconds for the model to load. Ask for that now, while the page is read. */
export function wake() {
  if (typeof window === "undefined" || !navigator.onLine || Date.now() - woken < 4 * 60_000) return;
  woken = Date.now();
  fetch("/api/say?wake", { cache: "no-store" }).catch(() => {});
}

/** A tenth of a second of nothing. Played from the tap itself, it lets the sound that is still on its way play later. */
const SILENCE = (() => {
  const bytes = new Uint8Array(44 + 2205 * 2), v = new DataView(bytes.buffer);
  const text = (at: number, s: string) => [...s].forEach((c, i) => v.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF"); v.setUint32(4, bytes.length - 8, true); text(8, "WAVEfmt "); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
  v.setUint16(22, 1, true); v.setUint32(24, 22050, true); v.setUint32(28, 44100, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, "data"); v.setUint32(40, 2205 * 2, true);
  return `data:audio/wav;base64,${btoa(String.fromCharCode(...bytes))}`;
})();

/** One player for everything: once a tap has started it, Safari lets it go on to the next word by itself. */
let player: HTMLAudioElement | null = null;
/** The first word after a quiet spell waits for the voice to wake up. */
const PATIENCE = 20_000;

/** Our own voice. Resolves true when it has been heard (or stopped), false if it couldn't be played. */
async function recorded(text: string, lang: string, me: number) {
  const p = (player ??= new Audio()), voice = chosen(), key = `${voice}|${lang}|${text}`;
  let src = kept.get(key);
  // Not here yet: start the player from the tap itself, then hand it the word when it lands. One request, and it's kept.
  const fetching = src ? undefined : prepare(text, lang, voice);
  if (fetching) {
    p.src = SILENCE;
    p.play().catch(() => {});
    src = (await fetching) ?? undefined;
    if (me !== turn) return true;
  }
  return new Promise<boolean>((ok) => {
    const abort = new AbortController(), on = { signal: abort.signal };
    const done = (heard: boolean) => { clearTimeout(late); abort.abort(); ok(heard || me !== turn); };
    const late = setTimeout(() => { p.pause(); done(false); }, PATIENCE);
    p.addEventListener("playing", () => clearTimeout(late), on);
    p.addEventListener("ended", () => done(true), on);
    p.addEventListener("error", () => done(false), on);
    // Stopped by us, for another word or on the way out. A word that ends also pauses, and that isn't a stop.
    p.addEventListener("pause", () => { if (me !== turn) done(true); }, on);
    p.src = src ?? address(text, lang, voice);
    p.play().catch(() => done(false));
  });
}

/** Reads aloud with our own voice, or the device's if that fails. Resolves when it has been said. */
export async function speak(text: string, lang: string, rate = 0.9): Promise<void> {
  const me = ++turn;
  // Safari: play like a book or a song does, rather than as a sound effect that the silent switch turns off.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) try { session.type = "playback"; } catch {}
  synth()?.cancel();
  player?.pause();
  if (navigator.onLine && spoken(lang, text) && await recorded(text, lang, me)) return;
  if (me === turn) await device(text, lang, rate, me);
}

export const hush = () => { turn++; current = null; synth()?.cancel(); player?.pause(); };
