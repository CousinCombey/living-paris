"""Named areas for the map: the 80 quartiers of Paris (City of Paris, ODbL) and the communes around it (Admin Express, IGN and INSEE, Licence Ouverte).
  areas.py     writes cities/paris/areas.geojson. Run by hand; the result is kept in the repository."""
import json, urllib.request, shapely
from shapely.geometry import shape, mapping, box
from geo import S, W, N, E, CITY_DIR
def get(u): return json.load(urllib.request.urlopen(urllib.request.Request(u, headers={'user-agent': 'open-data-client/1.0'}), timeout=90))
frame, out = box(W, S, E, N), []
def add(name, g, **p):
    g = shapely.set_precision(shapely.intersection(shape(g).simplify(.00006), frame), .00001)
    if not g.is_empty: out.append({'type': 'Feature', 'properties': {'name': name, **p}, 'geometry': mapping(g)})
for f in get('https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/quartier_paris/exports/geojson')['features']: add(f['properties']['l_qu'], f['geometry'], paris=True)
assert len(out) == 80, len(out)
for d in ('77', '78', '91', '92', '93', '94', '95'):
    for f in get(f'https://geo.api.gouv.fr/communes?codeDepartement={d}&format=geojson&geometry=contour&fields=nom')['features']: add(f['properties']['nom'], f['geometry'])
json.dump({'type': 'FeatureCollection', 'features': out}, open(f'{CITY_DIR}/areas.geojson', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(len(out), 'areas')
