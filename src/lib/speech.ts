"use client";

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
/** Uses the voices built into the device, so it is free and works offline. Resolves when speech ends. */
export async function speak(text: string, lang: string, rate = 0.9): Promise<void> {
  const s = synth();
  if (!s) throw new Error("This browser can't read aloud.");
  const me = ++turn;
  // Safari: play like a book or a song does, rather than as a sound effect.
  const session = (navigator as Navigator & { audioSession?: { type: string } }).audioSession;
  if (session) try { session.type = "playback"; } catch {}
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

export const hush = () => { turn++; current = null; synth()?.cancel(); };
