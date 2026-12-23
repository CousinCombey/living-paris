import { expect, it } from 'vitest';
import { datex } from '../adapters/roads/roads.ts';

const rec = (road: string) => `<situation id="s"><overallSeverity>high</overallSeverity><situationRecord xsi:type="Accident" id="r"><situationRecordVersionTime>2026-12-23T17:00:00Z</situationRecordVersionTime><pointCoordinates><latitude>48.86</latitude><longitude>2.35</longitude></pointCoordinates><roadNumber>${road}</roadNumber></situationRecord></situation>`;
const title = (road: string) => datex(rec(road), Date.parse('2026-12-23T17:30:00Z'))[0]?.title;

it('names a road only by a number people use', () => {
  expect(title('A13')).toBe('Accident on the A13'); expect(title('N0118')).toBe('Accident on the N118'); expect(title('A6A')).toBe('Accident on the A6A');
  expect(title('75000C01')).toBe('Accident'); expect(title('')).toBe('Accident');
});
