import { defineAdapter, plain, ts } from '../../../../server/src/core/adapter.ts';
import type { CityEvent } from '../../../../shared/model.ts';

/** Disruptions of U-Bahn, tram and bus lines, in Wiener Linien's own German. Lift faults and notes about single bus stops are left out. */
export function disruptions(d: any, now = Date.now()): CityEvent[] {
  return (d?.data?.trafficInfos ?? []).filter((x: any) => x.refTrafficInfoCategoryId === 2 && x.status !== 'inactive').flatMap((x: any): CityEvent[] => {
    const start = ts(x.time?.start), end = ts(x.time?.end), kinds = Object.values(x.attributes?.relatedLineTypes ?? {}) as string[], metro = kinds.includes('ptMetro'), rail = metro || kinds.some((k) => k.startsWith('ptTram'));
    if (end && end < now) return [];
    return [{ id: 'wl-disruptions:' + x.name, kind: 'transit-alert', source: 'wl-disruptions', title: plain(x.title, 140), detail: plain(x.description, 400) || undefined, t: ts(x.time?.lastUpdate) ?? start ?? now, start, end, severity: metro ? 2 : rail ? 1 : 0, basis: 'observed', expires: now + 10 * 60e3, url: 'https://www.wienerlinien.at/betriebsinfo', props: { routes: x.relatedLines ?? [], cause: x.alertCause } }];
  });
}
export default defineAdapter({ id: 'wl-disruptions', intervalMs: 90e3, async poll(ctx) { ctx.setEvents(disruptions(await ctx.json('https://www.wienerlinien.at/ogd_realtime/trafficInfoList?name=stoerunglang'))); } });
