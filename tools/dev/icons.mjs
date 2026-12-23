// Every icon of the interface and of the map marks, from one family: Solar Icons by 480 Design, outline style (CC BY 4.0).
//   node tools/dev/icons.mjs     writes web/src/ui/icons.ts
// To swap an icon, change its Solar name here and run this again. Browse the set: https://icones.js.org/collection/solar
import { writeFileSync } from 'node:fs';
const PICK = {
  // interface
  search: 'magnifier', layers: 'layers-minimalistic', places: 'map-point', time: 'clock-circle', film: 'clapperboard-play', cog: 'settings', info: 'info-circle',
  now: 'play-stream', x: 'close', play: 'play', pause: 'pause', down: 'alt-arrow-down', trash: 'trash-bin-minimalistic', eye: 'eye', snow: 'snowflake',
  // map marks and the layer list (web/src/live/layers.ts names them)
  train: 'tram', bus: 'bus', plane: 'airplane', boat: 'ship', car: 'car', T: 'record', alert: 'danger-triangle', wave: 'water', anchor: 'anchor', star: 'star',
  cloud: 'cloud', camera: 'videocamera', cone: 'forbidden-circle', bike: 'bicycle', bolt: 'bolt', dot: 'map-point', ball: 'football', note: 'music-note-3', book: 'book',
  flag: 'flag', venue: 'ticket', art: 'palette', crane: 'sledgehammer', gavel: 'gavel', bird: 'bird', sensor: 'station-minimalistic', drop: 'waterdrop',
  // one kind of thing inside a layer (web/src/live/layers.ts KIND_ICON): a play and a film do not share the concert's note
  masks: 'masks', clap: 'clapperboard-open', confetti: 'confetti-minimalistic', sparkle: 'stars', museum: 'bank', mic: 'microphone-3', cap: 'square-academic-cap', stall: 'shop-2',
  people: 'users-group-rounded', megaphone: 'megaphone', moon: 'moon-stars', satellite: 'satellite', rocket: 'rocket', charge: 'electric-refueling', garage: 'garage', storm: 'cloud-storm', wind: 'wind',
};
const names = [...new Set(Object.values(PICK))].map((n) => n + '-outline');
const r = await fetch('https://api.iconify.design/solar.json?icons=' + names.join(','), { headers: { 'user-agent': 'open-data-client/1.0' } });
if (!r.ok) throw new Error('Iconify answered ' + r.status);
const set = await r.json(), out = {};
for (const [k, n] of Object.entries(PICK)) {
  const id = n + '-outline', body = (set.icons[id] ?? set.icons[set.aliases?.[id]?.parent])?.body;
  if (!body) throw new Error(`Solar has no ${id}`);
  // The page draws paths and nothing else, so an icon made of anything more must fail here and not lose a piece on screen.
  const paths = []; let even = 0;
  for (const t of body.match(/<[^>]+>/g)) {
    if (/^<g\b/.test(t)) even += /evenodd/.test(t) ? 1 : 0;
    else if (/^<\/g>/.test(t)) even = 0;
    else if (/^<path\b/.test(t) && !/stroke=/.test(t)) paths.push(even || /evenodd/.test(t) ? [/\sd="([^"]+)"/.exec(t)[1], 1] : [/\sd="([^"]+)"/.exec(t)[1]]);
    else throw new Error(`${id}: ${t.slice(0, 50)} is not a plain filled path`);
  }
  // a hundredth of a unit on a 24 unit grid is finer than any screen shows, and it makes the file a third smaller
  out[k] = paths.map(([d, e]) => { d = d.replace(/\d+\.\d{3,}/g, (x) => String(+(+x).toFixed(2))); return e ? [d, 1] : [d]; });
}
writeFileSync(new URL('../../web/src/ui/icons.ts', import.meta.url),
  `// Written by tools/dev/icons.mjs: change an icon there, not here.\n// Solar Icons by 480 Design, licensed under CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/). Source: https://www.figma.com/community/file/1166831539721848736\n/** Each icon on a 24 by 24 grid: its filled paths, and 1 where a path is filled by the even-odd rule. */\nexport const ICONS: Record<string, [d: string, evenodd?: 1][]> = ${JSON.stringify(out).replace(/"(\w+)":\[\[/g, '\n  $1: [[')}\n;\n`);
console.log(Object.keys(out).length + ' icons written');
