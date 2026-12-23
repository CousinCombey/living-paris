import { describe, expect, it } from 'vitest';
import { departures, ease, trainsAt, type Timetable } from '../adapters/transit/_timetable.ts';

// one line, 1 km due east: leaves A at 0 s, B at 500 m (arrives 60, leaves 80), C at 1000 m (arrives 140)
const tt: Timetable = {
  routes: [['L', 'subway', 'Métro 1', '#fff', 6]], tracks: [[0, 0, 1000, 0]], stops: [[0, 'A'], [1, 'B'], [2, 'C']],
  stations: [['a', 'A', 0, 0, [0], 1], ['b', 'B', 500, 0, [0], 0], ['c', 'C', 1000, 0, [0], 2]],
  seqs: [[0, 0, 0, [0, 1, 2], [0, 500, 1000]]], pats: [[0, 0, 0, 60, 80, 140, 140]],
  runs: [[36000, 0, 90000, 0]], days: { 20261222: [0], 20261223: [0], 20270328: [0], 20270329: [] },   // 10:00 and 25:00
};
const t = (iso: string) => Date.parse(iso);

describe('the Paris timetable clock', () => {
  it('walks a train along its line, dwelling at the platform', () => {
    const at = (s: number) => trainsAt(tt, t('2026-12-23T10:00:00+01:00') + s * 1000)[0];
    expect(at(-1)).toBeUndefined(); expect(at(0)).toMatchObject({ x: 0, stopped: true, to: 'C', next: 'A' });
    expect(at(30).x).toBeCloseTo(250); expect(at(30).heading).toBeCloseTo(90); expect(at(60).x).toBeCloseTo(500); expect(at(70)).toMatchObject({ x: 500, stopped: true, next: 'B' });
    expect(at(140).x).toBeCloseTo(1000); expect(at(141)).toBeUndefined();
  });
  it("runs yesterday's trips after midnight", () => expect(trainsAt(tt, t('2026-12-23T01:00:30+01:00'))).toHaveLength(1));
  it('keeps the wall clock on the day the clocks go forward', () => expect(trainsAt(tt, t('2027-03-28T10:00:30+02:00'))).toHaveLength(1));
  it('says so when the day is not in the file', () => expect(() => trainsAt(tt, t('2027-04-20T10:00:00+02:00'))).toThrow(/does not cover 2027-04-20/));
  it('lists departures, not terminating trains', () => {
    const now = t('2026-12-23T09:55:00+01:00');
    expect(departures(tt, 'b', now)).toMatchObject([{ to: 'C', t: t('2026-12-23T10:01:20+01:00') }]);
    expect(departures(tt, 'c', now)).toEqual([]); expect(departures(tt, 'nowhere', now)).toEqual([]);
  });
  it('eases without a jump', () => { expect(ease(0)).toBe(0); expect(ease(1)).toBe(1); expect(ease(0.5)).toBeCloseTo(0.5); expect(ease(0.2) - ease(0.1999)).toBeLessThan(0.001); });
});
