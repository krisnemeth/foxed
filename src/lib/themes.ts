/**
 * Kindle Colorsoft's Kaleido 3 panel shows 4,096 colours: 16 steps each of red,
 * green and blue. That is exactly the set of three-digit hex codes, so every
 * colour here is written as one. Please keep it that way when adding themes.
 */
export type Theme = {
  id: string;
  name: string;
  dark: boolean;
  /** the sheet of paper, and what it rests on */
  page: string; desk: string;
  ink: string; soft: string; line: string;
  /** Kindle's four highlighters, one per word class */
  noun: string; verb: string; adj: string; other: string;
};

export const THEMES: Theme[] = [
  { id: "colorsoft", name: "Soft Color", dark: false, page: "#eee", desk: "#ddd", ink: "#222", soft: "#555", line: "#bbb", noun: "#9ce", verb: "#fa7", adj: "#fab", other: "#fd6" },
  { id: "tattoo", name: "Tattoo", dark: false, page: "#edc", desk: "#dcb", ink: "#212", soft: "#534", line: "#ba9", noun: "#7ba", verb: "#d65", adj: "#d9a", other: "#da4" },
  { id: "micro", name: "Micrographics", dark: false, page: "#fff", desk: "#eee", ink: "#111", soft: "#555", line: "#ccc", noun: "#bde", verb: "#f84", adj: "#dce", other: "#df5" },
  { id: "tarot", name: "Tarot", dark: false, page: "#ffe", desk: "#bcd", ink: "#123", soft: "#456", line: "#aab", noun: "#8bd", verb: "#f75", adj: "#e9b", other: "#fc3" },
  { id: "light", name: "Light Academia", dark: false, page: "#fed", desk: "#dcb", ink: "#432", soft: "#654", line: "#cba", noun: "#abc", verb: "#da7", adj: "#dab", other: "#db6" },
  { id: "dark", name: "Dark Academia", dark: true, page: "#322", desk: "#211", ink: "#edc", soft: "#ba9", line: "#544", noun: "#355", verb: "#832", adj: "#645", other: "#751" },
  { id: "dusk", name: "Dusk", dark: true, page: "#223", desk: "#112", ink: "#dde", soft: "#99b", line: "#445", noun: "#257", verb: "#842", adj: "#746", other: "#751" },
  { id: "night", name: "Night", dark: true, page: "#111", desk: "#000", ink: "#ccc", soft: "#999", line: "#333", noun: "#246", verb: "#731", adj: "#635", other: "#640" },
];

export const DEFAULT_THEME = "colorsoft";
export const themeById = (id: string) => THEMES.find((t) => t.id === id) ?? THEMES[0];

export const themeVars = (t: Theme): Record<string, string> => ({
  "--page": t.page, "--desk": t.desk, "--ink": t.ink, "--soft": t.soft, "--line": t.line,
  "--noun": t.noun, "--verb": t.verb, "--adj": t.adj, "--other": t.other,
});

export const themeCss = THEMES.map((t) =>
  `${t.id === DEFAULT_THEME ? ":root," : ""}[data-theme="${t.id}"]{color-scheme:${t.dark ? "dark" : "light"};--pencil:${t.dark ? "#bbb" : "#555"};--pen:${t.dark ? "#9be" : "#249"};--sheen:${t.dark ? 0.05 : 0.5};--bar:${t.dark ? t.desk : t.ink};--bar-ink:${t.dark ? t.ink : t.page};--ink-flip:${t.dark ? "invert(1)" : "none"};${
    Object.entries(themeVars(t)).map(([k, v]) => `${k}:${v}`).join(";")}}`).join("\n");

/** Runs before first paint, so a saved theme never flashes the default. The landing page always wears the default. */
export const themeScript = `(function(){try{var d=document.documentElement,t=localStorage.getItem("marginalia-theme"),p=localStorage.getItem("marginalia-pair"),c=${
  JSON.stringify(Object.fromEntries(THEMES.map((t) => [t.id, t.desk])))};if(t&&c[t]&&location.pathname!=="/"){d.dataset.theme=t}if(p){d.dataset.pair=p}
var m=document.createElement("meta");m.name="theme-color";m.content=c[d.dataset.theme]||c.${DEFAULT_THEME};document.head.appendChild(m)}catch(e){}})()`;

/** `#223` darkened by the reader's own brightness control. */
const dimmed = (hex: string, dim: number) =>
  dim ? `#${[...hex.slice(1)].map((c) => Math.round(parseInt(c + c, 16) * (1 - dim)).toString(16).padStart(2, "0")).join("")}` : hex;

export const savedTheme = () => { try { return localStorage.getItem("marginalia-theme") ?? DEFAULT_THEME; } catch { return DEFAULT_THEME; } };

/**
 * Sets the theme, and which of its two papers the screen is showing at the top. iOS takes the status bar's colour
 * from the theme-color tag, the background of html and body, or a strip fixed at the top, depending on its version, so all agree.
 */
export function applyTheme(id: string, surface: "desk" | "page" = "desk", dim = 0, keep = true) {
  const t = themeById(id), root = document.documentElement;
  root.dataset.theme = t.id;
  root.dataset.surface = surface;
  if (keep) try { localStorage.setItem("marginalia-theme", t.id); } catch {}
  // On an iPad the menu is a bar of page colour across the top.
  const bar = document.querySelector<HTMLElement>("[data-top-bar]")?.offsetHeight;
  const colour = dimmed(t[bar ? "page" : surface], dim);
  // The page itself covers these two, so they only ever show beside it: in the status bar.
  for (const el of [root, document.body]) el.style.backgroundColor = dim ? colour : "";
  paintTop(colour);
  // While the brightness is being dragged iOS misses most of the steps, often the last one too. Say it again once it rests.
  clearTimeout(settled);
  settled = window.setTimeout(() => paintTop(colour), 400);
}

let settled = 0;
function paintTop(colour: string) {
  // iOS can miss a changed value. It does notice a tag, or a strip, that wasn't there before.
  document.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
  document.head.append(Object.assign(document.createElement("meta"), { name: "theme-color", content: colour }));
  const strip = document.querySelector<HTMLElement>(".status-bar");
  if (strip) {
    strip.style.display = "none";
    strip.style.backgroundColor = colour;
    void strip.offsetHeight;
    strip.style.display = "";
  }
}
