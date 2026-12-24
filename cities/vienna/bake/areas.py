"""Named areas for the map: Vienna's cadastral communes (Grinzing, Neubau, ...), its inner districts and the municipalities around it, from OpenStreetMap (ODbL).
  areas.py <G>     writes cities/vienna/areas.geojson. Run by hand; the result is kept in the repository."""
import json, sys, osmium, shapely
from shapely.geometry import mapping
from geo import S, W, N, E, CITY_DIR
frame = shapely.box(W, S, E, N); A = {'8': [], '9': [], '10': []}; wkb = osmium.geom.WKBFactory(); city = None
for o in osmium.FileProcessor(sys.argv[1] + '/osm/region.osm.pbf').with_areas().with_filter(osmium.filter.KeyFilter('admin_level')):
    if not o.is_area() or o.tags.get('boundary') != 'administrative' or not o.tags.get('name'): continue
    lv, g = o.tags['admin_level'], None
    if lv in A or lv in ('4', '6') and o.tags['name'] == 'Wien': g = shapely.from_wkb(wkb.create_multipolygon(o))
    if g is None: continue
    if o.tags['name'] == 'Wien': city = g; continue
    A[lv].append((o.tags['name'], g))
shapely.prepare(city); out, seen = [], set(); print({k: len(v) for k, v in A.items()})
# the nine districts within the Guertel (1st to 9th), and what counts as the old city: those plus nothing
D = {n.split(',')[0].strip(): g for n, g in A['9']}; INNER = ('Innere Stadt', 'Leopoldstadt', 'Landstraße', 'Wieden', 'Margareten', 'Mariahilf', 'Neubau', 'Josefstadt', 'Alsergrund'); print(sorted(D))
def add(name, g, **p):
    g = shapely.set_precision(shapely.intersection(g.simplify(.00006), frame), .00001)
    name = name.removeprefix('Katastralgemeinde ')
    if g.is_empty or name in seen: return
    seen.add(name); out.append({'type': 'Feature', 'properties': {'name': name, **p}, 'geometry': mapping(g)})
for n in INNER: add(n, D[n], inner=True)
core = shapely.union_all([D[n] for n in INNER])
for n, g in A['10']:
    p = g.representative_point()
    if city.contains(p) and not core.contains(p): add(n, g, vienna=True)
for n, g in A['8']:
    if not city.contains(g.representative_point()): add(n, g)
json.dump({'type': 'FeatureCollection', 'features': out}, open(f'{CITY_DIR}/areas.geojson', 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':')); print(len(out), 'areas', [f['properties']['name'] for f in out][:30])
