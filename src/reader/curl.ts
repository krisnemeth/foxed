import type { Face } from "./face";

/**
 * A page curl on live text. Lifting paper by its edge point G to a finger at P
 * creases it along the perpendicular bisector of GP. So: clip the sheet at that
 * line, and draw its back reflected across the same line. Everything is a
 * transform, a clip polygon and a few gradient strips, and the text stays text.
 */
type Pt = [number, number];
// Set per theme in globals.css.
const FOLD_UNDER = "var(--fold-under)", FOLD_BACK = "var(--fold-back)";

/** Keeps the part of a polygon on one side of the crease. */
function cut(poly: Pt[], m: Pt, n: Pt, keep: 1 | -1): Pt[] {
  const side = (p: Pt) => keep * ((p[0] - m[0]) * n[0] + (p[1] - m[1]) * n[1]);
  const out: Pt[] = [];
  poly.forEach((a, i) => {
    const b = poly[(i + 1) % poly.length], sa = side(a), sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa * sb < 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  });
  return out;
}
const polygon = (pts: Pt[]) =>
  pts.length > 2 ? `polygon(${pts.map(([x, y]) => `${x.toFixed(2)}px ${y.toFixed(2)}px`).join(",")})` : "polygon(0 0,0 0,0 0)";

export type Leaf = {
  /** sheet being turned, the sheet it uncovers, and its reverse side */
  front: Face; under: Face; back: Face;
  w: number; h: number;
  /** where the turning sheet sits in the stage */
  x: number;
  /** the back carries its own page (two-page spreads) rather than show-through */
  printedBack: boolean;
};

export function drawCurl(leaf: Leaf, progress: number, gripY: number, lift: number) {
  const { w, h, x, front, under, back, printedBack } = leaf;
  const p = Math.max(0, Math.min(1, progress));
  let px = w - 2 * w * p;
  let py = gripY + lift;
  // Paper doesn't stretch: the grip can be no further from either end of the spine than it started.
  for (let i = 0; i < 4; i++) for (const sy of [0, h]) {
    const reach = Math.hypot(w, gripY - sy), d = Math.hypot(px, py - sy);
    if (d > reach) { px *= reach / d; py = sy + ((py - sy) * reach) / d; }
  }
  const dx = w - px, dy = gripY - py, len = Math.hypot(dx, dy);
  const n: Pt = len > 0.01 ? [dx / len, dy / len] : [1, 0];
  const m: Pt = [(w + px) / 2, (gripY + py) / 2];
  const angle = Math.atan2(n[1], n[0]);
  const raised = len / 2;

  front.el.style.clipPath = polygon(cut([[0, 0], [w, 0], [w, h], [0, h]], m, n, -1));

  // Its shadow strip is far taller than the page, and must not fall on the desk.
  under.el.style.clipPath = polygon([[0, 0], [w, 0], [w, h], [0, h]]);

  const dot = 2 * (m[0] * n[0] + m[1] * n[1]);
  const reflect = new DOMMatrix([1 - 2 * n[0] ** 2, -2 * n[0] * n[1], -2 * n[0] * n[1], 1 - 2 * n[1] ** 2, dot * n[0], dot * n[1]]);
  const mirror = new DOMMatrix(printedBack ? [-1, 0, 0, 1, w, 0] : [1, 0, 0, 1, 0, 0]);
  // The lifted part of the sheet, and beside its free edge (and nowhere past the tip of the fold) room for its shadow.
  const sheet = cut([[0, 0], [w, 0], [w, h], [0, h]], m, n, 1);
  let top = 0, low = 0;
  const flap = sheet.flatMap((a, i): Pt[] => {
    const b = sheet[(i + 1) % sheet.length];
    if (Math.min(a[0], b[0]) < w - 0.01 || b[1] <= a[1]) return [a];
    [top, low] = [a[1], b[1]];
    return [a, [w + 36, top], [w + 36, low]];
  });
  back.el.style.transform = new DOMMatrix().translate(x, 0).multiply(reflect).multiply(mirror).toString();
  back.el.style.clipPath = polygon(printedBack ? flap.map(([a, b]) => [w - a, b]) : flap);

  const strip = (face: Face, width: number, background: string, opacity: number, pre?: DOMMatrix) => {
    const s = face.fold.style;
    s.display = "block";
    s.background = background;
    s.opacity = String(opacity);
    s.width = `${Math.max(1, width)}px`;
    s.transform = (pre ?? new DOMMatrix()).translate(m[0], m[1]).rotate((angle * 180) / Math.PI).toString();
  };
  const ease = Math.min(1, raised / 60) * Math.min(1, (1 - p) * 6);
  strip(under, Math.min(w * 0.22, raised * 0.8), FOLD_UNDER, ease);
  strip(back, Math.min(w * 0.34, raised), FOLD_BACK, Math.min(1, raised / 40), mirror);

  const e = back.edge.style;
  e.display = "block";
  e.left = printedBack ? "-36px" : `${w}px`;
  e.background = printedBack ? "var(--edge-left)" : "var(--edge-right)";
  e.opacity = String(ease);
  const soft = Math.min(48, (low - top) / 2);
  e.maskImage = e.webkitMaskImage = `linear-gradient(transparent ${top}px,#000 ${top + soft}px,#000 ${low - soft}px,transparent ${low}px)`;
}
