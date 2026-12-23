import { departures, timetable } from './_timetable.ts';

/** What the engine's /api/predictions route calls. Paris publishes live waiting times only to holders of a key, so these are timetable times and say so. */
export const PREDICTIONS = {
  adapter: 'idfm-trains',
  async run(_: unknown, stop: string) {
    const now = Date.now();
    return departures(timetable(), stop, now).map((d) => ({ route: d.route[0], name: d.route[2], color: d.route[3], headsign: `${d.route[2].replace(/^(Métro|Tram|Ligne) /, '')} · ${d.to}`, dir: d.dir, minutes: Math.max(0, Math.round((d.t - now) / 60e3)), t: d.t, status: '', basis: 'scheduled' as const }));
  },
};
