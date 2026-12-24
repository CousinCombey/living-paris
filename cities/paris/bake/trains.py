"""Every metro, RER, Transilien and tram trip of the published timetable, and the lines they run on.
   trains.py <GEO> <OUT> [zip]     reads <GEO>/misc/idfm/gtfs.zip (Ile-de-France Mobilites, Licence Mobilites), or another city's
   timetable: then route_short_name is the name to show, and a `cars` column says how long its trains are
<OUT>/shapes.json     the lines the page draws and snaps trains to (replaces the engine's: its baker keeps one shape per direction, which loses most branches)
<OUT>/trains.json.gz  what cities/paris/adapters/transit/idfm.ts reads:
  routes   [id, kind, name, colour, cars]          tracks    [x, z, x, z, ...] metres, one per timetable shape
  stops    [station index, name]                   stations  [id, name, x, z, [route], wheelchair 1 yes 2 no 0 unknown]
  seqs     [route, direction, track, [stop], [metres along the track]]
  pats     [seq, arrive, leave, arrive, leave, ...] seconds from the first departure
  runs     {service: [start, pat, start, pat, ...]} seconds from the start of the service day     days  {yyyymmdd: [service]}
The idea of storing each distinct run once and walking it along its shape is from marcgauthier0/living-montreal (MIT)."""
import csv, collections, datetime, gzip, io, json, os, pickle, sys, time, zipfile
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../../tools/bake'))
import numpy as np, shapely
from scipy import ndimage
from shapely import STRtree
from shapely.geometry import box
from geo import *
from decks import Decks
G, OUT = sys.argv[1:3]; OTHER = sys.argv[3] if len(sys.argv) > 3 else None; T0 = time.time()
def log(*a): print(f'[{time.time() - T0:6.1f}]', *a, flush=True)
z = zipfile.ZipFile(OTHER or G + '/misc/idfm/gtfs.zip')
rd = lambda f: csv.DictReader(io.TextIOWrapper(z.open(f), 'utf-8-sig'))

# ---- lines. Buses are left out (about 5,000 at once), and so is the C1 cable car, whose cabins are not trips
KIND = {'0': 'lightrail', '1': 'subway', '2': 'commuter', '7': 'lightrail'}
CARS = {'1': 6, '3B': 3, '4': 6, '7B': 3, '14': 8}                       # metro cars per train; the other lines run five
agency = {r['agency_id']: r['agency_name'] for r in rd('agency.txt')}
routes, rix = [], {}
for r in sorted(rd('routes.txt'), key=lambda r: (r['route_type'], r['route_short_name'])):
    k = KIND.get(r['route_type'])
    if not k: continue
    s, ag = r['route_short_name'], agency.get(r['agency_id'], '')
    nice = {'3B': '3bis', '7B': '7bis'}.get(s, s)
    name = 'Métro ' + nice if k == 'subway' else ('RER ' + s if ag == 'RER' else 'TER ' + s if ag == 'TER' else 'Ligne ' + s) if k == 'commuter' else 'Funiculaire de Montmartre' if r['route_type'] == '7' else 'Tram ' + s if s[:1] == 'T' else s
    if OTHER: rix[r['route_id']] = len(routes); routes.append([r['route_id'], k, s, '#' + r['route_color'].upper(), int(r['cars'])]); continue
    rix[r['route_id']] = len(routes); routes.append([r['route_id'], k, name, '#' + (r['route_color'] or '777777').upper(), CARS.get(s, 5) if k == 'subway' else 2 if s[:1] == 'T' else 1])
trips = {t['trip_id']: (rix[t['route_id']], int(t['direction_id'] or 0), t['shape_id'], t['service_id']) for t in rd('trips.txt') if t['route_id'] in rix}
log(len(routes), 'lines', len(trips), 'trips')

# ---- shapes
want = {t[2] for t in trips.values()}; pts = collections.defaultdict(list)
for r in rd('shapes.txt'):
    if r['shape_id'] in want: pts[r['shape_id']].append((int(r['shape_pt_sequence']), float(r['shape_pt_lon']), float(r['shape_pt_lat'])))
LINE = {}
for sid, v in pts.items():
    a = np.array(sorted(v)); g = shapely.LineString(np.column_stack(fwd(a[:, 1], a[:, 2]))).simplify(3)
    if g.length > 50: LINE[sid] = g
log(len(LINE), 'shapes of', len(want))

# ---- stops and the stations they belong to
S_ = {r['stop_id']: r for r in rd('stops.txt')}
stops, stix, stations, snix = [], {}, [], {}
def stop(sid):
    if sid in stix: return stix[sid]
    r = S_[sid]; p = S_.get(r['parent_station']) or r; pid = p['stop_id'].split(':')[-1]
    if pid not in snix:
        x, n = fwd(float(p['stop_lon']), float(p['stop_lat'])); snix[pid] = len(stations); stations.append([pid, p['stop_name'], round(float(x)), round(float(-n)), set(), set()])
    s = stations[snix[pid]]; s[5].add(int(r['wheelchair_boarding'] or 0) or int(p['wheelchair_boarding'] or 0))   # an empty platform flag inherits its station's
    stix[sid] = len(stops); stops.append([snix[pid], r['stop_name'], *map(float, fwd(float(r['stop_lon']), float(r['stop_lat'])))]); return stix[sid]

# ---- where each stop is along its shape: the cheapest set of places that never goes backwards
STEP, GRID = 12, {}
def along(sid, ss):
    if sid not in GRID:
        g = LINE[sid]; d = np.linspace(0, g.length, max(2, int(g.length / STEP) + 1)); GRID[sid] = d, shapely.get_coordinates(shapely.line_interpolate_point(g, d))
    d, p = GRID[sid]; q = np.array([stops[s][2:4] for s in ss]); cost = np.zeros(len(d)); back = []
    for s in q:
        run = np.minimum.accumulate(cost); arg = np.maximum.accumulate(np.where(cost <= run, np.arange(len(d)), 0)); back.append(arg)
        cost = run + ((p - s) ** 2).sum(1)
    j = int(cost.argmin()); worst = 0; out = [0] * len(q)
    for i in range(len(q) - 1, -1, -1): out[i] = round(float(d[j]), 1); worst = max(worst, float(np.hypot(*(p[j] - q[i])))); j = int(back[i][j])
    return out, worst

# ---- the runs
sec = lambda t: int(t[:-6]) * 3600 + int(t[-5:-3]) * 60 + int(t[-2:])
seqs, sqix, pats, pix, runs, tracks, trix = [], {}, [], {}, collections.defaultdict(list), [], {}
use = collections.Counter(); far = collections.Counter(); done = set(); lost = collections.Counter()
def finish(tid, rows):
    assert tid not in done, 'stop_times.txt is not grouped by trip'; done.add(tid)
    r, d, sid, svc = trips[tid]; rows.sort()
    if sid not in LINE: lost['no shape'] += 1; return
    if len(rows) < 2: lost['one stop'] += 1; return
    ss = tuple(stop(x[3]) for x in rows); key = (r, d, sid, ss)
    if key not in sqix:
        m, worst = along(sid, ss)
        if worst > 400: far[routes[r][2]] += 1
        if sid not in trix: trix[sid] = len(tracks); c = shapely.get_coordinates(LINE[sid]); tracks.append([v for x, n in c for v in (round(float(x)), round(float(-n)))])
        for s in ss: stations[stops[s][0]][4].add(r)
        sqix[key] = len(seqs); seqs.append([r, d, trix[sid], list(ss), [round(v) for v in m]])
    t0 = rows[0][2]; p = (sqix[key], *(v for x in rows for v in (x[1] - t0, x[2] - t0)))
    if p not in pix: pix[p] = len(pats); pats.append(list(p))
    runs[svc] += [t0, pix[p]]; use[r, sid] += 1
cur, rows = None, []
with z.open('stop_times.txt') as f:
    h = f.readline().decode('utf-8-sig').strip().split(','); ia, idp, ist, iq = (h.index(k) for k in ('arrival_time', 'departure_time', 'stop_id', 'stop_sequence')); assert h[0] == 'trip_id'
    for ln in io.TextIOWrapper(f, 'utf-8'):
        t = ln[:ln.index(',')]
        if t not in trips: continue
        if t != cur:
            if cur: finish(cur, rows)
            cur, rows = t, []
        c = ln.split(',')
        if c[ia] and c[idp]: rows.append((int(c[iq]), sec(c[ia]), sec(c[idp]), c[ist]))
finish(cur, rows)
log(len(done), 'trips placed as', len(pats), 'patterns on', len(seqs), 'stop lists; lost', dict(lost), 'stops over 400 m from their shape:', dict(far))

# ---- which services run on which day
days = collections.defaultdict(set); day = lambda s: datetime.date(int(s[:4]), int(s[4:6]), int(s[6:]))
for r in rd('calendar.txt'):
    if r['service_id'] not in runs: continue
    d = day(r['start_date'])
    while d <= day(r['end_date']):
        if r[('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday')[d.weekday()]] == '1': days[f'{d:%Y%m%d}'].add(r['service_id'])
        d += datetime.timedelta(1)
for r in rd('calendar_dates.txt'):
    if r['service_id'] in runs: (days[r['date']].add if r['exception_type'] == '1' else days[r['date']].discard)(r['service_id'])
sv = {s: i for i, s in enumerate(runs)}
out = dict(routes=routes, tracks=tracks, stops=[s[:2] for s in stops], stations=[[*s[:4], sorted(s[4]), 1 if s[5] == {1} else 2 if s[5] == {2} else 0] for s in stations], seqs=seqs, pats=pats,
           runs=list(runs.values()), days={d: sorted(sv[s] for s in v) for d, v in sorted(days.items()) if v})
b = gzip.compress(json.dumps(out, separators=(',', ':'), ensure_ascii=False).encode(), 6); open(OUT + '/trains.json.gz', 'wb').write(b)
log('timetable', min(out['days']), 'to', max(out['days']), len(stations), 'stations', round(len(b) / 1e6, 2), 'MB')

# ---- the drawn lines: every alignment that is not already covered by a busier one, with its height and whether it is in a tunnel
HG = None
_h = gzip.open(OUT + '/height.bin.gz').read()
if _h[:4] == b'LBH2':
    k = GH * GW; q = np.frombuffer(_h, 'u1', k, 4).astype('i4') | (np.frombuffer(_h, 'u1', k, 4 + k).astype('i4') << 8); q = ((q >> 1) ^ -(q & 1)).astype('i2').astype('i4')
    HG = np.cumsum(np.cumsum(q).astype('i2').astype('i4').reshape(GH, GW), axis=1).astype('i2') / 16
else: HG = np.frombuffer(_h, '<i2').reshape(GH, GW) / 16
def height(p): return ndimage.map_coordinates(HG, [(p[:, 1] - GN0) / CELL, (p[:, 0] - GX0) / CELL], order=1, mode='nearest')
L = pickle.load(open(G + '/osm/layers.pkl', 'rb')); FAM = dict(subway=('subway', 'light_rail'), commuter=('rail',), lightrail=('tram', 'light_rail', 'subway', 'narrow_gauge'))
RAIL = {k: [(g, br, tn) for g, kd, br, tn, *_ in L['rail'] if kd in f] for k, f in FAM.items()}; TREE = {k: STRtree([r[0] for r in v]) for k, v in RAIL.items()}
deck = Decks(G + '/decks.pkl'); LIMIT = box(X0 - 1500, N0 - 1500, X1 + 1500, N1 + 1500); rail = {}
for r, (rid, kind, name, color, _) in enumerate(routes):
    kept, tol = [], 45 if kind == 'commuter' else 28
    for (_, sid), n in sorted(((k, n) for k, n in use.items() if k[0] == r), key=lambda t: -t[1]):
        for g in shapely.get_parts(shapely.line_merge(shapely.intersection(LINE[sid], LIMIT))):
            if g.geom_type != 'LineString' or g.length < 80: continue
            s = shapely.line_interpolate_point(g, np.linspace(0, g.length, max(4, int(g.length / 25)))); new = np.ones(len(s), bool)
            for k in kept: new &= shapely.distance(k, s) > tol
            if kept and new.sum() * 25 < 150: continue                     # nothing longer than a platform is new
            kept.append(g)
    lines = []
    for g in kept:
        m = max(2, int(g.length / 15) + 1); p = shapely.get_coordinates(shapely.line_interpolate_point(g, np.linspace(0, g.length, m))); u, b = np.zeros(m, bool), np.zeros(m, bool)
        for i, k in TREE[kind].query_nearest(shapely.points(p), max_distance=25, all_matches=False).T: _, br, tn = RAIL[kind][k]; u[i] = tn; b[i] = br and not tn
        u = ndimage.binary_closing(ndimage.binary_opening(u, iterations=1), iterations=3) | (u & (m < 6)); b &= ~u
        y = height(p); zd = deck.at('rail', p, 16); y = np.where(u, y - 12, np.where(b & np.isfinite(zd), np.maximum(ndimage.median_filter(np.nan_to_num(zd), 3), y), y) + .4); y = ndimage.gaussian_filter1d(y, 1.2, mode='nearest')
        q = np.column_stack([p, y]); fl = u + 2 * b; keep = np.ones(m, bool)
        for k in range(1, m - 1):                                           # leave out points on a straight, level stretch
            a, c = q[k] - q[k - 1], q[k + 1] - q[k]
            if fl[k] == fl[k - 1] == fl[k + 1] and k % 4 and abs(a[0] * c[1] - a[1] * c[0]) < 1.2 and abs(a[2] - c[2]) < .15: keep[k] = False
        lines.append([round(float(v), 1) for row in zip(q[keep, 0], -q[keep, 1], q[keep, 2], fl[keep]) for v in row])
    if lines: rail[rid] = dict(color=color, name=name, type=kind, lines=lines)
json.dump(dict(rail=rail, bus={}), open(OUT + '/shapes.json', 'w'), separators=(',', ':'), ensure_ascii=False)
log('lines', {v['name']: len(v['lines']) for v in rail.values()}, os.path.getsize(OUT + '/shapes.json') // 1000, 'kB')
