# Data sources

Generated 2026-12-23 18:01 UTC by `npm run registry` from the registry files and a running server. Do not edit by hand; edit the registry.

**127 sources investigated.** 25 integrated with no credentials, 3 integrated but waiting for a key, 11 baked into the city, 50 verified but not integrated, 14 restricted by terms or access, 8 unavailable, 16 rejected. At generation time 25 adapters were healthy and 0 were failing.

Classes: *live*, *near-real-time*, *scheduled*, *historical*, *static*, *simulated*. "Age" is how old the newest observation was when we last heard from the source. Full fields (endpoints, limits, licenses, caveats) are in the registry files and in the app under data sources.

## Waiting for a key

| Source | What it adds | To activate |
|---|---|---|
| Birds | JSON | EBIRD_API_KEY |
| AIS Stream | AIS position and static messages over websocket | AISSTREAM_API_KEY (free at aisstream.io) |
| AISHub data exchange | Latest vessel positions JSON | AISHUB_USERNAME (run and share an AIS receiver) |

## Integrated (25)

| Source | Provider | Class | State | Age | Response | License | Known limitations |
|---|---|---|---|---|---|---|---|
| Airparif air quality stations, hourly (via LCSQA) | Airparif stations, published by LCSQA /… | near-real-time | ok | 2 h | 489 ms (probe, 2026-12-… | Licence Ouverte 2.0, on the data.gouv.fr dataset page | Raw data, about 1.5 to 2.5 hours behind. The whole national file (about 7 MB by mid afternoon) is downloaded on every poll. The file has no… |
| [Live aircraft positions (adsb.fi, fallback adsb.lol)](https://github.com/adsbfi/opendata) | adsb.fi / adsb.lol | live | ok | 1 s | 87 ms | adsb.fi: personal, non-commercial use, must cite and link a… | PIA, LADD, military, government, police, medical and unowned rotorcraft are withheld. Private aircraft carry a salted id and no registratio… |
| Planned closures: boulevard périphérique, slip roads, tunnels, riverside roads | Ville de Paris (Paris Data) | scheduled | ok | 0 s | 168 ms (probe, 2026-12-… | ODbL, read in the dataset metadata | A plan, not an observation: a closure that is cancelled or runs late is not corrected. The dataset labels Paris clock times as UTC; they ar… |
| Roadworks and closed streets in Paris | Ville de Paris (Paris Data) | near-real-time | ok | 43 min | 108 ms (probe, 2026-12-… | Licence Ouverte (Etalab), read in the dataset metadata | Mostly long works, few sudden events. One site repeated on adjoining blocks is shown once. The file writes +01:00 all year, so summer times… |
| [Earthquakes](https://earthquake.usgs.gov/fdsnws/event/1/) | USGS | live | ok | 5 d | 0.29 s | US Government work, public domain | Small events can appear hours later, after review. |
| Electricity: French generation mix and Île-de-France demand (éCO2mix) | RTE, published on Open Data Réseaux Éne… | near-real-time | ok | 30 min | 479 ms (probe, 2026-12-… | Licence Ouverte v2.0 (Etalab), read in the dataset metadata | The mix is national: the Paris region generates almost none of its own power, so only its demand and import share are regional. Real-time v… |
| Belib' public charging points, live status | Ville de Paris (Paris Data) | near-real-time | ok | 5 min | 233 ms (probe, 2026-12-… | ODbL, read in the dataset metadata | One row per plug, grouped by street address. Planned points and rows without coordinates are dropped. The time shown is the last status cha… |
| Open-air markets, usual days and hours | Ville de Paris (Paris Data) | scheduled | ok | 0 s | 168 ms (probe, 2026-12-… | Open Database License (ODbL), read on the dataset record | The usual weekly timetable only: holiday changes and cancellations are not shown, and the dataset was last modified in April 2024 (research… |
| Public events in Île-de-France (OpenAgenda) | Région Île-de-France open data, from Op… | scheduled | ok | 30 h | 850 ms (probe, 2026-12-… | Licence Ouverte v2.0 (Etalab), read on the dataset record. … | Capped at 700 sessions within 7 days, known venues first, at most two sessions per listing. The kind of event is guessed from French keywor… |
| Que faire à Paris: events and activities | Ville de Paris (Paris Data) | scheduled | ok | 6 h | 589 ms (probe, 2026-12-… | Open Database License (ODbL), read on the dataset record. T… | Capped at 600 sessions within 7 days, at most two per listing. Every time in the data carries a fixed +02:00, winter included; the clock re… |
| [Wildlife seen in the last 48 h](https://api.inaturalist.org/v2/docs/) | iNaturalist | near-real-time | ok | 2 h | 0.69 to 1.2 s | per observation, mostly CC BY-NC | People excluded by taxon. Positions rounded to 100 m, obscured ones to 0.1 degree and kept obscured. No observer names; photos only when CC… |
| [Asteroid close approaches](https://ssd-api.jpl.nasa.gov/doc/cad.html) | NASA JPL CNEOS | scheduled | ok | 17 h | 0.36 to 0.64 s | US Government work, public domain | Sizes are a range inferred from brightness. |
| [Moon, planets, meteor showers, eclipses](https://www.imo.net/) | Computed (Meeus; JPL approximate elemen… | scheduled | ok | 0 s | – | own computation | Moon 0.02 degree, planets a few arcminutes; planet magnitudes rough. |
| [Satellites overhead and ISS/Tiangong/Hubble passes](https://celestrak.org/NORAD/documentation/gp-data-formats.php) | CelesTrak + local SGP4 | live | ok | 0 s | 0.46 to 3.8 s | free, credit CelesTrak (as commonly published by the provid… | Basis is estimated. Near-Earth orbits only. Elements refreshed every 6 h (limit 1 per 2 h). Reboosts shift passes by seconds to minutes unt… |
| [Paris Saint-Germain and Paris FC home matches](https://www.openligadb.de) | openfootball (Ligue 1) and OpenLigaDB (… | scheduled | ok | 1 s | 347 ms (probe, 2026-12-… | openfootball: CC0 1.0 Universal, read in LICENSE.md. OpenLi… | The Ligue 1 file stopped being updated on 2026-09-22 (research note), so kick-off times, postponements and scores after that are missing; i… |
| [Road events on the state motorways and trunk roads (Bison Futé, DATEX II)](https://www.bison-fute.gouv.fr/) | Bison Futé | near-real-time | ok | 44 min | 233 ms (probe, 2026-12-… | Licence Ouverte 2.0 (as listed in the transport.data.gouv.f… | The snapshot is rebuilt only once an hour, so an accident can appear up to an hour late and stay shown after it has cleared. The file keeps… |
| Métro, RER, Transilien and tram stations | Île-de-France Mobilités | static | ok | 0 s | – | Licence Mobilités (Île-de-France Mobilités, February 2021).… | As old as the last bake. A station appears only if a train of the baked timetable stops there. The step-free flag is the timetable's wheelc… |
| Métro, RER, Transilien and tram trains (timetable positions, not live) | Île-de-France Mobilités | scheduled | ok | 0 s | – | Licence Mobilités (Île-de-France Mobilités, February 2021).… | NOT LIVE. Every train is drawn where the published timetable says it should be, so delays, cancellations, strikes and works are not shown. … |
| [Vélib' Métropole docks (GBFS)](https://www.velib-metropole.fr/) | Vélib' Métropole | live | ok | 39 s | 236 ms | ODbL, as listed on transport.data.gouv.fr and in the Paris … | The feed's own per-station last_reported times lag behind the counts, so the file's time is used for every station. Not standard GBFS: the … |
| Curated venues and landmarks | Living Paris (positions from OpenStreet… | static | ok | 5 h | – | Coordinates © OpenStreetMap contributors (ODbL). Wikidata c… | A hand-made list, so it goes out of date silently. Capacities are the seating figures recorded in OpenStreetMap or Wikidata and were not ch… |
| [Open Waters AIS](https://openwaters.io/api/ais/) | Open Waters | live | ok | 1 s | 218 ms | Free personal use, beta, no SLA. Volunteer-receiver data CC… | Depends on volunteer receivers near the harbor; one station supplies most positions. Aids to navigation and base stations are dropped. Boat… |
| [Flood vigilance by river reach](https://www.vigicrues.gouv.fr/) | Vigicrues | near-real-time | ok | – | 351 ms (probe, 2026-12-… | etalab-2.0 (Licence Ouverte 2.0), read on the site | A 1.1 MB national file with no filter. Only the official colour is shown: nothing is derived from the measured level. An event appears only… |
| [Seine, Marne, Oise and Yerres: level and flow](https://hubeau.eaufrance.fr/page/conditions-generales) | Hub'Eau (Eaufrance); fallback Vigicrues | near-real-time | ok | 15 min | 299 ms (probe, 2026-12-… | Licence Ouverte (Etalab), read on the Hub'Eau general condi… | Raw, unvalidated readings. Hub'Eau failed completely (HTTP 500) for several minutes during research on 2026-12-23; the feed then falls back… |
| [Current weather at the city's centre](https://open-meteo.com/en/docs) | Open-Meteo | near-real-time | ok | 10 min | – | CC BY 4.0, non-commercial free tier | A weather model, not a station: readings are marked estimated. A city with its own weather service replaces this feed with one of the same … |
| [Météo-France weather vigilance by department](https://vigilance.meteofrance.fr/) | Météo-France | near-real-time | ok | – | 99 ms (probe, 2026-12-2… | Licence Ouverte 2.0, read on the data.gouv.fr dataset page;… | The bucket listing is not a documented API (the listed resource is an index file on data.gouv.fr). No advice text comes with this file; tit… |

## Baked into the city (11)

| Source | Provider | License | Result | Limitations |
|---|---|---|---|---|
| [Eiffel Tower: shape and night lighting (modelled, not data)](https://www.paris.fr/pages/sobriete-energetique-paris-vise-les-10-d-economie-cet-hiver-21981) | Living Paris, from published dimensions… | Facts only; no text or image copied. See provider… |  | Not a data feed. The ironwork is modelled from the tower's published dimensions, about one beam in twenty, and the Louvre pyramid… |
| IGN air photographs of Paris, 1949 to 2024 | IGN (Géoplateforme) | Licence Ouverte / Open Licence Etalab, read in th… | Baked list read today: past/maps.json holds 25 maps from 1550 to 2024; 9 are IGN air photographs (1949, 1965, 2000, 2003, 2008, 2… | The layer IGN names 1950-1965 was flown over Île-de-France in summer 1949, and 1965-1980 in 1965; they are labelled with those ye… |
| IGN BD TOPO bridge and viaduct heights | IGN (Institut national de l'information… | Licence Ouverte 2.0 (IGN), as stated in cities/pa… | Bake input on disk read today: decks.pkl, written 2026-12-23, holds 4,796 road sections and 1,272 rail sections above the ground. | Sections with no measured altitude (IGN marks them -1000) are skipped. Baked: a new bridge appears only after a new bake. |
| IGN BD TOPO buildings | IGN (Institut national de l'information… | Licence Ouverte 2.0, as stated in cities/paris/ba… | Bake inputs on disk read today: the eight department files downloaded on 2026-12-23 hold 1,601,881 distinct buildings inside the … | Heights, floors and materials are IGN's where it records them; what is not recorded is guessed from the year, the height and the … |
| IGN old maps: Cassini, état-major, 1906 and the 1950s | IGN (Géoplateforme), with the Archives … | Licence Ouverte Etalab, read in the catalogue rec… | Baked list read today: past/maps.json holds 4 IGN old maps: Cassini (1756), the état-major map (surveyed 1825 to 1866), 1906 and … | Low maximum zoom (14 or 15), so blurry close up. The 1906 map stops short of the south-west corner of the frame. |
| Named areas: the 80 quartiers of Paris and the communes around it | Ville de Paris (quartiers); IGN and INS… | Quartiers: ODbL. Communes: Licence Ouverte. Both … | File in the repository read today: cities/paris/areas.geojson holds 355 areas, 80 of them quartiers of Paris. | Made by hand with cities/paris/bake/areas.py and kept in the repository, so it changes only when someone runs that script. Outlin… |
| Old plans of Paris, 1550 to 1937 (Wikimaps Warper) | Wikimedia (Wikimaps Warper), scans from… | The scans are marked public domain on their Wikim… | Baked list read today: past/maps.json holds 12 plans from this service, 1550 to 1937. | Placed on the map by volunteers. The plans of 1550, 1657 and 1739 are drawn in perspective and sit tens to hundreds of metres fro… |
| OpenStreetMap (Geofabrik Île-de-France extract) | OpenStreetMap contributors / Geofabrik | ODbL, © OpenStreetMap contributors | Bake input on disk read today: region.osm.pbf, 341,881,164 bytes, downloaded 2026-12-23. | Baked: edits made after the download do not appear until the next bake. All rivers, canals and lakes on the page come from here, … |
| Overture Maps base: water | Overture Maps Foundation | See provider terms. This repository's Boston regi… | Bake input on disk read today: water.parquet, clipped 2026-12-23, holds 7,675 polygons (3,990 human-made, 1,504 water, 1,122 rese… | Downloaded and read by the bake, but nothing of it is drawn in Paris: the engine takes only ocean polygons from this file, and th… |
| Terrain Tiles (Terrarium) ground elevation | Mapzen / AWS Open Data | See provider terms. This repository's Boston regi… | Bake input on disk read today: the ground raster built 2026-12-23 is 4,200 by 3,900 cells of 10 m, from 18.5 m to 202.5 m above s… | The only elevation source in the Paris bake: the ground, and the height every building and bridge stands on, rest on it. Zoom 13 … |
| Île-de-France Mobilités GTFS timetable (all operators) | Île-de-France Mobilités | Licence Mobilités (Île-de-France Mobilités, Febru… | Baked file read today: trains.json.gz, built 2026-12-23, holds 58 lines (16 metro, 24 RER, Transilien and TER, 18 tram and light … | Planned times only: this is where the timetable trains come from (see the idfm-trains record). Each file covers about 30 days, so… |

## Verified, not integrated (50)

| Source | Provider | Tested | Why |
|---|---|---|---|
| Airparif daily air quality index by commune and arrondissement | Airparif | not tested | Not integrated, so the page shows concentrations but no official index. Layer names mislead: on the test day today's index sat in the layer named for… |
| Open-Meteo air quality, UV and pollen (CAMS model) | Open-Meteo | not tested | Not integrated: the 30 official stations are shown instead. Model output, not measurements. Pollen reads zero in winter. Research note, 2026-12-23: H… |
| OpenStreetMap artworks: statues, murals, street art | OpenStreetMap contributors | not tested | Not baked. Research note, 2026-12-23: HTTP 200, 4,228 works, 1,555 with both a name and an artist. |
| City lifts and escalators, remote monitoring | Ville de Paris (Paris Data) | not tested | Not integrated. Public buildings and street lifts, not metro stations. Research note, 2026-12-23: HTTP 200, 203 items, 22 out of order. |
| Drinking fountains | Ville de Paris (Paris Data) | not tested | Not integrated. Research note, 2026-12-23: HTTP 200, 1,323 fountains, 1,238 available, 113 of them Wallace fountains. |
| Public toilets | Ville de Paris (Paris Data) | not tested | Not integrated. No id and no per-row time, so freshness can only be judged from the dataset's processing date. Research note, 2026-12-23: HTTP 200, 6… |
| Cool places: parks and buildings | Ville de Paris (Paris Data) | not tested | Not used. Only meaningful in hot weather; opening hours are seasonal and often empty. Research note, 2026-12-23: HTTP 200, 984 green spaces and 535 b… |
| All worksites occupying public space | Ville de Paris (Paris Data) | not tested | Not integrated: 4,502 worksites is too many for the live page, and most are scaffolding on buildings. The owner field can describe a private person a… |
| Department road projects, Hauts-de-Seine | Département des Hauts-de-Seine | not tested | Not used. Eight months old with free-text dates, so not a live feed. Research note, 2026-12-23: HTTP 200, 122 projects. |
| Roadworks that disrupt traffic | Ville de Paris (Paris Data) | not tested | Not integrated: it overlaps the works feed already shown. Worksites stay listed after their end date, so it must be filtered by date. Research note, … |
| Street works, Grand Paris Seine Ouest | Grand Paris Seine Ouest | not tested | Not integrated: only 8 works, as points and not lines. Research note, 2026-12-23: HTTP 200, 8 works in all. |
| Bike counts, Hauts-de-Seine, daily | Département des Hauts-de-Seine | not tested | Not integrated. Raw, unvalidated counts for the day before, one department only. Research note, 2026-12-23: HTTP 200, newest day 2026-12-22. |
| Hourly counts by mode at camera sites | Ville de Paris (Paris Data) | not tested | Not integrated. Yesterday's counts, not live. Counts are per trajectory and must be summed per site; some sites report zero for every mode. Research … |
| Active cinemas in Île-de-France | Région Île-de-France open data | not tested | Not used. Screens and seats only, no showtimes. Research note, 2026-12-23: HTTP 200, 315 cinemas. |
| Commemorative plaques | Ville de Paris (Paris Data) | not tested | Not baked. Research note, 2026-12-23: HTTP 200, 2,619 plaques with their full text. |
| Filming locations in Paris | Ville de Paris (Paris Data) | not tested | Not baked. Covers 2016 to 2025, so it must never be shown as filming now. Rows name directors and producers. Research note, 2026-12-23: HTTP 200, 15,… |
| OpenStreetMap museums with opening hours | OpenStreetMap contributors | not tested | Not used. The opening_hours syntax is large; only simple rules could be read safely. Research note, 2026-12-23: HTTP 200, 266 museums, 185 with openi… |
| Paris autrement: walking tours with stops | Ville de Paris (Paris Data) | not tested | Not baked: the page has no tours. No narration, French text only, 2019 content, and three arrondissements only. Research note, 2026-12-23: HTTP 200, … |
| Buildings in project, footprints (Greater Paris) | Apur (Atelier parisien d'urbanisme) | not tested | Not baked. Only 585 of 8,470 future footprints have a height or a floor count, so most volumes would be estimates, and the completion year is always … |
| Permits creating housing or premises (Sitadel) | French ministry statistics service | not tested | Not used. No coordinates: every address would need geocoding. Applicant and company fields must not be kept. Research note, 2026-12-23: HTTP 200, 202… |
| Planning permissions, last six months | Ville de Paris (Paris Data) | not tested | Not integrated. The applicant field may name a person and must never be published. Some decision dates are in the future. Research note, 2026-12-23: … |
| National electric charging points, live status | transport.data.gouv.fr | not tested | Not integrated, so chargers outside the City of Paris are missing. The live file has no coordinates and must be joined to a 131 MB static file. Times… |
| Apur historical plans: Verniquet, Picquet, Vasserot and others | Apur (Atelier parisien d'urbanisme) | not tested | Not used: the tiles are in Lambert-93, not Web Mercator, so the engine's relay cannot serve them without a change, and the reprojected export takes a… |
| Flood prevention plan zones of Paris | Ville de Paris (Paris Data) | not tested | Not baked. Cut up block by block, so it would draw as a mesh unless dissolved. Research note, 2026-12-23: HTTP 200, 1,653 polygons. |
| Former underground quarry zones of Paris | Ville de Paris (Paris Data) | not tested | Not baked. Zones where old quarries exist, not the galleries themselves. Research note, 2026-12-23: HTTP 200, 23 polygons. |
| Highest known water, flood atlas of Île-de-France (2004) | DRIEAT Île-de-France | not tested | Not baked: the bake cannot read the shapefile without a new dependency. The metadata says 'highest known water', not 1910, so it must not be labelled… |
| OpenStreetMap: Petite Ceinture, the buried Bièvre and the covered Canal Saint-Martin | OpenStreetMap contributors | not tested | Not baked. Research note, 2026-12-23: HTTP 200: 267 ways of the disused ring railway (45.9 km), two ways for the buried Bièvre, four for the covered … |
| Pedestrian areas and Paris Respire car-free sectors | Ville de Paris (Paris Data) | not tested | Not baked. The day codes of the car-free sectors are not explained in the dataset, so their meaning must be confirmed before anything is animated; ho… |
| The seven successive walls of Paris | ALPAGE, served by Apur | not tested | Not baked: the Paris bake has no overlay step yet. Research note, 2026-12-23: HTTP 200 for all 7 layers. |
| Zones of flooded cellars in a 1910-type flood | Ville de Paris (Paris Data) | not tested | Not baked. It is the hypothesis of a flood like January 1910 (cellars), not a survey of the streets that were under water. Research note, 2026-12-23:… |
| IODA internet outage signals, Paris | Georgia Tech (IODA) | not tested | Not integrated: not ported from Boston. No region code covers all of Île-de-France. Research note, 2026-12-23: HTTP 200, no outage event in 7 days. |
| Paris Wi-Fi sites | Ville de Paris (Paris Data) | not tested | Not used. A list of sites, not a live status. Research note, 2026-12-23: HTTP 200, 317 sites, 296 operational. |
| PeeringDB, RIPEstat, WSPR and OpenStreetMap changesets for Paris | PeeringDB; RIPE NCC; wspr.live; OpenStr… | not tested | Not integrated: the Boston feeds for these are not part of the engine and have not been ported. Research note, 2026-12-23: all four answered HTTP 200… |
| RIPE Atlas probes in the Paris frame | RIPE NCC | not tested | Not integrated: the Boston feed for it is not part of the engine and has not been ported. Research note, 2026-12-23: HTTP 200, 306 probes online on 9… |
| National Assembly meeting agenda | Assemblée nationale | not tested | Not integrated. A 9.3 MB zip of 8,852 files. The files name participants, who must not be published. The number 17 in the address is the current legi… |
| Remarkable trees of Paris | Ville de Paris (Paris Data) | not tested | Not baked. Photos carry their own copyright, and one planting date field holds a dummy year. Research note, 2026-12-23: HTTP 200, 183 trees. |
| Local headlines: Enlarge your Paris, Defense-92, 20 Minutes Paris, France 3 Paris Île-de-France | Four publishers | not tested | Not integrated, so the page has no news. The feeds answer, but silence is not permission: the publishers should be asked before any headline is shown… |
| Underground car parks: location and capacity | Ville de Paris (Paris Data) | not tested | Not used. Capacity and prices, not occupancy. Research note, 2026-12-23: HTTP 200, 125 car parks. |
| French Wikipedia season pages (Racing 92, Top 14) | Wikipedia (Wikimedia) | not tested | Not used, so the page shows no rugby. Fragile to parse and sometimes wrong: one derby was dated a day earlier than on the club's ticket page. No open… |
| Hourly road traffic counts, permanent sensors | Ville de Paris (Paris Data) | not tested | Not live: counts end at the previous midnight, so they could only be shown as 'the same hour yesterday' or a typical day, and labelled so. About a th… |
| Closed and never-opened metro stations | Wikidata; OpenStreetMap contributors | not tested | Not used. Seven points to be listed by hand. 'Never opened' for two of them comes from general knowledge, not from a field in the data. |
| Network headline messages | Île-de-France Mobilités | not tested | Not integrated, so the page carries no service alert at all. Only the one or few network-wide headlines, in French, with no line or place. Research n… |
| Rail network traces of Île-de-France | Île-de-France Mobilités | not tested | Not used: the GTFS shapes fit well. Sections are unordered and carry no underground flag. It includes metro line 18, which is absent from the GTFS ro… |
| Rail, tram and bus lines being built or planned | Région Île-de-France open data | not tested | Not baked. Opening dates are planning estimates. Research note, 2026-12-23: HTTP 200, 50 lines and 301 stations. |
| SNCF real-time trip updates (TGV, Intercités, TER) | SNCF, through transport.data.gouv.fr | not tested | Not integrated. Delays and cancellations only, no positions, so it cannot put trains on the map. Research note, 2026-12-23: HTTP 200, 2,102 trip upda… |
| SNCF station lifts and escalators, working or not | SNCF Gares & Connexions | not tested | Not integrated, so the page shows no lift outages. SNCF stations only, no metro lifts. No outage start time or reason. Research note, 2026-12-23: HTT… |
| Stations of the Île-de-France rail network, by line | Île-de-France Mobilités | not tested | Not used: the station list is taken from the baked timetable instead. One point per station per line. Research note, 2026-12-23: HTTP 200, 1,287 poin… |
| Titus town buses, Rosny-sous-Bois (live positions) | Zenbus, for the Titus network | not tested | Not integrated. The only keyless live public transport vehicles found inside the frame: two lines and three buses when checked. It would need only an… |
| METAR and TAF for the Paris airports | aviationweather.gov | not tested | Not integrated: the engine's Open-Meteo feed supplies the weather, a model and not a station. No rain amount, and no station inside Paris itself. Res… |
| Paris-Montsouris daily record, normals and records | Météo-France | not tested | Not integrated. Two days behind. Would allow 'today against the normal' lines. Research note, 2026-12-23: HTTP 200, newest Montsouris day 2026-12-21. |

## Restricted (14)

| Source | Provider | Tested | Why |
|---|---|---|---|
| [Public webcams of Paris (SkylineWebcams, Meteo-Paris)](https://www.skylinewebcams.com/en/terms-of-use.html) | SkylineWebcams; Meteo-Paris | not tested | No Paris webcam with an open licence was found, so the page has no cameras. No image was fetched. |
| Windy webcams API | Windy | not tested | Needs an API key that this site does not have. Image links expire after 10 minutes on the free tier (the pricing page says 15). Which Paris cameras i… |
| Accor Arena and Plenitude Arena websites | Accor Arena; Plenitude Arena | not tested | Not needed: the same shows come from the Île-de-France agenda under an open licence. |
| mapwarper.net plans of Paris | mapwarper.net | not tested | Not relayed. About 20 test tiles were fetched during research before robots.txt was read; none since. |
| Le Monde, Le Parisien, actu.fr RSS | Le Monde; Le Parisien; actu.fr | not tested | The feeds answer, but their terms forbid this use. |
| Bruitparif noise network | Bruitparif | not tested | Usable only with an agreement. No data endpoint was called, because the terms forbid it. |
| football-data.org: Ligue 1 and Champions League | football-data.org | not tested | Would replace the stale Ligue 1 file with maintained kick-off times. Needs an API key that this site does not have. Research note, 2026-12-23: HTTP 4… |
| TheSportsDB free API | TheSportsDB | not tested | Not for a public site on the free tier, and its next-event list is cut to one row. |
| Sytadin live motorway traffic | DiR Île-de-France | not tested | Turning it into coloured roads would be a derived work, which the notice forbids. At most a plain link. |
| TomTom live traffic flow and incidents | TomTom | not tested | Needs an API key that this site does not have, and no Paris feed is written; the only route found to live road speeds in Paris. Research note, 2026-1… |
| bus-tracker.fr (third-party live map) | bus-tracker.fr | not tested | The private backend of someone else's website, undocumented and without a licence. No vehicle endpoint was called. |
| Lift status for all Île-de-France stations, metro included | Île-de-France Mobilités | not tested | Needs an account: the records call answered HTTP 403 while the metadata was public, and no attempt was made to get around it. |
| PRIM real-time APIs: next departures, screen messages, disruptions | Île-de-France Mobilités | not tested | This is the key the trains are missing: without it every train on the page is a timetable position. Research note, 2026-12-23: all five routes tried … |
| Paris sewer network lines | Apur map server | not tested | Reachable is not the same as published: no licence, and it is a utility network. Only the service description was read; the features were deliberatel… |

## Unavailable (8)

| Source | Provider | Tested | Why |
|---|---|---|---|
| Catacombs of Paris: gallery plan | OpenStreetMap contributors | not tested | No openly licensed plan of the galleries was found: OpenStreetMap holds only the museum's entrance and exit as points, and the city, regional and nat… |
| ALPAGE historical GIS package: 1910 flood, 1740 flood, old sewers, gates and towers | ALPAGE (Huma-Num) | not tested | HTTP 503 on every page on 2026-12-23: the host is closed from 22 December to 4 January. It would give the only open outline of the real 1910 flood fo… |
| Car parks: live free spaces | Indigo; Saemes | not tested | The Indigo file gives an occupancy of 0 for every car park: a placeholder, not a count, and it must never be shown as 'empty'. No open feed of free s… |
| Speeds and flows on the national road network | Bison Futé | not tested | The feed is live but holds no station inside the frame: the Île-de-France road directorate is not among its ten publishers. No open live road speed w… |
| CDG Express live vehicle positions | CDG Express, through transport.data.gou… | not tested | A valid feed holding 0 vehicles on 2026-12-23; its trip updates and alerts were empty too. Worth testing again later. |
| Seine bathing water quality | data.gouv.fr (list of sites) | not tested | No live or daily machine-readable result was found: the dataset only links to a web catalogue, and the health ministry's bathing site is HTML. Checke… |
| VNF notices to skippers, locks and closures | Voies navigables de France | not tested | A web application with no documented data service; its internal service was not reverse engineered. River closures can only be hinted at through the … |
| Weather vigilance mirror on public.opendatasoft.com | Opendatasoft | not tested | Answers normally with stale data, so a feed built on it would silently show an old green map. Research note, 2026-12-23: HTTP 200, newest bulletin 20… |

## Rejected (16)

| Source | Provider | Tested | Why |
|---|---|---|---|
| Citizen reports (Dans ma rue) | Ville de Paris (Paris Data) | not tested | Cannot act as a live report feed: on 2026-12-23 the newest report was from 2026-09-17. Rows carry exact street addresses. |
| sensor.community citizen dust sensors | sensor.community | not tested | Uncalibrated and noisy (one unit reported -146 °C), and the sensors sit at people's homes. The 30 official stations are better. Research note, 2026-1… |
| Bike counters, hourly | Ville de Paris (Paris Data) | not tested | Processed every morning but its newest count on 2026-12-23 was from 2026-12-13, and the page itself warns of malfunctions since 2023. The counts by m… |
| Wikivoyage: a walk around Paris | Wikivoyage (Wikimedia) | not tested | Stop text is walking directions only, and at least one stop has its latitude and longitude swapped. No audio. |
| DATAtourisme, Île-de-France file | DATAtourisme, on data.gouv.fr | not tested | The active events sampled were all weekly markets marked 'all year' with no day or hour. |
| Quarries in Île-de-France (2022) | Région Île-de-France open data | not tested | Modern open pits (sand, gypsum), none of them in Paris; not the old underground quarries. |
| Conseil de Paris: agenda of sittings | Ville de Paris | not tested | HTML text for 4 to 10 sittings a year, published shortly before each. No 2027 calendar was found, and the open dataset of agendas stopped in May 2018. |
| Recorded crime by commune and fire service activity by department | data.gouv.fr | not tested | Yearly totals only; no daily or weekly data was found for Paris. Yearly totals are not a sign of a living city, and crime rates by arrondissement inv… |
| Stade de France programme page | Stade de France | not tested | An HTML page with no feed and no kick-off times; not to be polled. Concerts there already come from the Île-de-France agenda. |
| DiaLog traffic regulations (DATEX II) | DiaLog (beta.gouv.fr) | not tested | 85 MB of XML for ten useful rows: of 296 orders touching the frame only 10 were dated and active, 7 of them in one town. Descriptions can name compan… |
| Dockless e-bikes: Lime, Dott, Voi (GBFS) | Lime; Dott; Voi | not tested | About 17,700 bikes across the three operators: far too many points for the page, and the licences are unclear for two of the three. |
| Public transport line traces (from the GTFS), GeoJSON | Île-de-France Mobilités | not tested | Every direction and branch of a line is overlaid, with no direction or shape id, so it cannot place timetable trains. Not needed once the GTFS is bak… |
| SNCF real-time service alerts | SNCF, through transport.data.gouv.fr | not tested | Notes about single long-distance trains, not city alerts: 1 of 434 named a stop inside the frame. |
| Vélib' availability on Paris Data | Ville de Paris (Paris Data) | not tested | Can lag the GBFS source: one station was more than five hours old while the GBFS feed had newer counts. A fallback at most. |
| MeteoAlarm warnings feed for France | MeteoAlarm | not tested | A backup only: the Météo-France file is the source. It carries all-clear updates and expired items that would have to be filtered. Research note, 202… |
| SYNOP weather observation archive | Météo-France | not tested | 33 MB a file, over the engine's 30 MB default, and up to a day old. The Opendatasoft mirror of it stops at 2026-11-03. |
