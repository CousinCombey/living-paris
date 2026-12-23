import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { defineAdapter, localDate, localTime } from '../../../../server/src/core/adapter.ts';
import { tilesDir } from '../../../../server/src/core/load.ts';
import { inBounds, type Entity } from '../../../../shared/model.ts';
import { toLat, toLon } from '../../../../shared/geo.ts';
import { busesAt, SPEED, type BusLine } from './_buses.ts';

let lines: BusLine[] | undefined;
/** Buses on SOTRAL's real lines at made-up moments: there is no live feed and no published timetable, so every one is marked simulated. */
export default defineAdapter({
  id: 'sotral-buses',
  intervalMs: 10e3,
  async poll(ctx) {
    lines ??= JSON.parse(readFileSync(join(tilesDir(), 'lines.json'), 'utf8')) as BusLine[];
    const now = Date.now(), out: Entity[] = [];
    for (const b of busesAt(lines, (now - localTime(localDate(now) + ' 00:00')!) / 1000)) {
      const lat = toLat(b.z), lon = toLon(b.x); if (!inBounds(lat, lon)) continue;
      out.push({ id: 'sotral-buses:' + b.id, kind: 'bus', source: 'sotral-buses', label: 'SOTRAL ' + b.line.ref, lat, lon, heading: Math.round(b.heading), speed: Math.round(SPEED * 10) / 10, t: now, basis: 'simulated', expires: now + 60e3,
        props: { route: b.line.ref, to: b.line.to, color: b.line.color, dir: b.line.dir } });
    }
    ctx.setEntities(out);
  },
});
