import { expect, it } from 'vitest';
import { venueOf, VENUES } from '../adapters/culture/_venues.ts';
import { bare } from '../adapters/culture/events.ts';

it('matches a venue only where the listing says it is', () => {
  const hall = VENUES.find((v) => /h.tel de ville/i.test(v.name)), o = VENUES.find((v) => v.key === 'olympia')!;
  expect(venueOf("L'OLYMPIA (Paris)")?.key).toBe('olympia');                                   // no position given: the name decides
  expect(venueOf("L'Olympia", o.lat + 0.001, o.lon)?.key).toBe('olympia');                     // about 110 m away: the same place
  expect(venueOf("L'Olympia", o.lat + 0.02, o.lon)).toBeUndefined();                           // 2 km away: another Olympia
  if (hall) expect(venueOf('Hôtel de ville de Montreuil', 48.8612, 2.4412)).toBeUndefined();
  expect(venueOf(undefined)).toBeUndefined();
});

it('keeps the show in a title that also names its hall', () => {
  expect(bare('Rituels - Opéra Bastille, Paris')).toBe('Rituels');
  expect(bare('Les Carnets du Sous-sol - La Comédie St-Michel - Grande Salle, Paris')).toBe('Les Carnets du Sous-sol');
  expect(bare('La Prochaine Fois Que Tu Mordras La Poussière -Trianon, Paris')).toBe('La Prochaine Fois Que Tu Mordras La Poussière');
  expect(bare('Cirque Le Roux, Entre Chiens et Louves, Paris')).toBe('Cirque Le Roux, Entre Chiens et Louves');
  expect(bare('Saint-Germain-des-Prés en fête')).toBe('Saint-Germain-des-Prés en fête');   // a hyphen inside a name is not a separator
  expect(bare('Paris')).toBe('Paris');
});
