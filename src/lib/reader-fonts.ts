export type ReaderFont = { id: string; name: string; stack: string; /** must exist on the device */ system?: string };

/**
 * The faces Apple Books offers that ship with iOS and iPadOS, plus open-source
 * book faces served by the app. Apple also licenses Canela, Proxima Nova and
 * Publico; those can't be redistributed, so they are not here.
 */
export const READER_FONTS: ReaderFont[] = [
  { id: "original", name: "Original", stack: "" },
  { id: "literata", name: "Literata", stack: "var(--font-literata), Georgia, serif" },
  { id: "source-serif", name: "Source Serif", stack: "var(--font-source-serif), Georgia, serif" },
  { id: "garamond", name: "Garamond", stack: "var(--font-garamond), Georgia, serif" },
  { id: "vollkorn", name: "Vollkorn", stack: "var(--font-vollkorn), Georgia, serif" },
  { id: "bitter", name: "Bitter", stack: "var(--font-bitter), Georgia, serif" },
  { id: "athelas", name: "Athelas", stack: "Athelas, Georgia, serif", system: "Athelas" },
  { id: "charter", name: "Charter", stack: "Charter, Georgia, serif", system: "Charter" },
  { id: "georgia", name: "Georgia", stack: "Georgia, serif", system: "Georgia" },
  { id: "iowan", name: "Iowan", stack: "'Iowan Old Style', Georgia, serif", system: "Iowan Old Style" },
  { id: "new-york", name: "New York", stack: "ui-serif, Georgia, serif", system: "ui-serif" },
  { id: "palatino", name: "Palatino", stack: "Palatino, 'Palatino Linotype', serif", system: "Palatino" },
  { id: "times", name: "Times New Roman", stack: "'Times New Roman', Times, serif", system: "Times New Roman" },
  { id: "avenir", name: "Avenir Next", stack: "'Avenir Next', sans-serif", system: "Avenir Next" },
  { id: "san-francisco", name: "San Francisco", stack: "-apple-system, system-ui, sans-serif", system: "-apple-system" },
  { id: "seravek", name: "Seravek", stack: "Seravek, sans-serif", system: "Seravek" },
  { id: "atkinson", name: "Atkinson Hyperlegible", stack: "var(--font-atkinson), sans-serif" },
];

export const fontById = (id: string) => READER_FONTS.find((f) => f.id === id) ?? READER_FONTS[1];

/** Hides faces this device doesn't have, by comparing widths against two fallbacks. */
export function availableFonts(): ReaderFont[] {
  const ctx = document.createElement("canvas").getContext("2d");
  if (!ctx) return READER_FONTS;
  const width = (family: string) => {
    ctx.font = `72px ${family}`;
    return ctx.measureText("Árvíztűrő tükörfúrógép mmwwii").width;
  };
  const mono = width("monospace"), cursive = width("cursive");
  return READER_FONTS.filter((f) => {
    if (!f.system) return true;
    const name = /^(ui-serif|-apple-system)$/.test(f.system) ? f.system : `"${f.system}"`;
    return width(`${name}, monospace`) !== mono || width(`${name}, cursive`) !== cursive;
  });
}
