/** Venues, each placed from OpenStreetMap (© OpenStreetMap contributors, ODbL) on 2026-12-23. Capacities are the seating figures recorded
 *  in OpenStreetMap or Wikidata, 0 where neither has one. Columns: key, name, kind, capacity, lat, lon. */
import { distM } from '../../../../server/src/core/adapter.ts';

type Row = [key: string, name: string, kind: string, capacity: number, lat: number, lon: number];
const ROWS: Row[] = [
  ["parc-des-princes", "Parc des Princes", "stadium", 47930, 48.84137, 2.25305],
  ["stade-de-france", "Stade de France", "stadium", 81338, 48.92447, 2.36013],
  ["jean-bouin", "Stade Jean-Bouin", "stadium", 20000, 48.84332, 2.25295],
  ["roland-garros", "Roland-Garros, Court Philippe-Chatrier", "stadium", 15000, 48.84719, 2.24924],
  ["suzanne-lenglen", "Court Suzanne-Lenglen", "stadium", 10056, 48.84733, 2.24644],
  ["charlety", "Stade Charléty", "stadium", 20000, 48.81802, 2.34616],
  ["stade-bauer", "Stade Bauer", "stadium", 8000, 48.90612, 2.34110],
  ["duvauchelle", "Stade Dominique-Duvauchelle, Créteil", "stadium", 12150, 48.76795, 2.46165],
  ["yves-du-manoir", "Stade Yves-du-Manoir", "stadium", 14000, 48.93024, 2.24970],
  ["plenitude-arena", "Plenitude Arena", "arena", 32000, 48.89563, 2.22974],
  ["accor-arena", "Accor Arena", "arena", 19400, 48.83872, 2.37880],
  ["adidas-arena", "Adidas Arena", "arena", 8000, 48.89971, 2.36074],
  ["arena-grand-paris", "Arena Grand Paris", "arena", 0, 48.97642, 2.53012],
  ["coubertin", "Stade Pierre-de-Coubertin", "arena", 4835, 48.83545, 2.25656],
  ["zenith", "Zénith Paris La Villette", "music hall", 6238, 48.89418, 2.39317],
  ["olympia", "L'Olympia", "music hall", 0, 48.87024, 2.32836],
  ["la-cigale", "La Cigale", "music hall", 0, 48.88248, 2.34013],
  ["bataclan", "Bataclan", "music hall", 1694, 48.86304, 2.37065],
  ["elysee-montmartre", "Élysée Montmartre", "music hall", 1380, 48.88316, 2.34343],
  ["trianon", "Le Trianon", "music hall", 1091, 48.88309, 2.34303],
  ["casino-de-paris", "Casino de Paris", "music hall", 1800, 48.87845, 2.33051],
  ["moulin-rouge", "Moulin Rouge", "music hall", 850, 48.88411, 2.33236],
  ["folies-bergere", "Folies Bergère", "music hall", 1679, 48.87449, 2.34477],
  ["salle-pleyel", "Salle Pleyel", "concert hall", 1913, 48.87701, 2.30110],
  ["seine-musicale", "La Seine Musicale", "concert hall", 0, 48.82593, 2.22995],
  ["philharmonie", "Philharmonie de Paris", "concert hall", 0, 48.89191, 2.39419],
  ["palais-garnier", "Palais Garnier", "opera house", 1900, 48.87203, 2.33173],
  ["opera-bastille", "Opéra Bastille", "opera house", 2745, 48.85149, 2.37066],
  ["opera-comique", "Opéra-Comique", "opera house", 1100, 48.87111, 2.33784],
  ["champs-elysees-theatre", "Théâtre des Champs-Élysées", "theater", 1905, 48.86589, 2.30276],
  ["chatelet", "Théâtre du Châtelet", "theater", 2500, 48.85780, 2.34626],
  ["theatre-de-la-ville", "Théâtre de la Ville", "theater", 1000, 48.85730, 2.34805],
  ["comedie-francaise", "Comédie-Française, Salle Richelieu", "theater", 862, 48.86354, 2.33619],
  ["odeon", "Odéon-Théâtre de l'Europe", "theater", 800, 48.84950, 2.33872],
  ["chaillot", "Théâtre national de Chaillot", "theater", 1250, 48.86268, 2.28856],
  ["gaite-lyrique", "La Gaîté Lyrique", "arts center", 0, 48.86657, 2.35342],
  ["grand-rex", "Le Grand Rex", "cinema", 0, 48.87053, 2.34765],
  ["louvre", "Musée du Louvre", "museum", 0, 48.86115, 2.33586],
  ["orsay", "Musée d'Orsay", "museum", 0, 48.85992, 2.32653],
  ["orangerie", "Musée de l'Orangerie", "museum", 0, 48.86377, 2.32266],
  ["pompidou", "Centre Pompidou", "museum", 0, 48.86052, 2.35244],
  ["picasso", "Musée national Picasso-Paris", "museum", 0, 48.85988, 2.36209],
  ["rodin", "Musée Rodin", "museum", 0, 48.85465, 2.31592],
  ["carnavalet", "Musée Carnavalet", "museum", 0, 48.85768, 2.36272],
  ["quai-branly", "Musée du quai Branly", "museum", 0, 48.86098, 2.29780],
  ["petit-palais", "Petit Palais", "museum", 0, 48.86604, 2.31497],
  ["grand-palais", "Grand Palais", "museum", 0, 48.86615, 2.31227],
  ["palais-de-tokyo", "Palais de Tokyo", "museum", 0, 48.86411, 2.29641],
  ["louis-vuitton", "Fondation Louis Vuitton", "museum", 0, 48.87665, 2.26333],
  ["bourse-de-commerce", "Bourse de Commerce", "museum", 0, 48.86282, 2.34282],
  ["cite-des-sciences", "Cité des sciences et de l'industrie", "museum", 0, 48.89569, 2.38797],
  ["grande-galerie", "Grande Galerie de l'Évolution", "museum", 0, 48.84212, 2.35624],
  ["air-espace", "Musée de l'Air et de l'Espace", "museum", 0, 48.94720, 2.43379],
  ["catacombes", "Catacombes de Paris", "museum", 0, 48.83374, 2.33229],
  ["tour-eiffel", "Eiffel Tower", "landmark", 0, 48.85826, 2.29450],
  ["arc-de-triomphe", "Arc de Triomphe", "landmark", 0, 48.87378, 2.29504],
  ["notre-dame", "Notre-Dame de Paris", "landmark", 9000, 48.85294, 2.34987],
  ["sacre-coeur", "Sacré-Cœur", "landmark", 0, 48.88680, 2.34303],
  ["sainte-chapelle", "Sainte-Chapelle", "landmark", 0, 48.85540, 2.34501],
  ["pantheon", "Panthéon", "landmark", 0, 48.84619, 2.34607],
  ["invalides", "Hôtel des Invalides", "landmark", 0, 48.85595, 2.31255],
  ["tour-montparnasse", "Tour Montparnasse", "landmark", 0, 48.84211, 2.32198],
  ["grande-arche", "Grande Arche", "landmark", 0, 48.89256, 2.23587],
  ["saint-denis", "Basilique Saint-Denis", "landmark", 0, 48.93546, 2.35973],
  ["versailles", "Château de Versailles", "landmark", 0, 48.80443, 2.12158],
  ["hotel-de-ville", "Hôtel de Ville", "civic", 0, 48.85643, 2.35253],
  ["palais-bourbon", "Palais Bourbon", "civic", 0, 48.86161, 2.31825],
  ["bnf", "BnF François-Mitterrand", "library", 0, 48.83364, 2.37584],
  ["paris-expo", "Paris Expo Porte de Versailles", "convention center", 0, 48.82970, 2.28673],
  ["villepinte", "Paris Nord Villepinte", "convention center", 0, 48.97046, 2.52131],
  ["pere-lachaise", "Père Lachaise Cemetery", "garden", 0, 48.86114, 2.39418],
  ["gare-du-nord", "Gare du Nord", "station", 0, 48.88093, 2.35536],
  ["gare-de-l-est", "Gare de l'Est", "station", 0, 48.87688, 2.35946],
  ["gare-de-lyon", "Gare de Lyon", "station", 0, 48.84438, 2.37479],
  ["gare-saint-lazare", "Gare Saint-Lazare", "station", 0, 48.87703, 2.32503],
  ["gare-montparnasse", "Gare Montparnasse", "station", 0, 48.84088, 2.32009],
  ["luxembourg", "Jardin du Luxembourg", "park", 0, 48.84671, 2.33636],
  ["la-villette", "Parc de la Villette", "park", 0, 48.89348, 2.38933],
];
export interface Venue { key: string; name: string; kind: string; capacity: number; lat: number; lon: number }
export const VENUES: Venue[] = ROWS.map(([key, name, kind, capacity, lat, lon]) => ({ key, name, kind, capacity, lat, lon }));

/** Lower case, no accents, no punctuation: "L'Olympia" and "OLYMPIA (Paris)" both hold "olympia". */
export const fold = (s: string) => ` ${s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
/** Names the listings use that the venue's own name does not contain. */
const ALIAS: Record<string, string[]> = { 'plenitude-arena': ['paris la defense arena'], 'accor-arena': ['bercy arena'], zenith: ['zenith paris', 'zenith de paris', 'le zenith'], olympia: ['olympia'], bataclan: ['bataclan'], 'seine-musicale': ['seine musicale'], philharmonie: ['philharmonie'] };
const NAMES = VENUES.flatMap((v) => [v.name.split(',')[0], ...(ALIAS[v.key] ?? [])].map((n) => [fold(n).replace(/^ (l|la|le|les|the) /, ' '), v] as const)).sort((a, b) => b[0].length - a[0].length);
/** The venue a listing names. Given the listing's own position, the venue must be there too: "Hôtel de ville de Montreuil" is not Paris City Hall. */
export function venueOf(name: string | undefined, lat?: number, lon?: number): Venue | undefined {
  if (!name) return undefined; const f = fold(name), v = NAMES.find(([n]) => f.includes(n))?.[1];
  return v && lat != null && lon != null && distM(v.lat, v.lon, lat, lon) > (v.kind === 'park' ? 900 : 300) ? undefined : v;
}
