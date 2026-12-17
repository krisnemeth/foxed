import { fontById } from "@/lib/reader-fonts";
import type { ReaderSettings, Turn } from "@/lib/settings";
import type { WordClass } from "@/lib/word-class";
import { drawCurl, type Leaf } from "./curl";
import { column, Face, type PageLayout } from "./face";
import { firstOffset, rangeAt, rangeOver, savedIndex, sizedFor, textNodes, selectAt, type Saved, type SavedWord, type Selection } from "./section";
import { atFraction, fractionOf, type BookView, type Locator, type ViewOptions } from "./types";

type Pos = { section: number; page: number };
type Spread = { faces: Face[]; pos: Pos | null };
type Active = {
  dir: 1 | -1; mode: Exclude<Turn, "scroll">;
  earlier: Spread; later: Spread; leaf?: Leaf;
  /** distance along the turn: 0 shows `earlier`, `travel` shows `later` */
  q: number; v: number; travel: number; goal: number;
  grip: number; dy: number; vy: number; arc: number;
};

type Touch = {
  id: number; x: number; y: number; dragging: boolean; done: boolean; press: number;
  /** set once a word is held; the bubble waits until the finger lifts */
  pick?: Selection;
  base: number; k: number; trail: [number, number, number][]; blocked: boolean;
};

const LONG_PRESS = 380;
const SLOP = 9;
const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Waits for a web font so pages aren't counted in a fallback face. */
export async function fontReady(s: ReaderSettings) {
  const name = fontById(s.font).stack.match(/var\((--[\w-]+)\)/)?.[1];
  if (!name) return;
  const family = getComputedStyle(document.documentElement).getPropertyValue(name);
  const weight = s.bold ? 600 : 400;
  await Promise.race([
    Promise.allSettled([`${weight} 16px`, `italic ${weight} 16px`].map((f) => document.fonts.load(`${f} ${family}`, "aáőű"))),
    new Promise((r) => setTimeout(r, 2500)),
  ]);
}

export class PagedView implements BookView {
  private stage: HTMLDivElement;
  private probe: HTMLDivElement;
  private ghost: Face;
  /** never seen: lays out each chapter in turn to count its pages */
  private counter: Face;
  private counted = 0;
  private key = "";
  private prev!: Spread; private cur!: Spread; private next!: Spread;
  spread = 1;
  private layout!: PageLayout;
  private version = 0;
  private settings: ReaderSettings;
  private at: Locator = { section: 0, offset: 0 };
  private saved: Map<string, Saved>;
  private ready: Promise<unknown> = Promise.resolve();
  private active: Active | null = null;
  private raf = 0;
  private job = 0;
  private dead = false;
  private wordOpen = false;
  private resize: ResizeObserver;
  private timer = 0;
  private abort = new AbortController();
  private touch: null | Touch = null;


  constructor(private container: HTMLElement, private o: ViewOptions) {
    this.settings = o.settings;
    this.saved = savedIndex(o.saved, o.book.language);
    this.stage = document.createElement("div");
    this.stage.style.cssText = `position:absolute;inset:0;overflow:hidden;touch-action:${o.compact ? "pan-y" : "none"};user-select:none;-webkit-user-select:none;-webkit-touch-callout:none;background:var(--page);`;
    this.probe = document.createElement("div");
    this.probe.style.cssText = "position:absolute;visibility:hidden;padding:env(safe-area-inset-top) 0 env(safe-area-inset-bottom)";
    container.append(this.stage, this.probe);
    this.ghost = this.face();
    this.counter = this.face();
    this.setSpread(1);
    const opt = { signal: this.abort.signal };
    this.stage.addEventListener("pointerdown", this.down, opt);
    this.stage.addEventListener("pointermove", this.move, opt);
    this.stage.addEventListener("pointerup", this.up, opt);
    this.stage.addEventListener("pointercancel", this.cancel, opt);
    this.stage.addEventListener("contextmenu", (e) => e.preventDefault(), opt);
    // Dragging a picture out of the page would take the touch away from the reader.
    this.stage.addEventListener("dragstart", (e) => e.preventDefault(), opt);
    this.stage.addEventListener("selectstart", (e) => e.preventDefault(), opt);
    // Links are handled in `up`; a real navigation would leave the app.
    this.stage.addEventListener("click", (e) => e.preventDefault(), opt);
    let seen = "";
    this.resize = new ResizeObserver(() => {
      const size = `${container.clientWidth}x${container.clientHeight}`;
      if (seen && seen !== size && container.clientWidth) this.relayout();
      seen = size;
    });
    this.resize.observe(container);
  }

  private face() { return new Face(this.stage, this.o.book, () => this.saved); }

  private setSpread(n: number) {
    if (this.prev && n === this.spread) return;
    for (const s of [this.prev, this.cur, this.next]) s?.faces.forEach((f) => f.destroy());
    this.spread = n;
    const make = (): Spread => ({ faces: Array.from({ length: n }, () => this.face()), pos: null });
    [this.prev, this.cur, this.next] = [make(), make(), make()];
    if (n === 2) for (const s of [this.prev, this.cur, this.next]) s.faces.forEach((f, i) => f.setGutter(i ? "left" : "right"));
  }

  private measure() {
    const W = this.container.clientWidth, H = this.container.clientHeight;
    const pad = getComputedStyle(this.probe);
    const st = parseFloat(pad.paddingTop) || 0, sb = parseFloat(pad.paddingBottom) || 0;
    const settings = this.o.compact ? this.settings : sizedFor(this.settings, Math.min(W, H));
    const { columns, margin, fontSize, lineHeight } = settings;
    const two = !this.o.compact && (columns === "two" ? W >= 640 : columns === "auto" && W > H && W >= 900);
    this.setSpread(two ? 2 : 1);
    const w = W / this.spread;
    const big = Math.min(W, H) >= 700;
    // The controls float over the page on glass, so it needs no room set aside for them.
    const top = this.o.compact ? 30 : st + (big ? 56 : 26);
    let bottom = this.o.compact ? 26 : Math.max(sb, 10) + (big ? 44 : 18);
    // Whole lines only, so the last line of every page sits at the same height.
    const line = fontSize * lineHeight;
    bottom = H - top - Math.floor((H - top - bottom) / line) * line;
    // Handwriting gets its room from the other margins first, then from the text.
    const notes = two && settings.notes !== "off";
    const mx = Math.round(Math.max(this.o.compact ? 18 : 16, w * margin * (big ? 1.25 : 1) * (notes ? 0.72 : 1)));
    const note = notes ? Math.round(Math.min(130, Math.max(84, w * 0.17))) : 0;
    const next = { w, h: H, top, bottom, mx, gap: Math.max(40, 2 * mx), note, settings };
    const key = JSON.stringify(next);
    if (key === this.key) return;
    this.key = key;
    this.layout = { ...next, version: ++this.version };
  }

  /* ── Positioning ─────────────────────────────────────────────────────── */

  private async fill(s: Spread, pos: Pos | null) {
    if (pos && (pos.section < 0 || pos.section >= this.o.book.sections.length)) pos = null;
    s.pos = null;
    if (!pos) return;
    const [a, ...rest] = s.faces;
    if (!(await a.show(pos.section, pos.page, this.layout, this.spread))) return;
    const page = a.page;
    await Promise.all(rest.map((f, i) => f.show(pos!.section, page + i + 1, this.layout)));
    s.pos = { section: pos.section, page };
  }

  private after(p: Pos, pages: number): Pos {
    return p.page + this.spread < pages ? { section: p.section, page: p.page + this.spread } : { section: p.section + 1, page: 0 };
  }
  private before(p: Pos): Pos {
    return p.page > 0 ? { section: p.section, page: p.page - this.spread } : { section: p.section - 1, page: -1 };
  }

  private rest() {
    this.stage.style.transform = "";
    this.lift(false);
    this.ghost.setLoose(false);
    for (const s of [this.prev, this.next]) s.faces.forEach((f, i) => f.rest(i * this.layout.w, false));
    this.ghost.rest(0, false);
    this.ghost.setBack(false);
    this.cur.faces.forEach((f, i) => f.rest(i * this.layout.w, true, 1));
  }

  /** A page in the air is larger than the book it came from, so for as long as it turns nothing may cut it off. */
  private lift(on: boolean) {
    this.stage.style.overflow = on ? "visible" : "hidden";
    this.stage.style.background = on ? "none" : "var(--page)";
    this.container.toggleAttribute("data-lifted", on);
  }

  private neighbours(delay = 0) {
    const job = this.job;
    this.ready = (async () => {
      if (delay) await new Promise((r) => setTimeout(r, delay));
      if (job !== this.job || this.dead || !this.cur.pos) return;
      const p = this.cur.pos;
      await this.fill(this.next, this.after(p, this.cur.faces[0].pages));
      if (job !== this.job) return;
      await this.fill(this.prev, this.before(p));
      if (job !== this.job || this.spread > 1) return;
      await this.ghost.show(p.section, p.page, this.layout);
    })();
  }

  /** Counts the whole book's pages in the gaps between touches. */
  private async count() {
    const version = this.version, { book } = this.o;
    if (this.o.compact || this.counted === version) return;
    this.counted = version;
    this.o.events.onCount(null);
    const sections: number[] = [], toc: number[] = book.toc.map(() => 1);
    let total = 0;
    for (let n = 0; n < book.sections.length; n++) {
      do await new Promise((r) => setTimeout(r, n ? 24 : 700)); while (!this.dead && (this.active || this.touch));
      if (this.dead || version !== this.version) return;
      if (!(await this.counter.show(n, 0, this.layout)) || version !== this.version || this.dead) return;
      book.toc.forEach((t, i) => { if (t.section === n) toc[i] = total + 1 + (t.anchor ? this.counter.pageOfId(t.anchor) : 0); });
      sections.push(this.counter.pages);
      total += this.counter.pages;
    }
    this.counter.empty();
    this.o.events.onCount({ sections, toc, total });
  }

  private report() {
    const f = this.cur.faces[0], pos = this.cur.pos;
    if (!pos || !f.flow) return;
    const left = f.host.getBoundingClientRect().left;
    this.at = { section: pos.section, offset: firstOffset(f.flow, (r) => r.left >= left - 3) };
    const step = this.spread * (column(this.layout) + this.layout.gap);
    const last = pos.page + this.spread >= f.pages;
    this.o.events.onPlace({
      end: last ? Number.MAX_SAFE_INTEGER : firstOffset(f.flow, (r) => r.left >= left + step - 3),
      ...this.at, page: pos.page, pages: f.pages, spread: this.spread,
      fraction: fractionOf(this.o.book, pos.section, Math.min(1, pos.page / f.pages)),
    });
  }

  async open(at: Parameters<BookView["open"]>[0]) {
    const job = ++this.job;
    this.stopTurn();
    this.measure();
    await fontReady(this.settings);
    if (job !== this.job || this.dead) return;
    // A saved place has a fraction as well; the sentence it was at is the exact one.
    const where = "section" in at ? at : atFraction(this.o.book, at.fraction);
    const section = Math.max(0, Math.min(this.o.book.sections.length - 1, where.section));
    const f = this.cur.faces[0];
    if (!(await f.show(section, 0, this.layout)) || job !== this.job) return;
    let page = 0;
    if ("within" in where) page = Math.floor(where.within * f.pages);
    else if ("offset" in where && where.offset > 0) {
      const r = rangeAt(f.flow!, where.offset);
      let rect = r?.getClientRects()[0];
      // Past the last words there may still be a page with only a picture.
      if (r && !rect) { r.setEnd(f.flow!, f.flow!.childNodes.length); rect = r.getClientRects()[0]; }
      page = rect ? f.pageOf(rect) : f.pages - 1;
    } else if ("anchor" in where && where.anchor) {
      const el = f.root.getElementById(where.anchor);
      const rect = el?.getClientRects()[0] ?? el?.getBoundingClientRect();
      if (rect) page = f.pageOf(rect);
    }
    await this.fill(this.cur, { section, page: Math.floor(page / this.spread) * this.spread });
    if (job !== this.job) return;
    this.rest();
    this.report();
    this.neighbours();
    void this.count();
  }

  async show(at: Locator, length: number) {
    await this.open(at);
    for (const f of this.cur.faces) {
      const range = f.flow && rangeOver(f.flow, at.offset, length), rect = range?.getClientRects()[0];
      if (range && rect && f.pageOf(rect) === f.page) { this.wordOpen = true; return f.mark(range, "other"); }
    }
  }

  private async relayout() {
    const keep = { ...this.at };
    await this.open(keep);
    // Stay anchored to the same sentence, however often the size changes.
    if (!this.dead) this.at = keep;
  }

  update(settings: ReaderSettings) {
    const old = this.settings;
    this.settings = settings;
    const same = (["font", "fontSize", "bold", "lineHeight", "letterSpacing", "wordSpacing", "margin", "justify", "hyphenate", "columns", "notes"] as const)
      .every((k) => old[k] === settings[k]);
    if (!same) {
      clearTimeout(this.timer);
      this.timer = window.setTimeout(() => void this.relayout(), 40);
    } else if (old.showSaved !== settings.showSaved) this.everyFace((f) => f.setShowSaved(settings));
  }

  private everyFace(fn: (f: Face) => void) {
    for (const s of [this.prev, this.cur, this.next]) s.faces.forEach(fn);
    fn(this.ghost);
  }

  setSaved(words: SavedWord[]) {
    this.saved = savedIndex(words, this.o.book.language);
    this.everyFace((f) => f.repaint());
  }

  mark(range: Range, cls: WordClass) {
    this.wordOpen = true;
    this.cur.faces.find((f) => f.root.contains(range.startContainer))?.mark(range, cls);
  }
  clearMark() {
    this.wordOpen = false;
    this.cur.faces.forEach((f) => f.clearMark());
  }

  /** Opens a word on the current page as if it had been held. */
  peek(word: string) {
    for (const f of this.cur.faces) for (const node of f.flow ? textNodes(f.flow) : []) {
      const at = node.data.indexOf(word);
      if (at < 0) continue;
      const range = document.createRange();
      range.setStart(node, at); range.setEnd(node, at + word.length);
      const rects = Array.from(range.getClientRects()), box = f.el.getBoundingClientRect();
      if (rects.length && rects.every((r) => r.left >= box.left && r.right <= box.right))
        this.o.events.onWord({ word, context: node.data, range }, rects);
      return;
    }
  }

  /* ── Turning ─────────────────────────────────────────────────────────── */

  private mode(): Active["mode"] {
    const t = this.settings.turn === "scroll" ? "slide" : this.settings.turn;
    return reduced() && (t === "curl" || t === "slide") ? "fade" : t;
  }

  private begin(dir: 1 | -1, grip: number): boolean {
    const to = dir > 0 ? this.next : this.prev;
    if (!to.pos) return false;
    if (this.wordOpen) this.o.events.onLeaveWord();
    this.o.events.onTurn();
    const { w, h } = this.layout, mode = this.mode();
    const [earlier, later] = dir > 0 ? [this.cur, to] : [to, this.cur];
    const travel = mode === "curl" ? 2 * w : w * this.spread;
    const a: Active = {
      dir, mode, earlier, later, travel, q: dir > 0 ? 0 : travel, goal: dir > 0 ? travel : 0,
      v: 0, grip, dy: 0, vy: 0, arc: (0.5 - grip / h) * h * 0.34,
    };
    earlier.faces.forEach((f, i) => f.rest(i * w, true, 2));
    later.faces.forEach((f, i) => f.rest(i * w, true, 1));
    if (mode === "curl") {
      const last = this.spread - 1;
      let back = this.ghost;
      if (this.spread === 2) {
        back = later.faces[0];
        later.faces[1].el.style.zIndex = "1";
        back.setLoose(true);
        this.lift(true);
      } else {
        // The see-through text must match the sheet being turned.
        void back.show(earlier.pos!.section, earlier.pos!.page, this.layout);
        back.setBack(true);
      }
      back.rest(last * w, true, 3);
      a.leaf = { front: earlier.faces[last], under: later.faces[last], back, w, h, x: last * w, printedBack: this.spread === 2 };
    }
    this.active = a;
    this.draw();
    return true;
  }

  private draw() {
    const a = this.active!, p = a.q / a.travel, { w } = this.layout;
    if (a.mode === "curl") {
      drawCurl(a.leaf!, p, a.grip, a.dy + a.arc * Math.sin(Math.PI * Math.max(0, Math.min(1, p))));
    } else if (a.mode === "slide") {
      const W = w * this.spread;
      a.earlier.faces.forEach((f, i) => { f.el.style.transform = `translateX(${i * w - a.q}px)`; });
      a.later.faces.forEach((f, i) => { f.el.style.transform = `translateX(${i * w + W - a.q}px)`; });
    } else {
      const o = Math.max(0, Math.min(1, p));
      a.earlier.faces.forEach((f) => { f.el.style.opacity = String(1 - o); });
    }
  }

  private settle(commit: boolean) {
    const a = this.active!;
    a.goal = commit === a.dir > 0 ? a.travel : 0;
    if (a.mode === "none") return this.finish();
    const omega = (2 * Math.PI) / (a.mode === "curl" ? 0.56 : a.mode === "slide" ? 0.38 : 0.22);
    let then = 0;
    const tick = (now: number) => {
      if (this.active !== a) return;
      let dt = then ? Math.min(0.05, (now - then) / 1000) : 1 / 120;
      then = now;
      for (; dt > 0; dt -= 1 / 240) {
        const s = Math.min(dt, 1 / 240);
        a.v += (-omega * omega * (a.q - a.goal) - 2 * omega * a.v) * s;
        a.q += a.v * s;
        a.vy += (-omega * omega * a.dy - 2 * omega * a.vy) * s;
        a.dy += a.vy * s;
      }
      if (Math.abs(a.q - a.goal) < 0.6 && Math.abs(a.v) < 30) return this.finish();
      this.draw();
      this.raf = requestAnimationFrame(tick);
    };
    cancelAnimationFrame(this.raf);
    this.raf = requestAnimationFrame(tick);
  }

  /** Lands the active turn where it was heading, at once. */
  private finish() {
    const a = this.active;
    if (!a) return;
    cancelAnimationFrame(this.raf);
    this.active = null;
    const arrived = a.goal === a.travel ? a.later : a.earlier;
    const moved = arrived !== this.cur;
    if (moved && a.dir > 0) [this.prev, this.cur, this.next] = [this.cur, this.next, this.prev];
    else if (moved) [this.prev, this.cur, this.next] = [this.next, this.prev, this.cur];
    this.rest();
    if (!moved) return;
    // The recycled spread is stale until refilled.
    (a.dir > 0 ? this.next : this.prev).pos = null;
    this.report();
    this.neighbours(16);
  }

  private stopTurn() {
    cancelAnimationFrame(this.raf);
    if (this.active) { this.active = null; this.rest(); }
  }

  turn(dir: 1 | -1, grip = this.layout?.h * 0.82) {
    this.finish();
    if (!this.cur.pos) return;
    const go = () => {
      if (this.dead || this.active) return;
      if (this.begin(dir, grip)) this.settle(true);
      else this.nudge(dir);
    };
    if ((dir > 0 ? this.next : this.prev).pos) go();
    else void this.ready.then(go);
  }

  /** First or last page: give a little, then return. */
  private nudge(dir: 1 | -1) {
    if (reduced()) return;
    this.stage.animate([{ transform: "none" }, { transform: `translateX(${-dir * 14}px)` }, { transform: "none" }], { duration: 320, easing: "ease-out" });
  }

  /* ── Touch ───────────────────────────────────────────────────────────── */

  private down = (e: PointerEvent) => {
    if (!e.isPrimary || e.button) return;
    // Safari sometimes never reports that a finger has lifted. A new first touch means the old one is over.
    if (this.touch?.pick) return this.take(this.touch.pick);
    if (this.touch) { clearTimeout(this.touch.press); this.touch = null; this.stage.style.transform = ""; }
    const t: Touch = {
      id: e.pointerId, x: e.clientX, y: e.clientY, dragging: false, done: false, press: 0,
      base: 0, k: 1, trail: [[e.timeStamp, e.clientX, e.clientY]], blocked: false,
    };
    this.touch = t;
    // The end of a turn is too slow to see. The page looks settled, so it must answer like one.
    if (this.active && Math.abs(this.active.q - this.active.goal) < this.active.travel * 0.04) this.finish();
    // Catch a page that is still moving and carry on from where it is.
    if (this.active && this.active.mode !== "fade") {
      cancelAnimationFrame(this.raf);
      t.dragging = true;
      t.base = this.active.q;
      t.k = this.active.mode === "curl" && this.spread === 1 ? 2 : 1;
      this.stage.setPointerCapture(e.pointerId);
      return;
    }
    if (this.active) this.finish();
    t.press = window.setTimeout(() => {
      const pick = this.wordUnder(t.x, t.y);
      if (!pick || this.touch !== t) return;
      t.done = true;
      t.pick = pick;
      this.o.events.onLeaveWord();
      this.mark(pick.hit().range, "other");
      try { this.stage.setPointerCapture(t.id); } catch {}
    }, LONG_PRESS);
  };

  /** The finger has lifted: show what it covered. */
  private take(pick: Selection) {
    this.touch = null;
    const hit = pick.hit();
    this.o.events.onWord(hit, Array.from(hit.range.getClientRects()).filter((r) => r.width > 1));
  }

  private wordUnder(x: number, y: number) {
    for (const f of this.cur.faces) {
      const r = f.el.getBoundingClientRect();
      if (x >= r.left && x < r.right) return f.page < f.pages ? selectAt(f.root, x, y, this.o.book.language, () => f.el.getBoundingClientRect()) : null;
    }
    return null;
  }

  private move = (e: PointerEvent) => {
    const t = this.touch;
    if (!t || e.pointerId !== t.id) return;
    if (t.pick) { if (t.pick.to(e.clientX, e.clientY)) this.mark(t.pick.hit().range, "other"); return; }
    if (t.done) return;
    const dx = e.clientX - t.x, dy = e.clientY - t.y;
    t.trail.push([e.timeStamp, e.clientX, e.clientY]);
    if (t.trail.length > 6) t.trail.shift();
    if (!t.dragging) {
      if (Math.hypot(dx, dy) < SLOP) return;
      clearTimeout(t.press);
      if (Math.abs(dx) < Math.abs(dy)) { t.done = true; return; }
      const box = this.stage.getBoundingClientRect(), { w } = this.layout;
      const dir = dx < 0 ? 1 : -1;
      t.dragging = true;
      t.x = e.clientX; t.y = e.clientY;
      this.stage.setPointerCapture(e.pointerId);
      t.blocked = !this.begin(dir, e.clientY - box.top);
      const a = this.active;
      if (a) {
        t.base = a.q;
        const reach = e.clientX - box.left - (this.spread - 1) * w;
        // The free edge stays under the finger. On a single page going back it's off screen, so the crease does.
        t.k = a.mode !== "curl" || this.spread === 2 ? 1 : dir < 0 ? 2 : Math.min(2, Math.max(1, w / Math.max(1, reach)));
      }
      return;
    }
    if (t.blocked) {
      const w = this.stage.clientWidth, give = (dx * w * 0.3) / (w + 0.9 * Math.abs(dx));
      this.stage.style.transform = reduced() ? "" : `translateX(${give}px)`;
      return;
    }
    const a = this.active;
    if (!a) return;
    a.q = Math.max(0, Math.min(a.travel, t.base - dx * t.k));
    a.dy = dy;
    this.draw();
  };

  private up = (e: PointerEvent) => {
    const t = this.touch;
    if (!t || e.pointerId !== t.id) return;
    clearTimeout(t.press);
    if (t.pick) return this.take(t.pick);
    this.touch = null;
    if (t.done) return;
    if (t.dragging) {
      if (t.blocked) {
        const from = this.stage.style.transform;
        this.stage.style.transform = "";
        if (from) this.stage.animate([{ transform: from }, { transform: "none" }], { duration: 320, easing: "cubic-bezier(.2,.8,.2,1)" });
        return;
      }
      const a = this.active;
      if (!a) return;
      const [t0, x0, y0] = t.trail[0], dt = Math.max(8, e.timeStamp - t0) / 1000;
      const stale = e.timeStamp - t.trail[t.trail.length - 1][0] > 80;
      const vx = stale ? 0 : (e.clientX - x0) / dt;
      a.v = -vx * t.k;
      a.vy = stale ? 0 : (e.clientY - y0) / dt;
      // Where a flick would coast to decides it, not where the finger let go.
      const along = (a.q + a.v * 0.12) / a.travel;
      return this.settle(a.dir > 0 ? along > 0.28 : along < 0.72);
    }
    if (this.wordOpen) return this.o.events.onLeaveWord();
    const box = this.stage.getBoundingClientRect();
    for (const f of this.cur.faces) {
      const link = f.root.elementFromPoint(e.clientX, e.clientY)?.closest("a[href]");
      if (link && f.root.contains(link)) return this.o.events.onLink(link.getAttribute("href")!, f.section);
    }
    const at = (e.clientX - box.left) / box.width;
    const side = this.spread === 2 ? 0.16 : 0.22;
    if (at < side) this.turn(-1, e.clientY - box.top);
    else if (at > 1 - side) this.turn(1, e.clientY - box.top);
    else this.o.events.onTap();
  };

  private cancel = (e: PointerEvent) => {
    const t = this.touch;
    if (!t || e.pointerId !== t.id) return;
    clearTimeout(t.press);
    if (t.pick) return this.take(t.pick);
    this.touch = null;
    this.stage.style.transform = "";
    if (this.active) this.settle(false);
  };

  destroy() {
    this.dead = true;
    this.job++;
    this.abort.abort();
    this.resize.disconnect();
    cancelAnimationFrame(this.raf);
    clearTimeout(this.timer);
    if (this.touch) clearTimeout(this.touch.press);
    this.everyFace((f) => f.destroy());
    this.counter.destroy();
    this.stage.remove();
    this.probe.remove();
  }
}
