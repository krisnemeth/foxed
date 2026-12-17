import type { Notes } from "@/lib/settings";
import type { Spot } from "./section";

type Page = {
  /** where this page starts in the flow, and how wide its column is */
  from: number; column: number;
  /** the column's place on the sheet */
  left: number; top: number; width: number; height: number;
  side: "left" | "right"; tool: Exclude<Notes, "off">; size: number;
  /** words that were already written here; anything else is being written now */
  before: Set<string> | null;
};

/** The same word is always written the same way, so a page looks as it did when you left it. */
const hand = (word: string) => {
  let h = 2166136261;
  for (const c of word) h = Math.imul(h ^ c.codePointAt(0)!, 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); h ^= h >>> 16;
    return ((h >>> 0) % 10000) / 5000 - 1;
  };
};
const SVG = "http://www.w3.org/2000/svg";

/** A line drawn without a ruler: it wanders a little, and never quite where you'd expect. */
function stroke(x0: number, y0: number, x1: number, y1: number, shake: number, r: () => number) {
  const steps = Math.max(2, Math.round(Math.abs(x1 - x0) / 34));
  const at = Array.from({ length: steps + 1 }, (_, i) => {
    const t = i / steps, ends = i === 0 || i === steps ? 0.4 : 1;
    return [x0 + (x1 - x0) * t + r() * 3 * (ends === 1 ? 1 : 0), y0 + (y1 - y0) * t * t + r() * shake * ends];
  });
  let d = `M${at[0][0].toFixed(1)} ${at[0][1].toFixed(1)}`;
  for (let i = 1; i < at.length - 1; i++) {
    const [x, y] = at[i], [nx, ny] = at[i + 1];
    d += `Q${x.toFixed(1)} ${y.toFixed(1)} ${((x + nx) / 2).toFixed(1)} ${((y + ny) / 2).toFixed(1)}`;
  }
  const [x, y] = at[at.length - 1];
  return `${d}L${x.toFixed(1)} ${y.toFixed(1)}`;
}

/** Each word's translation in the outer margin, level with it, with a line from one to the other. */
export function drawNotes(sheet: HTMLElement, spots: Spot[], p: Page): Set<string> {
  const written = new Set<string>(), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const here = spots.filter((s) => s.left >= p.from - 4 && s.right <= p.from + p.column + 12).sort((a, b) => (Math.abs(a.bottom - b.bottom) > 6 ? a.bottom - b.bottom : a.left - b.left));
  if (!here.length) return written;
  const svg = document.createElementNS(SVG, "svg");
  svg.setAttribute("width", String(p.width));
  svg.setAttribute("height", String(p.height));
  svg.style.cssText = `position:absolute;inset:0;fill:none;stroke:var(--${p.tool});stroke-linecap:round;stroke-linejoin:round;${p.tool === "pencil" ? "opacity:.75;" : "opacity:.85;"}`;
  sheet.append(svg);
  const edge = 14, near = 12;
  const room = p.side === "left" ? p.left - edge - near : p.width - p.left - p.column - edge - near;
  let floor = 8;
  for (const s of here) {
    // Once a page is enough: the second "nap" needs no second note.
    if (written.has(s.key)) continue;
    const r = hand(s.key);
    const left = p.left + s.left - p.from, right = p.left + s.right - p.from, line = p.top + s.bottom - 1;
    const size = Math.max(17, Math.min(23, p.size * (p.tool === "pencil" ? 1.04 : 0.96)));
    const note = document.createElement("div");
    note.lang = "en";
    note.textContent = s.note;
    note.style.cssText = `position:absolute;${p.side === "left" ? `left:${edge}px;text-align:right` : `right:${edge}px;text-align:left`};width:${room}px;font:${size}px/1.02 var(--font-${p.tool}),cursive;color:var(--${p.tool});overflow-wrap:anywhere;hyphens:none;transform:rotate(${(r() < 0 ? -1 : 1) * (1.2 + Math.abs(r()) * 1.6)}deg);transform-origin:${p.side === "left" ? "100%" : "0"} 50%;`;
    sheet.append(note);
    const h = note.offsetHeight;
    // Level with the word, or just under the last note if two words are close together.
    const top = Math.max(floor, (p.top + s.top + line) / 2 - h / 2);
    if (top + h > p.height - 8) { note.remove(); continue; }
    note.style.top = `${top}px`;
    floor = top + h + 3;
    written.add(s.key);

    const out = p.side === "left", from = out ? right : left, to = out ? p.left - near + 4 : p.left + p.column + near - 4;
    const target = Math.max(line, top + Math.min(h / 2, size)) === line ? line : top + Math.min(h / 2, size * 0.8);
    const paths = [
      // Twice under the word, as one does, and then off to the margin.
      { d: stroke(left - 1, line + 1.5, right + 2, line + 1 + r(), 0.9, r), w: 1.5 },
      { d: stroke(from, line, to, target, 1.5, r), w: 1.15 },
    ];
    const fresh = !!p.before && !p.before.has(s.key) && !still;
    paths.forEach(({ d, w }, i) => {
      const path = document.createElementNS(SVG, "path");
      path.setAttribute("d", d);
      path.setAttribute("stroke-width", String(p.tool === "pencil" ? w : w * 1.1));
      svg.append(path);
      if (!fresh) return;
      const len = path.getTotalLength();
      path.animate([{ strokeDasharray: `${len} ${len}`, strokeDashoffset: len }, { strokeDasharray: `${len} ${len}`, strokeDashoffset: 0 }], { duration: i ? 380 : 180, delay: i ? 180 : 0, easing: "ease-out", fill: "backwards" });
    });
    if (fresh) note.animate([{ clipPath: "inset(-20% 100% -20% -5%)" }, { clipPath: "inset(-20% -5% -20% -5%)" }], { duration: 520, delay: 480, easing: "ease-out", fill: "backwards" });
  }
  return written;
}
