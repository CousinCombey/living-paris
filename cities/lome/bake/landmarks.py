"""Shapes no footprint can give: the cathedral's spires, the Independence Monument, and the cranes and containers of the port.
  landmarks.py <G>     writes <G>/models.pkl, which tools/bake/bake.py draws in place of what stands there
Modelled by eye from photographs on Wikimedia Commons: proportions are estimates, and the number and places of the cranes and containers stand for a busy
terminal rather than counting it."""
import math, pickle, sys
import numpy as np, shapely
from geo import fwd
G = sys.argv[1]
class Mesh:
    def __init__(s): s.v, s.i, s.n = [], [], 0
    def add(s, v, i): s.v.append(np.asarray(v, 'f8')); s.i.append(np.asarray(i, 'i8').reshape(-1) + s.n); s.n += len(v)
    def frustum(s, x, y, z0, z1, a0, b0, a1, b1):
        """A box from z0 to z1 whose half sizes go from a0, b0 at the foot to a1, b1 at the head."""
        q = lambda a, b, z: [(x - a, y - b, z), (x + a, y - b, z), (x + a, y + b, z), (x - a, y + b, z)]; k = np.arange(4); j = (k + 1) % 4
        s.add(q(a0, b0, z0) + q(a1, b1, z1), np.concatenate([np.column_stack([k, j, 4 + j, k, 4 + j, 4 + k]).reshape(-1), [4, 5, 6, 4, 6, 7]]))
    def box(s, x, y, z0, z1, a, b): s.frustum(x, y, z0, z1, a, b, a, b)
    def beam(s, p, q, d):
        p, q = np.asarray(p, 'f8'), np.asarray(q, 'f8'); w = q - p; w /= np.linalg.norm(w)
        a = np.cross(w, [0, 0, 1] if abs(w[2]) < .9 else [1, 0, 0]); a *= d / 2 / np.linalg.norm(a); b = np.cross(w, a); c = [a + b, a - b, -a - b, b - a]; k = np.arange(4); j = (k + 1) % 4
        s.add([p + x for x in c] + [q + x for x in c], np.column_stack([k, j, 4 + k, j, 4 + j, 4 + k]))
    def out(s, turn=0):
        """Turned by so many degrees, clockwise from north, that local +y looks that way."""
        v, i, t = np.concatenate(s.v), np.concatenate(s.i), math.radians(turn); x, y = v[:, 0].copy(), v[:, 1].copy(); v[:, 0], v[:, 1] = x * math.cos(t) + y * math.sin(t), y * math.cos(t) - x * math.sin(t); return v, i
rgb = lambda r, g, b: 32 + r * 36 + g * 6 + b      # a colour of the baker's 6 by 6 by 6 cube
WHITE, RED, BROWN, CONCRETE, TEAL, YELLOW = rgb(5, 5, 5), rgb(3, 1, 1), rgb(3, 2, 2), rgb(4, 4, 4), rgb(1, 3, 3), rgb(5, 4, 1)
M = []
def model(name, x, n, mesh, tint, clear, turn=0): v, i = mesh.out(turn); M.append(dict(name=name, x=float(x), n=float(n), v=v, i=i, style='structure', tint=tint, clear=clear))

def cathedral():
    """Local +y is the front. 40 m long and 17 m across the towers, as its footprint is."""
    w, r, b = Mesh(), Mesh(), Mesh()
    w.box(0, -3, -2, 9.5, 6.6, 16.5); w.box(0, 17, -2, 15.5, 3.4, 2.6)
    k = [(-6.9, -19.8, 9.5), (6.9, -19.8, 9.5), (6.9, 15, 9.5), (-6.9, 15, 9.5), (0, -19.8, 15.5), (0, 15, 15.5)]; r.add(k, [0, 1, 4, 1, 2, 5, 1, 5, 4, 2, 3, 5, 3, 0, 4, 3, 4, 5])
    r.add([(-3.4, 19.7, 15.5), (3.4, 19.7, 15.5), (0, 19.7, 18.5), (-3.4, 14.4, 15.5), (3.4, 14.4, 15.5), (0, 14.4, 18.5)], [0, 1, 2, 3, 5, 4, 0, 2, 5, 0, 5, 3, 1, 4, 5, 1, 5, 2])
    for s in (-1, 1):
        x = 6 * s; w.box(x, 17, -2, 21.5, 2.7, 2.7)
        for dx in (-2.75, 2.75):
            for dy in (-2.75, 2.75): r.box(x + dx, 17 + dy, -2, 22.5, .42, .42); r.frustum(x + dx, 17 + dy, 22.5, 24.3, .42, .42, .02, .02)
        for z in (5.2, 13.2, 16.6, 21.3): r.box(x, 17, z, z + .55, 3.05, 3.05)
        for dy in (-2.8, 2.8): b.box(x - 1, 17 + dy, 17.6, 20.8, .55, .06); b.box(x + 1, 17 + dy, 17.6, 20.8, .55, .06); b.box(x, 17 + dy, 7, 11, .55, .06)
        for dx in (-2.8, 2.8): b.box(x + dx, 16, 17.6, 20.8, .06, .55); b.box(x + dx, 18, 17.6, 20.8, .06, .55)
        c = [(x + a * 2.1, 17 + e * 2.1, 21.8) for a, e in ((-1, -1), (1, -1), (1, 1), (-1, 1))]; tip = (x, 17, 33.5)
        for p in c: b.beam(p, tip, .55)                                      # the spires are openwork: ribs and rings
        for t in np.linspace(0, .86, 9):
            q = [tuple(np.asarray(p) * (1 - t) + np.asarray(tip) * t) for p in c]
            for j in range(4): b.beam(q[j], q[(j + 1) % 4], .42)
        b.beam((x, 17, 33), (x, 17, 35.6), .22); b.beam((x - .7, 17, 34.8), (x + .7, 17, 34.8), .22)
    for y in np.arange(-16, 13, 5.6):
        for s in (-1, 1): r.box(6.75 * s, y, -2, 8.4, .4, .5); b.box(6.68 * s, y + 2.8, 3.4, 7, .06, .6)
    th = np.linspace(0, 2 * math.pi, 13)[:-1]; b.add([(0, 19.75, 11)] + [(1.7 * math.cos(t), 19.75, 11 + 1.7 * math.sin(t)) for t in th], [v for j in range(12) for v in (0, 1 + j, 1 + (j + 1) % 12)]); b.box(0, 19.7, 0, 4.2, 1.2, .08)
    for z in (6.6, 13.6): r.box(0, 19.65, z, z + .5, 3.4, .12)
    return w, r, b
x, n = fwd(1.22639, 6.12493); front = math.degrees(math.atan2(-9.6, 37))
for mesh, tint in zip(cathedral(), (WHITE, RED, BROWN)): model('Cathédrale du Sacré-Cœur', x, n, mesh, tint, 24, front)

def monument():
    c = Mesh(); c.box(0, 0, -2, .8, 13, 6); c.box(0, 0, .8, 19, 3.6, .7)
    for s in (-1, 1):
        for x0, y0, x1, y1, h0, h1 in ((3.6, .3, 6, 1.7, 20, 23), (6, 1.7, 9.4, .2, 23, 20.5)):      # each pylon is two leaves folded towards the front, with slanted heads
            for t in np.linspace(0, 1, 4): c.beam((s * (x0 + (x1 - x0) * t), y0 + (y1 - y0) * t, .8), (s * (x0 + (x1 - x0) * t), y0 + (y1 - y0) * t, h0 + (h1 - h0) * t), .5)
            for z in np.arange(1.6, 20, 1.15): c.beam((s * x0, y0, z), (s * x1, y1, z + .5), .34)
    return c
model("Monument de l'Indépendance", -1050, -834, monument(), CONCRETE, 16, 20)

# ---- the container terminal: the quay runs west to east at n = -85, with the dock on its south side
def crane():
    m = Mesh(); L, H = 9, 34
    for x in (-L, L):
        for y in (-3, 18): m.beam((x, y, 0), (x, y, H), 1.5)
        m.beam((x, -3, 12), (x, 18, 12), 1.2); m.beam((x, -3, 12), (x, 18, H), .8); m.beam((x, -3, H), (x, 18, H), 1.3); m.beam((x, -3, H), (x * .4, -1, H + 20), 1.0); m.beam((x, 18, H), (x * .4, -1, H + 20), .8)
    for y in (-3, 18): m.beam((-L, y, H), (L, y, H), 1.3); m.beam((-L, y, 3), (L, y, 3), 1.1)
    for x in (-3, 3): m.beam((x, -48, H + 1), (x, 34, H + 1), 1.4)
    for y in range(-48, 35, 8): m.beam((-3, y, H + 1), (3, y, H + 1), .6)
    for x in (-3.4, 3.4): m.beam((x, -1, H + 20), (x * .9, -44, H + 1.5), .5); m.beam((x, -1, H + 20), (x * .9, -22, H + 1.5), .5); m.beam((x, -1, H + 20), (x * .9, 32, H + 1.5), .5)
    m.beam((-3.6, -1, H + 20), (3.6, -1, H + 20), 1); m.box(0, 26, H + 1.8, H + 6.5, 3.4, 5); return m
CR = np.arange(5480, 6380, 145)
for q in CR: model('Portique, Lomé Container Terminal', q, -76, crane(), TEAL, 0)
def gantry():
    m = Mesh()
    for y in (-12, 12):
        for x in (-4, 4): m.beam((x, y, 0), (x, y, 21), 1.1)
        m.beam((-4, y, 1.6), (4, y, 1.6), 1)
    for x in (-4, 4): m.beam((x, -13, 21), (x, 13, 21), 1.5)
    m.box(0, 3, 21.8, 24.4, 2.6, 2.4); return m
import json, os
from geo import ROOT
L = pickle.load(open(G + '/osm/layers.pkl', 'rb')); yard = max((g for g, c, name, _ in L['area'] if name == 'Lomé Container Terminal'), key=lambda g: g.area)
busy = shapely.union_all([g.buffer(4) for g, *_ in L['osm_building'] if g.distance(yard) < 5] + [r[0].buffer(5) for r in L['road'] if r[1] <= 6 and r[0].distance(yard) < 5]); free = yard.buffer(-8).difference(busy); shapely.prepare(free)
rng = np.random.default_rng(228); PAINT = [rgb(3, 1, 1), rgb(1, 2, 3), rgb(4, 3, 1), rgb(4, 4, 4), rgb(1, 3, 2), rgb(4, 2, 1)]; blocks = 0; piles = {}
for y in range(-45, 150, 32):
    for x in range(5260, 6400, 84):
        if not free.contains(shapely.box(x - 39, y - 9, x + 39, y + 9)): continue
        blocks += 1; key = (x // 1000, y // 1000)
        if blocks % 4 == 1: model('Lomé Container Terminal', x + 14, y, gantry(), YELLOW, 0)
        for i in range(6):
            for j in range(6):
                for t in range(int(rng.integers(0, 5))): piles.setdefault((key, int(rng.integers(len(PAINT)))), []).append((x + (i - 2.5) * 12.7, y + (j - 2.5) * 2.65, t * 2.62))
for ((tx, ty), k), at in piles.items():
    m = Mesh(); ox, on = float(np.mean([a[0] for a in at])), float(np.mean([a[1] for a in at]))
    for a, b, z in at: m.box(a - ox, b - on, z, z + 2.55, 6.1, 1.22)
    model('Lomé Container Terminal', ox, on, m, PAINT[k], 0)
for m in M: assert np.isfinite(m['v']).all() and m['i'].max() < len(m['v']) and m['tint'] < 256, m['name']
assert blocks > 5, 'no room was found for containers'
pickle.dump(M, open(G + '/models.pkl', 'wb')); print(len(M), 'models,', sum(len(m['i']) // 3 for m in M), 'triangles,', len(CR), 'cranes,', blocks, 'container blocks')
