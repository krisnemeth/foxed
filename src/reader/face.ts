import type { ReaderSettings } from "@/lib/settings";
import { drawNotes } from "./scribble";
import type { WordClass } from "@/lib/word-class";
import type { Book } from "./epub";
import { paintSaved, readerCss, tagAlignment, type Saved, type Spot } from "./section";

export type PageLayout = {
  version: number; w: number; h: number; top: number; bottom: number; mx: number; gap: number;
  /** extra room in the outer margin for handwriting */
  note: number;
  settings: ReaderSettings;
};

const div = (css: string, parent?: HTMLElement) => {
  const el = document.createElement("div");
  el.style.cssText = css;
  parent?.append(el);
  return el;
};
const FILL = "position:absolute;inset:0;";

/** Width of the text on a page. */
export const column = (l: PageLayout) => l.w - 2 * l.mx - l.note;

/** One sheet of paper: its own copy of a section, shifted to show a single page. */
export class Face {
  readonly el: HTMLDivElement;
  readonly root: ShadowRoot;
  readonly host: HTMLDivElement;
  /** gradient strips the curl positions along its fold and free edge */
  readonly fold: HTMLDivElement;
  readonly edge: HTMLDivElement;
  flow: HTMLElement | null = null;
  section = -1;
  page = 0;
  pages = 1;

  private paper: HTMLDivElement;
  private marks: HTMLDivElement;
  /** handwriting in the margin, outside the column the text is clipped to */
  private ink: HTMLDivElement;
  private spots: Spot[] = [];
  private written: Set<string> | null = null;
  side: "left" | "right" | null = null;
  private gutter: HTMLDivElement;
  private layout: PageLayout | null = null;
  private token = 0;

  constructor(parent: HTMLElement, private book: Book, private saved: () => Map<string, Saved>) {
    this.el = div("position:absolute;top:0;left:0;transform-origin:0 0;will-change:transform;visibility:hidden;", parent);
    this.paper = div(`${FILL}background:var(--paper,var(--page));overflow:hidden;`, this.el);
    this.marks = div(FILL, this.paper);
    this.host = div("position:absolute;", this.paper);
    this.root = this.host.attachShadow({ mode: "open" });
    this.ink = div(`${FILL}pointer-events:none;`, this.paper);
    this.gutter = div("display:none", this.paper);
    this.fold = div("position:absolute;left:0;top:-3000px;height:6000px;width:100px;transform-origin:0 3000px;pointer-events:none;display:none;", this.el);
    this.edge = div("position:absolute;top:0;bottom:0;width:36px;pointer-events:none;display:none;-webkit-mask-image:linear-gradient(transparent,#000 48px,#000 calc(100% - 48px),transparent);mask-image:linear-gradient(transparent,#000 48px,#000 calc(100% - 48px),transparent);", this.el);
  }

  /** Shows a page; a negative page counts back from the end. */
  async show(section: number, page: number, layout: PageLayout, step = 1): Promise<boolean> {
    const token = ++this.token;
    const fresh = section !== this.section || layout.version !== this.layout?.version;
    if (fresh) {
      const content = await this.book.sections[section].load();
      if (token !== this.token) return false;
      this.mount(section, content, layout);
      const images = Array.from(this.root.querySelectorAll("img"));
      if (images.length) {
        await Promise.race([
          Promise.allSettled(images.map((i) => i.decode())),
          new Promise((r) => setTimeout(r, 1500)),
        ]);
        if (token !== this.token) return false;
      }
      this.measure();
      this.repaint();
    }
    this.page = page < 0 ? Math.max(0, Math.floor((this.pages - 1) / step) * step) : page;
    this.place();
    return true;
  }

  private mount(section: number, content: { html: string; css: string }, l: PageLayout) {
    this.layout = l;
    this.section = section;
    const w = column(l), h = l.h - l.top - l.bottom;
    this.el.style.width = `${l.w}px`;
    this.el.style.height = `${l.h}px`;
    // Clip a little wider than the column so italic overhangs aren't shaved off.
    this.host.style.cssText = `position:absolute;left:${this.left(l)}px;top:${l.top}px;width:${w}px;height:${h}px;clip-path:inset(-2px -${Math.min(10, l.mx)}px);`;
    const flow = `width:${w}px;height:${h}px;column-width:${w}px;column-gap:${l.gap}px;column-fill:auto;--col-h:${h}px;transform-origin:0 0`;
    this.root.innerHTML = `<style>${content.css.replace(/<\/style/gi, "")}</style><style>${
      readerCss(l.settings, this.book.language, flow)}</style><div class="saved"></div><div class="flow"><div class="bk-html" lang="${
      this.book.language.replace(/[^a-z]/g, "")}">${content.html}</div><i class="end" style="display:block;height:0"></i></div>`;
    this.flow = this.root.querySelector<HTMLElement>(".flow")!;
    tagAlignment(this.flow);
  }

  private measure() {
    // offsetLeft ignores transforms, so this holds even while the sheet is mid-curl.
    const l = this.layout!, end = this.root.querySelector<HTMLElement>(".end")!;
    this.pages = Math.max(1, Math.floor((end.offsetLeft + 2) / (column(l) + l.gap)) + 1);
  }

  private left(l: PageLayout) { return l.mx + (this.side === "left" ? l.note : 0); }

  private place() {
    const l = this.layout!;
    const blank = this.page >= this.pages;
    this.host.style.visibility = blank ? "hidden" : "";
    const shift = `translateX(${-this.page * (column(l) + l.gap)}px)`;
    this.flow!.style.transform = shift;
    this.root.querySelector<HTMLElement>(".saved")!.style.transform = shift;
    this.clearMark();
    this.written = null;
    this.scribble();
  }

  /** Writes the translations of this page's saved words beside them. */
  private scribble() {
    const l = this.layout;
    this.ink.replaceChildren();
    if (!l?.note || !this.side || this.page >= this.pages || l.settings.notes === "off") { this.written = null; return; }
    this.written = drawNotes(this.ink, this.spots, {
      from: this.page * (column(l) + l.gap), column: column(l), left: this.left(l), top: l.top, width: l.w, height: l.h,
      side: this.side, tool: l.settings.notes, size: l.settings.fontSize, before: this.written,
    });
  }

  /** Page that holds a viewport rectangle belonging to this face's text. */
  pageOf(rect: DOMRect) {
    const l = this.layout!;
    return Math.max(0, Math.min(this.pages - 1,
      Math.floor((rect.left - this.flow!.getBoundingClientRect().left + 2) / (column(l) + l.gap))));
  }

  repaint() {
    if (!this.flow) return;
    this.spots = paintSaved(this.flow, this.layout?.settings.showSaved ? this.saved() : new Map(), this.book.language);
    this.scribble();
  }

  setShowSaved(settings: ReaderSettings) {
    if (this.layout) this.layout = { ...this.layout, settings };
    this.repaint();
  }

  mark(range: Range, cls: WordClass) {
    const at = this.el.getBoundingClientRect();
    const fresh = !this.marks.childElementCount;
    this.marks.replaceChildren(...Array.from(range.getClientRects()).filter((r) => r.width > 1).map((r) => {
      const m = div(`position:absolute;left:${r.left - at.left - 3}px;top:${r.top - at.top + r.height * 0.05}px;width:${r.width + 6}px;height:${r.height}px;background:var(--${cls});box-shadow:var(--word-line,none);border-radius:4px;transform-origin:0 50%;transition:background-color 200ms;`);
      // Sweep the stroke on like a highlighter, left to right.
      if (fresh && !matchMedia("(prefers-reduced-motion: reduce)").matches)
        m.animate([{ transform: "scaleX(0)" }, { transform: "scaleX(1)" }], { duration: 180, easing: "cubic-bezier(.2,.7,.2,1)" });
      return m;
    }));
  }
  clearMark() { this.marks.replaceChildren(); }

  /** The soft dip where two facing pages meet. */
  setGutter(side: "left" | "right" | null) {
    this.side = side === "right" ? "left" : side === "left" ? "right" : null;
    this.gutter.style.cssText = side
      ? `position:absolute;top:0;bottom:0;${side}:0;width:44px;pointer-events:none;background:var(--gutter-${side});`
      : "display:none";
    // The book's outer corners, so they stay round while a turning page hangs over its edge.
    this.paper.style.borderRadius = side === "left" ? "0 6px 6px 0" : side === "right" ? "6px 0 0 6px" : "";
  }

  /** In the air a sheet needs an outline of its own: over the desk there is no book behind it to show where it ends. */
  setLoose(on: boolean) { this.paper.style.boxShadow = on ? "var(--sheet)" : ""; }

  /** The reverse of a sheet: same paper, text only faintly showing through. */
  setBack(on: boolean) {
    this.paper.style.background = on ? "color-mix(in srgb, var(--page) 95%, var(--ink))" : "var(--paper,var(--page))";
    this.host.style.opacity = on ? "0.1" : "";
  }

  /** Page an element with this id starts on. */
  pageOfId(id: string) {
    const el = this.root.getElementById(id), rect = el?.getClientRects()[0] ?? el?.getBoundingClientRect();
    return rect ? this.pageOf(rect) : 0;
  }

  empty() { this.token++; this.section = -1; this.flow = null; this.spots = []; this.ink.replaceChildren(); this.root.innerHTML = ""; }

  rest(x: number, visible: boolean, z = 0) {
    this.el.style.transform = `translateX(${x}px)`;
    this.el.style.clipPath = "";
    this.el.style.opacity = "";
    this.el.style.zIndex = String(z);
    this.setLoose(false);
    this.el.style.visibility = visible ? "visible" : "hidden";
    this.fold.style.display = this.edge.style.display = "none";
  }

  destroy() { this.el.remove(); }
}
