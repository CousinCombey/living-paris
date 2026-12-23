import { defineAdapter, ts } from '../../../../server/src/core/adapter.ts';

const url = (set: string, where: string) => `https://odre.opendatasoft.com/api/explore/v2.1/catalog/datasets/${set}/records?where=${encodeURIComponent(where + 'consommation is not null')}&order_by=${encodeURIComponent('date_heure desc')}&limit=1`;

/** RTE eCO2mix: what France is generating, and how much of it the Paris region is using. */
export default defineAdapter({
  id: 'eco2mix',
  intervalMs: 15 * 60e3,
  staleAfterMs: 3 * 3600e3,
  async poll(ctx) {
    const [fr, idf] = await Promise.all([ctx.json(url('eco2mix-national-tr', '')), ctx.json(url('eco2mix-regional-tr', 'code_insee_region="11" and '))]), f = fr.results?.[0], p = idf.results?.[0], t = ts(f?.date_heure); if (!t) throw new Error('no national reading');
    const n = (v: unknown) => Math.max(0, Number(v) || 0), fuels = { Nuclear: n(f.nucleaire), Hydro: n(f.hydraulique), Wind: n(f.eolien), Solar: n(f.solaire), Gas: n(f.gaz), Bioenergy: n(f.bioenergies), Coal: n(f.charbon), Oil: n(f.fioul) }, total = Object.values(fuels).reduce((a, b) => a + b, 0);
    ctx.env('grid', { region: 'France', fuelsMw: fuels, generationMw: total, loadMw: f.consommation, co2g: f.taux_co2, carbonFreeShare: total ? Math.round(((fuels.Nuclear + fuels.Hydro + fuels.Wind + fuels.Solar) / total) * 100) / 100 : undefined, localLoadMw: p?.consommation, localImportShare: p?.consommation ? Math.round((n(p.ech_physiques) / p.consommation) * 100) / 100 : undefined, source: 'RTE eCO2mix' }, t);
  },
});
