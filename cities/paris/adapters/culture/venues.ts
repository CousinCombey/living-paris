import { defineAdapter } from '../../../../server/src/core/adapter.ts';
import { VENUES } from './_venues.ts';

const CHECKED = Date.parse('2026-12-23T12:00:00Z');
export default defineAdapter({
  id: 'venues',
  intervalMs: 24 * 3600e3,
  async poll(ctx) {
    // stations have their own marks
    ctx.setEntities(VENUES.filter((v) => v.kind !== 'station').map((v) => ({ id: 'venues:' + v.key, kind: 'venue' as const, source: 'venues', label: v.name, lat: v.lat, lon: v.lon, t: CHECKED, basis: 'observed' as const, props: { venue: v.key, kind: v.kind, capacity: v.capacity || undefined } })));
  },
});
