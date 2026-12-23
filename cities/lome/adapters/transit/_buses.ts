/** One direction of a line, as cities/lome/bake/lines.py writes it: track is x, z, x, z in metres. */
export interface BusLine { ref: string; dir: number; to: string; color: string; track: number[] }
export interface Bus { id: string; line: BusLine; x: number; z: number; heading: number }

/** SOTRAL is reported to run about 500 trips a day with 85 buses. It publishes no timetable, so the day is assumed: 05:30 to 20:30, trips spread evenly, 15 km/h with stops. */
export const SPEED = 15 / 3.6;
const FIRST = 5.5 * 3600, LAST = 20.5 * 3600, TRIPS = 500;

/** Where buses would be at `sec` seconds after local midnight. */
export function busesAt(lines: BusLine[], sec: number): Bus[] {
  const every = ((LAST - FIRST) * lines.length) / TRIPS, out: Bus[] = [];
  for (const [i, line] of lines.entries()) {
    const p = line.track, cum = [0]; for (let k = 2; k < p.length; k += 2) cum.push(cum[cum.length - 1] + Math.hypot(p[k] - p[k - 2], p[k + 1] - p[k - 1]));
    const len = cum[cum.length - 1], first = FIRST + ((i * 0.618) % 1) * every;
    for (let n = 0, t = first; t <= LAST; n++, t += every) {
      const s = (sec - t) * SPEED; if (s < 0 || s > len) continue;
      let k = 1; while (k < cum.length - 1 && cum[k] < s) k++;
      const f = (s - cum[k - 1]) / (cum[k] - cum[k - 1] || 1), ax = p[k * 2 - 2], az = p[k * 2 - 1], dx = p[k * 2] - ax, dz = p[k * 2 + 1] - az;
      out.push({ id: `${line.ref}.${line.dir}.${n}`, line, x: ax + dx * f, z: az + dz * f, heading: ((Math.atan2(dx, -dz) * 180) / Math.PI + 360) % 360 });
    }
  }
  return out;
}
