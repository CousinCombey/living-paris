import { defineAdapter } from '../../../../server/src/core/adapter.ts';
import { inBounds, type Entity } from '../../../../shared/model.ts';
import { toLat, toLon } from '../../../../shared/geo.ts';
import { timetable, trainsAt } from './_timetable.ts';

export default defineAdapter([
  {
    /** Every metro, RER, Transilien and tram, where the published timetable puts it now. Live positions are not published. */
    id: 'idfm-trains',
    intervalMs: 10e3,
    async poll(ctx) {
      const tt = timetable(), now = Date.now(), out: Entity[] = [];
      for (const v of trainsAt(tt, now)) {
        const lat = toLat(v.z), lon = toLon(v.x); if (!inBounds(lat, lon)) continue;
        const [route, kind, name, color, cars] = v.route;
        out.push({ id: 'idfm-trains:' + v.id, kind, source: 'idfm-trains', label: name, lat, lon, heading: Math.round(v.heading), speed: Math.round(v.speed * 10) / 10, t: now, basis: 'scheduled', expires: now + 60e3,
          props: { route, color, to: v.to, stop: v.next, status: v.stopped ? 'STOPPED_AT' : 'IN_TRANSIT_TO', cars, dir: v.dir } });
      }
      ctx.setEntities(out);
    },
  },
  {
    id: 'idfm-stations',
    intervalMs: 3600e3,
    async poll(ctx) {
      const tt = timetable(), now = Date.now(), out: Entity[] = [];
      for (const [id, name, x, z, rs, wheelchair] of tt.stations) {
        const lat = toLat(z), lon = toLon(x); if (!inBounds(lat, lon)) continue;
        const ls = rs.map((r) => tt.routes[r]);
        out.push({ id: 'idfm-stations:' + id, kind: 'station', source: 'idfm-stations', label: name, lat, lon, t: now, basis: 'observed',
          props: { stopId: id, lines: ls.map((l) => l[0]), names: ls.map((l) => l[2]), colors: ls.map((l) => l[3]), color: ls[0]?.[3], modes: [...new Set(ls.map((l) => l[1]))], accessible: wheelchair ? wheelchair === 1 : undefined } });
      }
      ctx.setEntities(out);
    },
  },
]);
