#!/bin/sh
# Lome's own recipe: the worldwide one, with building heights measured from satellite, roofs, landmarks and SOTRAL's lines.
# Run through `npm run bake` (tools/bake.sh), which sets ROOT, G (downloads) and OUT (tiles) and puts tools/bake on PYTHONPATH.
# Needs: uv, curl, about 1 GB of disk and 6 GB of memory. BAKE_JOBS sets how many cores.
set -e
: "${ROOT:?run this with: npm run bake}"; cd "$ROOT"; B=tools/bake; P=cities/lome/bake
mkdir -p "$G/osm" "$G/overture" "$G/ras" "$G/misc" "$OUT" "$ROOT/data"
V=$ROOT/.geo/venv-world
[ -x "$V/bin/python" ] || uv venv -q --python 3.12 "$V"
"$V/bin/python" -c 'import pyarrow, shapely' 2>/dev/null || uv pip install -q --python "$V/bin/python" -r $B/requirements.txt pyarrow
PY=$V/bin/python
[ -s "$G/osm/region.osm.pbf" ] || { curl -fSL --retry 3 -o "$G/osm/region.part" https://download.geofabrik.de/africa/togo-latest.osm.pbf && mv "$G/osm/region.part" "$G/osm/region.osm.pbf"; }
[ -s "$G/overture/source.parquet" ] || { "$PY" $B/fetch_overture.py "$G/overture"; mv "$G/overture/building.parquet" "$G/overture/source.parquet"; }
[ -s "$G/osm/layers.pkl" ] || "$PY" $B/osm_extract.py "$G/osm/region.osm.pbf" "$G/osm/layers.pkl"
[ -s "$G/ras/dtm10f.npy" ] || "$PY" $B/fill_dtm.py "$G/ras"
[ -s "$G/ras/heights.npz" ] || "$PY" $P/fetch_heights.py "$G"
"$PY" $P/buildings.py "$G"
"$PY" $P/landmarks.py "$G"
"$PY" $B/bake.py "$G" "$OUT"
"$PY" $B/shore.py "$G" "$OUT"
"$PY" $B/shapes.py "$G" "$OUT"
"$PY" $P/lines.py "$G" "$OUT"
"$PY" $B/codec.py "$OUT"
echo "Lome baked into $OUT"
