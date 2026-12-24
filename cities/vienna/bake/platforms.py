"""Which of Wiener Linien's platforms to ask for live departures, so that every U-Bahn and tram trip is seen every few stops.
  platforms.py <G> <OUT>     reads <G>/misc/gtfs/{rail.zip,platforms.csv}, writes <OUT>/platforms.json: {"watch": [StopID, ...]}
The timetable and the live service number platforms differently, so they are matched by where they are."""
import collections, csv, io, json, sys, zipfile
import numpy as np
from scipy.spatial import cKDTree
from geo import fwd
G, OUT = sys.argv[1:3]; EVERY = 3
z = zipfile.ZipFile(G + '/misc/gtfs/rail.zip'); rd = lambda f: csv.DictReader(io.TextIOWrapper(z.open(f), 'utf-8'))
live = [r for r in csv.DictReader(open(G + '/misc/gtfs/platforms.csv', encoding='utf-8-sig'), delimiter=';') if r['Longitude'] and r['DIVA']]
tree = cKDTree(np.column_stack(fwd(np.array([float(r['Longitude']) for r in live]), np.array([float(r['Latitude']) for r in live]))))
wl = {t['trip_id']: (t['route_id'], t['direction_id'], t['shape_id']) for t in rd('trips.txt') if t['trip_id'].startswith('wl|')}
near = {}
for s in rd('stops.txt'):
    if not s['parent_station']: continue
    p = np.array(fwd(float(s['stop_lon']), float(s['stop_lat']))); st = s['parent_station'].split('-')[-1]
    for i in tree.query_ball_point(p, 30):
        if int(live[i]['DIVA']) - 60200000 == int(st): near.setdefault(s['stop_id'], []).append((float(np.hypot(*(tree.data[i] - p))), live[i]['StopID']))
runs = collections.defaultdict(list); done = {}
for r in rd('stop_times.txt'):
    k = wl.get(r['trip_id'])
    if k and done.setdefault(k, r['trip_id']) == r['trip_id']: runs[k].append((int(r['stop_sequence']), r['stop_id']))
watch, missing = {}, 0
for k, v in sorted(runs.items(), key=lambda q: -len(q[1])):
    gap = 0
    for _, s in sorted(v)[:-1]:
        gap = 0 if s in watch else gap + 1
        if gap >= EVERY and s in near: watch[s] = min(near[s])[1]; gap = 0
        missing += s not in near
ids = sorted(set(watch.values()), key=int); print(len(ids), 'platforms watched of', len(near), 'matched; stops on runs without a match:', missing); assert len(ids) > 100
json.dump({'watch': ids}, open(OUT + '/platforms.json', 'w'))
