import { gunzipSync } from 'node:zlib';
import { readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { tilesDir } from '../../../../server/src/core/load.ts';
import { localDate, localTime } from '../../../../server/src/core/adapter.ts';

type Route = [id: string, kind: 'subway' | 'lightrail' | 'commuter', name: string, color: string, cars: number];
/** What cities/paris/bake/trains.py writes; the shapes are described there. */
export interface Timetable {
  routes: Route[]; tracks: number[][]; stops: [station: number, name: string][];
  stations: [id: string, name: string, x: number, z: number, routes: number[], wheelchair: number][];
  seqs: [route: number, dir: number, track: number, stops: number[], along: number[]][];
  pats: number[][]; runs: number[][]; days: Record<string, number[]>;
}
export interface Train { id: string; route: Route; dir: number; x: number; z: number; heading: number; speed: number; to: string; next: string; stopped: boolean; late?: number }
export interface Departure { route: Route; to: string; dir: number; t: number }

let hit: { file: string; at: number; tt: Timetable } | undefined;
export function timetable(): Timetable {
  const file = join(tilesDir(), 'trains.json.gz'); let at: number;
  try { at = statSync(file).mtimeMs; } catch { throw new Error('no timetable baked yet: run npm run bake'); }
  if (hit?.file !== file || hit.at !== at) hit = { file, at, tt: JSON.parse(gunzipSync(readFileSync(file)).toString()) };
  return hit.tt;
}

/** GTFS counts seconds from noon minus twelve hours, which is not midnight on the two days a year the clocks change. */
const dayStart = (date: string) => localTime(date + ' 12:00')! - 12 * 3600e3;
/** The service days that can have trains running at `now`: today's, and yesterday's trips past midnight. */
function serviceDays(tt: Timetable, now: number) {
  const today = localDate(now), before = localDate(dayStart(today) - 3600e3);
  if (!tt.days[today.replaceAll('-', '')]) throw new Error(`the baked timetable does not cover ${today}: run ONLY=trains npm run bake`);
  return [before, today].map((d) => ({ d: d.replaceAll('-', ''), t0: dayStart(d) }));
}

const cum = new WeakMap<number[], Float64Array>();
function at(track: number[], m: number) {
  let c = cum.get(track);
  if (!c) { c = new Float64Array(track.length / 2); for (let i = 1; i < c.length; i++) c[i] = c[i - 1] + Math.hypot(track[i * 2] - track[i * 2 - 2], track[i * 2 + 1] - track[i * 2 - 1]); cum.set(track, c); }
  let lo = 0, hi = c.length - 1; while (hi - lo > 1) { const k = (lo + hi) >> 1; if (c[k] <= m) lo = k; else hi = k; }
  const f = Math.max(0, Math.min(1, (m - c[lo]) / (c[hi] - c[lo] || 1))), ax = track[lo * 2], az = track[lo * 2 + 1], dx = track[hi * 2] - ax, dz = track[hi * 2 + 1] - az;
  return { x: ax + dx * f, z: az + dz * f, heading: ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360 };
}
/** Pull away, cruise, brake: a fifth of the way each. */
export const ease = (p: number, r = 0.2) => { const v = 1 / (1 - r); return p < r ? (v * p * p) / (2 * r) : p > 1 - r ? 1 - (v * (1 - p) ** 2) / (2 * r) : v * (p - r / 2); };

/** Where the timetable puts every train at one moment. `late` gives the seconds a train is known to run behind, by its id. */
export function trainsAt(tt: Timetable, now: number, late?: Map<string, number>): Train[] {
  const out: Train[] = [];
  for (const { d, t0 } of serviceDays(tt, now)) for (const s of tt.days[d] ?? []) {
    const run = tt.runs[s], sec = (now - t0) / 1000;
    for (let i = 0; i < run.length; i += 2) {
      const id = `${d}.${s}.${i / 2}`, l = late?.get(id), t = sec - run[i] - (l ?? 0); if (t < 0) continue;
      const p = tt.pats[run[i + 1]]; if (t > p[p.length - 2]) continue;                  // gone at the last arrival
      const [r, dir, track, stops, along] = tt.seqs[p[0]]; let k = 0; while (k + 2 < stops.length && p[1 + (k + 1) * 2] <= t) k++;
      const leave = p[2 + k * 2], arrive = p[3 + k * 2], q = arrive > leave ? Math.max(0, Math.min(1, (t - leave) / (arrive - leave))) : 1, gap = along[k + 1] - along[k];
      const pos = at(tt.tracks[track], along[k] + gap * ease(q));
      out.push({ id, late: l, route: tt.routes[r], dir, ...pos, speed: q <= 0 || q >= 1 ? 0 : gap / (arrive - leave), to: tt.stops[stops[stops.length - 1]][1], next: tt.stops[stops[q <= 0 ? k : k + 1]][1], stopped: q <= 0 });
    }
  }
  return out;
}

/** The next trains to leave one station, soonest first. Trains that end there are left out. */
export function departures(tt: Timetable, station: string, now: number, limit = 24, ahead = 90 * 60): Departure[] {
  const st = tt.stations.findIndex((s) => s[0] === station); if (st < 0) return [];
  const here = tt.seqs.map((q) => q[3].findIndex((s, i) => i < q[3].length - 1 && tt.stops[s][0] === st)), out: Departure[] = [];
  for (const { d, t0 } of serviceDays(tt, now)) for (const s of tt.days[d] ?? []) {
    const run = tt.runs[s], sec = (now - t0) / 1000;
    for (let i = 0; i < run.length; i += 2) {
      const p = tt.pats[run[i + 1]], k = here[p[0]]; if (k < 0) continue;
      const t = run[i] + p[2 + k * 2]; if (t < sec - 20 || t > sec + ahead) continue;
      const q = tt.seqs[p[0]]; out.push({ route: tt.routes[q[0]], dir: q[1], to: tt.stops[q[3][q[3].length - 1]][1], t: t0 + t * 1000 });
    }
  }
  return out.sort((a, b) => a.t - b.t).slice(0, limit);
}
