"""Shapes a plain extrusion cannot make: mansard roofs, and the building parts OpenStreetMap maps for landmarks.
Everything here returns (vertices [x, n, z], triangle indices) in metres, the form bake.py's BMesh takes."""
import math, re
import numpy as np, shapely, mapbox_earcut as earcut
from shapely.geometry import Polygon
from shapely.geometry.polygon import orient

def num(s):
    m = re.search(r'\d+(?:[.,]\d+)?', str(s or ''))
    return float(m.group(0).replace(',', '.')) if m else None

def cap(ring, z, holes=()):
    v = np.concatenate([ring, *holes]); t = earcut.triangulate_float64(v, np.cumsum([len(ring), *map(len, holes)]).astype('u4')).reshape(-1, 3)
    return np.column_stack([v, np.full(len(v), z)]), t

def inset(ring, d):
    """Move edge i of a counter-clockwise ring inwards by d[i]. None when the result folds over itself."""
    e = np.roll(ring, -1, 0) - ring; ln = np.hypot(e[:, 0], e[:, 1])
    if (ln < 1e-6).any(): return None
    u = e / ln[:, None]; nrm = np.column_stack([-u[:, 1], u[:, 0]])          # inward for a counter-clockwise ring
    n0, n1, d0, d1 = np.roll(nrm, 1, 0), nrm, np.roll(d, 1), d
    det = n0[:, 0] * n1[:, 1] - n0[:, 1] * n1[:, 0]; ok = np.abs(det) > 0.17   # under 10 degrees the corner runs away
    s = np.where(ok, det, 1)
    x = np.where(ok, (d0 * n1[:, 1] - d1 * n0[:, 1]) / s, n1[:, 0] * np.maximum(d0, d1))
    y = np.where(ok, (d1 * n0[:, 0] - d0 * n1[:, 0]) / s, n1[:, 1] * np.maximum(d0, d1))
    m = np.hypot(x, y); k = np.minimum(1, 3.5 * max(d.max(), 1e-6) / np.maximum(m, 1e-6))
    r = ring + np.column_stack([x * k, y * k]); p = Polygon(r)
    return r if p.is_valid and p.exterior.is_ccw and p.area > .3 * Polygon(ring).area else None

def mansard(p, eave, top, free, run):
    """The steep slope above the cornice and the flat behind it. `free` says which edges stand clear of a neighbour:
    only those slope, since a party wall goes straight up. None when the shape does not allow it."""
    ring = np.asarray(p.exterior.coords)[:-1, :2]
    if not free.any(): return None
    r = inset(ring, np.where(free, run, 0.0))
    if r is None or p.interiors and not Polygon(r).contains(shapely.multipolygons([Polygon(h) for h in p.interiors])): return None
    holes = [np.asarray(h.coords)[:-1, :2] for h in p.interiors]; c, t = cap(r, top, holes)
    if not len(t): return None
    V, I, k = [], [], 0
    for lo, hi in [(ring, r)] + [(h, h) for h in holes]:                      # the walls of a courtyard go straight up
        n = len(lo); a = np.arange(n); j = (a + 1) % n; V += [np.column_stack([lo, np.full(n, eave)]), np.column_stack([hi, np.full(n, top)])]; I.append(np.column_stack([a, j, n + a, j, n + j, n + a]).reshape(-1) + k); k += 2 * n
    return np.concatenate(V + [c]), np.concatenate(I + [(t + k).reshape(-1)])

def hipped(p, z0, z1):
    """Slopes that follow the outline, for wings round a courtyard, where one ridge over the whole shape would roof the court too."""
    q = p.buffer(-.8 * p.area / p.length, join_style='mitre', mitre_limit=2)
    if q.is_empty: return None
    V, I, k = [], [], 0; edge = shapely.boundary(p); shapely.prepare(edge)
    for g, flat in [(g, 0) for g in shapely.get_parts(p.difference(q))] + [(g, 1) for g in shapely.get_parts(q)]:
        if g.geom_type != 'Polygon' or g.area < .05: continue
        g = orient(g); c, t = cap(np.asarray(g.exterior.coords)[:-1, :2], z1, [np.asarray(h.coords)[:-1, :2] for h in g.interiors])
        if not flat: c[shapely.distance(edge, shapely.points(c[:, :2])) < .02, 2] = z0
        V.append(c); I.append((t + k).reshape(-1)); k += len(c)
    return (np.concatenate(V), np.concatenate(I)) if V else None

def chimneys(p, free, top, rnd):
    """Stacks on the party walls of an old block, where the flues of two neighbours rise together. -> [(vertices, indices)]"""
    r = np.asarray(p.exterior.coords)[:, :2]; out = []; k = np.arange(4); j = (k + 1) % 4
    for i in np.where(~free)[0]:
        a, d = r[i], r[i + 1] - r[i]; ln = np.hypot(*d)
        if ln < 7 or len(out) >= 4: continue
        u = d / ln; n = np.array([-u[1], u[0]])                                   # inward for a counter-clockwise ring
        for t in ((.3, .7) if ln > 14 else (.5,)):
            c = a + d * (t + (rnd - .5) * .12); q = np.array([c - u * 1.2 + n * .1, c + u * 1.2 + n * .1, c + u * 1.2 + n * .8, c - u * 1.2 + n * .8])
            if not p.contains(Polygon(q)): continue
            v = np.vstack([np.column_stack([q, np.full(4, top - 1.5)]), np.column_stack([q, np.full(4, top + 1.2 + rnd)])])
            out.append((v, np.concatenate([np.column_stack([k, j, 4 + k, j, 4 + j, 4 + k]).reshape(-1), [4, 5, 6, 4, 6, 7]])))
    return out

def rise(p, tags, shape, h):
    """How much of a part's height is its roof."""
    r = num(tags.get('roof:height'))
    if r is None and num(tags.get('roof:levels')): r = num(tags['roof:levels']) * 3.0
    if r is None:
        w = math.sqrt(p.area / math.pi)
        r = w if shape in ('dome', 'onion', 'round') else 1.2 * w if shape in ('pyramidal', 'cone') else .5 * w
    return min(r, h)

def crown(p, shape, z0, z1, gable):
    """The roof of a part between z0 and z1, or None for a flat one."""
    ring = np.asarray(orient(Polygon(p.exterior)).exterior.coords)[:-1, :2]; n = len(ring); a = np.arange(n); j = (a + 1) % n
    c = np.asarray(p.centroid.coords[0])
    if shape in ('dome', 'onion', 'round') and Polygon(p.exterior).area / max(p.minimum_rotated_rectangle.area, 1e-6) < .97 or shape in ('dome', 'onion'):
        V, I = [], []
        for k, th in enumerate(np.linspace(0, math.pi / 2, 7)):
            V.append(np.column_stack([c + (ring - c) * max(math.cos(th), .02), np.full(n, z0 + (z1 - z0) * math.sin(th))]))
            if k: b = (k - 1) * n; I.append(np.column_stack([b + a, b + j, b + n + a, b + j, b + n + j, b + n + a]).reshape(-1))
        return np.concatenate(V), np.concatenate(I)
    if shape in ('pyramidal', 'cone'):
        return np.concatenate([np.column_stack([ring, np.full(n, z0)]), [[*c, z1]]]), np.column_stack([a, j, np.full(n, n)]).reshape(-1)
    wings = len(p.interiors) or p.area < .8 * p.minimum_rotated_rectangle.area
    if wings and shape in ('gabled', 'hipped', 'half-hipped', 'gambrel', 'mansard', 'saltbox', 'side_hipped', 'many', 'cross_gabled', 'crosspitched'): return hipped(orient(p), z0, z1)
    if shape in ('gabled', 'hipped', 'half-hipped', 'gambrel', 'saltbox', 'round') and gable is not None:
        return gable(0.0 if shape != 'hipped' else .3)
    if shape in ('mansard', 'hipped', 'half-hipped', 'gambrel'):
        return mansard(orient(Polygon(p.exterior)), z0, z1, np.ones(n, bool), min(.6 * (z1 - z0), .25 * math.sqrt(p.area)))
    return None

def shed(p, z0, z1, h, facing):
    """A part whose top is one sloping plane: h lower on the side it faces (degrees from north) than on the other."""
    ring = np.asarray(orient(Polygon(p.exterior)).exterior.coords)[:-1, :2]; n = len(ring); a = np.arange(n); j = (a + 1) % n
    d = ring @ [math.sin(math.radians(facing)), math.cos(math.radians(facing))]; top = z1 - h * (d - d.min()) / max(np.ptp(d), 1e-6)
    c, t = cap(ring, z1); c[:, 2] = top
    return np.concatenate([np.column_stack([ring, np.full(n, z0)]), np.column_stack([ring, top]), c]), np.concatenate([np.column_stack([a, j, n + a, j, n + j, n + a]).reshape(-1), (t + 2 * n).reshape(-1)])

COMPASS = {k: i * 22.5 for i, k in enumerate('N NNE NE ENE E ESE SE SSE S SSW SW WSW W WNW NW NNW'.split())}
def facing(p, v):
    """Which way a sloping roof looks: as mapped, or across the longer side."""
    v = str(v or '').strip().upper(); d = COMPASS.get(v, num(v))
    if d is not None: return d
    c = np.asarray(p.minimum_rotated_rectangle.exterior.coords)[:3]; e = max(c[1] - c[0], c[2] - c[1], key=lambda q: np.hypot(*q)); return math.degrees(math.atan2(e[1], -e[0])) % 360

NAMED = dict(white='#ffffff', black='#1c1c1c', grey='#808080', gray='#808080', lightgrey='#d3d3d3', lightgray='#d3d3d3', darkgrey='#5c5c5c', silver='#c0c0c0', brown='#7a4a2b',
             beige='#e8dcc0', red='#a83232', green='#3f7f52', blue='#3a63a8', yellow='#d8c04a', gold='#d4a017', tan='#d2b48c', maroon='#6b2020', orange='#d07a30')
FIX = {}      # bake.json "colours": a mapped colour (lower case, or a material's name) and the finish to draw instead
def tint_of(colour):
    """A mapped colour as a tint: 32 and up is a 6 x 6 x 6 cube the building shader unpacks. 0 when there is none."""
    s = str(colour or '').strip().lower()
    if s in FIX: return FIX[s]
    s = NAMED.get(s, s); m = re.fullmatch(r'#?([0-9a-f]{6}|[0-9a-f]{3})', s)
    if not m: return 0
    h = m.group(1); h = h if len(h) == 6 else ''.join(c * 2 for c in h)
    r, g, b = (round(5 * math.sqrt((int(h[i:i + 2], 16) / 255) ** 2.2)) for i in (0, 2, 4))
    return 32 + r * 36 + g * 6 + b

MATERIAL = dict(gold=1, zinc=4, lead=4, metal=4, tin=4, steel=4, slate=8, roof_tiles=7, tile=7, tiles=7)
def roof_tint(t):
    """A part's roof. Colours are mapped by eye: a navy or near-black one is slate and a brown or brick-red one is tile, not paint."""
    m = MATERIAL.get(t.get('roof:material'))
    if m == 1: return m
    if t.get('roof:material') == 'copper': return FIX.get('copper') or tint_of('#6fae96')
    s = str(t.get('roof:colour') or '').strip().lower(); k = tint_of(s)
    if k < 32: return k or m or 0
    r, g, b = divmod((k - 32) // 6, 6) + ((k - 32) % 6,)
    if max(r, g, b) <= 2 and (r, g, b) != (2, 2, 2): return 7 if r > b else 8
    if r >= g + 2 and r <= 4 and g <= 2: return 7
    return 4 if r == g == b and r <= 4 else k

if __name__ == '__main__':       # python tools/bake/roofs.py : a check of the shapes
    sq = Polygon([(0, 0), (12, 0), (12, 10), (0, 10)]); r = inset(np.asarray(sq.exterior.coords)[:-1, :2], np.full(4, 1.5))
    assert np.allclose(sorted(map(tuple, r)), sorted([(1.5, 1.5), (10.5, 1.5), (10.5, 8.5), (1.5, 8.5)]))
    # a party wall (edge 1, x = 12) stays where it is
    r = inset(np.asarray(sq.exterior.coords)[:-1, :2], np.array([1.5, 0, 1.5, 0])); assert np.isclose(r[:, 0].max(), 12) and np.isclose(r[:, 1].min(), 1.5)
    assert inset(np.asarray(sq.exterior.coords)[:-1, :2], np.full(4, 7.0)) is None
    v, i = mansard(sq, 10, 14, np.ones(4, bool), 1.5); assert v[:, 2].min() == 10 and v[:, 2].max() == 14 and i.max() < len(v)
    v, i = shed(sq, 0, 9, 4, 0); assert v[v[:, 1] > 9.9][:, 2].max() == 5 and v[v[:, 1] < .1][:, 2].max() == 9 and i.max() < len(v)
    assert facing(sq, 'SW') == 225 and facing(sq, '90') == 90 and round(facing(sq, None)) % 180 == 0
    for s in ('dome', 'pyramidal'): v, i = crown(sq, s, 5, 9, None); assert abs(v[:, 2].max() - 9) < 1e-6 and i.max() < len(v)
    assert crown(sq, 'flat', 5, 9, None) is None and tint_of('') == 0 and tint_of('#ffffff') == 32 + 215 and tint_of('black') >= 32
    court = Polygon([(0, 0), (60, 0), (60, 40), (0, 40)], [[(12, 12), (48, 12), (48, 28), (12, 28)]])
    for v, i in (crown(court, 'hipped', 10, 15, None), mansard(orient(court), 10, 14, np.ones(4, bool), 1.5)):
        t = v[i.reshape(-1, 3)]; m = t.mean(1); a, b = t[:, 1] - t[:, 0], t[:, 2] - t[:, 0]; area = np.abs(a[:, 0] * b[:, 1] - a[:, 1] * b[:, 0]) / 2
        assert not ((area > .01) & (m[:, 0] > 12.1) & (m[:, 0] < 47.9) & (m[:, 1] > 12.1) & (m[:, 1] < 27.9)).any() and np.isclose(area.sum(), court.area, rtol=.01), area.sum()   # the court stays open
    assert roof_tint({'roof:material': 'gold'}) == 1 and roof_tint({'roof:colour': '#2A2E52'}) == 8 and roof_tint({'roof:colour': 'brown'}) == 7 and roof_tint({'roof:colour': 'grey'}) == 4 and roof_tint({}) == 0
    ch = chimneys(orient(sq), np.array([True, False, True, False]), 14, .5); assert len(ch) == 2 and all(v[:, 2].max() > 15 and sq.contains(Polygon(v[:4, :2])) for v, _ in ch)
    print('roofs ok')
