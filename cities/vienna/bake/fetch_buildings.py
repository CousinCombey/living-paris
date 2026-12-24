"""Vienna's official buildings, one map sheet at a time (City of Vienna, MA 41 Stadtvermessung, CC BY 4.0).
  fetch_buildings.py <G>     writes <G>/sheets/<sheet>.pkl; a sheet that is there is not fetched again
Roofs: "Generalisiertes Dachmodell" (LoD2.1, CityGML, 2016 to 2018). Outlines and heights: "Baukoerpermodell" (LoD0.4, shapefile, kept up to date).
Only what the baker needs is kept: the raw roof files are several gigabytes. Heights there are metres above "Wiener Null"."""
import io, json, os, pickle, re, struct, sys, time, urllib.error, urllib.request, zipfile
import mapbox_earcut as earcut, numpy as np, shapely
from rasterio.warp import transform
from geo import S, W, N, E, fwd
G = sys.argv[1]; BASE = 'https://www.wien.gv.at/ma41datenviewer/downloads/geodaten/'
SHEETS = 'https://data.wien.gv.at/daten/geo?service=WFS&request=GetFeature&version=1.1.0&typeName=ogdwien:MZKBLATT1000OGD&srsName=EPSG:4326&outputFormat=json'

class Refused(Exception): pass
WAIT = float(os.environ.get('WAIT') or 1.5)      # seconds between two requests: the city's server turns away whoever asks faster
def get(u, tries=4):
    time.sleep(WAIT)
    for k in range(tries):
        try: return urllib.request.urlopen(urllib.request.Request(u, headers={'user-agent': 'open-data-client/1.0'}), timeout=120).read()
        except urllib.error.HTTPError as e:
            if e.code == 404: return None
            if e.code in (403, 429): raise Refused(f'{e.code} from the city server: stop, and try again another day')
            if k == tries - 1: raise
        except OSError:
            if k == tries - 1: raise
def local(p):
    """MGI / Austria GK East -> the city's metres, east and north."""
    lon, lat = transform('EPSG:31256', 'EPSG:4326', p[:, 0], p[:, 1]); return np.column_stack(fwd(np.asarray(lon), np.asarray(lat)))
def normal(p): q = p - p[0]; return np.cross(q[:-1], q[1:]).sum(0)
def straight(p, tol=.04):
    """A closed ring without the points that lie on a straight run: neighbours meet in many of them."""
    p = p[:-1] if np.allclose(p[0], p[-1]) else p; p = p[np.linalg.norm(p - np.roll(p, 1, 0), axis=1) > .02]
    if len(p) < 4: return p
    a, b = np.roll(p, 1, 0), np.roll(p, -1, 0); d = b - a; L = np.linalg.norm(d, axis=1); off = np.where(L > .02, np.linalg.norm(np.cross(p - a, d), axis=1) / np.maximum(L, .02), 1)
    keep = off > tol; q = p[keep]; return q if len(q) > 2 else p
def triangles(rings):
    """Triangles of a flat polygon with holes, turned to face the way its first ring does."""
    n = normal(np.vstack([rings[0], rings[0][:1]])); ax = int(np.abs(n).argmax()); uv = [i for i in range(3) if i != ax]; v = np.concatenate(rings)
    t = earcut.triangulate_float64(v[:, uv], np.cumsum([len(r) for r in rings]).astype('u4')).reshape(-1, 3).astype(int)
    if len(t): c = np.cross(v[t[:, 1]] - v[t[:, 0]], v[t[:, 2]] - v[t[:, 0]]) @ n; t[c < 0] = t[c < 0][:, ::-1]
    return v, t

SURF = re.compile(r'<bldg:(Roof|Wall|Ground)Surface .*?</bldg:\1Surface>', re.S); POLY = re.compile(r'<gml:Polygon .*?</gml:Polygon>', re.S); POS = re.compile(r'<gml:posList>([^<]*)')
def roofs(gml):
    out = []
    for blk in gml.split('<bldg:BuildingPart ')[1:]:
        kind = re.search(r'<bldg:roofType>([^<]*)', blk); f = dict(Roof=[], Wall=[], Ground=[])
        for m in SURF.finditer(blk):
            for q in POLY.findall(m[0]):
                r = [np.array(x.split(), float).reshape(-1, 3) for x in POS.findall(q)]
                if r and len(r[0]) > 3: f[m[1]].append(r)
        if not f['Roof'] or not f['Ground']: continue
        foot = shapely.union_all([p for r in f['Ground'] if (p := shapely.make_valid(shapely.Polygon(r[0][:, :2], [h[:, :2] for h in r[1:] if len(h) > 3]))).area > .1])
        if foot.area < 2: continue
        z0 = min(r[0][:, 2].min() for r in f['Ground']); zr = np.concatenate([r[0][:, 2] for r in f['Roof']]); out.append(dict(kind=kind[1] if kind else '', foot=foot, z0=z0, eave=zr.min(), top=zr.max(), f=f))
    if not out: return []
    tree = shapely.STRtree([o['foot'] for o in out]); eave = np.array([o['eave'] for o in out]); done = []
    for i, o in enumerate(out):
        V, T, n = [], [], 0
        for r in o['f']['Roof']:
            q = [s for h in r if len(s := straight(h)) > 2]
            if q: v, t = triangles(q); V.append(v); T.append(t + n); n += len(v)
        for r in o['f']['Wall']:
            p = r[0]; nn = normal(p); L = np.hypot(nn[0], nn[1])
            if L < .02: continue
            m = p[:-1].mean(0)[:2] + nn[:2] / L * .3; j = tree.query(shapely.points(m), predicate='within')
            if any(k != i and eave[k] > p[:, 2].max() - .4 for k in j): continue          # a neighbour stands against all of it
            q = [s for h in r if len(s := straight(h)) > 2]
            if q: v, t = triangles(q); V.append(v); T.append(t + n); n += len(v)
        v = np.concatenate(V); xy = local(v); done.append(dict(kind=o['kind'], z0=o['z0'], eave=o['eave'], top=o['top'], foot=shapely.to_wkb(shapely.transform(o['foot'], local)), v=np.column_stack([xy, v[:, 2] - o['z0']]).astype('f4'), t=np.concatenate(T).astype('u4')))
    return done

def shapes(z):
    """The outlines of a shapefile and its table."""
    nm = lambda e: next(n for n in z.namelist() if n.lower().endswith(e)); d = z.read(nm('.dbf')); n, hl, rl = struct.unpack_from('<IHH', d, 4); F, o = [], 32
    while d[o] != 13: F.append((d[o:o + 11].split(b'\0')[0].decode(), d[o + 16])); o += 32
    b = z.read(nm('.shp')); o, out = 100, []
    for i in range(n):
        ln = struct.unpack_from('>i', b, o + 4)[0] * 2; a = o + 8; o = a + ln; r, p = {}, hl + i * rl + 1
        for k, w in F: r[k] = d[p:p + w].decode('latin1').strip(); p += w
        if struct.unpack_from('<i', b, a)[0] not in (5, 15): continue
        np_, npt = struct.unpack_from('<2i', b, a + 36); parts = [*struct.unpack_from(f'<{np_}i', b, a + 44), npt]; xy = np.frombuffer(b, '<f8', npt * 2, a + 44 + 4 * np_).reshape(-1, 2)
        rings = [shapely.linearrings(xy[s:e]) for s, e in zip(parts, parts[1:]) if e - s > 3]
        if rings: r['g'] = shapely.make_valid(shapely.Polygon(rings[0], rings[1:]) if len(rings) > 1 and shapely.Polygon(rings[0]).contains(shapely.Point(xy[parts[1]])) else shapely.union_all([shapely.Polygon(q) for q in rings])); out.append(r)
    return out
num = lambda s: float(s) if s else None
def outlines(z):
    out = []
    for r in shapes(z):
        if r['LAYER'] not in ('Gebäude', 'Überbauung', 'Flugdach') and r['KLASSE'] not in ('11', '12', '13'): continue
        top, low = num(r['O_KOTE']), num(r['T_KOTE']) or num(r['HOEHE_DGM'])
        if top is None or low is None or r['g'].area < 6: continue
        out.append(dict(foot=shapely.to_wkb(shapely.transform(r['g'], local)), top=top, z0=low, under=num(r['U_KOTE']), id=r['BW_GEB_ID'], kind=r['KLASSE']))
    return out

def sheet(s):
    f = f'{G}/sheets/{s}.pkl'
    if os.path.exists(f): return 0, 0
    a, b = get(f'{BASE}lod2_gml/{s}_lod2_gml.zip'), get(f'{BASE}fmzk_bkm/{s}_bkm.zip'); R, O = [], []
    if a: z = zipfile.ZipFile(io.BytesIO(a)); R = [q for n in z.namelist() if n.endswith('.gml') for q in roofs(z.read(n).decode('utf8', 'replace'))]
    if b: O = outlines(zipfile.ZipFile(io.BytesIO(b)))
    pickle.dump(dict(roofs=R, outlines=O), open(f + '.part', 'wb')); os.replace(f + '.part', f); return len(R), len(O)

if __name__ == '__main__':
    os.makedirs(G + '/sheets', exist_ok=True); todo = []
    for f in json.loads(get(SHEETS))['features']:
        x = np.array(f['geometry']['coordinates'][0]); p = f['properties']
        if p['WIEN'] and x[:, 0].max() > W and x[:, 0].min() < E and x[:, 1].max() > S and x[:, 1].min() < N: todo.append(p['MZK1000'])
    if len(sys.argv) > 2: todo = [s for s in todo if re.match(sys.argv[2], s)]
    n = np.zeros(2, int); bad = []; todo.sort(key=lambda s: abs(int(s[:3]) - 101) + abs(int(s[3:]) - 82))      # from the centre out, one at a time
    for i, s in enumerate(todo):
        try: n += sheet(s)
        except Refused as e: print(e, 'after', i, 'of', len(todo), 'sheets'); sys.exit(2)
        except Exception as e: bad.append((s, repr(e)[:120]))
        if i % 100 == 0: print(i, '/', len(todo), n, flush=True)
    print(len(todo), 'sheets,', n[0], 'roofs,', n[1], 'outlines; failed:', bad[:8], len(bad)); sys.exit(bool(bad))
