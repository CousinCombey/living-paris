"""Satellite building heights for Lome: Google Open Buildings 2.5D Temporal v1, 2023 (CC BY 4.0), about 4 m of real detail.
  fetch_heights.py <G>     writes <G>/ras/heights.npz, metres above the ground on a 2 m grid in UTM zone 31N
Only the part of each file inside the city's bounds is read, from the copy in the files that is already reduced to 2 m."""
import json, sys, urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np, rasterio
from rasterio.warp import transform_bounds
from rasterio.windows import from_bounds
from geo import S, W, N, E
HOST, RES = 'https://storage.googleapis.com/open-buildings-temporal-data/', 2
b = transform_bounds('EPSG:4326', 'EPSG:32631', W - .003, S - .003, E + .003, N + .003)
x0, y0, x1, y1 = (int(np.floor(b[0] / 8) * 8), int(np.floor(b[1] / 8) * 8), int(np.ceil(b[2] / 8) * 8), int(np.ceil(b[3] / 8) * 8))
m = json.load(urllib.request.urlopen(HOST + 'v1/manifests/11_EPSG_32631_2023_06_30.json', timeout=60)); pre = m['uriPrefix'].replace('gs://open-buildings-temporal-data/', '')
tiles = []
for ts in m['tilesets']:
    for s in ts['sources']:
        a, d = s['affineTransform'], s['dimensions']; l, t = a['translateX'], a['translateY']; r, o = l + d['width'] * a['scaleX'], t + d['height'] * a['scaleY']
        if l < x1 and r > x0 and o < y1 and t > y0: tiles.append(pre + s['uris'][0])
assert tiles, 'no height tile covers the bounds'
out = np.zeros(((y1 - y0) // RES, (x1 - x0) // RES), 'f4')
def read(u):
    with rasterio.Env(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR', GDAL_HTTP_MAX_RETRY=4, GDAL_HTTP_RETRY_DELAY=2), rasterio.open('/vsicurl/' + HOST + u) as r:
        l, o, rr, t = max(x0, r.bounds.left), max(y0, r.bounds.bottom), min(x1, r.bounds.right), min(y1, r.bounds.top)
        return l, t, r.read(2, window=from_bounds(l, o, rr, t, r.transform), out_shape=(round((t - o) / RES), round((rr - l) / RES)))
with ThreadPoolExecutor(6) as ex:
    for l, t, a in ex.map(read, tiles):
        i, j = round((y1 - t) / RES), round((l - x0) / RES); w = out[i:i + a.shape[0], j:j + a.shape[1]]; np.maximum(w, a[:w.shape[0], :w.shape[1]], out=w)   # neighbouring files overlap; no data is -99
assert out.max() > 20, 'the height tiles read as empty'
np.savez_compressed(sys.argv[1] + '/ras/heights.npz', h=np.round(out * 10).astype('u2'), x0=x0, y1=y1, res=RES)
print(len(tiles), 'height tiles', out.shape, 'tallest', round(float(out.max()), 1), 'm')
