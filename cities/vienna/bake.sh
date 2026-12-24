#!/bin/sh
# Vienna's own recipe: the city's surveyed roofs where they are fetched, Overture for the rest, OpenStreetMap streets, trees and landmark parts, and the published rail timetables.
# Run through `npm run bake` (tools/bake.sh), which sets ROOT, G (downloads) and OUT (tiles) and puts tools/bake on PYTHONPATH.
# ONLY=trains npm run bake renews just the timetable (this one runs to December 2027).
# ROOFS=1 npm run bake first fetches the sheets of the city's roof model that are missing: an hour or two, one request at a time, because the server turns away whoever asks faster.
# Needs: uv, curl, about 2 GB of disk and 6 GB of memory. BAKE_JOBS sets how many cores.
set -e
: "${ROOT:?run this with: npm run bake}"; cd "$ROOT"; B=tools/bake; P=cities/vienna/bake; T=cities/paris/bake/trains.py
mkdir -p "$G/osm" "$G/overture" "$G/ras" "$G/misc/gtfs" "$G/sheets" "$OUT" "$ROOT/data"
V=$ROOT/.geo/venv-world
[ -x "$V/bin/python" ] || uv venv -q --python 3.12 "$V"
"$V/bin/python" -c 'import pyarrow, shapely' 2>/dev/null || uv pip install -q --python "$V/bin/python" -r $B/requirements.txt pyarrow
PY=$V/bin/python
get() { [ -s "$2" ] || { echo "downloading $1"; curl -fsSL --retry 3 -o "$2.part" "$1" && mv "$2.part" "$2"; }; }
[ "$ONLY" != trains ] || rm -f "$G/misc/gtfs/wl.zip" "$G/misc/gtfs/oebb.zip"
get https://www.wienerlinien.at/ogd_realtime/doku/ogd/gtfs/gtfs.zip "$G/misc/gtfs/wl.zip"
get https://static.oebb.at/open-data/soll-fahrplan-gtfs/GTFS_Fahrplan_2027.zip "$G/misc/gtfs/oebb.zip"
get https://www.wienerlinien.at/ogd_realtime/doku/ogd/wienerlinien-ogd-haltepunkte.csv "$G/misc/gtfs/platforms.csv"
trains() { "$PY" $P/gtfs.py "$G"; "$PY" $T "$G" "$OUT" "$G/misc/gtfs/rail.zip"; "$PY" $P/platforms.py "$G" "$OUT"; "$PY" $B/codec.py "$OUT"; }
if [ "$ONLY" = trains ]; then trains; echo "Vienna's timetable baked into $OUT"; exit 0; fi
get https://download.bbbike.org/osm/bbbike/Wien/Wien.osm.pbf "$G/osm/region.osm.pbf"
[ -s "$G/overture/source.parquet" ] || { "$PY" $B/fetch_overture.py "$G/overture"; mv "$G/overture/building.parquet" "$G/overture/source.parquet"; }
[ -s "$G/osm/layers.pkl" ] || "$PY" $B/osm_extract.py "$G/osm/region.osm.pbf" "$G/osm/layers.pkl"
[ -s "$G/ras/dtm10f.npy" ] || "$PY" $B/fill_dtm.py "$G/ras"
[ -z "$ROOFS" ] || "$PY" $P/fetch_buildings.py "$G" || echo "going on with the sheets that are there"
"$PY" $P/buildings.py "$G"
"$PY" $P/wheel.py "$G"
"$PY" $B/bake.py "$G" "$OUT"
"$PY" $B/shore.py "$G" "$OUT"
"$PY" $B/shapes.py "$G" "$OUT"
trains
echo "Vienna baked into $OUT"
