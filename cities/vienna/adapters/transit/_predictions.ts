import type { AdapterContext } from '../../../../server/src/core/adapter.ts';
import type { Basis } from '../../../../shared/model.ts';
import { departures, timetable } from '../../../paris/adapters/transit/_timetable.ts';
import { seen } from './_delays.ts';
import { MONITOR } from './rail.ts';

interface Row { route: string; name: string; color: string; headsign: string; dir: number; minutes: number; t: number; status: string; basis: Basis }
/** What the engine's /api/predictions route calls: the platform displays of Wiener Linien where there are any, the timetable for everything else. */
export const PREDICTIONS = {
  adapter: 'wl-trains',
  async run(ctx: Pick<AdapterContext, 'json'>, stop: string): Promise<Row[]> {
    const now = Date.now(), tt = timetable(), by = new Map(tt.routes.map((r) => [r[0], r])), wl = /^at-49-(\d+)$/.exec(stop), live: Row[] = [];
    if (wl) try {
      const d = await ctx.json(`${MONITOR}diva=${60200000 + +wl[1]}`), to = new Map<string, string>();
      for (const m of d.data.monitors) for (const l of m.lines) to.set(`${l.name}|${l.direction}`, l.towards);
      for (const x of seen(d)) { const r = by.get(x.line); if (!r || x.real < now - 45e3) continue; const late = Math.round((x.real - x.planned) / 60e3), end = to.get(`${x.line}|${x.dir ? 'R' : 'H'}`) ?? ''; live.push({ route: r[0], name: r[2], color: r[3], headsign: `${r[2].replace(/^Tram /, '')} · ${end}`, dir: x.dir, minutes: Math.max(0, Math.round((x.real - now) / 60e3)), t: x.real, status: late >= 2 ? `${late} min late` : '', basis: 'estimated' }); }
    } catch { /* the displays do not answer: the timetable does */ }
    const shown = new Set(live.map((r) => r.route));
    for (const d of departures(tt, stop, now)) if (!shown.has(d.route[0])) live.push({ route: d.route[0], name: d.route[2], color: d.route[3], headsign: `${d.route[2].replace(/^Tram /, '')} · ${d.to}`, dir: d.dir, minutes: Math.max(0, Math.round((d.t - now) / 60e3)), t: d.t, status: '', basis: 'scheduled' });
    return live.sort((a, b) => a.t - b.t).slice(0, 24);
  },
};
