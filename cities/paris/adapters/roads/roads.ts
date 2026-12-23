import { defineAdapter, localTime, plain, ts, xmlAll, xmlText } from '../../../../server/src/core/adapter.ts';
import { inBounds, type CityEvent, type Entity, type EventKind } from '../../../../shared/model.ts';

type P = [lat: number, lon: number];
const paris = (set: string, q: Record<string, string> = {}) => `https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/${set}/exports/json?${new URLSearchParams(q)}`;
const street = (s: unknown) => plain(String(s ?? '').replaceAll('_', ' '), 80).replace(/^Bd /, 'Boulevard ').replace(/^Av /, 'Avenue ').replace(/^R /, 'Rue ');
const mid = (p: P[]) => p[p.length >> 1];
/** At most `n` points of a line: closures come with thousands. */
const thin = (p: P[], n = 60): P[] => (p.length <= n ? p : Array.from({ length: n }, (_, i) => p[Math.round((i * (p.length - 1)) / (n - 1))]));

const WHAT: Record<string, [EventKind, string]> = {
  Accident: ['crash', 'Accident'], VehicleObstruction: ['traffic', 'Broken-down vehicle'], GeneralObstruction: ['traffic', 'Obstruction'], AnimalPresenceObstruction: ['traffic', 'Animal on the road'], EnvironmentalObstruction: ['traffic', 'Obstruction'],
  AbnormalTraffic: ['traffic', 'Heavy traffic'], RoadOrCarriagewayOrLaneManagement: ['road-closure', 'Lane closure'], ReroutingManagement: ['road-closure', 'Exit or entry closed'], SpeedManagement: ['traffic', 'Speed limit lowered'], MaintenanceWorks: ['construction', 'Roadworks'], ConstructionWorks: ['construction', 'Roadworks'],
};
/** DATEX II with its namespace prefixes taken off. What has ended, or is outside the frame, is left out; vehicles involved are never read. */
export function datex(xml: string, now = Date.now()): CityEvent[] {
  const x = xml.replace(/<(\/?)[\w-]+:(?=\w)/g, '<$1'), out: CityEvent[] = [];
  for (const s of xmlAll(x, 'situation')) for (const r of xmlAll(s.inner, 'situationRecord')) {
    const type = (r.attrs['xsi:type'] ?? '').replace(/^.*:/, ''), w = WHAT[type]; if (!w) continue;
    const start = ts(xmlText(r.inner, 'overallStartTime')), end = ts(xmlText(r.inner, 'overallEndTime')), t = ts(xmlText(r.inner, 'situationRecordObservationTime')) ?? ts(xmlText(r.inner, 'situationRecordVersionTime')) ?? start; if (!t || (end && end < now) || (start && start > now + 12 * 3600e3)) continue;
    if (!end && now - t > 24 * 3600e3) continue;                                          // nobody closed it: a day is as long as we believe it
    const pts = xmlAll(r.inner, 'pointCoordinates').map((c): P => [Number(xmlText(c.inner, 'latitude')), Number(xmlText(c.inner, 'longitude'))]).filter(([a, b]) => inBounds(a, b)); if (!pts.length) continue;
    const num = xmlText(r.inner, 'roadNumber').replace(/^([AN])0+/, '$1'), road = (/^[A-Z]{1,2}\d{1,4}[A-Z]?$/.test(num) ? num : '') || plain(xmlText(r.inner, 'roadName'), 40), // city streets carry the feed's own codes (75000C01), which mean nothing to a reader
      closed = /roadClosed/.test(r.inner), sev = xmlText(s.inner, 'overallSeverity');
    const title = type === 'RoadOrCarriagewayOrLaneManagement' && closed ? 'Road closed' : w[1], [lat, lon] = pts[0];
    out.push({ id: `bison-fute:${s.attrs.id}-${r.attrs.id}`, kind: w[0] === 'crash' ? 'traffic' : w[0], source: 'bison-fute', title: road ? `${title} on the ${road}` : title, detail: [...new Set(xmlAll(r.inner, 'value').map((v) => plain(v.inner, 160)).filter((v) => v.length > 3))].slice(0, 2).join(' · ') || undefined, lat, lon, t, start, end, severity: type === 'Accident' ? 2 : closed || sev === 'high' ? 2 : sev === 'medium' ? 1 : 0, basis: 'observed', url: 'https://www.bison-fute.gouv.fr/', expires: now + 3 * 3600e3, props: { road, path: pts.length > 1 ? pts : undefined } });
  }
  return out;
}

const bison = defineAdapter({
  id: 'bison-fute',
  intervalMs: 10 * 60e3,
  staleAfterMs: 2.5 * 3600e3,      // the file itself is rebuilt once an hour
  async poll(ctx) { ctx.setEvents(datex(await ctx.text('https://tipi.bison-fute.gouv.fr/bison-fute-ouvert/publicationsDIR/Evenementiel-DIR/grt/RRN/content.xml', { timeoutMs: 40e3 }))); },
});

const works = defineAdapter({
  id: 'paris-circulation',
  intervalMs: 10 * 60e3,
  async poll(ctx) {
    const rows = await ctx.json<any[]>(paris('circulation_evenement')), now = Date.now(), by = new Map<string, CityEvent>();
    for (const r of rows) {
      const start = ts(r.starttime), end = ts(r.endtime); if (!start || (end && end < now)) continue;
      const n = String(r.polyline ?? '').trim().split(/\s+/).map(Number), path: P[] = []; for (let i = 0; i + 1 < n.length; i += 2) if (inBounds(n[i], n[i + 1])) path.push([n[i], n[i + 1]]); if (!path.length) continue;
      const closed = r.type === 'ROAD_CLOSED', key = `${String(r.id).split('_')[0]}-${r.street}-${r.type}`; if (by.has(key)) continue;   // one site is repeated for each block it covers
      by.set(key, { id: 'paris-circulation:' + key, kind: closed ? 'road-closure' : 'construction', source: 'paris-circulation', title: `${closed ? 'Closed' : 'Roadworks'}: ${street(r.street)}`, detail: plain(r.description, 240) || undefined, lat: mid(path)[0], lon: mid(path)[1], place: street(r.street), t: start, start, end, severity: closed ? 1 : 0, basis: 'observed', expires: now + 3600e3, props: { path: thin(path) } });
    }
    if (!rows.length) throw new Error('empty list of works');
    ctx.setEvents([...by.values()]);
  },
});

const TYPE: Record<string, string> = { Bretelle: 'Slip road', Tunnel: 'Tunnel', 'Voie sur berges': 'Riverside road', 'Boulevard périphérique': 'Boulevard périphérique' };
const closures = defineAdapter({
  id: 'paris-closures',
  intervalMs: 6 * 3600e3,
  async poll(ctx) {
    const rows = await ctx.json<any[]>(paris('fermetures-voirie')), now = Date.now(), out: CityEvent[] = [];
    for (const r of rows) {
      const start = localTime(String(r.date_debut_bar_fv).slice(0, 19)), end = localTime(String(r.date_fin_bar_fv).slice(0, 19));   // Paris clock times, mislabelled as UTC
      if (!start || !end || end < now || start > now + 14 * 864e5) continue;
      const g = r.geo_shape?.geometry, raw: number[][] = g?.type === 'MultiLineString' ? [...g.coordinates].sort((a: any[], b: any[]) => b.length - a.length)[0] : g?.coordinates ?? [], path = thin(raw.map(([lon, lat]): P => [lat, lon])), c = r.geo_point_2d ?? (path.length ? { lat: mid(path)[0], lon: mid(path)[1] } : undefined); if (!c) continue;
      out.push({ id: `paris-closures:${r.identifiant_fv}-${start / 60e3}`, kind: 'road-closure', source: 'paris-closures', title: `${TYPE[r.type_fv] ?? r.type_fv} closed${end - start <= 14 * 3600e3 ? ' overnight' : ''}: ${plain(r.lieu_fv, 80)}`, detail: [r.periode_fv, r.sens_fv].filter(Boolean).map((s) => plain(s, 120)).join(' · '), lat: c.lat, lon: c.lon, place: plain(r.lieu_fv, 80), t: now, start, end, severity: start < now ? 1 : 0, basis: 'scheduled', expires: end, props: { path } });
    }
    ctx.setEvents(out);
  },
});

const belib = defineAdapter({
  id: 'belib',
  intervalMs: 5 * 60e3,
  async poll(ctx) {
    const rows = await ctx.json<any[]>(paris('belib-points-de-recharge-pour-vehicules-electriques-disponibilite-temps-reel', { select: 'id_pdc,statut_pdc,last_updated,adresse_station,coordonneesxy' })), by = new Map<string, { lat: number; lon: number; t: number; free: number; used: number; out: number }>();
    for (const r of rows) {
      const c = r.coordonneesxy, t = ts(r.last_updated); if (!c || !t || !inBounds(c.lat, c.lon) || /planifi/i.test(r.statut_pdc)) continue;
      const s = by.get(r.adresse_station) ?? { lat: c.lat, lon: c.lon, t: 0, free: 0, used: 0, out: 0 }; s.t = Math.max(s.t, t); if (/^dispo/i.test(r.statut_pdc)) s.free++; else if (/^occup/i.test(r.statut_pdc)) s.used++; else s.out++; by.set(r.adresse_station, s);
    }
    if (!by.size) throw new Error('no Belib stations in the feed');
    ctx.setEntities([...by].map(([a, s]): Entity => ({ id: 'belib:' + a, kind: 'ev', source: 'belib', label: plain(a, 60).replace(/ 75\d{3} Paris$/i, ''), lat: s.lat, lon: s.lon, t: s.t, basis: 'observed', expires: Date.now() + 3600e3, props: { network: "Belib'", free: `${s.free} of ${s.free + s.used + s.out}`, charging: s.used || undefined, outOfService: s.out || undefined } })));
  },
});

export default [bison, works, closures, belib];
