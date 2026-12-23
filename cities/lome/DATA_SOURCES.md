# Data sources

Generated 2026-12-23 21:34 UTC by `npm run registry` from the registry files and a running server. Do not edit by hand; edit the registry.

**19 sources investigated.** 9 integrated with no credentials, 3 integrated but waiting for a key, 5 baked into the city, 0 verified but not integrated, 0 restricted by terms or access, 2 unavailable, 0 rejected. At generation time 9 adapters were healthy and 0 were failing.

Classes: *live*, *near-real-time*, *scheduled*, *historical*, *static*, *simulated*. "Age" is how old the newest observation was when we last heard from the source. Full fields (endpoints, limits, licenses, caveats) are in the registry files and in the app under data sources.

## Waiting for a key

| Source | What it adds | To activate |
|---|---|---|
| Birds | JSON | EBIRD_API_KEY |
| AIS Stream | AIS position and static messages over websocket | AISSTREAM_API_KEY (free at aisstream.io) |
| AISHub data exchange | Latest vessel positions JSON | AISHUB_USERNAME (run and share an AIS receiver) |

## Integrated (9)

| Source | Provider | Class | State | Age | Response | License | Known limitations |
|---|---|---|---|---|---|---|---|
| [Live aircraft positions (adsb.fi, fallback adsb.lol)](https://github.com/adsbfi/opendata) | adsb.fi / adsb.lol | live | ok | – | 175 ms | adsb.fi: personal, non-commercial use, must cite and link a… | PIA, LADD, military, government, police, medical and unowned rotorcraft are withheld. Private aircraft carry a salted id and no registratio… |
| [Earthquakes](https://earthquake.usgs.gov/fdsnws/event/1/) | USGS | live | ok | 5 d | 815 ms | US Government work, public domain | Small events can appear hours later, after review. |
| [Wildlife seen in the last 48 h](https://api.inaturalist.org/v2/docs/) | iNaturalist | near-real-time | ok | 5 s | 1043 ms | per observation, mostly CC BY-NC | People excluded by taxon. Positions rounded to 100 m, obscured ones to 0.1 degree and kept obscured. No observer names; photos only when CC… |
| [Asteroid close approaches](https://ssd-api.jpl.nasa.gov/doc/cad.html) | NASA JPL CNEOS | scheduled | ok | 22 h | 2461 ms | US Government work, public domain | Sizes are a range inferred from brightness. |
| [Moon, planets, meteor showers, eclipses](https://www.imo.net/) | Computed (Meeus; JPL approximate elemen… | scheduled | ok | 0 s | – | own computation | Moon 0.02 degree, planets a few arcminutes; planet magnitudes rough. |
| [Satellites overhead and ISS/Tiangong/Hubble passes](https://celestrak.org/NORAD/documentation/gp-data-formats.php) | CelesTrak + local SGP4 | live | ok | 0 s | 227 ms | free, credit CelesTrak (as commonly published by the provid… | Basis is estimated. Near-Earth orbits only. Elements refreshed every 6 h (limit 1 per 2 h). Reboosts shift passes by seconds to minutes unt… |
| SOTRAL buses (simulated on the real lines) | Living Lomé, on lines mapped by OpenStr… | simulated | ok | 0 s | – | Lines: ODbL (OpenStreetMap) | NOT REAL VEHICLES. SOTRAL publishes no live positions and no timetable was found. The service day (05:30 to 20:30), the speed (15 km/h with… |
| [Open Waters AIS](https://openwaters.io/api/ais/) | Open Waters | live | ok | – | 167 ms | Free personal use, beta, no SLA. Volunteer-receiver data CC… | Depends on volunteer receivers near the harbor; one station supplies most positions. Aids to navigation and base stations are dropped. Boat… |
| [Current weather at the city's centre](https://open-meteo.com/en/docs) | Open-Meteo | near-real-time | ok | 18 s | 746 ms | CC BY 4.0, non-commercial free tier | A weather model, not a station: readings are marked estimated. A city with its own weather service replaces this feed with one of the same … |

## Baked into the city (5)

| Source | Provider | License | Result | Limitations |
|---|---|---|---|---|
| [Google Open Buildings 2.5D Temporal: building heights](https://sites.research.google/gr/open-buildings/temporal) | Google Research | CC BY 4.0 | 12 files read; 81% of footprints measured. The Hôtel 2 Février reads 98.9 m against a published 102 m. | Estimated from pictures with about 4 m of detail, so a small house can be off by a storey. Footprints it does not see get a one-s… |
| Models of the cathedral, the Independence Monument and the port | Living Lomé | Made for this city | Built and drawn. | By eye from photographs on Wikimedia Commons. Heights are estimates. The cranes and containers stand for a busy terminal; their n… |
| [OpenStreetMap: streets, lines, districts, trees and lamps](https://www.openstreetmap.org/copyright) | OpenStreetMap contributors, by Geofabrik | ODbL 1.0 | 62.8 MB; 25,651 street pieces, 10,467 trees, 1,161 lamps and 17 SOTRAL lines inside the frame. | About 97% of side streets with a mapped surface are unpaved, but half have none mapped: all are drawn as sand. District borders a… |
| [Overture Maps: building footprints and water](https://docs.overturemaps.org/attribution/) | Overture Maps Foundation (OpenStreetMap… | ODbL 1.0; Google Open Buildings part CC BY 4.0 | 801,763 footprints inside the frame. | Many footprints are traced by machine from satellite pictures: some are sheds, some are two houses in one. |
| [Terrain Tiles: ground height](https://registry.opendata.aws/terrain-tiles/) | Mapzen, on AWS Open Data | Several open sources, see the attribution page | 49 tiles; ground from sea level to 102 m. | About 30 m of detail here. |

## Unavailable (2)

| Source | Provider | Tested | Why |
|---|---|---|---|
| Togo open data and geoportal | Government of Togo | 2026-12-23: Found by web search; the portal itself was not opened or tested. | Worth a look for official districts and public buildings. |
| SOTRAL live bus positions or timetable | SOTRAL | 2026-12-23: A web search found no published feed. | Would replace the simulated buses if SOTRAL published one. |
