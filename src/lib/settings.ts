import { DEFAULT_THEME, themeById, THEMES } from "./themes";

export const TURNS = [
  { id: "curl", name: "Curl" },
  { id: "slide", name: "Slide" },
  { id: "fade", name: "Fast Fade" },
  { id: "scroll", name: "Scroll" },
  { id: "none", name: "None" },
] as const;
export type Turn = (typeof TURNS)[number]["id"];

export const NOTES = ["off", "pencil", "pen"] as const;
export type Notes = (typeof NOTES)[number];

export type ReaderSettings = {
  theme: string;
  /** the theme the light/dark button goes back to */
  altTheme: string;
  font: string; turn: Turn;
  fontSize: number; bold: boolean;
  lineHeight: number; letterSpacing: number; wordSpacing: number;
  /** page margin as a share of page width */
  margin: number;
  justify: boolean; hyphenate: boolean;
  columns: "auto" | "one" | "two";
  showSaved: boolean;
  /** translations of saved words written in the margin, where two pages are open */
  notes: Notes;
  /** minutes to read a day, 0 for no goal */
  goal: number;
};

export const DEFAULT_SETTINGS: ReaderSettings = {
  theme: DEFAULT_THEME, altTheme: "night", font: "literata", turn: "curl",
  fontSize: 19, bold: false, lineHeight: 1.5, letterSpacing: 0, wordSpacing: 0,
  margin: 0.08, justify: true, hyphenate: true, columns: "auto", showSaved: true, notes: "off", goal: 0,
};

export const LIMITS = {
  fontSize: [13, 40, 1],
  lineHeight: [1.1, 2.2, 0.05],
  letterSpacing: [-0.03, 0.12, 0.005],
  wordSpacing: [-0.1, 0.5, 0.02],
  margin: [0.03, 0.2, 0.005],
  goal: [0, 240, 15],
} as const;

/** Accepts anything (old rows, a hostile client) and returns valid settings. */
export function cleanSettings(input: unknown): ReaderSettings {
  const raw = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const out = { ...DEFAULT_SETTINGS };
  if (THEMES.some((t) => t.id === raw.theme)) out.theme = raw.theme as string;
  if (THEMES.some((t) => t.id === raw.altTheme)) out.altTheme = raw.altTheme as string;
  if (themeById(out.altTheme).dark === themeById(out.theme).dark) out.altTheme = themeById(out.theme).dark ? DEFAULT_THEME : "night";
  if (typeof raw.font === "string" && /^[a-z0-9-]{1,40}$/.test(raw.font)) out.font = raw.font;
  if (TURNS.some((t) => t.id === raw.turn)) out.turn = raw.turn as Turn;
  if (raw.columns === "one" || raw.columns === "two") out.columns = raw.columns;
  if (NOTES.some((n) => n === raw.notes)) out.notes = raw.notes as Notes;
  for (const k of ["bold", "justify", "hyphenate", "showSaved"] as const)
    if (typeof raw[k] === "boolean") out[k] = raw[k];
  for (const k of Object.keys(LIMITS) as (keyof typeof LIMITS)[]) {
    const v = raw[k];
    if (typeof v === "number" && Number.isFinite(v)) out[k] = Math.min(LIMITS[k][1], Math.max(LIMITS[k][0], v));
  }
  out.goal = Math.round(out.goal / LIMITS.goal[2]) * LIMITS.goal[2];
  return out;
}

/** Picks a theme, remembering the last one of the other kind for the light/dark button. */
export const withTheme = (s: ReaderSettings, id: string): ReaderSettings =>
  ({ ...s, theme: id, altTheme: themeById(id).dark === themeById(s.theme).dark ? s.altTheme : s.theme });
