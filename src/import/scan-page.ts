/** Turns a photo of one or two book pages into clean, separate page images ready for reading. */
export type Sheet = { canvas: HTMLCanvasElement; flat: Uint8Array; width: number; height: number; picture: boolean };
export type Box = { x0: number; y0: number; x1: number; y1: number };

const canvasOf = (w: number, h: number) => Object.assign(document.createElement("canvas"), { width: w, height: h });

/** Evens out yellowed paper and the shadow at the spine by dividing by the local paper colour. */
function flatten(gray: Uint8Array, w: number, h: number) {
  const B = 8, bw = Math.ceil(w / B), bh = Math.ceil(h / B);
  let paper = new Float32Array(bw * bh);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = (y >> 3) * bw + (x >> 3), v = gray[y * w + x];
    if (v > paper[i]) paper[i] = v;
  }
  const pass = (src: Float32Array, pick: (vals: number[]) => number, r: number) => {
    const out = new Float32Array(src.length), vals: number[] = [];
    for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) {
      vals.length = 0;
      for (let j = Math.max(0, y - r); j <= Math.min(bh - 1, y + r); j++)
        for (let i = Math.max(0, x - r); i <= Math.min(bw - 1, x + r); i++) vals.push(src[j * bw + i]);
      out[y * bw + x] = pick(vals);
    }
    return out;
  };
  paper = pass(paper, (v) => Math.max(...v), 2);
  paper = pass(paper, (v) => v.reduce((a, b) => a + b, 0) / v.length, 2);
  const flat = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const fy = Math.max(0, Math.min(bh - 1.001, y / B - 0.5)), j = Math.floor(fy), ty = fy - j, j1 = Math.min(bh - 1, j + 1);
    for (let x = 0; x < w; x++) {
      const fx = Math.max(0, Math.min(bw - 1.001, x / B - 0.5)), i = Math.floor(fx), tx = fx - i, i1 = Math.min(bw - 1, i + 1);
      const p = (paper[j * bw + i] * (1 - tx) + paper[j * bw + i1] * tx) * (1 - ty) + (paper[j1 * bw + i] * (1 - tx) + paper[j1 * bw + i1] * tx) * ty;
      flat[y * w + x] = Math.min(255, (gray[y * w + x] * 255) / Math.max(1, p));
    }
  }
  return flat;
}

/** Where two facing pages meet, or null for a single page. */
function findSpine(gray: Uint8Array, flat: Uint8Array, w: number, h: number): number | null {
  if (w / h < 1.12) return null;
  const tone = new Float32Array(w), ink = new Float32Array(w);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { tone[x] += gray[y * w + x] / h; if (flat[y * w + x] < 140) ink[x] += 1 / h; }
  const usual = [...tone].sort((a, b) => a - b)[w >> 1];
  let dark = w >> 1, clear = -1, run = 0, widest = 0;
  for (let x = Math.round(w * 0.4); x < w * 0.6; x++) {
    if (tone[x] < tone[dark]) dark = x;
    run = ink[x] < 0.004 ? run + 1 : 0;
    if (run > widest) { widest = run; clear = x - (run >> 1); }
  }
  if (tone[dark] < usual * 0.93) return dark;
  return widest > w * 0.025 ? clear : null;
}

export function splitSheet(source: CanvasImageSource, sw: number, sh: number): Sheet[] {
  const scale = Math.min(1, (sw / sh > 1.12 ? 3200 : 1600) / sw);
  const w = Math.round(sw * scale), h = Math.round(sh * scale);
  const whole = canvasOf(w, h), ctx = whole.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, w, h);
  ctx.drawImage(source, 0, 0, w, h);
  const { data } = ctx.getImageData(0, 0, w, h);
  const gray = new Uint8Array(w * h);
  let sum = 0;
  for (let i = 0; i < gray.length; i++) { gray[i] = data[i * 4] * 0.3 + data[i * 4 + 1] * 0.59 + data[i * 4 + 2] * 0.11; sum += gray[i]; }
  const flat = flatten(gray, w, h);
  // Covers and full-page pictures are dark all over; a page of text is mostly paper.
  if (sum / gray.length < 165) return [{ canvas: whole, flat, width: w, height: h, picture: true }];
  const spine = findSpine(gray, flat, w, h), edge = Math.round(w * 0.0125);
  const parts = spine === null ? [[0, w]] : [[0, spine - edge], [spine + edge, w]];
  return parts.map(([a, b]) => {
    const pw = b - a, canvas = canvasOf(pw, h), part = new Uint8Array(pw * h);
    canvas.getContext("2d")!.drawImage(whole, -a, 0);
    for (let y = 0; y < h; y++) part.set(flat.subarray(y * w + a, y * w + b), y * pw);
    return { canvas, flat: part, width: pw, height: h, picture: false };
  });
}

/** The cleaned page as a picture, for the text reader. */
export function cleanCanvas(s: Sheet): HTMLCanvasElement {
  const k = s.width < 560 ? 2 : 1, c = canvasOf(s.width, s.height), ctx = c.getContext("2d")!;
  const img = ctx.createImageData(s.width, s.height);
  for (let i = 0; i < s.flat.length; i++) { img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = s.flat[i]; img.data[i * 4 + 3] = 255; }
  ctx.putImageData(img, 0, 0);
  if (k === 1) return c;
  const big = canvasOf(s.width * k, s.height * k), b = big.getContext("2d")!;
  b.imageSmoothingQuality = "high";
  b.drawImage(c, 0, 0, big.width, big.height);
  return big;
}

/** Drawings: patches of ink that no line of text accounts for. */
/** Ink that no line of text accounts for: drawings, and through `small`, scraps too little to be one. */
export function findFigures(s: Sheet, text: Box[], small?: Box[]): Box[] {
  const C = Math.max(6, Math.round(s.width / 90)), cw = Math.ceil(s.width / C), ch = Math.ceil(s.height / C);
  const count = new Uint16Array(cw * ch);
  for (let y = 0; y < s.height; y++) for (let x = 0; x < s.width; x++) if (s.flat[y * s.width + x] < 130) count[Math.floor(y / C) * cw + Math.floor(x / C)]++;
  const on = Uint8Array.from(count, (n) => (n > C * C * 0.06 ? 1 : 0));
  for (const b of text)
    for (let y = Math.max(0, Math.floor((b.y0 - 2) / C)); y <= Math.min(ch - 1, Math.floor((b.y1 + 2) / C)); y++)
      for (let x = Math.max(0, Math.floor((b.x0 - C) / C)); x <= Math.min(cw - 1, Math.floor((b.x1 + C) / C)); x++) on[y * cw + x] = 0;
  const out: Box[] = [];
  for (let i = 0; i < on.length; i++) {
    if (!on[i]) continue;
    let x0 = cw, x1 = 0, y0 = ch, y1 = 0, cells = 0;
    const stack = [i];
    on[i] = 0;
    while (stack.length) {
      const c = stack.pop()!, x = c % cw, y = (c / cw) | 0;
      cells++; x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
      for (let j = Math.max(0, y - 2); j <= Math.min(ch - 1, y + 2); j++) for (let k = Math.max(0, x - 2); k <= Math.min(cw - 1, x + 2); k++)
        if (on[j * cw + k]) { on[j * cw + k] = 0; stack.push(j * cw + k); }
    }
    const w = (x1 - x0 + 1) * C, h = (y1 - y0 + 1) * C;
    const middle = (x0 + x1 + 1) * C / 2;
    if (middle < s.width * 0.08 || middle > s.width * 0.92) continue; // shadows at the edge of the paper
    const box = { x0: Math.max(0, x0 * C - C), y0: Math.max(0, y0 * C - C), x1: Math.min(s.width, (x1 + 2) * C), y1: Math.min(s.height, (y1 + 2) * C) };
    if (cells < 8 || w < s.width * 0.05 || h < s.height * 0.025 || w / h > 12 || h / w > 6) {
      if (cells >= 2) small?.push(box);
      continue;
    }
    out.push(box);
  }
  return out;
}

/** A cut-out with the paper taken away, so drawings sit on any theme. Pictures keep their colours. */
export async function cutOut(s: Sheet, b: Box, plain: boolean): Promise<{ data: Uint8Array; type: string; ext: string } | null> {
  const w = b.x1 - b.x0, h = b.y1 - b.y0, c = canvasOf(w, h), ctx = c.getContext("2d")!;
  if (plain) {
    const img = ctx.createImageData(w, h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = s.flat[(y + b.y0) * s.width + x + b.x0], i = (y * w + x) * 4;
      // Black ink on nothing at all: the page shows through, and dark themes turn it white.
      img.data[i + 3] = 255 - Math.max(0, Math.min(255, (v - 40) * 1.35));
    }
    ctx.putImageData(img, 0, 0);
  } else ctx.drawImage(s.canvas, -b.x0, -b.y0);
  const blob = await new Promise<Blob | null>((ok) => c.toBlob(ok, plain ? "image/png" : "image/jpeg", 0.82));
  return blob && { data: new Uint8Array(await blob.arrayBuffer()), type: blob.type, ext: plain ? "png" : "jpg" };
}
