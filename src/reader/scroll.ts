import type { ReaderSettings } from "@/lib/settings";
import type { WordClass } from "@/lib/word-class";
import { fontReady } from "./paged";
import { firstOffset, paintSaved, rangeAt, rangeOver, readerCss, savedIndex, sizedFor, tagAlignment, selectAt, type Saved, type SavedWord, type Selection } from "./section";
import { atFraction, fractionOf, type BookView, type Locator, type ViewOptions } from "./types";

type Chapter = { n: number; el: HTMLDivElement; root: ShadowRoot; flow: HTMLElement; marks: HTMLDivElement };

type Press = { x: number; y: number; timer: number; done: boolean; pick?: Selection };

/** Apple Books' vertical mode: one continuous column, chapters added as you reach them. */
export class ScrollView implements BookView {
  private box: HTMLDivElement;
  private chapters: Chapter[] = [];
  private settings: ReaderSettings;
  private saved: Map<string, Saved>;
  private at: Locator = { section: 0, offset: 0 };
  private job = 0;
  private busy = false;
  private wordOpen = false;
  private abort = new AbortController();
  private idle = 0;
  private timer = 0;
  private width = 0;
  private resize: ResizeObserver;
  private press: null | Press = null;

  constructor(private container: HTMLElement, private o: ViewOptions) {
    this.settings = o.settings;
    this.saved = savedIndex(o.saved, o.book.language);
    this.box = document.createElement("div");
    this.box.style.cssText = "position:absolute;inset:0;overflow:hidden auto;overscroll-behavior:contain;background:var(--page);-webkit-user-select:none;user-select:none;-webkit-touch-callout:none;overflow-anchor:none;";
    container.append(this.box);
    const opt = { signal: this.abort.signal };
    this.box.addEventListener("scroll", this.scrolled, { ...opt, passive: true });
    for (const kind of ["touchmove", "wheel"] as const)
      this.box.addEventListener(kind, () => { if (!this.press?.pick) this.o.events.onTurn(); }, { ...opt, passive: true });
    // Once a word is held, the finger draws over words instead of scrolling.
    this.box.addEventListener("touchmove", (e) => { if (this.press?.pick && e.cancelable) e.preventDefault(); }, { ...opt, passive: false });
    this.o.events.onCount(null);
    this.box.addEventListener("pointerdown", this.down, opt);
    this.box.addEventListener("pointermove", (e) => {
      const pick = this.press?.pick;
      if (pick) { if (pick.to(e.clientX, e.clientY)) this.mark(pick.hit().range, "other"); }
      else if (this.press && Math.hypot(e.clientX - this.press.x, e.clientY - this.press.y) > 9) this.drop();
    }, opt);
    this.box.addEventListener("pointercancel", () => { const pick = this.press?.pick; this.drop(); if (pick) this.take(pick); }, opt);
    this.box.addEventListener("pointerup", this.up, opt);
    this.box.addEventListener("contextmenu", (e) => e.preventDefault(), opt);
    this.box.addEventListener("click", (e) => e.preventDefault(), opt);
    this.resize = new ResizeObserver(() => {
      const w = container.clientWidth;
      if (this.width && w && w !== this.width) void this.open({ ...this.at });
      this.width = w;
    });
    this.resize.observe(container);
  }

  private async add(n: number, before = false): Promise<Chapter | null> {
    const job = this.job;
    const content = await this.o.book.sections[n].load();
    if (job !== this.job) return null;
    const W = this.container.clientWidth, H = this.container.clientHeight, s = sizedFor(this.settings, Math.min(W, H));
    const mx = Math.round(Math.max(16, W * s.margin * (W >= 700 ? 1.25 : 1)));
    // Keep lines readable on a wide iPad.
    const w = Math.min(W - 2 * mx, s.fontSize * 38);
    const el = document.createElement("div");
    el.style.cssText = `position:relative;width:${w}px;margin:0 auto;padding-bottom:${s.fontSize * 4}px`;
    const marks = document.createElement("div");
    marks.style.cssText = "position:absolute;inset:0;";
    const host = document.createElement("div");
    host.style.position = "relative";
    const root = host.attachShadow({ mode: "open" });
    root.innerHTML = `<style>${content.css.replace(/<\/style/gi, "")}</style><style>${
      readerCss(s, this.o.book.language, `--col-h:${H * 0.8}px`)}</style><div class="saved"></div><div class="flow"><div class="bk-html" lang="${
      this.o.book.language.replace(/[^a-z]/g, "")}">${content.html}</div></div>`;
    el.append(marks, host);
    const height = this.box.scrollHeight;
    if (before) this.box.prepend(el); else this.box.append(el);
    const flow = root.querySelector<HTMLElement>(".flow")!;
    tagAlignment(flow);
    const ch: Chapter = { n, el, root, flow, marks };
    await Promise.race([
      Promise.allSettled(Array.from(root.querySelectorAll("img")).map((i) => i.decode())),
      new Promise((r) => setTimeout(r, 1500)),
    ]);
    if (job !== this.job) { el.remove(); return null; }
    if (before) { this.chapters.unshift(ch); this.pad(); this.box.scrollTop += this.box.scrollHeight - height; }
    else this.chapters.push(ch);
    this.paint(ch);
    this.pad();
    return ch;
  }

  private pad() {
    this.chapters.forEach((c, i) => {
      c.el.style.paddingTop = i ? "0" : "calc(env(safe-area-inset-top) + 64px)";
    });
  }

  private paint(c: Chapter) {
    paintSaved(c.flow, this.settings.showSaved ? this.saved : new Map(), this.o.book.language);
  }

  async open(at: Parameters<BookView["open"]>[0]) {
    this.job++;
    this.chapters.forEach((c) => c.el.remove());
    this.chapters = [];
    const job = this.job;
    await fontReady(this.settings);
    if (job !== this.job) return;
    const where = "section" in at ? at : atFraction(this.o.book, at.fraction);
    const n = Math.max(0, Math.min(this.o.book.sections.length - 1, where.section));
    this.busy = true;
    const ch = await this.add(n);
    this.busy = false;
    if (!ch) return;
    await this.extend();
    if (job !== this.job) return;
    const top = this.box.getBoundingClientRect().top;
    let y = 0;
    if ("within" in where) y = where.within * ch.el.offsetHeight;
    else if ("offset" in where && where.offset > 0) {
      const r = rangeAt(ch.flow, where.offset)?.getBoundingClientRect();
      if (r) y = r.top - top + this.box.scrollTop - 72;
    } else if ("anchor" in where && where.anchor) {
      const r = ch.root.getElementById(where.anchor)?.getBoundingClientRect();
      if (r) y = r.top - top + this.box.scrollTop - 72;
    }
    this.box.scrollTop = y;
    this.report();
    if (this.box.scrollTop < 600) await this.extend(true);
  }

  private async extend(back = false) {
    if (this.busy) return;
    this.busy = true;
    const job = this.job, count = this.o.book.sections.length;
    if (back) {
      const n = (this.chapters[0]?.n ?? 0) - 1;
      if (n >= 0) await this.add(n, true);
    } else {
      while (job === this.job && this.box.scrollHeight - this.box.scrollTop < this.box.clientHeight * 3) {
        const n = this.chapters[this.chapters.length - 1].n + 1;
        if (n >= count || !(await this.add(n))) break;
      }
    }
    this.busy = false;
  }

  private scrolled = () => {
    if (this.wordOpen) this.o.events.onLeaveWord();
    void this.extend();
    clearTimeout(this.idle);
    // Going backwards waits for the scroll to rest: adding height mid-flick stops it dead in Safari.
    this.idle = window.setTimeout(() => {
      this.report();
      if (this.box.scrollTop < 600) void this.extend(true);
    }, 140);
  };

  private report() {
    const top = this.box.getBoundingClientRect().top + 60;
    // A chapter that starts near the top of the screen is the one being read.
    const line = this.box.getBoundingClientRect().top + this.box.clientHeight * 0.22;
    const c = this.chapters.find((x) => x.el.getBoundingClientRect().bottom > line);
    if (!c) return;
    const r = c.el.getBoundingClientRect();
    this.at = { section: c.n, offset: firstOffset(c.flow, (q) => q.bottom > top) };
    const within = Math.max(0, Math.min(1, (top - r.top) / Math.max(1, r.height)));
    const bottom = this.box.getBoundingClientRect().bottom;
    const end = r.bottom <= bottom ? Number.MAX_SAFE_INTEGER : firstOffset(c.flow, (q) => q.top >= bottom);
    this.o.events.onPlace({ ...this.at, end, fraction: fractionOf(this.o.book, c.n, within) });
  }

  async show(at: Locator, length: number) {
    await this.open(at);
    const c = this.chapters.find((x) => x.n === at.section), range = c && rangeOver(c.flow, at.offset, length);
    // Opening ends with a scroll event, which would clear the mark again.
    if (range) setTimeout(() => this.mark(range, "other"), 220);
  }

  turn(dir: 1 | -1) { this.box.scrollBy({ top: dir * this.box.clientHeight * 0.85, behavior: "smooth" }); }

  update(settings: ReaderSettings) {
    const old = this.settings;
    this.settings = settings;
    const layout = (["font", "fontSize", "bold", "lineHeight", "letterSpacing", "wordSpacing", "margin", "justify", "hyphenate"] as const)
      .some((k) => old[k] !== settings[k]);
    if (layout) {
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => void this.open({ ...this.at }), 80);
    } else if (old.showSaved !== settings.showSaved) this.chapters.forEach((c) => this.paint(c));
  }

  setSaved(words: SavedWord[]) {
    this.saved = savedIndex(words, this.o.book.language);
    this.chapters.forEach((c) => this.paint(c));
  }

  mark(range: Range, cls: WordClass) {
    this.wordOpen = true;
    const c = this.chapters.find((x) => x.root.contains(range.startContainer));
    if (!c) return;
    const at = c.marks.getBoundingClientRect();
    c.marks.replaceChildren(...Array.from(range.getClientRects()).filter((r) => r.width > 1).map((r) => {
      const m = document.createElement("div");
      m.style.cssText = `position:absolute;left:${r.left - at.left - 3}px;top:${r.top - at.top + r.height * 0.05}px;width:${r.width + 6}px;height:${r.height}px;background:var(--${cls});border-radius:4px;`;
      return m;
    }));
  }
  clearMark() { this.wordOpen = false; this.chapters.forEach((c) => c.marks.replaceChildren()); }

  private take(pick: Selection) {
    const hit = pick.hit();
    this.o.events.onWord(hit, Array.from(hit.range.getClientRects()).filter((r) => r.width > 1));
  }

  private drop() { if (this.press) { clearTimeout(this.press.timer); this.press = null; } }

  private chapterAt(x: number, y: number) {
    return this.chapters.find((c) => { const r = c.el.getBoundingClientRect(); return y >= r.top && y < r.bottom && x >= r.left - 40 && x < r.right + 40; });
  }

  private down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button) return;
    const missed = this.press?.pick;
    this.drop();
    if (missed) return this.take(missed);
    const p: Press = { x: e.clientX, y: e.clientY, done: false, timer: 0 };
    this.press = p;
    p.timer = window.setTimeout(() => {
      const c = this.chapterAt(p.x, p.y);
      const pick = c && selectAt(c.root, p.x, p.y, this.o.book.language, () => c.el.getBoundingClientRect());
      if (!pick || this.press !== p) return;
      p.done = true;
      p.pick = pick;
      this.o.events.onLeaveWord();
      this.mark(pick.hit().range, "other");
      try { this.box.setPointerCapture(e.pointerId); } catch {}
    }, 380);
  };

  private up = (e: PointerEvent) => {
    const p = this.press;
    this.drop();
    if (p?.pick) return this.take(p.pick);
    if (!p || p.done) return;
    if (this.wordOpen) return this.o.events.onLeaveWord();
    const c = this.chapterAt(e.clientX, e.clientY);
    const link = c?.root.elementFromPoint(e.clientX, e.clientY)?.closest("a[href]");
    if (c && link && c.root.contains(link)) return this.o.events.onLink(link.getAttribute("href")!, c.n);
    this.o.events.onTap();
  };

  destroy() {
    this.job++;
    this.abort.abort();
    this.resize.disconnect();
    clearTimeout(this.idle); clearTimeout(this.timer);
    this.drop();
    this.box.remove();
  }
}
