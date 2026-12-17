/**
 * Bookshelf: five books standing on a shelf, a sixth leaning on them, and room
 * left at the end for the next. The book under the pointer tips out by the head
 * of its spine, the way a finger takes one down, and its neighbours come a
 * little way with it. The slider is how far it tips, in degrees.
 */
import HL from "@/vendor/hairline/kernel";

const {
  Cam, facing, fit, hull, open, poly, proj, rad, ringAt, rings, prism, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, pointer, put, reflect, register, solid,
} = HL;

// thickness, height, depth, where the bands cross the spine (as shares of its height)
const BOOKS = [
  { t: 13, h: 60, d: 36, bands: [0.16, 0.8] },
  { t: 9, h: 52, d: 33, bands: [0.72, 0.82] },
  { t: 16, h: 66, d: 38, bands: [0.14, 0.62, 0.84] },
  { t: 10, h: 55, d: 34, bands: [0.2, 0.3] },
  { t: 12, h: 61, d: 36, bands: [0.5, 0.82] },
  { t: 11, h: 54, d: 34, bands: [0.16, 0.78] },
];
const LEAN = 17, REST = 5, GAP = 0.8, SHELF = { x0: -7, x1: 124, y0: -44, y1: 9, z: 6 };
const REACH = [1, 0.34, 0.12], STEP = 40;
// towards the viewer, for the 45 degree, 2:1 camera
const EYE = [0.612, 0.612, 0.5];

/** Book b's own space to the world: it leans towards -x by `lean`, then tips out over its front foot by `tip`. */
function placer(b, tip) {
  const cl = Math.cos(rad(b.lean)), sl = Math.sin(rad(b.lean)), ct = Math.cos(rad(tip)), st = Math.sin(rad(tip));
  const turn = (x, y, z) => {
    const u = x * cl - z * sl, w = x * sl + z * cl;
    return [u, y * ct + w * st, w * ct - y * st];
  };
  return { turn, at: (x, y, z) => { const q = turn(x, y, z); return [b.x + q[0], q[1], q[2]]; } };
}

/** Every path of book b, tipped by `tip` degrees. */
function pose(P, b, tip) {
  const { turn, at } = placer(b, tip), p = (x, y, z) => P(...at(x, y, z));
  const side = (ring, x) => ring.map((q) => p(x, q.u, q.v));
  const outline = hull(side(b.ring, 0).concat(side(b.ring, b.t)));
  // the crease runs where the near cover meets the faces that look at the viewer: the head and the spine
  const edge = run(b.inner, (q) => { const n = turn(0, q.nu, q.nv); return n[0] * EYE[0] + n[1] * EYE[1] + n[2] * EYE[2] > 0.02; });
  const c = 1.9;
  return {
    outline,
    sil: poly(outline),
    crease: open(side(edge, b.t - 0.7)),
    bands: b.bands.map((k) => seg(p(0.9, 0, b.h * k), p(b.t - 0.9, 0, b.h * k))).join(""),
    // the pages, seen from above between the covers
    pages: open([p(c, -b.d + 2, b.h), p(c, -3.4, b.h), p(b.t - c, -3.4, b.h), p(b.t - c, -b.d + 2, b.h)]),
    hinge: seg(p(b.t, -5.5, 3), p(b.t, -5.5, b.h - 3)),
  };
}

/** Whether a point is inside an outline. */
function inside(pts, [x, y]) {
  let hit = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) hit = !hit;
  }
  return hit;
}

function mount({ stage, svg, read }, value) {
  const bag = disposer(), last = BOOKS.length - 1;
  let reach = value, act = -1;

  const C = Cam(45, 0.5, 1.86), { x0, x1, y0, y1, z } = SHELF;
  fit(C, [[x0, y0, -z], [x1, y0, -z], [x0, y1, -z], [x1, y1, -z], [0, -36, 66], [0, 26, 60]], 200, 164);
  const P = proj(C), front = facing(C), [foot, lip] = rings(x0, y0, x1, y1, 4, 1.6);

  const g = mk("g", {}, svg);
  reflect(svg, g, P, front, foot, -z, 12);
  put(solid(g), prism(P, front, foot, lip, -z, 0));

  let x = 0;
  const books = BOOKS.map((spec, i) => {
    const lean = i === last ? LEAN : 0;
    if (lean) x += spec.h * Math.sin(rad(lean)) + 0.4;
    const ring = rrect(-spec.d, 0, 0, spec.h, 1.8, 4), b = { ...spec, x, lean, ring, inner: rrect(-spec.d + 1, 1, -1, spec.h - 1, 1.2, 4) };
    x += spec.t + GAP;
    return b;
  });
  // the place kept for the next book
  const nx = x + 6;
  mk("path", { d: poly(ringAt(P, rrect(nx, -34, nx + 11, -1, 1.8, 4), 0)), class: "nf dash" }, g);

  for (const b of books) {
    b.s = solid(g);
    b.pagesEl = mk("path", { class: "nf lo" }, b.s.g);
    b.hingeEl = mk("path", { class: "nf lo" }, b.s.g);
    b.bandsEl = mk("path", { class: "nf" }, b.s.g);
    b.a = tween(b.lean ? REST : 0);
    b.still = pose(P, b, b.lean ? REST : 0).outline;
    b.drawn = NaN;
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const b of books) {
      const tip = tval(b.a, now);
      if (tip !== b.drawn) {
        const q = pose(P, b, tip);
        put(b.s, q);
        b.pagesEl.setAttribute("d", q.pages);
        b.hingeEl.setAttribute("d", q.hinge);
        b.bandsEl.setAttribute("d", q.bands);
        b.drawn = tip;
      }
      if (!tdone(b.a, now)) moving = true;
    }
    return moving;
  });
  bag.add(B.unregister);

  /** The nearest book whose resting outline holds the point. The outlines never move. */
  function hit(point) {
    for (let i = last; i >= 0; i--) if (inside(books[i].still, point)) return i;
    return -1;
  }

  function aim(from) {
    const now = performance.now();
    books.forEach((b, i) => {
      const away = Math.abs(i - act), rest = b.lean ? REST : 0;
      tset(b.a, act < 0 ? rest : reach * (REACH[away] ?? 0), now, Math.abs(i - from) * STEP);
      const lit = act < 0 ? i === last : i === act;
      b.s.sil.classList.toggle("hi", lit);
      b.bandsEl.classList.toggle("hi", lit);
    });
    read.textContent = act < 0 ? "rest" : "book " + (act + 1);
    B.wake();
  }

  function choose(i) {
    if (i === act) return;
    const from = i < 0 ? act : i;
    act = i;
    aim(from);
  }

  aim(last);
  bag.add(pointer(stage, { move: (p) => choose(hit(p)), leave: () => choose(-1) }));
  bag.add(() => svg.replaceChildren());
  return { set: (v) => { reach = v; if (act >= 0) aim(act); }, destroy: bag.dispose };
}

export const bookshelf = {
  name: "bookshelf",
  means: "A shelf with room left on it: the book under the pointer tips out, and its neighbours come a little way with it.",
  rules: [1, 2, 5, 9],
  range: [12, 20, 28],
  tour: [[128, 130], [186, 150], [246, 190], null],
  mount,
};
