# Living Paris

**A miniature Paris that runs on the real city's data, from Versailles to Roissy.** Planes and boats move where they really are.
The Seine follows its gauges. Dusk falls when the sun sets over the city, and the monuments light up.

**Not online yet.** For now you can [run it](#run-it) on your own computer.

By [John Kouto](https://github.com/CousinCombey). Built on [Living Boston](https://github.com/RealMithrandir/living-boston) by [Philip Anderson](https://pja.fyi).
Part of [Living World](https://world.pja.fyi), a globe of places other people have built.

![The Eiffel Tower, the Champ de Mars and the Seine in late afternoon light](docs/media/skyline.jpg)

Living Boston asked what a city would look like if its open data were not a dashboard but a place. This is the same question asked of Paris:
its buildings, its river, its trains, its Vélib' docks and its evenings out, in one scene you can look at for an hour. It is an independent
experiment built with AI-assisted development.

| | |
|---|---|
| ![The Eiffel Tower lit after dark](docs/media/night.jpg) | ![Boats on the Seine](docs/media/seine.jpg) |
| ![Métro and RER lines under the streets around Châtelet](docs/media/underground.jpg) | ![Snow preview over Notre-Dame](docs/media/snow.jpg) |
| ![The time panel, with Turgot's plan of 1739 under today's buildings](docs/media/past.jpg) | ![A Métro line 4 train and its card, on the Île de la Cité](docs/media/train.jpg) |
| ![The Louvre and the Tuileries in the evening, with what is on now](docs/media/evening.jpg) | ![The city inside a snow globe, at the end of the Christmas film](docs/media/globe.jpg) |

The pictures come straight from the page. Most of them use its light, season and weather previews.

## What it does

- **A real city.** 1.3 million buildings from IGN's official survey, 109,000 of them in Paris itself, each at its surveyed height. The
  monuments are built from 2,200 separate parts. Bridges stand at their real heights, and 1.2 million trees fill the parks, woods and avenues.
- **Real motion.** Live planes around Roissy, Orly and Le Bourget, and live boats on the Seine. Follow any of them.
- **The métro, the RER and the trams.** 57 lines and 992 stations, with trains that run to the published timetable. Go underground and watch
  them pass under the streets.
- **Real conditions.** Sun, moon, cloud, rain, snow, visibility and wind shape the scene, with Météo-France's warnings and the level and flow of
  the Seine and the Marne. At night the river reflects the lit monuments.
- **What is on.** Tonight's concerts, plays, films and exhibitions, open-air markets and home matches, each at its address.
- **A record for every building.** Click one: its address, when it was built, what it is, its floors and homes, its walls and roof, and for a
  protected monument its architect and the year it was listed. Many of them also open with what Wikipedia says and a picture.
- **The city in a year.** One slider from 1800 to today. Buildings appear in the year they were built, on the map of the time. Press play to watch
  Paris fill in.
- **Ride along.** Pick a train, a boat or a plane and travel behind it. The ground opens when a train goes into a tunnel.
- **The ground in the past.** Lay an old map or an air photograph under today's buildings: 25 of them, from a plan of 1550 to 2024, with Notre-Dame
  before the fire and under repair.
- **Christmas.** Press `X`. The camera dives into a snow globe, flies over Paris as snow falls and the trees light up, meets a sleigh on the way, and leaves the city in another.
- **Breadth.** 25 feeds that need no key: Vélib' docks, Belib' charging points, roadworks and closures, traffic events, air quality, the power grid,
  flood warnings, wildlife, satellite passes and earthquakes among them.
- **Also:** 48 hours of playback, search, neighbourhoods, saved and shareable views, weather and time previews, ambient mode, source health.

Every item shows its source, its age, and whether it is *observed, estimated, scheduled, historical* or *simulated*.

## Run it

Needs Node 22.12 or newer on the 22 line, and [uv](https://docs.astral.sh/uv/) to build the map.

```sh
git clone https://github.com/CousinCombey/living-paris && cd living-paris
npm install
echo CITY=paris > .env
npm run bake             # downloads the open data and builds the city
npm run build
npm start                # http://localhost:8787
```

No keys are needed. `npm run dev` gives hot reload on port 5173.

**The bake** fetches OpenStreetMap, IGN's BD TOPO, Overture, terrain and the train timetable. It needs about 6 GB of disk and 6 GB of memory.
The timetable covers about a month: `ONLY=trains npm run bake` renews it by itself.

**Deploy it** on a small server with Docker and Cloudflare: [docs/DEPLOY.md](docs/DEPLOY.md).

## How it works

```
 public sources ──► adapters ──► store ──► one shared stream ──► browser
                       │           ├──► rules ──► observations
                       │           └──► SQLite history
 OSM · IGN BD TOPO · timetable ──► bake ──► 270 MB of tiles ──► browser
```

Three.js with hand-written shaders, one Node process, SQLite, server-sent events. No map library, no UI framework, no external
services. Each source is one small file; adding one needs no core changes. Everything about Paris is in `cities/paris/`. Details:
[ARCHITECTURE.md](ARCHITECTURE.md), [writing an adapter](docs/ADAPTERS.md).

### What is different from Living Boston

The engine is Living Boston's. This fork changes how it looks and adds a few things any city can use: new water, roofs, boats and street
cars, its own interface and map marks, bridge decks from surveyed heights, trains that run from a timetable, and the Christmas film.

## Data

Of 127 sources looked at, 36 are in use. All of them are recorded, including the ones that did not work out, with their terms:
[DATA_SOURCES.md](cities/paris/DATA_SOURCES.md). The main ones:

- **The city:** IGN BD TOPO (Licence Ouverte 2.0), © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright) (ODbL), Overture Maps
  (ODbL), Mapzen Terrain Tiles, and Ville de Paris for the 80 quartiers.
- **Moving things:** Île-de-France Mobilités for trains and stations, [adsb.fi](https://adsb.fi/) and [adsb.lol](https://adsb.lol/) for planes,
  Open Waters AIS for boats, Vélib' Métropole for bikes.
- **Conditions:** Open-Meteo, Météo-France, Hub'Eau and Vigicrues, Airparif, RTE, Bison Futé.
- **Building records:** IGN and the land registry's dates, the Base Adresse Nationale, the Ministry of Culture's Mérimée base, Wikidata and Wikipedia.
- **Life:** Ville de Paris open data, OpenAgenda, OpenLigaDB, iNaturalist.
- **Old maps:** IGN, the Bibliothèque nationale de France, and scans on Wikimedia Commons.

Privacy by design: no military, police, medical or privacy-flagged aircraft.

## Using it

Drag to pan, right-drag to turn and tilt, scroll to zoom. On touch, pinch and twist. Click anything; double-click a vehicle to ride along.
`/` search · `L` layers · `P` places · `T` time and playback · `U` underground · `M` ambient · `X` Christmas · `N` north up · `H` hide interface · `?` about

## Known limits

- An alpha. Tested in Chrome on a Mac. Safari, Firefox and phones have had little real testing.
- Trains follow the timetable, not their live positions, so delays and strikes do not show.
- There are no buses.
- Street cars, lit windows and some lamps are simulated. Colours, windows and roof details are stylised.
- Boats are heard by volunteer receivers on shore, so a boat can drop out for a while. Flight routes come from community schedules and can be wrong.
- Old plans drawn in perspective, such as Turgot's, only roughly line up with today's streets.
- Two buildings in three have a recorded year. The others always show, whatever year you choose, and years before 1950 are often the land
  registry's round guess, shown as "c. 1900". Hardly any building after 2016 has a year yet.
- No owner is shown, because France does not publish them. There are no guided tours yet.

## Other cities

People are building this for other places. They are on a globe at [Living World](https://world.pja.fyi). To start your own, fork
[Living Boston](https://github.com/RealMithrandir/living-boston) and follow [Start a city](docs/NEW_CITY.md).

## Development

`npm test` · `npm run typecheck` · `npm run probe -- '^velib' 20` runs adapters against the real feeds · `npm run registry` rewrites the
source report from a running server · `tools/dev/` has screenshot and film tools (Chromium via `npx playwright install chromium`).

Code is [MIT](LICENSE). Data keeps its own licenses. Icons are [Solar Icons](https://www.figma.com/community/file/1166831539721848736) by 480 Design,
[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Not affiliated with or endorsed by any transit agency, public body or data provider.
Not for navigation, safety or travel decisions.
