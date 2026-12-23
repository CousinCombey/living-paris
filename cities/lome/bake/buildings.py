"""Give Lome's buildings their height and look before the engine's baker draws them.
  buildings.py <G>     reads <G>/overture/source.parquet (Overture's footprints) and <G>/ras/heights.npz, writes <G>/overture/building.parquet
Heights are measured from satellite (fetch_heights.py). Roofs and walls are not: which house has a tin roof is a plausible pick, not a record."""
import sys, numpy as np, shapely, duckdb, pyarrow as pa, pyarrow.parquet as pq
from rasterio.features import rasterize
from rasterio.transform import Affine
from rasterio.warp import transform as project
from scipy import ndimage
G = sys.argv[1]
t = duckdb.connect().execute(f"select * from '{G}/overture/source.parquet'").to_arrow_table().combine_chunks()
g = shapely.from_wkb(t['wkb'].to_numpy(zero_copy_only=False)); c = shapely.get_coordinates(g); u = shapely.set_coordinates(g.copy(), np.column_stack(project('EPSG:4326', 'EPSG:32631', c[:, 0], c[:, 1])))
d = np.load(G + '/ras/heights.npz'); H = d['h'] / np.float32(10); T = Affine(float(d['res']), 0, float(d['x0']), 0, -float(d['res']), float(d['y1'])); n = len(u); area = shapely.area(u)
ids = rasterize(zip(u, range(1, n + 1)), out_shape=H.shape, transform=T, dtype='int32', all_touched=True)

# the upper quartile of the heights inside each footprint: the edge of a roof is blurred into the ground beside it
k = np.flatnonzero(ids); b, h = ids.ravel()[k] - 1, H.ravel()[k]; o = np.lexsort((h, b)); b, h = b[o], h[o]
start, cnt = np.searchsorted(b, np.arange(n)), np.bincount(b, minlength=n); at = lambda q: np.where(cnt > 0, h[np.minimum(start + (np.maximum(cnt, 1) * q).astype(int), len(h) - 1)], 0)
p50, p75, top = at(.5), at(.75), at(.99); seen = p75 > 1.5
rnd = np.random.default_rng(228).random((4, n)); floors = np.maximum(1, np.round(p75 / 3.2)); height = np.where(seen, np.maximum(p75, 2.7), np.where(area < 45, 2.8, 3.4))
print(f'{seen.mean():.0%} of {n} buildings measured; height p50 p90 p99:', np.round(np.percentile(height, [50, 90, 99]), 1))

low, shed, tall = (height < 7.5) & (area < 500), (height < 13) & (area >= 700), height >= 11
style = np.full(n, 'stone', object); tint = np.zeros(n, 'i4'); roof = np.full(n, 'flat', object)
tin = low & (rnd[0] < .68); roof[tin & (rnd[1] < .8)] = 'pitched'; tint[tin] = np.where(rnd[2] < .62, 4, 7)[tin]      # 4 new sheet, grey and ribbed; 7 rusted
height = np.where(roof == 'pitched', np.maximum(height, 4.1), height)                                                       # the baker pitches nothing lower
style[shed] = 'industrial'; tint[shed & (rnd[0] < .7)] = 4
style[tall] = np.where(rnd[1] < .45, 'concrete', np.where(rnd[1] < .85, 'modern', 'stone'))[tall]
cls = t['class'].to_numpy(zero_copy_only=False)
for i in np.flatnonzero(np.isin(cls, ['church', 'cathedral', 'mosque', 'temple', 'chapel'])): style[i], roof[i], tint[i] = 'stone', 'pitched' if area[i] < 500 else 'flat', 7

# a tower on a wide base is one footprint: draw the base at its own height, and the tower from where the satellite sees it
extra = []
for i in np.flatnonzero((area > 700) & (top > 24) & (p50 < .6 * top)):
    x0, y0, x1, y1 = u[i].bounds; r0, r1, c0, c1 = int((T.f - y1) / 2), int((T.f - y0) / 2) + 1, int((x0 - T.c) / 2), int((x1 - T.c) / 2) + 1
    lab, m = ndimage.label((ids[r0:r1, c0:c1] == i + 1) & (H[r0:r1, c0:c1] > .62 * top[i])); height[i] = max(3.4, p50[i])
    for q in range(1, m + 1):
        r, s = np.nonzero(lab == q)
        if len(r) < 35: continue
        f = shapely.minimum_rotated_rectangle(shapely.MultiPoint(np.column_stack([T.c + (c0 + s) * 2 + 1, T.f - (r0 + r) * 2 - 1])))
        if f.geom_type == 'Polygon': extra.append((i, f, float(np.percentile(H[r0:r1, c0:c1][lab == q], 90))))
# published heights win over measured ones: Skyscraper Center gives the Hotel 2 Fevrier 102 m
ref = shapely.Point(*[v[0] for v in project('EPSG:4326', 'EPSG:32631', [1.2151], [6.1286])]); near = [(q, e) for q, e in enumerate(extra) if e[1].distance(ref) < 25]; assert near, 'the Hotel 2 Fevrier tower was not found'
for q, e in near: extra[q] = (e[0], e[1], 102.0 if e[2] > 70 else e[2])

keep = t.append_column('style', pa.array(style, pa.string())).append_column('tint', pa.array(tint)).append_column('roof', pa.array(roof, pa.string())).set_column(t.schema.get_field_index('height'), 'height', pa.array(height.astype('f8')))
if extra:
    e = keep.take(pa.array([x[0] for x in extra])); f = np.array([x[1] for x in extra]); c = shapely.get_coordinates(f); f = shapely.set_coordinates(f.copy(), np.column_stack(project('EPSG:32631', 'EPSG:4326', c[:, 0], c[:, 1])))
    for name, v in (('wkb', pa.array(shapely.to_wkb(f).tolist(), keep.schema.field('wkb').type)), ('height', pa.array([x[2] for x in extra], pa.float64())), ('style', pa.array(['modern'] * len(extra))), ('tint', pa.array([0] * len(extra), keep.schema.field('tint').type)), ('roof', pa.array(['flat'] * len(extra)))): e = e.set_column(e.schema.get_field_index(name), name, v)
    keep = pa.concat_tables([keep, e.cast(keep.schema)])
pq.write_table(keep, G + '/overture/building.parquet'); print(len(extra), 'towers on a base;', len(keep), 'written')
