"""Real altitude of every bridge and viaduct: IGN BD TOPO road and rail sections above the ground, from its public WFS.
   fetch_decks.py <GEO>   ->  <GEO>/decks.pkl   {'road': [LineString Z], 'rail': [LineString Z]}, metres in the local frame
Licence Ouverte 2.0 (IGN). tools/bake/decks.py reads it."""
import json, os, pickle, sys, urllib.parse, urllib.request
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../tools/bake'))
from geo import *
import shapely
G = sys.argv[1]
LAYER = dict(rail='troncon_de_voie_ferree', road='troncon_de_route'); PAGE = 5000
out = {}
for kind, layer in LAYER.items():
    rows, seen = [], set()
    while True:
        q = dict(SERVICE='WFS', VERSION='2.0.0', REQUEST='GetFeature', TYPENAMES='BDTOPO_V3:' + layer, OUTPUTFORMAT='application/json', SRSNAME='EPSG:4326', COUNT=PAGE, STARTINDEX=len(seen), SORTBY='cleabs',
                 PROPERTYNAME='cleabs,geometrie', CQL_FILTER=f"position_par_rapport_au_sol IN ('1','2','3','4') AND BBOX(geometrie,{W},{S},{E},{N},'EPSG:4326')")
        r = urllib.request.Request('https://data.geopf.fr/wfs/ows?' + urllib.parse.urlencode(q), headers={'User-Agent': 'open-data-client/1.0'})
        d = json.load(urllib.request.urlopen(r, timeout=120)); fs = d['features']
        for f in fs:
            key = f['properties']['cleabs']
            if key in seen: continue
            seen.add(key); c = np.array(f['geometry']['coordinates'], float)
            if c.ndim != 2 or c.shape[1] < 3 or len(c) < 2 or c[:, 2].min() < -100: continue   # -1000 is IGN's "not measured"
            x, n = fwd(c[:, 0], c[:, 1]); rows.append(shapely.LineString(np.column_stack([x, n, c[:, 2]])))
        if len(fs) < PAGE: break
    assert len(rows) > 500, f'{kind}: only {len(rows)} decks'
    out[kind] = rows; z = np.concatenate([shapely.get_coordinates(g, include_z=True)[:, 2] for g in rows])
    print(kind, len(rows), 'decks, altitude', np.percentile(z, [0, 5, 50, 95, 100]).round(1), flush=True)
pickle.dump(out, open(G + '/decks.pkl', 'wb'))
