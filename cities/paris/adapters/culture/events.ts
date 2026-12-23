import { defineAdapter, localDate, localTime, plain, redact, ts } from '../../../../server/src/core/adapter.ts';
import { inBounds, type CityEvent, type EventKind } from '../../../../shared/model.ts';
import { fold, venueOf } from './_venues.ts';

const DAY = 864e5, AHEAD = 7 * DAY;
/** First match wins; the words are the listings' own. */
const KIND: [RegExp, EventKind][] = [
  [/ (concert|musique|music|jazz|rock|rap|chanson|orchestre|recital|electro|dj|clubbing|chorale) /, 'concert'], [/ (theatre|spectacle|spectacles|humour|comedie|danse|ballet|opera|cirque|magie|stand up|one man show|musical|cabaret|marionnettes) /, 'theater'],
  [/ (expo|exposition|expositions|musee|art contemporain|peinture|photo|photographie|sculpture) /, 'museum'], [/ (festival|fete|carnaval) /, 'festival'], [/ (projection|cinema|cine|film) /, 'film'],
  [/ (conference|debat|rencontre|lecture|litterature|colloque) /, 'lecture'], [/ (marche|brocante|vide grenier|salon) /, 'market'], [/ (basket|basketball|football|rugby|match|handball|tennis|volley) /, 'sports'],
];
export const kindOf = (...s: (string | null | undefined)[]): EventKind => { const f = fold(s.filter(Boolean).join(' ')); return KIND.find(([re]) => re.test(f))?.[1] ?? 'community'; };
const caps = (s: string) => (s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[\s'’/&-])(\p{L})/gu, (_, a, b) => a + b.toUpperCase()).replace(/\b(i{2,3}|iv|vi{0,3}|ix|xi{0,3}|xiv|xvi?)\b/gi, (x) => x.toUpperCase()) : s);

/** Kept: what is on now or starts within a week. One listing gives at most its next two sessions. */
function sessions(all: { start?: number; end?: number }[], now: number) {
  return all.filter((x): x is { start: number; end: number } => !!x.start && (x.end ?? x.start) > now && x.start < now + AHEAD).map((x) => ({ start: x.start, end: x.end && x.end > x.start ? x.end : x.start + 2 * 3600e3 })).sort((a, b) => a.start - b.start).slice(0, 2);
}
/** Several ticket agencies list one show: the same place and start time is the same event. A known venue's list is kept before the rest. */
function best(list: CityEvent[], max: number) {
  const seen = new Set<string>(), key = (e: CityEvent) => `${e.props.venue ?? `${e.lat?.toFixed(3)},${e.lon?.toFixed(3)}`}|${e.start}|${e.props.venue ? '' : fold(e.title).slice(0, 14)}`;
  const uniq = list.filter((e) => { const k = key(e); if (seen.has(k)) return false; seen.add(k); return true; });
  return uniq.sort((a, b) => Number(!!b.props.venue) - Number(!!a.props.venue) || a.start! - b.start!).slice(0, max);
}
/** A ticket listing names its hall after the show ("Rituels - Opéra Bastille, Paris"). The place has its own line, so the title keeps the show. */
export const bare = (title: string) => title.replace(/\s+[-–]\s*\S.{1,80},\s*Paris\s*$/i, '').replace(/,\s*Paris\s*$/i, '').trim() || title;
const make = (source: string, id: string, o: { title: string; text?: string; place?: string; lat: number; lon: number; start: number; end: number; t: number; url?: string; kind: EventKind; price?: string }): CityEvent => {
  const v = venueOf(o.place, o.lat, o.lon), sport = v && ['stadium', 'arena'].includes(v.kind) && o.kind === 'sports';
  return { id: `${source}:${id}-${o.start / 60e3}`, kind: o.kind, source, title: caps(plain(o.place ? bare(o.title) : o.title, 120)), detail: o.text ? redact(plain(o.text, 260)) : undefined, lat: v?.lat ?? o.lat, lon: v?.lon ?? o.lon, place: v?.name ?? (o.place && caps(plain(o.place, 80))), t: o.t, start: o.start, end: o.end, severity: v && v.capacity > 5000 || sport ? 1 : 0, basis: 'scheduled', url: o.url, expires: o.end + 3600e3, props: { venue: v?.key, price: o.price } };
};

/** Medical appointments, dating walks and job sessions are listed as events; they are not a night out. */
const SKIP = /don du sang|randodate|stage permis|france travail/i;

const openagenda = defineAdapter({
  id: 'idf-openagenda',
  intervalMs: 4 * 3600e3,
  async poll(ctx) {
    const q = new URLSearchParams({ select: 'uid,canonicalurl,title_fr,description_fr,keywords_fr,updatedat,timings,location_coordinates,location_name,location_city,status,attendancemode,originagenda_title', where: 'lastdate_end>=now() and firstdate_begin<=now(days=+8) and in_bbox(location_coordinates,48.70,2.08,49.04,2.64)' });
    const rows = await ctx.json<any[]>('https://data.iledefrance.fr/api/explore/v2.1/catalog/datasets/evenements-publics-cibul/exports/json?' + q, { timeoutMs: 60e3 }), now = Date.now(), out: CityEvent[] = [], js = (s: unknown) => { try { return JSON.parse(String(s)); } catch { return undefined; } };
    for (const r of rows) {
      const c = r.location_coordinates; if (!c || !r.title_fr || !inBounds(c.lat, c.lon) || SKIP.test(r.originagenda_title ?? '') || js(r.attendancemode)?.id === 2 || js(r.status)?.id === 6) continue;
      // shortcut: a ticket-office listing our words cannot place is filed as a concert (right layer, but a guess), upgrade if the kind is ever printed
      for (const s of sessions((js(r.timings) ?? []).map((x: any) => ({ start: ts(x.begin), end: ts(x.end) })), now)) out.push(make('idf-openagenda', r.uid, { title: r.title_fr, text: r.description_fr, place: r.location_name, lat: c.lat, lon: c.lon, ...s, t: ts(r.updatedat) ?? now, url: r.canonicalurl, kind: /fnac|seeticket/i.test(r.originagenda_title ?? '') && kindOf(r.title_fr, r.description_fr, (r.keywords_fr ?? []).join(' ')) === 'community' ? 'concert' : kindOf(r.title_fr, r.description_fr, (r.keywords_fr ?? []).join(' ')) }));
    }
    if (!out.length) throw new Error('no events in the Île-de-France agenda');
    ctx.setEvents(best(out, 700));
  },
});

const quefaire = defineAdapter({
  id: 'que-faire-a-paris',
  intervalMs: 4 * 3600e3,
  async poll(ctx) {
    const q = new URLSearchParams({ select: 'id,url,title,lead_text,occurrences,address_name,lat_lon,price_type,updated_at,qfap_tags', where: 'date_end>=now()' });
    const rows = await ctx.json<any[]>('https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/que-faire-a-paris-/exports/json?' + q, { timeoutMs: 60e3 }), now = Date.now(), out: CityEvent[] = [];
    for (const r of rows) {
      const c = r.lat_lon; if (!c || !r.title || !r.occurrences || !inBounds(c.lat, c.lon) || (Math.abs(c.lat - 48.856578) < 1e-5 && Math.abs(c.lon - 2.351828) < 1e-5 && !/ville/i.test(r.address_name ?? ''))) continue;   // City Hall stands for "no address"
      // every time carries a fixed +02:00, winter included: the clock reading is Paris time, the offset is not
      const occ = String(r.occurrences).split(';').map((o) => o.split('_')).map(([a, b]) => ({ start: a ? localTime(a.slice(0, 19)) : undefined, end: b ? localTime(b.slice(0, 19)) : undefined }));
      for (const s of sessions(occ, now)) out.push(make('que-faire-a-paris', r.id, { title: r.title, text: r.lead_text, place: r.address_name, lat: c.lat, lon: c.lon, ...s, t: ts(r.updated_at) ?? now, url: r.url, kind: kindOf(r.qfap_tags, r.title), price: r.price_type === 'gratuit' ? 'Free' : undefined }));
    }
    if (!out.length) throw new Error('no dated events in Que faire à Paris');
    ctx.setEvents(best(out, 600));
  },
});

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const markets = defineAdapter({
  id: 'paris-markets',
  intervalMs: 3 * 3600e3,
  async poll(ctx) {
    let rows = ctx.cacheGet<any[]>('list');
    if (!rows) { rows = await ctx.json<any[]>('https://opendata.paris.fr/api/explore/v2.1/catalog/datasets/marches-decouverts/exports/json'); ctx.cacheSet('list', rows, DAY); }
    const now = Date.now(), out: CityEvent[] = [];
    for (const date of [localDate(now), localDate(now + DAY)]) {
      const d = new Date(date + 'T12:00:00Z').getUTCDay(), sfx = d === 0 ? 'dim' : d === 6 ? 'sam' : 'sem_1';
      for (const m of rows!) {
        if (+m[DAYS[d]] !== 1 || !m.geo_point_2d) continue;
        const a = m['h_deb_' + sfx], b = m['h_fin_' + sfx], start = a && localTime(`${date} ${a}`), end = b && localTime(`${date} ${b}`); if (!start || !end || end < now) continue;
        out.push({ id: `paris-markets:${m.id_marche}-${date}`, kind: 'market', source: 'paris-markets', title: caps(m.nom_long), detail: [m.produit && m.produit !== 'Alimentaire' ? m.produit : 'Food market', m.localisation && caps(m.localisation)].filter(Boolean).join(' · '), lat: m.geo_point_2d.lat, lon: m.geo_point_2d.lon, t: now, start, end, severity: 0, basis: 'scheduled', expires: end + 1800e3, props: {} });
      }
    }
    ctx.setEvents(out);
  },
});

/** Two home grounds stand side by side; a match without a published time keeps its date only and lights nothing. */
const football = defineAdapter({
  id: 'paris-football',
  intervalMs: 6 * 3600e3,
  async poll(ctx) {
    const now = Date.now(), out: CityEvent[] = [], at = { psg: venueOf('Parc des Princes')!, pfc: venueOf('Stade Jean-Bouin')! };
    const add = (id: string, home: 'psg' | 'pfc', away: string, comp: string, start: number, timed: boolean, t: number) => { const v = at[home], end = timed ? start + 2 * 3600e3 : start + DAY; if (end < now || start > now + 21 * DAY) return;
      out.push({ id: `paris-football:${id}`, kind: 'sports', source: 'paris-football', title: `${home === 'psg' ? 'Paris Saint-Germain' : 'Paris FC'} v ${away}`, detail: comp + (timed ? '' : ' · date and time to be confirmed'), lat: v.lat, lon: v.lon, place: v.name, t, start, end, severity: timed ? 1 : 0, basis: 'scheduled', expires: end + 3600e3, props: { venue: timed ? v.key : undefined, league: comp } }); };
    const d = new Date(now), y = d.getUTCFullYear() - (d.getUTCMonth() < 6 ? 1 : 0);                 // a season runs from summer to summer
    const [l1, cl] = await Promise.allSettled([ctx.json(`https://raw.githubusercontent.com/openfootball/football.json/master/${y}-${String(y + 1).slice(2)}/fr.1.json`), ctx.json<any[]>(`https://api.openligadb.de/getmatchdata/ucl/${y}`)]);
    if (l1.status === 'fulfilled') for (const m of l1.value.matches) { const home = m.team1 === 'Paris Saint-Germain FC' ? 'psg' : m.team1 === 'Paris FC' ? 'pfc' : undefined; if (home) add(`l1-${home}-${m.date}`, home, m.team2, 'Ligue 1', localTime(`${m.date} ${m.time ?? '00:00'}`)!, !!m.time, now); }
    if (cl.status === 'fulfilled') for (const m of cl.value) if (m.team1?.teamName === 'Paris St. Germain') add(`cl-${m.matchID}`, 'psg', m.team2.teamName, 'Champions League', ts(m.matchDateTimeUTC)!, true, ts(m.lastUpdateDateTime) ?? now);
    if (l1.status === 'rejected' && cl.status === 'rejected') throw l1.reason;
    ctx.setEvents(out);
  },
});

export default [openagenda, quefaire, markets, football];
