import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineAdapter } from '../../../../server/src/core/adapter.ts';
import { tilesDir } from '../../../../server/src/core/load.ts';
import { inBounds, type Entity } from '../../../../shared/model.ts';
import { toLat, toLon } from '../../../../shared/geo.ts';
import { timetable, trainsAt } from '../../../paris/adapters/transit/_timetable.ts';
import { delays, seen } from './_delays.ts';

export const MONITOR = 'https://www.wienerlinien.at/ogd_realtime/monitor?';
let late = new Map<string, number>(), at = 0, asked = 0, watch: string[] | undefined;
const placed = (own: boolean) => {
  const now = Date.now(), out: Entity[] = [], src = own ? 'wl-trains' : 'oebb-trains';
  for (const v of trainsAt(timetable(), now, own && now - at < 4 * 60e3 ? late : undefined)) {
    const lat = toLat(v.z), lon = toLon(v.x), [route, kind, name, color, cars] = v.route; if ((kind !== 'commuter') !== own || !inBounds(lat, lon)) continue;
    out.push({ id: src + ':' + v.id, kind, source: src, label: name, lat, lon, heading: Math.round(v.heading), speed: Math.round(v.speed * 10) / 10, t: now, basis: v.late === undefined ? 'scheduled' : 'estimated', expires: now + 60e3,
      props: { route, color, to: v.to, stop: v.next, status: v.stopped ? 'STOPPED_AT' : 'IN_TRANSIT_TO', cars, dir: v.dir, delay: v.late === undefined ? undefined : Math.round(v.late) } });
  }
  return out;
};

export default defineAdapter([
  {
    /** U-Bahn, trams and the Badner Bahn: the published timetable, each trip moved by the delay Wiener Linien reports for its next departure. */
    id: 'wl-trains',
    intervalMs: 10e3,
    async poll(ctx) {
      if (Date.now() - asked > 60e3) {
        asked = Date.now(); watch ??= JSON.parse(readFileSync(join(tilesDir(), 'platforms.json'), 'utf8')).watch as string[];
        try { const d = await ctx.json(MONITOR + watch.map((s) => 'stopId=' + s).join('&')); late = delays(timetable(), seen(d), Date.now()); at = Date.now(); } catch (e) { ctx.log(`no delays this time: ${(e as Error).message}`); }
      }
      ctx.setEntities(placed(true));
    },
  },
  { /** S-Bahn, regional and long-distance trains, by the timetable alone. */ id: 'oebb-trains', intervalMs: 10e3, async poll(ctx) { ctx.setEntities(placed(false)); } },
  {
    id: 'vienna-stations',
    intervalMs: 3600e3,
    async poll(ctx) {
      const tt = timetable(), now = Date.now(), out: Entity[] = [];
      for (const [id, name, x, z, rs] of tt.stations) {
        const lat = toLat(z), lon = toLon(x); if (!rs.length || !inBounds(lat, lon)) continue; const ls = rs.map((r) => tt.routes[r]);
        out.push({ id: 'vienna-stations:' + id, kind: 'station', source: 'vienna-stations', label: name, lat, lon, t: now, basis: 'observed', props: { stopId: id, lines: ls.map((l) => l[0]), names: ls.map((l) => l[2]), colors: ls.map((l) => l[3]), color: ls[0]?.[3], modes: [...new Set(ls.map((l) => l[1]))] } });
      }
      ctx.setEntities(out);
    },
  },
]);
