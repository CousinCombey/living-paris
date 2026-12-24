#!/bin/sh
# Paris's own recipe: IGN's official buildings and bridge heights, OpenStreetMap streets, trees and landmark parts, and the published train timetable.
# Run through `npm run bake` (tools/bake.sh), which sets ROOT, G (downloads) and OUT (tiles) and puts tools/bake on PYTHONPATH.
# ONLY=trains npm run bake renews just the timetable, which runs out about a month after it is fetched.
# Needs: uv, curl, bsdtar (macOS has it as tar), about 6 GB of disk while it runs and 6 GB of memory. BAKE_JOBS sets how many cores.
set -e
: "${ROOT:?run this with: npm run bake}"; cd "$ROOT"; B=tools/bake; P=cities/paris/bake
mkdir -p "$G/osm" "$G/overture" "$G/ras" "$G/misc" "$OUT" "$ROOT/data"
V=$ROOT/.geo/venv-world
[ -x "$V/bin/python" ] || uv venv -q --python 3.12 "$V"
"$V/bin/python" -c 'import pyarrow, shapely' 2>/dev/null || uv pip install -q --python "$V/bin/python" -r $B/requirements.txt -r $P/requirements.txt
PY=$V/bin/python
get() { [ -s "$2" ] || { echo "downloading $1"; curl -fsSL --retry 3 -o "$2.part" "$1" && mv "$2.part" "$2"; }; }
# The timetable covers about a month ahead: take a new copy when ours is over a week old, and always for ONLY=trains.
U=https://eu.ftp.opendatasoft.com/stif/GTFS/IDFM-gtfs.zip; T="$G/misc/idfm/gtfs.zip"; mkdir -p "$G/misc/idfm"
if [ "$ONLY" = trains ] || [ -n "$(find "$T" -mtime +7 2>/dev/null)" ]; then echo "downloading $U"; curl -fsSL --retry 3 -o "$T.part" "$U"; mv "$T.part" "$T"; else get "$U" "$T"; fi
# ONLY=trains npm run bake: just the timetable, a few minutes, for a city that is already baked.
if [ "$ONLY" = trains ]; then "$PY" $P/trains.py "$G" "$OUT"; "$PY" $B/codec.py "$OUT"; echo "Paris timetable baked into $OUT"; exit 0; fi
get https://download.geofabrik.de/europe/france/ile-de-france/ile-de-france-latest.osm.pbf "$G/osm/region.osm.pbf"
[ -s "$G/overture/water.parquet" ] || "$PY" $B/fetch_overture.py "$G/overture"
[ -s "$G/osm/layers.pkl" ] || "$PY" $B/osm_extract.py "$G/osm/region.osm.pbf" "$G/osm/layers.pkl"
[ -s "$G/ras/dtm10f.npy" ] || "$PY" $B/fill_dtm.py "$G/ras"
"$PY" $P/fetch_bdtopo.py "$G"
"$PY" $P/buildings.py "$G"
"$PY" $P/landmarks.py "$G"
[ -s "$G/decks.pkl" ] || "$PY" $P/fetch_decks.py "$G"
"$PY" $B/bake.py "$G" "$OUT"
"$PY" $B/shore.py "$G" "$OUT"
"$PY" $B/shapes.py "$G" "$OUT"
"$PY" $P/trains.py "$G" "$OUT"
"$PY" $P/pastmaps.py "$OUT"
"$PY" $B/codec.py "$OUT"
# what the public record says about each building, and the year of the building each vertex belongs to: layers beside the tiles, which stay as they are
"$PY" $P/fetch_records.py "$G/records"
"$PY" cities/boston/bake/fetch_wiki.py "$G/records"
"$PY" $P/records.py "$G" "$OUT"
npx tsx cities/boston/bake/years.ts "$OUT"
echo "Paris baked into $OUT"
