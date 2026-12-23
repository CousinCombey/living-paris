"""Shapes no footprint can give: the Eiffel Tower's ironwork and the Louvre pyramid.
  landmarks.py <G>     writes <G>/models.pkl, which tools/bake/bake.py draws in place of what stands there
The tower follows its published dimensions (125 m between the feet, floors at 57, 115 and 276 m, 330 m with the antenna);
the lattice is a simplification of the real one, about one beam in twenty."""
import math, pickle, sys
import numpy as np
from geo import fwd

class Mesh:
    def __init__(s): s.v, s.i, s.n = [], [], 0
    def add(s, v, i): s.v.append(np.asarray(v, 'f8')); s.i.append(np.asarray(i, 'i8').reshape(-1) + s.n); s.n += len(v)
    def beam(s, p, q, d):
        """A square bar d thick from p to q, open at the ends."""
        p, q = np.asarray(p, 'f8'), np.asarray(q, 'f8'); w = q - p; w /= np.linalg.norm(w)
        a = np.cross(w, [0, 0, 1] if abs(w[2]) < .9 else [1, 0, 0]); a *= d / 2 / np.linalg.norm(a); b = np.cross(w, a)
        c = [a + b, a - b, -a - b, b - a]; k = np.arange(4); j = (k + 1) % 4
        s.add([p + x for x in c] + [q + x for x in c], np.column_stack([k, j, 4 + k, j, 4 + j, 4 + k]))
    def slab(s, h, z0, z1, hole=0.0):
        """A square plate of half-width h between two heights, with a square hole."""
        sq = lambda r, z: [(-r, -r, z), (r, -r, z), (r, r, z), (-r, r, z)]; k = np.arange(4); j = (k + 1) % 4
        s.add(sq(h, z0) + sq(h, z1), np.column_stack([k, j, 4 + k, j, 4 + j, 4 + k]))
        for z in (z0, z1):
            if hole: s.add(sq(h, z) + sq(hole, z), np.column_stack([k, j, 4 + k, j, 4 + j, 4 + k]))
            else: s.add(sq(h, z), [0, 1, 2, 0, 2, 3])
        if hole: s.add(sq(hole, z0) + sq(hole, z1), np.column_stack([k, j, 4 + k, j, 4 + j, 4 + k]))
    def out(s): return np.concatenate(s.v), np.concatenate(s.i)

# height, half-width over the outer edges, width of one leg
PROFILE = np.array([(0, 62.5, 25), (20, 51.5, 21), (40, 42.2, 17.8), (57.6, 35.3, 15.4), (80, 28.4, 13), (100, 23.4, 11.2), (115.7, 20, 10.2), (140, 15.6, 9.6), (170, 11.9, 9.3), (190, 10, 10), (230, 7.4, 7.4), (276, 5.2, 5.2)])
W = lambda z: float(np.interp(z, PROFILE[:, 0], PROFILE[:, 1])); T = lambda z: float(np.interp(z, PROFILE[:, 0], PROFILE[:, 2]))
def eiffel():
    m = Mesh(); foot = 4.0
    def cage(c0, c1, thick, web):
        """One storey of four posts joined by crossed braces; c0 and c1 are the posts' feet and heads, in order round the leg."""
        for k in range(4):
            j = (k + 1) % 4; m.beam(c0[k], c1[k], thick); m.beam(c0[k], c1[j], web); m.beam(c0[j], c1[k], web); m.beam(c1[k], c1[j], web)
    legs = [*np.linspace(foot, 57.6, 5), *np.linspace(57.6, 115.7, 6)[1:], *np.linspace(115.7, 190, 8)[1:]]
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = lambda z: [(sx * a, sy * b, z) for a, b in ((W(z), W(z)), (W(z) - T(z), W(z)), (W(z) - T(z), W(z) - T(z)), (W(z), W(z) - T(z)))]
            for z0, z1 in zip(legs, legs[1:]): cage(c(z0), c(z1), 2.0 if z1 < 58 else 1.6 if z1 < 116 else 1.2, 1.0 if z1 < 116 else .7)
            q = np.array([(sx * a, sy * b) for a, b in ((63.5, 63.5), (36.5, 63.5), (36.5, 36.5), (63.5, 36.5))]); k = np.arange(4); j = (k + 1) % 4   # masonry foot
            m.add([(*p, -4) for p in q] + [(*p, foot) for p in q], np.concatenate([np.column_stack([k, j, 4 + k, j, 4 + j, 4 + k]).reshape(-1), [4, 5, 6, 4, 6, 7]]))
    shaft = np.linspace(190, 276, 11)
    for z0, z1 in zip(shaft, shaft[1:]): cage([(a * W(z0), b * W(z0), z0) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], [(a * W(z1), b * W(z1), z1) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 1.1, .6)
    # the arches between the feet, a pair of ribs with struts, on each of the four sides
    th = np.linspace(0, math.pi, 21)
    rib = lambda r, h, t: (r * math.cos(t), 7 + h * math.sin(t))
    for k in range(4):
        ca, sa = round(math.cos(k * math.pi / 2)), round(math.sin(k * math.pi / 2))
        def at(u, z): d = W(z) - 1.2; return (u * ca - d * sa, u * sa + d * ca, z)
        a, b = [at(*rib(37.5, 32, t)) for t in th], [at(*rib(41, 36.5, t)) for t in th]
        for n in range(20): m.beam(a[n], a[n + 1], 1.2); m.beam(b[n], b[n + 1], 1.2); m.beam(a[n], b[n + 1], .7)
    for h, z0, z1, hole in ((37.6, 55.6, 57.4, 17), (36.4, 57.4, 61.8, 19), (22.4, 114.4, 116, 0), (21.2, 116, 120.5, 9), (8.6, 274.5, 276.5, 0), (7.4, 276.5, 281, 0), (4.6, 281, 288, 0), (2.8, 288, 295, 0), (1.5, 295, 303, 0), (.8, 303, 330, 0)): m.slab(h, z0, z1, hole)
    v, i = m.out(); r = math.sqrt(.5); v[:, :2] = np.column_stack([(v[:, 0] - v[:, 1]) * r, (v[:, 0] + v[:, 1]) * r])   # the feet stand north, east, south and west
    return v, i
def pyramid(half, h, turn):
    c, s = math.cos(math.radians(turn)), math.sin(math.radians(turn))
    v = [(x * c - y * s, x * s + y * c, z) for x, y, z in ((-half, -half, 0), (half, -half, 0), (half, half, 0), (-half, half, 0), (0, 0, h))]
    return np.array(v), np.array([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4])

def model(name, lat, lon, vi, style, tint, clear):
    """clear: the radius in metres inside which mapped buildings and parts give way to the model."""
    x, n = fwd(lon, lat); return dict(name=name, x=float(x), n=float(n), v=vi[0], i=vi[1], style=style, tint=tint, clear=clear)
if __name__ == '__main__':
    M = [model('Tour Eiffel', 48.858262, 2.294495, eiffel(), 'structure', 10, 88), model('Pyramide du Louvre', 48.861010, 2.335850, pyramid(17.7, 21.6, 26), 'glass', 0, 14)]
    for m in M: assert np.isfinite(m['v']).all() and m['i'].max() < len(m['v'])
    assert 329 < M[0]['v'][:, 2].max() <= 330 and 85 < np.abs(M[0]['v'][:, 0]).max() < 92
    pickle.dump(M, open(sys.argv[1] + '/models.pkl', 'wb')); print('models:', [(m['name'], len(m['v']), len(m['i']) // 3) for m in M])
