"""Named areas for Lome: each district's name point from OpenStreetMap, given the ground nearest to it within 1.1 km. The borders are approximate.
  areas.py <G>     writes cities/lome/areas.geojson from <G>/osm/layers.pkl. Run by hand; the result is kept in the repository."""
import json, pickle, sys, numpy as np, shapely
from shapely.geometry import box, mapping
from geo import CITY_DIR, X0, N0, X1, N1, inv
L = pickle.load(open(sys.argv[1] + '/osm/layers.pkl', 'rb')); seen = {}
for x, n, kind, name, _ in L['place']:
    if kind in ('suburb', 'quarter', 'neighbourhood', 'town', 'village') and X0 < x < X1 and N0 < n < N1: seen.setdefault(name, (x, n))
pts = shapely.MultiPoint(list(seen.values())); cells = shapely.get_parts(shapely.voronoi_polygons(pts, extend_to=box(X0, N0, X1, N1))); out = []
for name, p in seen.items():
    q = shapely.Point(p); g = next(c for c in cells if c.covers(q)).intersection(q.buffer(1100, quad_segs=6)).intersection(box(X0, N0, X1, N1))
    g = shapely.transform(g, lambda c: np.round(np.column_stack(inv(c[:, 0], c[:, 1])), 5)); out.append({'type': 'Feature', 'properties': {'name': name}, 'geometry': mapping(g)})
assert len(out) > 50, len(out)
json.dump({'type': 'FeatureCollection', 'features': out}, open(f'{CITY_DIR}/areas.geojson', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(len(out), 'areas')
