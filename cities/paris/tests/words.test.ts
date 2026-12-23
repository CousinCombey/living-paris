import { expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { loadRegistry, ROOT } from '../../../server/src/core/load.ts';

const readme = readFileSync(join(ROOT, 'README.md'), 'utf8');
it('the README counts sources as the registry does, and its pictures exist', () => {
  const reg = loadRegistry(), n = (st: string) => reg.filter((r) => r.status === st).length;
  expect(/Of (\d+) sources looked at, (\d+) are in use/.exec(readme)?.slice(1).map(Number)).toEqual([reg.length, n('integrated') + n('baked')]);
  expect(+(/(\d+) feeds that need no key/.exec(readme)?.[1] ?? 0)).toBe(n('integrated'));
  const pics = [...readme.matchAll(/\]\((docs\/media\/[^)]+)\)/g)].map((m) => m[1]); expect(pics.length).toBe(9); for (const p of pics) expect(existsSync(join(ROOT, p)), p).toBe(true);
});
