import { describe, expect, it } from 'vitest';
import { trainsAt, type Timetable } from '../../paris/adapters/transit/_timetable.ts';
import { delays, seen, stationOf } from '../adapters/transit/_delays.ts';
import { disruptions } from '../adapters/transit/disruptions.ts';
import { warnings } from '../adapters/env/warnings.ts';

// U1, 1 km due east: leaves A at 0 s, B at 500 m (arrives 60, leaves 80), C at 1000 m (arrives 140); one trip at 10:00 and one at 25:00
const tt: Timetable = {
  routes: [['U1', 'subway', 'U1', '#E3000F', 6]], tracks: [[0, 0, 1000, 0]], stops: [[0, 'A'], [1, 'B'], [2, 'C']], stations: [['at-49-1', 'A', 0, 0, [0], 0], ['at-49-2', 'B', 500, 0, [0], 0], ['at-49-3', 'C', 1000, 0, [0], 0]],
  seqs: [[0, 0, 0, [0, 1, 2], [0, 500, 1000]]], pats: [[0, 0, 0, 60, 80, 140, 140]], runs: [[36000, 0, 90000, 0]], days: { 20261222: [0], 20261223: [0] },
};
const board = (planned: string, real: string, dir = 'H') => ({ data: { monitors: [{ locationStop: { properties: { name: '60200002' } }, lines: [{ name: 'U1', direction: dir, towards: 'C', departures: { departure: [{ departureTime: { timePlanned: planned, timeReal: real } }] } }] }] } });

describe('Vienna', () => {
  it('names a live stop as the timetable does', () => expect(stationOf('60201320')).toBe('at-49-1320'));
  it('moves a trip back by the delay its next stop reports', () => {
    const now = Date.parse('2026-12-23T10:01:30+01:00'), late = delays(tt, seen(board('2026-12-23T10:01:20.000+0100', '2026-12-23T10:02:20.000+0100')), now), on = trainsAt(tt, now)[0], [t] = trainsAt(tt, now, late);
    expect([...late.values()]).toEqual([60]); expect(on.x).toBeGreaterThan(500); expect(t.late).toBe(60); expect(t.x).toBeCloseTo(250); expect(on.late).toBeUndefined();
  });
  it('finds a trip that began yesterday', () => expect(delays(tt, seen(board('2026-12-23T01:01:20.000+0100', '2026-12-23T01:01:50.000+0100')), Date.parse('2026-12-23T01:00:00+01:00')).size).toBe(1));
  it('ignores what the timetable does not know, the other direction and absurd delays', () => {
    const now = Date.parse('2026-12-23T10:00:00+01:00');
    expect(delays(tt, seen(board('2026-12-23T10:05:00.000+0100', '2026-12-23T10:05:00.000+0100')), now).size).toBe(0); expect(delays(tt, seen(board('2026-12-23T10:01:20.000+0100', '2026-12-23T10:01:20.000+0100', 'R')), now).size).toBe(0);
    expect(delays(tt, seen(board('2026-12-23T10:01:20.000+0100', '2026-12-23T11:01:20.000+0100')), now).size).toBe(0); expect(seen({})).toEqual([]);
  });
  it('keeps line disruptions and drops lift faults and finished ones', () => {
    const x = (o: object) => ({ refTrafficInfoCategoryId: 2, name: 'a', title: 'U2: Schadhaftes Fahrzeug', description: 'x', time: { start: '2026-12-23T22:44:00.000+0100' }, attributes: { relatedLineTypes: { U2: 'ptMetro' } }, relatedLines: ['U2'], ...o }), now = Date.parse('2026-12-23T23:00:00+01:00');
    const e = disruptions({ data: { trafficInfos: [x({}), x({ refTrafficInfoCategoryId: 1 }), x({ time: { end: '2026-12-23T22:50:00.000+0100' } })] } }, now); expect(e).toHaveLength(1); expect(e[0]).toMatchObject({ severity: 2, title: 'U2: Schadhaftes Fahrzeug' });
  });
  it('reads a warning in force and none when there is none', () => {
    const w = { properties: { warnings: [{ type: 'Warning', properties: { warnid: 7, warntypid: 1, warnstufeid: 2, text: 'Gusts.', rawinfo: { start: '1798000000', end: '1798100000' } } }] } };
    expect(warnings(w, 1798050000e3)).toMatchObject([{ title: 'Wind: orange warning for Vienna', severity: 2 }]); expect(warnings(w, 1798200000e3)).toEqual([]); expect(warnings({ properties: { warnings: [] } })).toEqual([]);
  });
});
