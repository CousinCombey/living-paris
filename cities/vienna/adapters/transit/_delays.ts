import { localDate, localTime } from '../../../../server/src/core/adapter.ts';
import type { Timetable } from '../../../paris/adapters/transit/_timetable.ts';

/** One departure as Wiener Linien's monitor gives it. */
export interface Seen { line: string; dir: number; station: string; planned: number; real: number }
/** The station a live stop belongs to, as cities/vienna/bake/gtfs.py names it: DIVA 60201320 is at-49-1320. */
export const stationOf = (diva: string | number) => 'at-49-' + (+diva - 60200000);
const ROUTE: Record<string, string> = { BB: 'WLB' };

export function seen(d: any): Seen[] {
  const out: Seen[] = [];
  for (const m of d?.data?.monitors ?? []) for (const l of m.lines ?? []) for (const x of l.departures?.departure ?? []) {
    const v = x.vehicle ?? l, t = x.departureTime ?? {}, planned = Date.parse(t.timePlanned), real = Date.parse(t.timeReal); if (!(planned > 0) || !(real > 0)) continue;
    const name = String(v.name ?? l.name).trim(); out.push({ line: ROUTE[name] ?? name, dir: (v.direction ?? l.direction) === 'R' ? 1 : 0, station: stationOf(m.locationStop.properties.name), planned, real });
  }
  return out;
}

const key = (route: number, dir: number, station: number, t: number) => `${route}|${dir}|${station}|${Math.round(t / 1000)}`;
let index: { tt: Timetable; day: string; by: Map<string, string> } | undefined;
/** Every departure of today's trips and of yesterday's that run past midnight -> the trip's id in trainsAt(). */
function departuresOf(tt: Timetable, now: number) {
  const day = localDate(now); if (index?.tt === tt && index.day === day) return index.by;
  const by = new Map<string, string>(), start = (d: string) => localTime(d + ' 12:00')! - 12 * 3600e3;
  for (const d of [localDate(start(day) - 3600e3), day]) { const t0 = start(d), dd = d.replaceAll('-', ''); for (const s of tt.days[dd] ?? []) { const run = tt.runs[s]; for (let i = 0; i < run.length; i += 2) { const p = tt.pats[run[i + 1]], [r, dir, , stops] = tt.seqs[p[0]]; if (tt.routes[r][1] === 'commuter') continue; for (let k = 0; k < stops.length - 1; k++) by.set(key(r, dir, tt.stops[stops[k]][0], t0 + (run[i] + p[2 + k * 2]) * 1000), `${dd}.${s}.${i / 2}`); } } }
  index = { tt, day, by }; return by;
}

/** Seconds each trip runs behind, from the soonest departure it was seen in. A trip the timetable does not know is left out. */
export function delays(tt: Timetable, list: Seen[], now: number): Map<string, number> {
  const by = departuresOf(tt, now), route = new Map(tt.routes.map((r, i) => [r[0], i])), st = new Map(tt.stations.map((s, i) => [s[0], i])), out = new Map<string, number>();
  for (const x of [...list].sort((a, b) => a.real - b.real)) {
    const r = route.get(x.line), s = st.get(x.station), late = (x.real - x.planned) / 1000; if (r === undefined || s === undefined || Math.abs(late) > 1800) continue;
    const id = by.get(key(r, x.dir, s, x.planned)); if (id && !out.has(id)) out.set(id, late);
  }
  return out;
}
