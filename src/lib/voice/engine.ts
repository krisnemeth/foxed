import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { InferenceSession, Tensor } from "onnxruntime-node";

/**
 * Reads text aloud with Supertonic 3, an open voice model that speaks Hungarian. It runs on our own server, so
 * nothing is paid for and no text is sent to anyone. After the Node example in github.com/supertone-inc/supertonic (MIT).
 */
export const VOICES = { female: "F1", male: "M2" } as const;
export type Voice = keyof typeof VOICES;
export type Spoken = "hu" | "en";

const file = (name: string) => join(process.cwd(), ".voice", name);
const json = async (name: string) => JSON.parse(await readFile(file(name), "utf8"));
type Style = { style_ttl: Data; style_dp: Data };
type Data = { data: unknown[]; dims: number[] };
/** More steps sound cleaner and take longer. */
const STEPS = 6;
/** Single words are for learning from, so they are said a little slower than in conversation. */
const PACE = 0.87;

async function load() {
  const open = (name: string) => InferenceSession.create(file(`${name}.onnx`));
  const [duration, encoder, estimator, vocoder, index, config, female, male] = await Promise.all([
    open("duration_predictor"), open("text_encoder"), open("vector_estimator"), open("vocoder"),
    json("unicode_indexer.json") as Promise<number[]>, json("tts.json"), json(`${VOICES.female}.json`) as Promise<Style>, json(`${VOICES.male}.json`) as Promise<Style>,
  ]);
  const tensor = ({ data, dims }: Data) => new Tensor("float32", Float32Array.from(data.flat(Infinity) as number[]), dims);
  const style = (s: Style) => ({ ttl: tensor(s.style_ttl), dp: tensor(s.style_dp) });
  return {
    duration, encoder, estimator, vocoder, index, styles: { female: style(female), male: style(male) },
    rate: config.ae.sample_rate as number, chunk: config.ae.base_chunk_size * config.ttl.chunk_compress_factor, depth: config.ttl.latent_dim * config.ttl.chunk_compress_factor,
  };
}
let model: ReturnType<typeof load> | undefined;
/** Loads the model, if this server hasn't yet. */
export const warm = async () => { await (model ??= load()); };

/** The model starts from noise. The same text always gets the same noise, so it always sounds the same. */
function noise(size: number, seed: string) {
  let a = 2166136261;
  for (const c of seed) a = Math.imul(a ^ c.codePointAt(0)!, 16777619);
  const next = () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return Float32Array.from({ length: size }, () => Math.sqrt(-2 * Math.log(next() || 1e-10)) * Math.cos(2 * Math.PI * next()));
}

/** Half the sample rate is plenty for speech and halves the download. The filter keeps the top end from folding back. */
function halve(x: Float32Array) {
  const taps = [-0.0318, 0, 0.2818, 0.5, 0.2818, 0, -0.0318];
  return Float32Array.from({ length: x.length >> 1 }, (_, i) => taps.reduce((sum, t, k) => sum + t * (x[2 * i + k - 3] ?? 0), 0));
}

/** The model leaves silence around a word. Without it, a tap is answered at once. */
function trim(x: Float32Array, rate: number) {
  const loud = (s: number) => Math.abs(s) > 0.01;
  const from = x.findIndex(loud), to = x.findLastIndex(loud);
  return from < 0 ? x : x.slice(Math.max(0, from - Math.round(rate * 0.05)), to + Math.round(rate * 0.12));
}

function wav(samples: Float32Array, rate: number) {
  const out = Buffer.alloc(44 + samples.length * 2);
  out.write("RIFF", 0); out.writeUInt32LE(36 + samples.length * 2, 4); out.write("WAVEfmt ", 8);
  out.writeUInt32LE(16, 16); out.writeUInt16LE(1, 20); out.writeUInt16LE(1, 22);
  out.writeUInt32LE(rate, 24); out.writeUInt32LE(rate * 2, 28); out.writeUInt16LE(2, 32); out.writeUInt16LE(16, 34);
  out.write("data", 36); out.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => out.writeInt16LE(Math.round(Math.max(-1, Math.min(1, s)) * 32767), 44 + i * 2));
  return out;
}

/** A WAV file of the text being read. */
export async function read(text: string, lang: Spoken, voice: Voice): Promise<Buffer> {
  model ??= load();
  const m = await model.catch((e) => { model = undefined; throw e; });
  const plain = text.normalize("NFKD").replace(/[–—‑]/g, "-").replace(/[“”„]/g, '"').replace(/[‘’]/g, "'").replace(/\s+/g, " ").trim();
  // Anything the model has no sign for is left out rather than guessed at.
  const ids = Array.from(`<${lang}>${/[.!?]$/.test(plain) ? plain : `${plain}.`}</${lang}>`, (c) => m.index[c.charCodeAt(0)] ?? -1).filter((n) => n >= 0);
  const { ttl, dp } = m.styles[voice];
  const text_ids = new Tensor("int64", BigInt64Array.from(ids, BigInt), [1, ids.length]);
  const text_mask = new Tensor("float32", new Float32Array(ids.length).fill(1), [1, 1, ids.length]);
  const seconds = Number((await m.duration.run({ text_ids, style_dp: dp, text_mask })).duration.data[0]) / PACE;
  const { text_emb } = await m.encoder.run({ text_ids, style_ttl: ttl, text_mask });

  const samples = Math.floor(seconds * m.rate), length = Math.ceil(samples / m.chunk), shape = [1, m.depth, length];
  const latent_mask = new Tensor("float32", new Float32Array(length).fill(1), [1, 1, length]);
  const one = (n: number) => new Tensor("float32", [n], [1]);
  let latent = new Tensor("float32", noise(m.depth * length, voice + text), shape);
  for (let i = 0; i < STEPS; i++) {
    const { denoised_latent } = await m.estimator.run({ noisy_latent: latent, text_emb, style_ttl: ttl, text_mask, latent_mask, total_step: one(STEPS), current_step: one(i) });
    latent = denoised_latent as typeof latent;
  }
  const { wav_tts } = await m.vocoder.run({ latent });
  return wav(trim(halve((wav_tts.data as Float32Array).slice(0, samples)), m.rate / 2), m.rate / 2);
}
