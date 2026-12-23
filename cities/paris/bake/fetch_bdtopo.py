"""Every building in the frame from IGN's BD TOPO, France's official map (Licence Ouverte 2.0), one file per departement.
  fetch_bdtopo.py <G> [departement ...]     writes <G>/bdtopo/D075.parquet and so on, once each; delete one to refresh it
The archive of a departement holds every theme of the map (1 to 3 GB unpacked); only the buildings inside the frame are kept."""
import os, re, shutil, sqlite3, subprocess, sys, time, urllib.request
import duckdb, numpy as np, shapely
from rasterio.warp import transform
from geo import S, W, N, E

G = sys.argv[1]; D = f'{G}/bdtopo'; os.makedirs(D, exist_ok=True)
DEPTS = sys.argv[2:] or ['075', '077', '078', '091', '092', '093', '094', '095']
SITE = 'https://data.geopf.fr/telechargement'; UA = {'user-agent': 'open-data-client/1.0'}
FIELDS = 'cleabs nature usage_1 usage_2 construction_legere etat_de_l_objet date_d_apparition nombre_de_logements nombre_d_etages materiaux_des_murs materiaux_de_la_toiture hauteur altitude_minimale_sol altitude_minimale_toit altitude_maximale_toit identifiants_rnb'.split()
log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)

def newest(d):
    with urllib.request.urlopen(urllib.request.Request(f'{SITE}/resource/BDTOPO?zone=D{d}&format=GPKG&limit=50', headers=UA), timeout=60) as r: x = r.read().decode()
    names = sorted(set(re.findall(rf'BDTOPO_[\d-]+_TOUSTHEMES_GPKG_LAMB93_D{d}_\d{{4}}-\d\d-\d\d', x)), key=lambda n: n[-10:])
    if not names: raise SystemExit(f'no BD TOPO archive listed for {d}')
    return names[-1]
def wkb(b):
    """GeoPackage geometry: a short header, an optional envelope, then plain WKB."""
    return b[8 + (0, 32, 48, 48, 64)[(b[3] >> 1) & 7]:]

xs, ys = transform('EPSG:4326', 'EPSG:2154', [W, E, W, E, (W + E) / 2, (W + E) / 2], [S, S, N, N, S, N])
box = (min(xs), max(xs), min(ys), max(ys))
for d in DEPTS:
    out = f'{D}/D{d}.parquet'
    if os.path.exists(out) and os.path.getsize(out): continue
    z, tmp = f'{D}/D{d}.7z', f'{D}/D{d}.tmp'
    if not os.path.exists(z):
        n = newest(d); log('downloading', n)
        subprocess.run(['curl', '-fsSL', '--retry', '3', '-C', '-', '-A', UA['user-agent'], '-o', z + '.part', f'{SITE}/download/BDTOPO/{n}/{n}.7z'], check=True); os.replace(z + '.part', z)
    shutil.rmtree(tmp, ignore_errors=True); os.makedirs(tmp); log('unpacking', d)
    # bsdtar reads 7z: it is `tar` on macOS and the package libarchive-tools on Linux
    subprocess.run([shutil.which('bsdtar') or 'tar', '-xf', z, '-C', tmp, '--strip-components', '1', '*.gpkg'], check=True)
    f = next(os.path.join(r, x) for r, _, fs in os.walk(tmp) for x in fs if x.endswith('.gpkg'))
    c = sqlite3.connect(f'file:{f}?mode=ro', uri=True)
    rows = c.execute(f"select {','.join('b.' + k for k in FIELDS)}, b.geometrie from batiment b join rtree_batiment_geometrie r on r.id = b.fid where r.maxx > ? and r.minx < ? and r.maxy > ? and r.miny < ?", box).fetchall(); c.close()
    g = shapely.force_2d(shapely.from_wkb([wkb(r[-1]) for r in rows])) if rows else np.array([], object)
    if len(g):
        xy = shapely.get_coordinates(g); lon, lat = transform('EPSG:2154', 'EPSG:4326', xy[:, 0], xy[:, 1]); g = shapely.set_coordinates(g, np.column_stack([lon, lat]))
    import pyarrow as pa, pyarrow.parquet as pq
    t = {k: [r[i] for r in rows] for i, k in enumerate(FIELDS)}; t['wkb'] = list(shapely.to_wkb(g)) if len(g) else []
    pq.write_table(pa.table(t), out + '.part'); os.replace(out + '.part', out)
    shutil.rmtree(tmp); os.remove(z); log(d, len(rows), 'buildings,', os.path.getsize(out) >> 20, 'MB')
n = duckdb.connect().execute(f"select count(*), count(distinct cleabs) from '{D}/*.parquet'").fetchone(); log('buildings', n[0], 'of them distinct', n[1])
