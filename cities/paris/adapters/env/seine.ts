import { defineAdapter, ts } from '../../../../server/src/core/adapter.ts';
import type { CityEvent, Entity } from '../../../../shared/model.ts';

type Gauge = [code: string, name: string, lat: number, lon: number, zeroM: number | null];
/** Scale zeros (metres above sea level) are HydroPortail's: Hub'Eau's own are wrong for several of these. */
const GAUGES: Gauge[] = [
  ['F700000103', 'Seine at Austerlitz', 48.84469, 2.36551, 25.92], ['F490000104', 'Seine at Alfortville', 48.78024, 2.4183, 29.456],
  ['F704000101', 'Seine at the Suresnes dam', 48.87018, 2.2322, 21.22], ['F712000102', 'Seine below the Chatou dam', 48.8927, 2.16428, 20.37],
  ['F664000404', 'Marne at Créteil', 48.80523, 2.4669, 28.856], ['F664000104', 'Marne at Gournay', 48.86507, 2.57513, 33.05],
  ['F487000501', 'Yerres at Crosne', 48.71995, 2.448, null], ['H227000102', 'Oise at Pontoise', 49.03412, 2.09593, 20.39],
];
const MAIN = 'F700000103', NORMAL = 0.82;   // the Austerlitz reading when the river is at its usual level in Paris
type Series = { t: number; v: number }[];
const one = (v: number) => Math.round(v * 100) / 100;

async function hubeau(ctx: any) {
  const from = new Date(Date.now() - 4 * 3600e3).toISOString().slice(0, 19) + 'Z';
  const d = await ctx.json(`https://hubeau.eaufrance.fr/api/v2/hydrometrie/observations_tr?code_entite=${GAUGES.map((g) => g[0]).join(',')}&date_debut_obs=${from}&size=2000&fields=code_station,grandeur_hydro,date_obs,resultat_obs`);
  const out = new Map<string, Series>();   // millimetres and litres a second, newest first
  for (const o of d.data ?? []) { const t = ts(o.date_obs), k = o.code_station + o.grandeur_hydro; if (t && Number.isFinite(o.resultat_obs)) out.set(k, [...(out.get(k) ?? []), { t, v: o.resultat_obs / 1000 }]); }
  if (!out.get(MAIN + 'H')?.length) throw new Error("no Austerlitz level in Hub'Eau");
  return out;
}
/** The flood service has the main gauge even when Hub'Eau is down; metres and cubic metres here, oldest first. */
async function vigicrues(ctx: any) {
  const out = new Map<string, Series>();
  for (const k of ['H', 'Q']) { const d = await ctx.json(`https://www.vigicrues.gouv.fr/services/observations.json?CdStationHydro=${MAIN}&GrdSerie=${k}&FormatDate=iso`); out.set(MAIN + k, d.Serie.ObssHydro.slice(-48).reverse().map((o: any) => ({ t: ts(o.DtObsHydro)!, v: o.ResObsHydro }))); }
  return out;
}

const LEVEL = ['', 'Green', 'Yellow', 'Orange', 'Red'], REACH: Record<string, [string, number, number]> = {
  IF5: ['the Seine in Paris', 48.8575, 2.342], IF17: ['the Marne', 48.8165, 2.45], IF3: ['the Seine below Paris', 48.9, 2.17], IF2: ['the Oise', 49.03, 2.095], IF22: ['the Yerres', 48.717, 2.47],
};

export default defineAdapter([
  {
    id: 'hubeau-seine',
    intervalMs: 10 * 60e3,
    staleAfterMs: 3 * 3600e3,
    async poll(ctx) {
      let from = "Hub'Eau", s: Map<string, Series>;
      try { s = await hubeau(ctx); } catch (e: any) { ctx.log(`Hub'Eau unavailable (${e.message}), using Vigicrues`); s = await vigicrues(ctx); from = 'Vigicrues'; }
      const out: Entity[] = [];
      for (const [code, name, lat, lon, zero] of GAUGES) {
        const h = s.get(code + 'H')?.[0], q = s.get(code + 'Q')?.[0]; if (!h) continue;
        out.push({ id: 'hubeau-seine:' + code, kind: 'gauge', source: 'hubeau-seine', label: name, lat, lon, t: h.t, basis: 'observed', expires: Date.now() + 6 * 3600e3, props: { readings: [
          { name: 'Level on the scale', value: one(h.v), unit: 'm' }, ...(zero == null ? [] : [{ name: 'Water surface', value: one(zero + h.v), unit: 'm above sea level' }]), ...(q ? [{ name: 'Flow', value: Math.round(q.v), unit: 'm³/s' }] : [])] } });
      }
      ctx.setEntities(out);
      const h = s.get(MAIN + 'H')!, q = s.get(MAIN + 'Q')?.[0], old = h.find((x) => h[0].t - x.t >= 2.5 * 3600e3);
      ctx.env('river', { levelM: one(h[0].v), aboveNormalM: one(h[0].v - NORMAL), surfaceM: one(25.92 + h[0].v), flowM3s: q && Math.round(q.v), trendCmH: old ? one(((h[0].v - old.v) * 100) / ((h[0].t - old.t) / 3600e3)) : undefined, station: 'Paris Austerlitz', source: from }, h[0].t);
    },
  },
  {
    /** The official flood colour of each reach; nothing is derived from the level. */
    id: 'vigicrues',
    intervalMs: 20 * 60e3,
    async poll(ctx) {
      const d = await ctx.json('https://www.vigicrues.gouv.fr/services/1/InfoVigiCru.geojson'), t = ts(d.DtHrInfoVigiCru), out: CityEvent[] = []; if (!t) throw new Error('no bulletin time');
      const mine = d.features.filter((f: any) => REACH[f.properties.CdEntCru]); if (!mine.length) throw new Error('no Paris reach in the bulletin');
      for (const { properties: p } of mine) {
        const n = Number(p.NivInfViCr), [name, lat, lon] = REACH[p.CdEntCru]; if (n < 2) continue;
        out.push({ id: `vigicrues:${p.CdEntCru}-${n}`, kind: 'flood', source: 'vigicrues', title: `${LEVEL[n]} flood vigilance on ${name}`, detail: p.LbEntCru, lat, lon, place: p.LbEntCru, t, severity: (n - 1) as 1 | 2 | 3, basis: 'observed', url: 'https://www.vigicrues.gouv.fr/', expires: Date.now() + 2 * 3600e3, props: { level: LEVEL[n] } });
      }
      ctx.setEvents(out);
    },
  },
]);
