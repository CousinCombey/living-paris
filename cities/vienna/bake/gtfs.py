"""One rail timetable for Vienna out of two published ones, in the form cities/paris/bake/trains.py reads.
  gtfs.py <G>     reads <G>/misc/gtfs/wl.zip (Wiener Linien and Wiener Lokalbahnen, CC BY 4.0) and oebb.zip (OEBB, CC BY 4.0), writes rail.zip
Each line's variants become one route. A train that comes from afar is kept from the last stop before the frame to the first one after it."""
import csv, collections, io, os, re, sys, zipfile
from geo import S, W, N, E
D = sys.argv[1] + '/misc/gtfs/'; IN = lambda la, lo: S < la < N and W < lo < E
LONG = {'RJ': 'Railjet', 'RJX': 'Railjet Xpress', 'ICE': 'ICE', 'IC': 'Intercity', 'EC': 'EuroCity', 'NJ': 'Nightjet', 'EN': 'EuroNight', 'D': 'D train', 'WB': 'WESTbahn', 'CJX': 'Cityjet Xpress', 'REX': 'Regional express', 'R': 'Regional train', 'CAT': 'City Airport Train'}
SCOL = {'S1': '1F6FB2', 'S2': '1F6FB2', 'S3': '1F6FB2', 'S4': '1F6FB2', 'S7': '1F6FB2', 'S45': '97BF0D', 'S50': '1F6FB2', 'S60': '1F6FB2', 'S80': '1F6FB2'}
def line(feed, r, t):
    """-> id, GTFS kind, shown name, colour, cars; None for what is not drawn"""
    n, k = r['route_short_name'].strip(), r['route_type']
    if feed == 'wl':
        if k == '1': return n, k, n, r['route_color'], 6
        if k == '0': return ('WLB', k, 'Badner Bahn', '0A295D', 2) if n in ('BB', 'WLB') else (n, k, 'Tram ' + n, r['route_color'] or 'C00808', 1)
        return None
    if k != '2': return None
    if re.fullmatch(r'S ?\d+', n): n = n.replace(' ', ''); return n, k, n, SCOL.get(n, '1F6FB2'), 1
    c = (t.get('trip_short_name') or n).split(); c = re.match(r'[A-Z]+', c[0])[0] if c and re.match(r'[A-Z]+', c[0]) else ''
    m = re.match(r'(REX|CJX|R) ?(\d+)', n)
    if m: return m[1] + m[2], k, f'{m[1]} {m[2]}', '8A8F98' if m[1] == 'R' else 'C8102E', 1
    return ('LD-' + (c or 'X'), k, LONG.get(c, 'Long-distance train'), 'C8102E', 1)

out = dict(routes={}, trips=[], times=[], shapes=[], stops={}); cal, dates, names = [], [], collections.Counter()
for feed in ('wl', 'oebb'):
    z = zipfile.ZipFile(D + feed + '.zip'); rd = lambda f: csv.DictReader(io.TextIOWrapper(z.open(f), 'utf-8-sig'))
    R = {r['route_id']: r for r in rd('routes.txt') if r['route_type'] in ('0', '1', '2')}; ST = {s['stop_id']: s for s in rd('stops.txt')}; pos = {k: (float(s['stop_lat']), float(s['stop_lon'])) for k, s in ST.items()}
    trips = {}
    for t in rd('trips.txt'):
        if t['route_id'] in R and (l := line(feed, R[t['route_id']], t)): trips[t['trip_id']] = (t, l)
    rows = collections.defaultdict(list)
    with z.open('stop_times.txt') as f:
        for c in csv.DictReader(io.TextIOWrapper(f, 'utf-8-sig')):
            if c['trip_id'] in trips: rows[c['trip_id']].append((int(c['stop_sequence']), c['arrival_time'], c['departure_time'], c['stop_id'], float(c.get('shape_dist_traveled') or 0)))
    want = {}
    for tid, v in rows.items():
        v.sort(); i = [k for k, c in enumerate(v) if IN(*pos[c[3]])]
        if not i: continue
        a, b = max(0, i[0] - 1), min(len(v), i[-1] + 2); cut = v[a:b]
        if len(cut) < 2: continue
        t, l = trips[tid]; out['routes'][l[0]] = l; names[l[2]] += 1; sid = f"{feed}|{t['shape_id']}|{cut[0][3]}|{cut[-1][3]}"
        if sid not in want: want[sid] = (t['shape_id'], pos[cut[0][3]], pos[cut[-1][3]])
        nid = f'{feed}|{tid}'; out['trips'].append([l[0], f"{feed}|{t['service_id']}", nid, t['trip_headsign'], t['direction_id'], sid])
        for c in cut:
            sp = ':'.join(c[3].split(':')[:3]); out['stops'].setdefault(c[3], (sp, ST[c[3]]['stop_name'], *pos[c[3]])); out['times'].append([nid, c[1], c[2], c[3], c[0]])
    by = collections.defaultdict(list); need = {w[0] for w in want.values()}
    for p in rd('shapes.txt'):
        if p['shape_id'] in need: by[p['shape_id']].append((int(p['shape_pt_sequence']), float(p['shape_pt_lat']), float(p['shape_pt_lon'])))
    near = lambda v, q: min(range(len(v)), key=lambda k: (v[k][1] - q[0]) ** 2 + ((v[k][2] - q[1]) * .67) ** 2)
    for sid, (raw, p, q) in want.items():
        if not by[raw]: out['shapes'] += [[sid, *p, 0], [sid, *q, 1]]; continue      # a few trips have no track of their own: a straight line
        v = sorted(by[raw]); i, j = near(v, p), near(v, q); v = v[i:j + 1] if i < j else v
        out['shapes'] += [[sid, la, lo, k] for k, (_, la, lo) in enumerate(v)]
    sv = {t[1] for t in out['trips']}
    cal += [[f'{feed}|{c["service_id"]}', *(c[d] for d in ('monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'start_date', 'end_date'))] for c in rd('calendar.txt') if f'{feed}|{c["service_id"]}' in sv]
    dates += [[f'{feed}|{c["service_id"]}', c['date'], c['exception_type']] for c in rd('calendar_dates.txt') if f'{feed}|{c["service_id"]}' in sv]
stations = collections.defaultdict(list)
for sid, (p, n, la, lo) in out['stops'].items(): stations[p].append((n, la, lo))
with zipfile.ZipFile(D + 'rail.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    def put(f, head, rs): b = io.StringIO(); w = csv.writer(b, lineterminator='\n'); w.writerow(head); w.writerows(rs); z.writestr(f, b.getvalue())
    put('agency.txt', ['agency_id', 'agency_name'], [['x', 'x']])
    put('routes.txt', ['route_id', 'agency_id', 'route_type', 'route_short_name', 'route_color', 'cars'], [[l[0], 'x', *l[1:]] for l in out['routes'].values()])
    put('trips.txt', ['route_id', 'service_id', 'trip_id', 'trip_headsign', 'direction_id', 'shape_id'], out['trips'])
    put('stop_times.txt', ['trip_id', 'arrival_time', 'departure_time', 'stop_id', 'stop_sequence'], out['times'])
    put('shapes.txt', ['shape_id', 'shape_pt_lat', 'shape_pt_lon', 'shape_pt_sequence'], out['shapes'])
    H = ['stop_id', 'stop_name', 'stop_lat', 'stop_lon', 'parent_station', 'wheelchair_boarding']
    put('stops.txt', H, [[k, n, la, lo, p.replace(':', '-'), 0] for k, (p, n, la, lo) in out['stops'].items()] + [[p.replace(':', '-'), v[0][0], sum(q[1] for q in v) / len(v), sum(q[2] for q in v) / len(v), '', 0] for p, v in stations.items()])
    put('calendar.txt', ['service_id', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday', 'start_date', 'end_date'], cal); put('calendar_dates.txt', ['service_id', 'date', 'exception_type'], dates)
print(len(out['routes']), 'lines,', len(out['trips']), 'trips,', len(stations), 'stations;', dict(names.most_common())); assert len(out['routes']) > 30
