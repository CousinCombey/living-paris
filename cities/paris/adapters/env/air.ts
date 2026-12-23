import { defineAdapter } from '../../../../server/src/core/adapter.ts';
import type { Entity } from '../../../../shared/model.ts';

/** Airparif stations inside the frame (LCSQA dataset D); the hourly file has no coordinates. */
const AT: Record<string, [string, number, number]> = {
  FR04002: ['Gennevilliers', 48.93032, 2.29435],
  FR04004: ['Paris 18e', 48.89167, 2.34667],
  FR04012: ['Place Victor Basch', 48.82778, 2.32750],
  FR04014: ['Paris 12e', 48.83722, 2.39390],
  FR04017: ['Neuilly-sur-Seine', 48.88139, 2.27806],
  FR04018: ['Aubervilliers', 48.90390, 2.38470],
  FR04024: ['Gonesse', 48.99083, 2.44472],
  FR04029: ['Versailles', 48.79917, 2.13056],
  FR04031: ['Champs-Élysées', 48.86877, 2.31123],
  FR04034: ['Vitry-sur-Seine', 48.77590, 2.37579],
  FR04037: ['Paris 13e', 48.82861, 2.36028],
  FR04051: ['Argenteuil', 48.95139, 2.22361],
  FR04055: ['Paris 1er Les Halles', 48.86212, 2.34462],
  FR04058: ['Autoroute A1 Saint-Denis', 48.92528, 2.35667],
  FR04059: ['Saint-Denis', 48.93722, 2.36167],
  FR04060: ['Paris 7e', 48.85720, 2.29330],
  FR04071: ['Rue Bonaparte', 48.85639, 2.33528],
  FR04098: ['Lognes', 48.84028, 2.63528],
  FR04099: ['Nogent-sur-Marne', 48.84056, 2.48444],
  FR04100: ['Villemomble', 48.88195, 2.50722],
  FR04101: ['Champigny-sur-Marne', 48.81639, 2.51750],
  FR04118: ["Place de l'Opéra", 48.87027, 2.33250],
  FR04131: ['Boulevard Haussmann', 48.87333, 2.33028],
  FR04141: ['Quai des Célestins', 48.85278, 2.36056],
  FR04149: ['Montgeron', 48.70670, 2.45720],
  FR04150: ['La Défense', 48.89139, 2.24056],
  FR04156: ['Bobigny', 48.90250, 2.45250],
  FR04179: ['Paris Stade Lenglen', 48.83039, 2.26989],
  FR04319: ['Tremblay-en-France', 48.95555, 2.57528],
  FR04329: ['Périphérique Est', 48.83861, 2.41278],
};
const SHOW: Record<string, string> = { NO2: 'Nitrogen dioxide', 'PM2.5': 'Fine particles PM2.5', PM10: 'Particles PM10', O3: 'Ozone' };

/** The newest valid hour of each pollutant at each station. Hours are UTC and named by their end. */
export function parse(text: string): Entity[] {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/), cells = (l: string) => l.split(';').map((c) => c.replace(/^"|"$/g, '')), head = cells(lines[0]).map((h) => h.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase());
  const col = (n: string) => { const i = head.indexOf(n); if (i < 0) throw new Error('column missing from the air file: ' + n); return i; };
  const end = col('date de fin'), site = col('code site'), pol = col('polluant'), val = col('valeur'), ok = col('validite'), kind = col("type d'influence"), best = new Map<string, Map<string, { t: number; v: number }>>(), traffic = new Map<string, boolean>();
  for (const l of lines) {
    if (!l.includes('FR04')) continue;
    const f = cells(l), s = f[site], p = f[pol]; if (!AT[s] || !SHOW[p] || f[ok] === '-1' || f[val] === '') continue;
    const t = Date.parse(f[end].replaceAll('/', '-').replace(' ', 'T') + 'Z'), v = Number(f[val]); if (!Number.isFinite(t) || !Number.isFinite(v)) continue;
    const m = best.get(s) ?? new Map(); if (!(m.get(p)?.t >= t)) m.set(p, { t, v }); best.set(s, m); traffic.set(s, /trafic/i.test(f[kind]));
  }
  return [...best].map(([s, m]) => ({ id: 'airparif:' + s, kind: 'sensor', source: 'airparif', label: AT[s][0] + ' air station', lat: AT[s][1], lon: AT[s][2], t: Math.max(...[...m.values()].map((x) => x.t)), basis: 'observed', expires: Date.now() + 8 * 3600e3,
    props: { setting: traffic.get(s) ? 'Beside traffic' : 'Away from traffic', readings: Object.keys(SHOW).filter((p) => m.has(p)).map((p) => ({ name: SHOW[p], value: Math.round(m.get(p)!.v), unit: 'µg/m³' })) } }));
}

export default defineAdapter({
  id: 'airparif',
  intervalMs: 30 * 60e3,
  staleAfterMs: 4 * 3600e3,
  async poll(ctx) {
    // a national file that grows through the day; just after midnight UTC it is still empty
    let out: Entity[] = [];
    for (const back of [0, 1]) {
      const day = new Date(Date.now() - back * 864e5).toISOString().slice(0, 10);
      try { out = parse(await ctx.text(`https://files.data.gouv.fr/ineris/lcsqa/concentrations-de-polluants-atmospheriques-reglementes/temps-reel/${day.slice(0, 4)}/FR_E2_${day}.csv`, { timeoutMs: 60e3 })); } catch (e) { if (back) throw e; }
      if (out.length) break;
    }
    if (!out.length) throw new Error('no Paris station in the air file');
    ctx.setEntities(out);
  },
});
