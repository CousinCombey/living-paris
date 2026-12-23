import { expect, it } from 'vitest';
import { busesAt, SPEED, type BusLine } from '../adapters/transit/_buses.ts';

const lines: BusLine[] = Array.from({ length: 38 }, (_, i) => ({ ref: 'L' + (1 + (i >> 1)), dir: i % 2, to: 'X', color: '#000000', track: [0, 0, 6000, 0, 6000, 8000] }));
it('runs about as many buses as SOTRAL has, by day only', () => {
  const noon = busesAt(lines, 12 * 3600); expect(noon.length).toBeGreaterThan(20); expect(noon.length).toBeLessThanOrEqual(85);
  expect(busesAt(lines, 3 * 3600)).toEqual([]); expect(busesAt(lines, 23.9 * 3600)).toEqual([]);
  expect(new Set(noon.map((b) => b.id)).size).toBe(noon.length);
});
it('moves each bus along its street at the stated speed', () => {
  const a = new Map(busesAt(lines, 43200).map((b) => [b.id, b])); let n = 0;
  for (const b of busesAt(lines, 43210)) { const p = a.get(b.id); if (!p || (p.x < 6000 && b.z > 0)) continue; expect(Math.hypot(b.x - p.x, b.z - p.z)).toBeCloseTo(SPEED * 10, 3); n++; }
  expect(n).toBeGreaterThan(10);
});
