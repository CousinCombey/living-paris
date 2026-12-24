# Data sources

Generated 2026-12-23 23:11 UTC by `npm run registry` from the registry files and a running server. Do not edit by hand; edit the registry.

**25 sources investigated.** 14 integrated with no credentials, 3 integrated but waiting for a key, 6 baked into the city, 0 verified but not integrated, 1 restricted by terms or access, 1 unavailable, 0 rejected. At generation time 14 adapters were healthy and 0 were failing.

Classes: *live*, *near-real-time*, *scheduled*, *historical*, *static*, *simulated*. "Age" is how old the newest observation was when we last heard from the source. Full fields (endpoints, limits, licenses, caveats) are in the registry files and in the app under data sources.

## Waiting for a key

| Source | What it adds | To activate |
|---|---|---|
| Birds | JSON | EBIRD_API_KEY |
| AIS Stream | AIS position and static messages over websocket | AISSTREAM_API_KEY (free at aisstream.io) |
| AISHub data exchange | Latest vessel positions JSON | AISHUB_USERNAME (run and share an AIS receiver) |

## Integrated (14)

| Source | Provider | Class | State | Age | Response | License | Known limitations |
|---|---|---|---|---|---|---|---|
| [Live aircraft positions (adsb.fi, fallback adsb.lol)](https://github.com/adsbfi/opendata) | adsb.fi / adsb.lol | live | ok | 2 s | 80 ms | adsb.fi: personal, non-commercial use, must cite and link a… | PIA, LADD, military, government, police, medical and unowned rotorcraft are withheld. Private aircraft carry a salted id and no registratio… |
| [Earthquakes](https://earthquake.usgs.gov/fdsnws/event/1/) | USGS | live | ok | 5 d | 275 ms | US Government work, public domain | Small events can appear hours later, after review. |
| [WienMobil Rad stations](https://github.com/nextbike/gbfs/blob/master/gbfs.md) | nextbike for Wiener Linien | live | ok | 40 s | 188 ms | CC0 1.0 (stated in the feed) | Bikes left away from a station are not shown. |
| [Wildlife seen in the last 48 h](https://api.inaturalist.org/v2/docs/) | iNaturalist | near-real-time | ok | 8 h | 309 ms | per observation, mostly CC BY-NC | People excluded by taxon. Positions rounded to 100 m, obscured ones to 0.1 degree and kept obscured. No observer names; photos only when CC… |
| [Asteroid close approaches](https://ssd-api.jpl.nasa.gov/doc/cad.html) | NASA JPL CNEOS | scheduled | ok | 23 h | 0.36 to 0.64 s | US Government work, public domain | Sizes are a range inferred from brightness. |
| [Moon, planets, meteor showers, eclipses](https://www.imo.net/) | Computed (Meeus; JPL approximate elemen… | scheduled | ok | 0 s | – | own computation | Moon 0.02 degree, planets a few arcminutes; planet magnitudes rough. |
| [Satellites overhead and ISS/Tiangong/Hubble passes](https://celestrak.org/NORAD/documentation/gp-data-formats.php) | CelesTrak + local SGP4 | live | ok | 0 s | 0.46 to 3.8 s | free, credit CelesTrak (as commonly published by the provid… | Basis is estimated. Near-Earth orbits only. Elements refreshed every 6 h (limit 1 per 2 h). Reboosts shift passes by seconds to minutes unt… |
| [S-Bahn, regional and long-distance trains (timetable, not live)](https://data.oebb.at/de/datensaetze~soll-fahrplan-gtfs~) | ÖBB-Personenverkehr AG | scheduled | ok | 0 s | – | CC BY 4.0 | NOT LIVE. Delays, cancellations and works are not shown. Three long-distance trips have stops more than 400 m from their track. |
| Stations and tram stops | Wiener Linien and ÖBB | static | ok | 0 s | – | CC BY 4.0 | As old as the last bake. |
| [U-Bahn and tram trains (timetable, moved by reported delays)](https://www.wienerlinien.at/en/open-data) | Wiener Linien | near-real-time | ok | 0 s | 506 ms | CC BY 4.0 | NOT GPS. Nobody publishes vehicle positions. Only a train expected soon at one of the 363 watched platforms has a known delay and is marked… |
| [Wiener Linien disruptions](https://www.wienerlinien.at/en/open-data) | Wiener Linien | live | ok | 21 min | 148 ms | CC BY 4.0 | Lift outages and planned works are not asked for. |
| [Open Waters AIS](https://openwaters.io/api/ais/) | Open Waters | live | ok | 5 min | 144 ms | Free personal use, beta, no SLA. Volunteer-receiver data CC… | Depends on volunteer receivers near the harbor; one station supplies most positions. Aids to navigation and base stations are dropped. Boat… |
| [Current weather at the city's centre](https://open-meteo.com/en/docs) | Open-Meteo | near-real-time | ok | 3 min | 103 ms | CC BY 4.0, non-commercial free tier | A weather model, not a station: readings are marked estimated. A city with its own weather service replaces this feed with one of the same … |
| [Weather warnings](https://data.hub.geosphere.at/en/dataset/warnungen-v1) | GeoSphere Austria | live | ok | – | 1054 ms | CC BY 4.0 | A warning that covers only the outer districts can be missed. |

## Baked into the city (6)

| Source | Provider | License | Result | Limitations |
|---|---|---|---|---|
| [Building outlines 2026 (Baukörpermodell)](https://www.data.gv.at/) | Stadt Wien | CC BY 4.0 | 13,348 newer buildings drawn. | No roof shapes. |
| [Building outlines and heights](https://docs.overturemaps.org/) | Overture Maps Foundation | ODbL | 153,316 heights recorded, 44,831 from the number of floors, 161,283 guessed. | About four heights in ten are guessed, mostly small buildings. Walls and roof coverings are guessed from the district. |
| [Ground heights](https://registry.opendata.aws/terrain-tiles/) | Mapzen Terrain Tiles on AWS | Open, with attribution | 147 to 644 m. | About 10 m between points: embankments and the canal walls are softened. |
| [Roof model (LoD2.1)](https://www.data.gv.at/) | Stadt Wien | CC BY 4.0 | 34,453 roofs drawn. | The city's server turned further downloads away, so most of the city, the centre included, has no surveyed roofs yet. ROOFS=1 npm… |
| [Streets, water, trees and landmark parts](https://www.openstreetmap.org/copyright) | OpenStreetMap contributors | ODbL | 186,891 trees and 6,584 building parts. | Some mapped colours are replaced by a finish (copper, stone, glazed tile). |
| The Riesenrad | Living Vienna | Own work | 64.75 m high, 15 cabins. | A simplified wheel, half its spokes, and it stands still. |

## Restricted (1)

| Source | Provider | Tested | Why |
|---|---|---|---|
| [City air quality, tree register and markets](https://www.data.gv.at/) | Stadt Wien | 2026-12-23: The server answered 403 after too many downloads. | Not used for now. Worth another look on another day. |

## Unavailable (1)

| Source | Provider | Tested | Why |
|---|---|---|---|
| [Live S-Bahn and train running](https://data.oebb.at/) | ÖBB-Personenverkehr AG | 2026-12-23: No open real-time feed found. | S-Bahn trains therefore follow the timetable alone. |
