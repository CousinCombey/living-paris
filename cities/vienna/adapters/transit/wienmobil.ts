import { defineAdapter } from '../../../../server/src/core/adapter.ts';
import { inBounds, type Entity } from '../../../../shared/model.ts';

const BASE = 'https://gbfs.nextbike.net/maps/gbfs/v2/nextbike_wr/de/';
let info: any[] | undefined, at = 0;
/** WienMobil Rad stations, run by nextbike (GBFS 2). */
export default defineAdapter({
  id: 'wienmobil-bikes',
  intervalMs: 60e3,
  async poll(ctx) {
    if (!info || Date.now() - at > 6 * 3600e3) { info = (await ctx.json(BASE + 'station_information.json')).data.stations; at = Date.now(); }
    const s = await ctx.json(BASE + 'station_status.json'), by = new Map<string, any>(s.data.stations.map((x: any) => [x.station_id, x])), out: Entity[] = [];
    for (const i of info!) {
      const x = by.get(i.station_id); if (!x?.is_installed || i.is_virtual_station || !inBounds(i.lat, i.lon)) continue;
      out.push({ id: 'wienmobil-bikes:' + i.station_id, kind: 'bikeshare', source: 'wienmobil-bikes', label: i.name, lat: i.lat, lon: i.lon, t: (x.last_reported ?? s.last_updated) * 1000, basis: 'observed', expires: Date.now() + 15 * 60e3,
        props: { bikes: x.num_bikes_available, docks: x.num_docks_available, capacity: i.capacity, status: !x.is_renting && !x.is_returning ? 'Out of service' : !x.is_renting ? 'Returns only' : !x.is_returning ? 'Rentals only' : undefined, url: 'https://www.wienerlinien.at/wienmobil/rad' } });
    }
    if (!out.length) throw new Error('no bike stations in the feed');
    ctx.setEntities(out);
  },
});
