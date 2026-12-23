"""SOTRAL's bus lines as volunteers mapped them in OpenStreetMap (ODbL).
  lines.py <G> <OUT>
<OUT>/lines.json     [{ref, dir, to, color, track: [x, z, x, z, ...]}] metres, one per direction: what adapters/transit/sotral.ts drives its buses along
<OUT>/shapes.json    gains the same tracks, so the page keeps each bus on its street"""
import collections, json, re, sys, osmium, numpy as np, shapely
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components, dijkstra
from geo import fwd
G, OUT = sys.argv[1:3]; rel, need = [], set()
for o in osmium.FileProcessor(G + '/osm/region.osm.pbf', osmium.osm.RELATION):
    t = o.tags
    if t.get('type') == 'route' and t.get('route') == 'bus' and 'SOTRAL' in (t.get('operator', '') + t.get('network', '')).upper() and re.fullmatch(r'L?\d+\w*', t.get('ref', '')):
        ways = [m.ref for m in o.members if m.type == 'w' and not m.role.startswith(('platform', 'stop'))]; rel.append((t['ref'], t.get('to') or re.split(r' ?(?:→|-) ?', t.get('name', ''))[-1].strip(), t.get('colour', ''), ways)); need |= set(ways)
way = {}
for o in osmium.FileProcessor(G + '/osm/region.osm.pbf', osmium.osm.NODE | osmium.osm.WAY).with_locations().with_filter(osmium.filter.EntityFilter(osmium.osm.WAY)).with_filter(osmium.filter.IdFilter(need)):
    way[o.id] = np.column_stack(fwd([n.lon for n in o.nodes], [n.lat for n in o.nodes]))
def chain(ids):
    """The line from end to end: the relations list their ways out of order and with gaps, so join what touches and take the longest shortest way through."""
    ws = [way[i] for i in dict.fromkeys(ids) if i in way and len(way[i]) > 1]
    if not ws: return None
    P = np.concatenate(ws); _, at, ix = np.unique(np.round(P), axis=0, return_index=True, return_inverse=True); ix = ix.reshape(-1); Q = P[at]; I, J, D, o = [], [], [], 0
    for w in ws: k = ix[o:o + len(w)]; o += len(w); I += list(k[:-1]); J += list(k[1:]); D += list(np.hypot(*np.diff(w, axis=0).T) + .01)
    ends = np.unique([ix[o] for o in np.cumsum([0] + [len(w) for w in ws])[:-1]] + [ix[o - 1] for o in np.cumsum([len(w) for w in ws])])
    near = shapely.STRtree(shapely.points(Q[ends])).query(shapely.points(Q[ends]), predicate='dwithin', distance=60)      # a gap at a junction, or the other side of a divided road
    for a, b in near.T:
        if a < b: I.append(ends[a]); J.append(ends[b]); D.append(3 * float(np.hypot(*(Q[ends[a]] - Q[ends[b]]))) + .01)
    g = coo_matrix((D, (I, J)), shape=(len(Q), len(Q))).tocsr(); _, lab = connected_components(g, directed=False); big = np.bincount(lab, weights=np.bincount(I, D, len(Q))).argmax(); start = int(np.flatnonzero(lab == big)[0])
    for _ in range(3): d, prev = dijkstra(g, directed=False, indices=start, return_predecessors=True); d[~np.isfinite(d)] = -1; last, start = start, int(d.argmax())
    run = [start]
    while run[-1] != last: run.append(int(prev[run[-1]]))
    c = Q[run]; first = ws[0].mean(0); return c if np.hypot(*(c[0] - first)) <= np.hypot(*(c[-1] - first)) else c[::-1]      # the way listed first lies at the start
HUE = ['#c8452f', '#1f6f8b', '#d99a1c', '#3f8f4f', '#7a4b94', '#c2622d', '#2f5fa8', '#a8324a', '#5f8a2f', '#1f8f86', '#b0568f', '#7d6a3a']
out, seen, short = [], collections.Counter(), []
for ref, to, colour, ids in sorted(rel, key=lambda r: (int(re.sub(r'\D', '', r[0])), r[0])):
    c = chain(ids); whole = sum(shapely.LineString(way[i]).length for i in set(ids) if i in way)
    if c is None or shapely.LineString(c).length < 1500: short.append(ref); continue
    c = shapely.get_coordinates(shapely.LineString(c).simplify(2)); ref = 'L' + ref.lstrip('L'); n = int(re.sub(r'\D', '', ref)); d = seen[ref]; seen[ref] += 1
    if d > 1: continue
    out.append(dict(ref=ref, dir=d, to=to, color=colour if re.fullmatch('#[0-9a-fA-F]{6}', colour) else HUE[n % len(HUE)], track=[round(float(v)) for x, y in c for v in (x, -y)], whole=shapely.LineString(c).length / whole))
# where one direction is mapped without a gap or a detour and the other is not, the good one serves both ways
for l in out:
    o = next((q for q in out if q['ref'] == l['ref'] and q is not l), None)
    if o and l['whole'] < .97 <= o['whole']: l['track'] = [v for k in range(len(o['track']) - 2, -1, -2) for v in o['track'][k:k + 2]]
for l in out: l.pop('whole'); print(l['ref'], l['dir'], l['to'], round(float(np.hypot(*np.diff(np.reshape(l['track'], (-1, 2)), axis=0).T).sum())), 'm')
assert len(out) > 10, 'the bus lines were not found'
json.dump(out, open(OUT + '/lines.json', 'w'), ensure_ascii=False, separators=(',', ':'))
s = json.load(open(OUT + '/shapes.json')); s['bus'] = {}
for l in out: s['bus'].setdefault(l['ref'], []).append([l['dir']] + [v for x, z in zip(l['track'][::2], l['track'][1::2]) for v in (x, z, -1)])
json.dump(s, open(OUT + '/shapes.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(out), 'tracks,', len(seen), 'lines; too broken to use:', short)
