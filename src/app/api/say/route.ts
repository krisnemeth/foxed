import demo from "@/lib/demo-lookups.json";
import { currentUser } from "@/lib/auth-server";
import { read, VOICES, warm, type Spoken, type Voice } from "@/lib/voice/engine";

export const maxDuration = 60;

/** What the landing page can say to someone without an account: the words on its sample pages. */
const open = new Set(Object.entries(demo as Record<string, { entries: { word: string }[] }>)
  .flatMap(([word, { entries }]) => [word, ...entries.map((e) => e.word)]).map((w) => w.toLocaleLowerCase("hu")));

/** Reads a word or a short phrase aloud. The answer never changes, so browsers and Vercel's cache keep it. */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  // Asked for when a book opens, so the model is loaded before the first word is.
  if (q.has("wake")) { await warm().catch(() => {}); return new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } }); }
  const text = (q.get("text") ?? "").trim(), lang = q.get("lang") ?? "", voice = q.get("voice") ?? "";
  if (!text || text.length > 160 || !/\p{L}/u.test(text) || !["hu", "en"].includes(lang) || !Object.hasOwn(VOICES, voice)) return Response.json({ error: "Nothing to read." }, { status: 400 });
  if (!(lang === "hu" && open.has(text.toLocaleLowerCase("hu"))) && !(await currentUser())) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  let sound: Buffer;
  try { sound = await read(text, lang as Spoken, voice as Voice); }
  catch (e) {
    console.error("[say]", e);
    return Response.json({ error: "The voice isn't available." }, { status: 503 });
  }
  const headers = new Headers({ "Content-Type": "audio/wav", "Accept-Ranges": "bytes", "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable" });
  // Safari asks for sound in pieces, and won't play it from a server that doesn't answer in pieces.
  const range = /^bytes=(\d+)-(\d*)$/.exec(req.headers.get("range") ?? "");
  if (range) {
    const from = Number(range[1]), to = Math.min(range[2] ? Number(range[2]) : Infinity, sound.length - 1);
    if (from > to) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${sound.length}` } });
    headers.set("Content-Range", `bytes ${from}-${to}/${sound.length}`);
    return new Response(new Uint8Array(sound.subarray(from, to + 1)), { status: 206, headers });
  }
  return new Response(new Uint8Array(sound), { headers });
}
