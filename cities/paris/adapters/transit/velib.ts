import { defineAdapter, ts } from '../../../../server/src/core/adapter.ts';
import { inBounds, type Entity } from '../../../../shared/model.ts';

const BASE = 'https://velib-metropole-opendata.smovengo.cloud/opendata/Velib_Metropole';
type Info = [id: number, name: string, lat: number, lon: number, capacity: number];
let info: Info[] | undefined, infoAt = 0;

/** Vélib' docks (GBFS). The feed regenerates about once a minute; its own last_reported times lag behind the counts, so the file's time is used. */
export default defineAdapter({
  id: 'velib',
  intervalMs: 60e3,
  async poll(ctx) {
    if (!info || Date.now() - infoAt > 6 * 3600e3) {
      const d = await ctx.json(`${BASE}/station_information.json`);
      info = d.data.stations.map((s: any): Info => [s.station_id, s.name, s.lat, s.lon, s.capacity]); infoAt = Date.now();
    }
    const s = await ctx.json(`${BASE}/station_status.json`), t = ts(s.lastUpdatedOther ?? s.last_updated), by = new Map<number, any>(s.data.stations.map((x: any) => [x.station_id, x])), out: Entity[] = [];
    if (!t) throw new Error('no time in the Vélib feed');
    for (const [id, name, lat, lon, capacity] of info!) {
      const x = by.get(id); if (!x?.is_installed || !lat || !inBounds(lat, lon)) continue;
      const ebikes = x.num_bikes_available_types?.find((b: any) => 'ebike' in b)?.ebike ?? 0;
      out.push({
        id: 'velib:' + id, kind: 'bikeshare', source: 'velib', label: name, lat, lon, t, basis: 'observed', expires: Date.now() + 15 * 60e3,
        props: { bikes: x.num_bikes_available, ebikes, docks: x.num_docks_available, capacity, status: !x.is_renting && !x.is_returning ? 'Out of service' : !x.is_renting ? 'Returns only' : !x.is_returning ? 'Rentals only' : undefined, url: 'https://www.velib-metropole.fr/' },
      });
    }
    if (!out.length) throw new Error('no Vélib stations in the feed');
    ctx.setEntities(out);
  },
});
