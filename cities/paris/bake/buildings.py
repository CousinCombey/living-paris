"""Paris's buildings for tools/bake/bake.py, from IGN's BD TOPO instead of Overture.
  buildings.py <G>     reads <G>/bdtopo/*.parquet, writes <G>/overture/building.parquet
Height, walls, roof covering, floors and year are the recorded ones. What is not recorded is guessed from the year, the
height and the place, and only the look depends on the guess. The extra columns (year, homes, use, ...) feed records.py."""
import json, os, pickle, sys, time, zlib
import duckdb, numpy as np, pyarrow as pa, pyarrow.parquet as pq, shapely
from geo import CITY_DIR, fwd, inv

G = sys.argv[1]; log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)
t = duckdb.connect().sql(f"""select * from (select *, row_number() over (partition by cleabs order by date_d_apparition nulls last) k from '{G}/bdtopo/*.parquet')
  where k = 1 and etat_de_l_objet in ('En service', 'En construction')""").to_arrow_table()
if hasattr(t, 'read_all'): t = t.read_all()
c = {k: t[k].to_pylist() for k in t.column_names if k not in ('wkb', 'k')}; n = t.num_rows
g = shapely.from_wkb(t['wkb'].to_numpy(zero_copy_only=False)); bad = ~shapely.is_valid(g); g[bad] = shapely.buffer(g[bad], 0)
cen = shapely.centroid(g); area = shapely.area(shapely.transform(g, lambda q: np.column_stack(fwd(q[:, 0], q[:, 1]))))
city = shapely.union_all([shapely.geometry.shape(f['geometry']) for f in json.load(open(f'{CITY_DIR}/areas.geojson'))['features'] if f['properties'].get('paris')]); shapely.prepare(city)
# the register has no date for most palaces and churches, so OpenStreetMap says which buildings are one
GRAND = {**dict.fromkeys(('church', 'cathedral', 'basilica', 'chapel', 'abbey', 'monastery', 'convent', 'triumphal_arch'), 1), 'castle': 2, 'palace': 2}
old_osm = [q for q in pickle.load(open(f'{G}/osm/layers.pkl', 'rb'))['osm_building'] if q[1] in GRAND]
rp = shapely.point_on_surface(g); mon = np.zeros(n, int); a, b = shapely.STRtree([q[0] for q in old_osm]).query(shapely.points(*fwd(shapely.get_x(rp), shapely.get_y(rp))), predicate='within'); mon[a] = [GRAND[old_osm[j][1]] for j in b]; log(int((mon > 0).sum()), 'churches and palaces')
inner = shapely.contains(city, cen); log(n, 'buildings,', int(inner.sum()), 'in Paris proper')

# the cadastre's codes, first material of two
WALL = {'1': 'Stone', '2': 'Millstone', '3': 'Concrete', '4': 'Brick', '5': 'Concrete block', '6': 'Wood'}
ROOF = {'1': 'Tile', '2': 'Slate', '3': 'Zinc', '4': 'Concrete'}
USE = {'Résidentiel': 'Residential', 'Commercial et services': 'Shops and services', 'Industriel': 'Industrial', 'Religieux': 'Religious', 'Sportif': 'Sports', 'Agricole': 'Farm', 'Annexe': 'Outbuilding'}
KIND = {'Eglise': 'church', 'Chapelle': 'chapel', 'Château': 'castle', 'Monument': 'monument', 'Arc de triomphe': 'monument', 'Tour, donjon': 'tower', 'Serre': 'greenhouse', 'Industriel, agricole ou commercial': 'industrial', 'Tribune': 'grandstand', 'Silo': 'silo'}
ZINC, TILE, SLATE = 4, 7, 8          # roof tints, see web/src/engine/buildings.ts

def look(i, h, y):
    """-> style, tint, roof shape"""
    w, r = ((c[k][i] or '0')[:1] for k in ('materiaux_des_murs', 'materiaux_de_la_toiture')); kind = c['nature'][i]; use = c['usage_1'][i]; a = area[i]; rnd = zlib.crc32(c['cleabs'][i].encode()) % 1000 / 1000
    if kind == 'Serre': return 'glass', 0, 'flat'
    if mon[i] and area[i] > 60: return 'palace' if mon[i] == 2 else 'monument', {'1': TILE, '3': ZINC}.get(r, SLATE), 'hipped' if h > 6 else 'flat'
    if kind in ('Eglise', 'Chapelle', 'Château', 'Monument', 'Tour, donjon', 'Arc de triomphe') or use == 'Religieux': return 'palace' if kind == 'Château' else 'monument', {'1': TILE, '3': ZINC}.get(r, SLATE), 'pitched' if kind in ('Eglise', 'Chapelle') else 'flat' if kind in ('Monument', 'Arc de triomphe') else 'mansard'
    if kind in ('Industriel, agricole ou commercial', 'Silo', 'Tribune') or use in ('Industriel', 'Agricole') or c['construction_legere'][i]: return 'industrial', 0, 'flat'
    old = y < 1945 if y else (inner[i] and h > 7 and a < 6000) or (h < 9 and rnd < .5)
    if h > 50: return ('glass' if use == 'Commercial et services' or (not use or use == 'Indifférencié') and rnd < .7 else 'modern'), 0, 'flat'
    style = {'1': 'stone', '2': 'brownstone' if rnd < .45 else 'stone', '3': 'stone' if old else 'concrete' if rnd < .6 else 'modern', '4': 'brick', '5': 'stone' if h < 12 else 'modern', '6': 'wood'}.get(w)
    if not style: style = 'stone' if old or h < 10 else ('concrete' if rnd < .45 else 'modern' if rnd < .85 else 'glass')
    if inner[i] and old and style == 'brick' and h > 14 and rnd < .55: style = 'stone'      # street fronts of brick courtyards are mostly dressed in stone or plaster
    tint = {'1': TILE, '2': SLATE, '3': ZINC}.get(r, 0)
    if not tint and r != '4': tint = (ZINC if rnd < .8 else SLATE) if old and h > 11 else TILE if h <= 11 and a < 420 else 0
    if old and h > 11 and tint == TILE and inner[i] and rnd < .6: tint = ZINC
    shape = 'mansard' if old and h > 10.5 and tint in (ZINC, SLATE) else 'pitched' if tint and h < 14.5 and a < 500 else 'flat'
    return style, tint, shape

H = np.full(n, np.nan); out = dict(style=[], tint=[], roof=[], cls=[], year=[], use=[], wall=[], cover=[])
for i in range(n):
    h, fl = c['hauteur'][i], c['nombre_d_etages'][i]; d = c['date_d_apparition'][i]; y = int(str(d)[:4]) if d else None; y = y if y and 1000 <= y <= 2027 else None
    if not h or h < 1.5: h = fl * 3.1 if fl else 3.2 if area[i] < 45 else 7.0 if area[i] < 400 else 9.0
    s, tn, shape = look(i, h, y)
    # `hauteur` stops at the gutter; the roof above it is measured for some buildings and modest for the rest
    lo, hi = c['altitude_minimale_toit'][i], c['altitude_maximale_toit'][i]; up = hi - lo if lo and hi and hi > lo else None
    H[i] = h + (min(max(up or 5, 3), 12) if shape == 'hipped' else min(max(up or 3.4, 2.4), 6.5) if shape == 'mansard' else min(max(up or 2.2, 1.2), 5) if shape == 'pitched' else 0)
    for k, v in zip(out, (s, tn, shape, KIND.get(c['nature'][i]), y, USE.get(c['usage_1'][i]), WALL.get((c['materiaux_des_murs'][i] or '0')[:1]), ROOF.get((c['materiaux_de_la_toiture'][i] or '0')[:1]))): out[k].append(v)
nul = pa.nulls(n, pa.string())
os.makedirs(f'{G}/overture', exist_ok=True); f = f'{G}/overture/building.parquet'
pq.write_table(pa.table({'height': H, 'num_floors': pa.array(c['nombre_d_etages'], pa.int32()), 'min_height': pa.nulls(n, pa.float64()), 'roof_shape': nul, 'subtype': nul, 'class': pa.array(out['cls'], pa.string()), 'has_parts': pa.nulls(n, pa.bool_()), 'name': nul, 'wkb': list(shapely.to_wkb(g)),
    'style': out['style'], 'tint': pa.array(out['tint'], pa.int32()), 'roof': out['roof'], 'year': pa.array(out['year'], pa.int32()), 'homes': pa.array(c['nombre_de_logements'], pa.int32()), 'use': pa.array(out['use'], pa.string()), 'wall': pa.array(out['wall'], pa.string()), 'cover': pa.array(out['cover'], pa.string()), 'rnb': pa.array(c['identifiants_rnb'], pa.string())}), f + '.part')
os.replace(f + '.part', f)
from collections import Counter
for k in ('style', 'tint', 'roof', 'cover'): log(k, Counter(np.array(out[k], object)[inner]).most_common(9), '| suburbs', Counter(np.array(out[k], object)[~inner]).most_common(6))
log('heights', np.round(np.percentile(H, [5, 25, 50, 75, 95, 99.9]), 1), 'highest', round(float(H.max()), 1), '|', os.path.getsize(f) >> 20, 'MB')
