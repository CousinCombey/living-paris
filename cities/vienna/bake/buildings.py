"""Vienna's buildings for tools/bake/bake.py.
  buildings.py <G>     reads <G>/sheets/*.pkl (fetch_buildings.py) and <G>/overture/source.parquet, writes <G>/overture/building.parquet
Where the city's sheets are there: its roof model for what still stands, and its newer outlines, as plain blocks, for what was built since.
Everywhere else, and outside the city: Overture. Shape and height are recorded; walls and roof covering are guessed from the place and only affect the look."""
import collections, glob, json, os, pickle, sys, zlib
import duckdb, numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely
from geo import CITY_DIR, inv
G = sys.argv[1]; TILE_, SLATE, ZINC, COPPER = 7, 8, 4, 14
rows = dict(height=[], wkb=[], style=[], tint=[], roof=[], mesh=[], num_floors=[], name=[]); rnd = lambda k: zlib.crc32(k.encode()) % 1000 / 1000
OLD = json.load(open(f'{CITY_DIR}/areas.geojson'))['features'] if os.path.exists(f'{CITY_DIR}/areas.geojson') else []
from geo import fwd
inner = shapely.union_all([shapely.transform(shapely.geometry.shape(f['geometry']), lambda c: np.column_stack(fwd(c[:, 0], c[:, 1]))) for f in OLD if f['properties'].get('inner')]) if OLD else shapely.Point(0, 0).buffer(3600); shapely.prepare(inner)
mon = [q for q in pickle.load(open(G + '/osm/layers.pkl', 'rb'))['osm_building'] if q[1] in ('church', 'cathedral', 'basilica', 'chapel', 'abbey', 'monastery', 'convent', 'synagogue', 'palace', 'castle')]; mt = shapely.STRtree([q[0] for q in mon])

def look(p, h, a, flat, key, cls=None):
    """-> style, roof tint. Within the Guertel: rendered fronts of the 19th century under tile, some sheet metal."""
    r = rnd(key); j = mt.query(p, predicate='within')
    if len(j): k = mon[j[0]][1] in ('palace', 'castle'); return ('palace' if k else 'monument'), (COPPER if r < .25 else SLATE if r < .5 else TILE_)
    if h > 45: return ('glass' if r < .6 else 'modern'), 0
    if cls in ('industrial', 'warehouse', 'factory', 'hangar') or (a > 1800 and h < 13): return 'industrial', 0
    old = bool(shapely.contains(inner, p)); sty = 'stone' if (old and h > 8 and r < .9) or (not old and r < .55) or h < 9 else 'modern' if r < .8 else 'concrete'
    return sty, 0 if flat else TILE_ if r < (.72 if old else .82) else ZINC if old else SLATE
def put(g, h, sty, tint, roof='flat', mesh=None, floors=None, name=None):
    for k, v in zip(('height', 'wkb', 'style', 'tint', 'roof', 'mesh', 'num_floors', 'name'), (float(h), shapely.to_wkb(shapely.transform(g, lambda c: np.column_stack(inv(c[:, 0], c[:, 1])))), sty, tint, roof, mesh, floors, name)): rows[k].append(v)

n = collections.Counter(); have = []
for f in sorted(glob.glob(G + '/sheets/*.pkl')):
    d = pickle.load(open(f, 'rb')); R, O = d['roofs'], d['outlines']
    if not R and not O: continue
    rf, of = shapely.from_wkb([r['foot'] for r in R]), shapely.from_wkb([o['foot'] for o in O])
    house = np.array([o['kind'] == '11' for o in O], bool); now = shapely.union_all(of[house]) if house.any() else None
    if now is not None: shapely.prepare(now); have.append(shapely.box(*shapely.total_bounds(np.concatenate([rf, of]))))
    # a roof whose place is built up no more is gone; one whose place now holds something of another height was replaced
    ot = shapely.STRtree(of[house]) if house.any() else None; hs = [o for o in O if o['kind'] == '11']; keep = []
    for r, g in zip(R, rf):
        p = shapely.point_on_surface(g); j = ot.query(p, predicate='within') if ot else []; n['roofs'] += 1
        if ot is not None and (not len(j) or not r['eave'] - 6 < hs[j[0]]['top'] < r['top'] + 5): n['roofs out of date'] += 1; continue
        keep.append(g); h = r['top'] - r['z0']; flat = r['kind'] == 'FLACHDACH' or r['top'] - r['eave'] < .8; sty, tint = look(p, h, g.area, flat, f'{p.x:.0f},{p.y:.0f}')
        put(g, h, sty, tint, mesh=pickle.dumps((r['v'], r['t'])))
    old = shapely.union_all(keep) if keep else None
    for o, g in zip(O, of):
        h = o['top'] - o['z0']
        if h < 2.2 or h > 260 or (old is not None and shapely.area(shapely.intersection(g, old)) > .35 * g.area): continue
        if o['kind'] != '11' and (o['under'] is not None or h > 12): continue      # canopies and bridges between houses: a block down to the ground would close the passage
        p = shapely.point_on_surface(g); a = g.area; sty, tint = look(p, h, a, True, f'{p.x:.0f},{p.y:.0f}'); put(g, h, sty, tint); n['newer, as blocks'] += 1
known = shapely.union_all(have) if have else None
if known is not None: shapely.prepare(known)
built = shapely.STRtree(shapely.transform(shapely.from_wkb(rows['wkb']), lambda c: np.column_stack(fwd(c[:, 0], c[:, 1])))) if rows['wkb'] else None
for h, fl, rs, cls, name, w in duckdb.sql(f"select height, num_floors, roof_shape, class, name, wkb from '{G}/overture/source.parquet'").fetchall():
    g = shapely.transform(shapely.from_wkb(bytes(w)), lambda c: np.column_stack(fwd(c[:, 0], c[:, 1]))); p = shapely.point_on_surface(g)
    if known is not None and known.contains(p) and (len(built.query(p, predicate='within')) or len(built.query(g, predicate='intersects'))): continue
    a = g.area; old = shapely.contains(inner, p)
    if not h: h = fl * 3.3 + 1.5 if fl else (19 if a > 150 else 9) if old else 3 if a < 40 else 7.5 if a < 260 else 10; n['Overture, height guessed' if not fl else 'Overture, from floors'] += 1
    else: n['Overture, height recorded'] += 1
    flat = rs == 'flat' or (h > 24 and not old) or a > 1500; sty, tint = look(p, h, a, flat, f'{p.x:.0f},{p.y:.0f}', cls)
    put(g, h, sty, tint, 'flat' if flat else 'mansard' if h > 10.5 else 'pitched', floors=fl, name=name)
m = len(rows['wkb']); nul = pa.nulls(m, pa.string()); f = G + '/overture/building.parquet'
pq.write_table(pa.table({'height': rows['height'], 'num_floors': pa.array(rows['num_floors'], pa.int32()), 'min_height': pa.nulls(m, pa.float64()), 'roof_shape': nul, 'subtype': nul, 'class': nul, 'has_parts': pa.nulls(m, pa.bool_()), 'name': pa.array(rows['name'], pa.string()), 'wkb': rows['wkb'],
    'style': rows['style'], 'tint': pa.array(rows['tint'], pa.int32()), 'roof': rows['roof'], 'mesh': pa.array(rows['mesh'], pa.binary())}), f + '.part', compression='zstd'); os.replace(f + '.part', f)
H = np.array(rows['height']); print(m, 'buildings;', dict(n)); print('heights', np.round(np.percentile(H, [5, 50, 95, 99.9]), 1), 'highest', H.max(), '|', collections.Counter(rows['style']).most_common(7), '|', os.path.getsize(f) >> 20, 'MB')
