import { defineAdapter } from '../../../../server/src/core/adapter.ts';
import { CITY } from '../../../../shared/city.ts';
import type { CityEvent } from '../../../../shared/model.ts';

const WHAT = ['', 'Wind', 'Rain', 'Snow', 'Black ice', 'Thunderstorms', 'Heat', 'Cold'], LEVEL = ['', 'yellow', 'orange', 'red'];
/** GeoSphere Austria's warnings in force or ahead for the city's centre. */
export function warnings(d: any, now = Date.now()): CityEvent[] {
  return (d?.properties?.warnings ?? []).flatMap((w: any): CityEvent[] => {
    const p = w.properties ?? w, raw = p.rawinfo ?? {}, n = +(p.warnstufeid ?? raw.wlevel), what = +(p.warntypid ?? raw.wtype), start = +raw.start * 1000, end = +raw.end * 1000; if (!(n >= 1 && n <= 3) || !(end > now)) return [];
    return [{ id: `geosphere-warnings:${p.warnid ?? `${what}-${raw.start}`}`, kind: 'weather-alert', source: 'geosphere-warnings', title: `${WHAT[what] ?? 'Weather'}: ${LEVEL[n]} warning for Vienna`, detail: [p.text, p.auswirkungen].filter(Boolean).join(' ') || undefined, t: now, start, end, severity: n as 1 | 2 | 3, basis: 'observed', url: 'https://warnungen.geosphere.at/', expires: end, props: { level: LEVEL[n] } }];
  });
}
export default defineAdapter({ id: 'geosphere-warnings', intervalMs: 15 * 60e3, async poll(ctx) { ctx.setEvents(warnings(await ctx.json(`https://warnungen.zamg.at/wsapp/api/getWarningsForCoords?lon=${CITY.center.lon}&lat=${CITY.center.lat}&lang=en`))); } });
