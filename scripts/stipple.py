"""Scatters the dots the Tattoo theme uses for shadows. Run: python3 scripts/stipple.py (needs Pillow)."""
import math, os, random
from PIL import Image, ImageDraw

INK, S = (34, 17, 34), 3
def tile(w, h, power, gap, seed):
    """Dots thin out from the bottom edge to the top, never touch, and repeat across."""
    random.seed(seed)
    im = Image.new("RGBA", (w * S, h * S), INK + (0,)); d = ImageDraw.Draw(im); cells = {}
    for _ in range(w * h * 4):
        x, y = random.random() * w, random.random() * h
        t = y / h
        if random.random() > t ** power: continue
        need = gap + (1 - t) * gap * 2.2
        cx, cy, near = int(x // 8), int(y // 8), False
        for i in range(-1, 2):
            for j in range(-1, 2):
                for px, py in cells.get(((cx + i) % math.ceil(w / 8), cy + j), ()):
                    dx = abs(px - x); dx = min(dx, w - dx)
                    if math.hypot(dx, py - y) < need: near = True
        if near: continue
        cells.setdefault((cx, cy), []).append((x, y))
        r = (0.55 + 0.35 * t) * S
        for ox in (-w, 0, w): d.ellipse([(x + ox) * S - r, y * S - r, (x + ox) * S + r, y * S + r], fill=INK + (235,))
    return im

out = os.path.join(os.path.dirname(__file__), "../public/stipple"); os.makedirs(out, exist_ok=True)
up = tile(240, 96, 1.7, 2.3, 7)
up.save(f"{out}/up.png", optimize=True)
# Dense edge on the left, for shadows falling right, and the other way round.
up.rotate(-90, expand=True).save(f"{out}/right.png", optimize=True)
up.rotate(90, expand=True).save(f"{out}/left.png", optimize=True)
tile(240, 24, 1.5, 2.3, 3).save(f"{out}/up-small.png", optimize=True)
