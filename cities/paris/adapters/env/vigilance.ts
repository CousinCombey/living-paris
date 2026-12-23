import { defineAdapter, ts } from '../../../../server/src/core/adapter.ts';
import type { CityEvent } from '../../../../shared/model.ts';

const BUCKET = 'https://meteofrance.s3.sbg.io.cloud.ovh.net/', DEP: Record<string, string> = { 75: 'Paris', 77: 'Seine-et-Marne', 78: 'Yvelines', 91: 'Essonne', 92: 'Hauts-de-Seine', 93: 'Seine-Saint-Denis', 94: 'Val-de-Marne', 95: "Val-d'Oise" };
const WHAT = ['', 'Wind', 'Rain and flooding', 'Thunderstorms', 'River flooding', 'Snow and ice', 'Heatwave', 'Extreme cold', 'Avalanche', 'Coastal waves'], COLOR = ['', 'Green', 'Yellow', 'Orange', 'Red'];
const list = new Intl.ListFormat('en', { type: 'conjunction' });

/** Events for every danger at yellow or above, one per danger and colour, departments grouped. */
export function warnings(file: any, now = Date.now()): CityEvent[] {
  const p = file.product, t = ts(p.update_time)!, by = new Map<string, { deps: Set<string>; start: number; end: number; n: number; what: number }>();
  for (const period of p.periods) for (const d of period.timelaps.domain_ids) {
    if (!DEP[d.domain_id]) continue;
    for (const ph of d.phenomenon_items ?? []) {
      const what = +ph.phenomenon_id, items = (ph.timelaps_items ?? []).filter((i: any) => i.color_id >= 2);
      for (const i of items.length ? items : ph.phenomenon_max_color_id >= 2 ? [{ color_id: ph.phenomenon_max_color_id, begin_time: period.begin_validity_time, end_time: period.end_validity_time }] : []) {
        const start = ts(i.begin_time)!, end = ts(i.end_time)!; if (!(end > now)) continue;
        const k = `${what}-${i.color_id}`, g = by.get(k) ?? { deps: new Set<string>(), start, end, n: i.color_id, what };
        g.deps.add(DEP[d.domain_id]); g.start = Math.min(g.start, start); g.end = Math.max(g.end, end); by.set(k, g);
      }
    }
  }
  return [...by].map(([k, g]) => ({
    id: 'meteofrance-vigilance:' + k, kind: 'weather-alert', source: 'meteofrance-vigilance', title: `${WHAT[g.what] ?? 'Weather'}: ${COLOR[g.n].toLowerCase()} vigilance in ${g.deps.size >= 8 ? 'the whole Paris region' : list.format([...g.deps])}`,
    t, start: g.start, end: g.end, severity: (g.n - 1) as 1 | 2 | 3, basis: 'observed', url: 'https://vigilance.meteofrance.fr/', expires: g.end, props: { level: COLOR[g.n], departments: [...g.deps].join(', ') },
  }));
}

export default defineAdapter({
  id: 'meteofrance-vigilance',
  intervalMs: 15 * 60e3,
  staleAfterMs: 3 * 3600e3,
  async poll(ctx) {
    // each issue is stored in a folder named by its UTC time; before the first one of the day, yesterday's last still holds
    let key: string | undefined;
    for (const back of [0, 1]) {
      const day = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10).replaceAll('-', '/');
      key = [...(await ctx.text(`${BUCKET}?list-type=2&prefix=data/vigilance/metropole/${day}/&max-keys=400`)).matchAll(/<Key>([^<]+\/CDP_CARTE_EXTERNE\.json)<\/Key>/g)].map((m) => m[1]).sort().pop();
      if (key) break;
    }
    if (!key) throw new Error('no vigilance bulletin in the last two days');
    ctx.setEvents(warnings(await ctx.json(BUCKET + key)));
  },
});
