"""Give each baked building a record: what IGN, the address base and the Ministry of Culture publish about it.
  records.py <G> <OUT>     reads <OUT>/b/*.bin.gz, writes <OUT>/r/<tx>_<ty>.json.gz, r/meta.json and r/wiki.json
The tiles are not changed. A building is matched to the IGN footprint it was drawn from by the middle of its box; the part
of a monument drawn from OpenStreetMap is matched to the footprint it stands in. No owner is shown: France does not publish them.

A record (short keys, all optional; web/src/live/records.ts):
  a address · y year built (c: 1 when it is a round guess) · u use · n homes · f floors · w walls and roof
  h [name, year, centuries, architect, Mérimée id, protection]       protected monument
  wk [Wikidata id, name, has an English Wikipedia article, has a picture]"""
import collections, glob, gzip, hashlib, json, os, re, struct, sys, time, unicodedata
import duckdb, numpy as np, shapely
from shapely import STRtree
from geo import fwd, TILE

G, OUT = sys.argv[1], sys.argv[2]; SRC = f'{G}/records'
log = lambda *a: print(time.strftime('%H:%M:%S'), *a, flush=True)

# ---- words
def round_guess(y): return y < 1950 and y % 10 == 0            # the land registry gives old buildings the decade
def architect(s):
    """'Viollet-le-Duc Eugène (architecte);...' -> 'Eugène Viollet-le-Duc; ...'. Only a plain surname and first name are turned round."""
    out = []
    for p in re.sub(r'\([^)]*\)', '', s or '').split(';'):
        w = [x.capitalize() if x.isupper() and len(x) > 2 else x for x in p.split()]
        if len(w) == 3 and w[2] in ('de', 'du', 'des'): w = [w[1], w[2], w[0]]
        elif len(w) == 2 and w[1][0].isupper() and w[0].lower() not in ('le', 'la', 'de', 'du', 'des'): w.reverse()
        if w: out.append(' '.join(w))
    out = list(dict.fromkeys(out)); return '; '.join(out[:4]) + (f' and {len(out) - 4} more' if len(out) > 4 else '') if out else None
def numbers(s): return sorted({int(x) for x in re.findall(r'(\d+)e(?:r)? s', s or '')})
def centuries(s):
    """'12e siècle;4e quart 19e siècle' -> '12th and 19th century'"""
    n = numbers(s); th = [f"{k}{'th' if 10 < k % 100 < 14 else {1: 'st', 2: 'nd', 3: 'rd'}.get(k % 10, 'th')}" for k in n]
    return (', '.join(th[:-1]) + ' and ' + th[-1] if len(th) > 1 else th[0]) + ' century' if th else None
def protection(kind, dated):
    """The stronger of the two levels, classé above inscrit, with the first year given for it."""
    k = kind or ''; level = 'classé' if 'classé' in k else 'inscrit' if 'inscrit' in k else None
    if not level: return None
    y = re.search(r'(\d{4})[^;:]*:[^;]*' + level, dated or ''); part = 'partiel' in k and not re.search(level + r' MH(;|$)', k)
    return f"Historic monument, {level}{' in part' if part else ''}{', ' + y.group(1) if y else ''}"
def century(y): return (y - 1) // 100 + 1
def built(s, cent=None):
    """'1888;1889' -> 1889: the end of the first building campaign. None when the only dates are of later works: a church of the
    12th century with the date 1892 was restored then."""
    y = sorted(int(v) for v in re.findall(r'\b1\d{3}\b|\b20[0-2]\d\b', s or '')); n = numbers(cent)
    return max(v for v in y if v <= y[0] + 15) if y and not (n and century(y[0]) > n[0]) else None
def newer(y, h, cent):
    """Whether a building of the year y went up after everything the monument's notice describes: a neighbour, not the monument."""
    n = numbers(cent); return bool(y and n and century(y) > n[-1] and not (h and y <= h + 15))
assert architect('Viollet-le-Duc Eugène (architecte);Le Vau;GARNIER Charles') == 'Eugène Viollet-le-Duc; Le Vau; Charles Garnier'
assert centuries('12e siècle;14e siècle;4e quart 19e siècle') == '12th, 14th and 19th century' and centuries('1er quart 21e siècle') == '21st century' and centuries(None) is None
assert protection('classé MH partiellement;inscrit MH partiellement;protection partielle', '1926/03/01 : inscrit MH partiellement;1990/02/02 : classé MH partiellement') == 'Historic monument, classé in part, 1990'
assert protection('classé MH', '1862 : classé MH') == 'Historic monument, classé, 1862' and built('1888;1889', '4e quart 19e siècle') == 1889 and built('1892', '12e siècle;19e siècle') is None and built('1862;1875') == 1875 and built('1605;1612;1850') == 1612 and built(None) is None

assert newer(2004, None, '16e siècle;18e siècle') and not newer(1889, 1889, '19e siècle') and not newer(1901, 1901, '19e siècle') and not newer(None, None, '12e siècle') and architect('Ruze Jean de') == 'Jean de Ruze'

# ---- buildings, from the tiles as baked
def info(path):
    b = gzip.open(path).read(); assert b[:4] == b'LBT2', path
    n = struct.unpack_from('<I', b, 4)[0]; o, c, t, w = json.loads(b[8:8 + n])['s']['info']; rows = c // w; raw = np.frombuffer(b, 'u1', rows * w * 2, 8 + n + o).reshape(w, 2, rows)
    z = raw[:, 0].astype('i4') | (raw[:, 1].astype('i4') << 8); d = (z >> 1) ^ -(z & 1)
    return np.cumsum(d, axis=1).astype('i2').T          # rows of [x0, n0, x1, n1, base, top, name], quarter metres from the tile's middle
TILES = {}
for f in sorted(glob.glob(f'{OUT}/b/*.bin.gz')):
    tx, ty = map(int, os.path.basename(f)[:-7].split('_')); I = info(f)
    if len(I): TILES[tx, ty] = np.column_stack([tx * TILE + 500 + (I[:, 0].astype('f8') + I[:, 2]) / 8, ty * TILE + 500 + (I[:, 1].astype('f8') + I[:, 3]) / 8])
log('buildings', sum(len(v) for v in TILES.values()), 'in', len(TILES), 'tiles')

# ---- IGN's footprints, with what buildings.py kept of each
db = duckdb.connect(); t = db.sql(f"select wkb, year, homes, num_floors, use, wall, cover from '{G}/overture/building.parquet'").fetchnumpy()
geo = shapely.transform(shapely.from_wkb([bytes(b) for b in t['wkb']]), lambda q: np.column_stack(fwd(q[:, 0], q[:, 1]))); N = len(geo); TREE = STRtree(geo)
B = shapely.bounds(geo); MID = STRtree(shapely.points((B[:, 0] + B[:, 2]) / 2, (B[:, 1] + B[:, 3]) / 2))
col = {k: [None if x is np.ma.masked else x for x in t[k]] for k in ('year', 'homes', 'num_floors', 'use', 'wall', 'cover')}
main = np.array([u != 'Outbuilding' for u in col['use']]) & (shapely.area(geo) > 25)
log('footprints', N)

# ---- addresses: the nearest one standing in the building or within a few metres of its walls. Suffixes like P1 or S2 are the
# register's own codes, never on a door
ban = db.sql(f"""select concat_ws(' ', numero, case when regexp_matches(lower(rep), '^(bis|ter|quater|quinquies|[a-ot])$') then rep end, nom_voie) a, lon, lat from read_csv('{SRC}/ban*.csv.gz', delim=';', header=true, all_varchar=true)
  where lon is not null and numero is not null and numero not in ('0', '99999')""").fetchnumpy()
pts = shapely.points(np.column_stack(fwd(ban['lon'].astype('f8'), ban['lat'].astype('f8')))); mi = np.flatnonzero(main); MAIN = STRtree(geo[mi])
(pi, gi), d = MAIN.query_nearest(pts, max_distance=8, return_distance=True, all_matches=False); order = np.lexsort((pi, d)); first = np.unique(gi[order], return_index=True)
ADDR = {int(mi[g]): str(ban['a'][pi[order[k]]]) for g, k in zip(*first)}; log('addresses', len(pts), '; buildings with one', len(ADDR))

# ---- protected monuments, each given to the building it stands in or beside
def place(lon, lat, reach):
    """For each point, the footprint holding it, else the nearest main building within reach, else -1."""
    p = shapely.points(np.column_stack(fwd(np.asarray(lon, 'f8'), np.asarray(lat, 'f8')))); out = np.full(len(p), -1); a, b = TREE.query(p, predicate='within'); out[a] = b
    miss = np.flatnonzero(out < 0)
    if reach and len(miss): a, b = MAIN.query_nearest(p[miss], max_distance=reach, all_matches=False); out[miss[a]] = mi[b]
    return out
mh = [r for r in db.sql(f"""select Reference, Titre_editorial_de_la_notice, Datation_de_l_edifice, Siecle_de_la_campagne_principale_de_construction, Auteur_de_l_edifice, Typologie_de_la_protection,
  Date_et_typologie_de_la_protection, coordonnees_au_format_WGS84 from read_csv('{SRC}/mh.csv', delim='|', header=true, all_varchar=true, quote='"') where Departement_format_numerique in ('75', '77', '78', '91', '92', '93', '94', '95')""").fetchall() if re.fullmatch(r'-?[\d.]+,\s*-?[\d.]+', r[7] or '')]
lat, lon = np.array([[float(v) for v in r[7].split(',')] for r in mh]).T; HIST = {}
for r, g in zip(mh, place(lon, lat, 15)):
    if g < 0: continue
    y, made = col['year'][g], built(r[2], r[3])
    if newer(y, made, r[3]):
        if not round_guess(y): continue
        col['year'][g] = None                              # the land registry's guess is wrong for a monument this old
    p = protection(r[5], r[6]); h = [(r[1] or '')[:120] or None, made, centuries(r[3]), architect(r[4]), r[0], p]; since = re.findall(r'\b1[89]\d\d\b|\b20\d\d\b', r[6] or ''); rank = ('classé' in (p or ''), -int(min(since, default=9999)), sum(v is not None for v in h))      # the cathedral, protected in 1862, before its presbytery
    if g not in HIST or rank > HIST[g][0]: HIST[g] = (rank, h)
log('monuments', len(mh), '; buildings with one', len(HIST))

# ---- Wikipedia: structures with an article or a picture; the words and the picture are fetched when a card is opened
WK = [w for w in json.load(open(f'{SRC}/wikidata.json')) if w.get('b')]; best = {}
def words(s): return {q for q in re.findall(r'[a-z]{3,}', unicodedata.normalize('NFD', s or '').encode('ascii', 'ignore').decode().lower())} - {'dite', 'des', 'les', 'the', 'paris'}
def fits(w, title):
    """Which of several articles on one spot is the building's: one with words, then the monument's own name, then the item Wikidata has had longest."""
    return 2 * bool(w.get('a')) + bool(w.get('i')), len(words(w.get('n')) & words(title)), -int(w['q'][1:])
assert fits({'q': 'Q2981', 'n': 'Notre-Dame de Paris', 'a': 'x', 'i': 'x'}, 'Cathédrale Notre-Dame') > fits({'q': 'Q2942462', 'n': 'Ancienne cathédrale Saint-Étienne de Paris', 'a': 'x', 'i': 'x'}, 'Cathédrale Notre-Dame')
for w, g in zip(WK, place([w['lon'] for w in WK], [w['lat'] for w in WK], 0)):
    if g < 0: continue
    s = fits(w, HIST[g][1][0] if g in HIST else '')
    if g not in best or s > best[g][0]: best[g] = (s, w)
log('wikipedia', len(WK), 'structures; buildings with one', len(best))

# ---- join and write
WIKI = {}
def record(g):
    r = {}; y = col['year'][g]; h = HIST.get(g); w = best.get(g)
    if g in ADDR: r['a'] = ADDR[g]
    if h and h[1][1] and (not y or round_guess(y)): y = h[1][1]; r['y'] = int(y)          # a researched date beats a round guess
    elif y: r['y'] = int(y); r.update({'c': 1} if round_guess(y) else {})
    if col['use'][g]: r['u'] = col['use'][g]
    if col['homes'][g]: r['n'] = int(col['homes'][g]); r.setdefault('u', 'Residential')
    if col['num_floors'][g]: r['f'] = int(col['num_floors'][g])
    if col['wall'][g] or col['cover'][g]: r['w'] = ', '.join(x for x in (col['wall'][g], f"{col['cover'][g].lower()} roof" if col['cover'][g] else None) if x)
    if h: r['h'] = h[1]
    if w: w = w[1]; r['wk'] = [w['q'], w.get('n') or w.get('a') or '', 1 if w.get('a') else 0, 1 if w.get('i') else 0]; WIKI[w['q']] = [w.get('a'), w.get('i')]
    return r
os.makedirs(f'{OUT}/r', exist_ok=True)
for f in glob.glob(f'{OUT}/r/*'): os.remove(f)
tot = got = dated = 0; sha = hashlib.sha256()
for (tx, ty), c in sorted(TILES.items()):
    p = shapely.points(c); (a, b), d = MID.query_nearest(p, return_distance=True, all_matches=False); own = np.full(len(c), -1); own[a[d < 0.5]] = b[d < 0.5]
    miss = np.flatnonzero(own < 0)
    if len(miss): a, b = TREE.query(p[miss], predicate='within'); own[miss[a]] = b
    recs, idx, out = [], {}, []
    for g in own.tolist():
        if g not in idx: r = record(g) if g >= 0 else None; idx[g] = len(recs) if r else -1; recs += [r] if r else []
        out.append(idx[g]); k = idx[g]; got += k >= 0; dated += k >= 0 and 'y' in recs[k]
    tot += len(c)
    if recs: body = gzip.compress(json.dumps({'p': recs, 'b': out}, separators=(',', ':'), ensure_ascii=False).encode(), 9, mtime=0); sha.update(body); open(f'{OUT}/r/{tx}_{ty}.json.gz', 'wb').write(body)
meta = {'v': sha.hexdigest()[:10], 'built': time.strftime('%Y-%m-%d'), 'sources': {'y': 'IGN BD TOPO, with the land registry\'s dates; addresses from the Base Adresse Nationale', 'h': 'Ministère de la Culture, base Mérimée'}, 'links': {'h': 'https://pop.culture.gouv.fr/notice/merimee/{id}'}}
json.dump(WIKI, open(f'{OUT}/r/wiki.json', 'w'), separators=(',', ':'), ensure_ascii=False)
json.dump(meta, open(f'{OUT}/r/meta.json', 'w'), separators=(',', ':'), ensure_ascii=False)
log('records for', got, 'of', tot, 'buildings;', dated, 'with a year built;', sum(os.path.getsize(f) for f in glob.glob(f'{OUT}/r/*')) >> 20, 'MB; version', meta['v'])
