export type Pair = {
  id: string; name: string; display: string; text: string;
  weight: number; tracking: string; leading: number; note: string;
};

export const PAIRS: Pair[] = [
  { id: "young", name: "Young Serif + Instrument Sans", display: "var(--font-young)", text: "var(--font-instrument)", weight: 400, tracking: "-0.025em", leading: 1, note: "Heavy old-style letters, like the title page of a cloth-bound novel." },
  { id: "literata", name: "Literata + Hanken Grotesk", display: "var(--font-literata)", text: "var(--font-hanken)", weight: 600, tracking: "-0.03em", leading: 1.02, note: "Literata was drawn for e-readers. The app and the page feel like one thing." },
  { id: "bitter", name: "Bitter + Atkinson Hyperlegible", display: "var(--font-bitter)", text: "var(--font-atkinson)", weight: 700, tracking: "-0.035em", leading: 1, note: "A sturdy slab made for screens, with the most legible sans there is." },
  { id: "alegreya", name: "Alegreya + Alegreya Sans", display: "var(--font-alegreya)", text: "var(--font-alegreya-sans)", weight: 800, tracking: "-0.02em", leading: 0.95, note: "One family drawn for literature. Lively, calligraphic, a little folk." },
  { id: "bricolage", name: "Bricolage Grotesque + Literata", display: "var(--font-bricolage)", text: "var(--font-literata)", weight: 700, tracking: "-0.04em", leading: 0.96, note: "Flipped: a characterful sans up top, bookish text below." },
  { id: "garamond", name: "EB Garamond + Instrument Sans", display: "var(--font-garamond)", text: "var(--font-instrument)", weight: 500, tracking: "-0.03em", leading: 0.98, note: "The quiet classic. Elegant and light on the page." },
];

export const DEFAULT_PAIR = "young";

export const pairCss = PAIRS.map((p) =>
  `${p.id === DEFAULT_PAIR ? ":root," : ""}[data-pair="${p.id}"]{--display:${p.display};--text:${p.text};--display-weight:${p.weight};--display-tracking:${p.tracking};--display-leading:${p.leading}}`).join("\n");
