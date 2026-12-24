"""The Prater's Riesenrad, which no footprint can give.
  wheel.py <G>     writes <G>/models.pkl, which tools/bake/bake.py draws in place of what stands there
Published dimensions: 64.75 m high, the wheel 60.96 m across, 15 cabins, 120 spokes (half of them drawn). Its place and bearing are OpenStreetMap's."""
import math, os, pickle, sys
import numpy as np
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../paris/bake'))
from landmarks import Mesh, model
R, HUB, HALF, TURN = 30.48, 34.2, 1.9, math.radians(6.8)      # rim radius, axle height, half the distance between the two rims, how far the wheel's plane turns from north to east

def turned(m): v, i = m.out(); c, s = math.cos(TURN), math.sin(TURN); return np.column_stack([v[:, 0] * c + v[:, 1] * s, v[:, 1] * c - v[:, 0] * s, v[:, 2]]), i
def iron():
    m = Mesh(); at = lambda r, k, n, x: (x, r * math.cos(2 * math.pi * k / n), HUB + r * math.sin(2 * math.pi * k / n))
    for k in range(60):
        for x in (-HALF, HALF):
            m.beam(at(R, k, 60, x), at(R, k + 1, 60, x), .55); m.beam(at(R - 2.6, k, 60, x), at(R - 2.6, k + 1, 60, x), .35)
            m.beam(at(R - 2.6, k, 60, x), at(R, k + 1, 60, x), .22); m.beam(at(1.2, k, 60, x * .7), at(R - 2.6, k, 60, x), .12)
        if k % 2 == 0: m.beam(at(R, k, 60, -HALF), at(R, k, 60, HALF), .3); m.beam(at(R, k, 60, -HALF), at(R, k + 2, 60, HALF), .16)
    m.beam((-5.2, 0, HUB), (5.2, 0, HUB), 1.5)
    for x in (-1, 1):      # on each side two leaning lattice masts meet at the axle
        for y in (-1, 1):
            foot, head = np.array([x * 7.5, y * 10.0, -3]), np.array([x * 4.2, y * .7, HUB + 1]); P = [[foot + (head - foot) * t + np.array([a, b, 0]) * (1.1 - .6 * t) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for t in np.linspace(0, 1, 11)]
            for a, b in zip(P, P[1:]):
                for k in range(4): m.beam(a[k], b[k], .35); m.beam(a[k], b[(k + 1) % 4], .18); m.beam(b[k], b[(k + 1) % 4], .18)
    return turned(m)
def cabins():
    m = Mesh()
    for k in range(15):
        a = 2 * math.pi * (k + .5) / 15; y, z = (R - 1.3) * math.cos(a), HUB + (R - 1.3) * math.sin(a)
        c = [(sx * 1.35, y + sy * 2.6, z + h) for h in (-2.4, .3) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))] + [(0, y - 2.5, z + 1.1), (0, y + 2.5, z + 1.1)]
        m.add(c, [0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7, 0, 2, 1, 0, 3, 2, 4, 5, 8, 6, 7, 9, 5, 6, 9, 5, 9, 8, 7, 4, 8, 7, 8, 9])
    return turned(m)
if __name__ == '__main__':
    lat, lon = 48.21665, 16.39589
    M = [model('Wiener Riesenrad', lat, lon, iron(), 'structure', 0, 34), model('Wiener Riesenrad, cabins', lat, lon, cabins(), 'structure', 32 + 3 * 36, 34)]
    for m in M: assert np.isfinite(m['v']).all() and m['i'].max() < len(m['v'])
    assert 64 < M[0]['v'][:, 2].max() < 66 and M[1]['v'][:, 2].min() > 1
    pickle.dump(M, open(sys.argv[1] + '/models.pkl', 'wb')); print('models:', [(m['name'], len(m['i']) // 3) for m in M])
