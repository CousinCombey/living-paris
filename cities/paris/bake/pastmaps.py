"""Maps and air photographs of Paris in earlier years, as a list the engine can lay on the ground.   pastmaps.py <OUT>  ->  <OUT>/past/maps.json
Nothing is copied but the list: each map stays where its keeper serves it, and the server relays its tiles on request (server/src/main.ts, /city/past/...).
Air photographs and national maps: IGN Geoplateforme, Licence Ouverte. City plans: public-domain scans on Wikimedia Commons, georeferenced by volunteers of the
Wikimaps Warper; a map's box is where it has paper, because outside it the servers answer with an empty picture. Checked by hand 2026-12-23."""
import hashlib, json, os, sys
OUT = sys.argv[1]; os.makedirs(OUT + '/past', exist_ok=True); ALL = [2.08, 48.70, 2.64, 49.04]
ign = lambda layer, style, fmt, tms: f'https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER={layer}&STYLE={style}&FORMAT=image/{fmt}&TILEMATRIXSET={tms}&TILEMATRIX={{z}}&TILECOL={{x}}&TILEROW={{y}}'
O, G = 'ORTHOIMAGERY.ORTHOPHOTOS', 'GEOGRAPHICALGRIDSYSTEMS.'
rows = [  # id, year, name, url, z, box, is a photograph
    ('ign-1949', 1949, 'Air photographs, summer 1949', ign(O + '.1950-1965', 'BDORTHOHISTORIQUE', 'png', 'PM_0_18'), [10, 18], ALL, 1),
    ('ign-1965', 1965, 'Air photographs, 1965', ign(O + '.1965-1980', 'BDORTHOHISTORIQUE', 'png', 'PM_3_18'), [10, 18], [2.145, 48.69, 2.615, 49.013], 1),
    ('ign-2000', 2000, 'Air photographs, 2000', ign(O + '2000', 'normal', 'jpeg', 'PM_6_18'), [10, 18], ALL, 1),
    ('ign-2003', 2003, 'Air photographs, 2003', ign(O + '2000-2005', 'normal', 'jpeg', 'PM_6_18'), [12, 18], ALL, 1),
    ('ign-2008', 2008, 'Air photographs, 2008', ign(O + '2006-2010', 'normal', 'jpeg', 'PM_6_18'), [10, 18], ALL, 1),
    ('ign-2014', 2014, 'Air photographs, 2014', ign(O + '2011-2015', 'normal', 'jpeg', 'PM_6_18'), [10, 18], ALL, 1),
    ('ign-2018', 2018, 'Air photographs, 2018: Notre-Dame before the fire', ign(O + '2016-2020', 'normal', 'jpeg', 'PM_6_19'), [10, 19], ALL, 1),
    ('ign-2021', 2021, 'Air photographs, 2021: Notre-Dame under its tarpaulins', ign(O + '2021-2023', 'normal', 'jpeg', 'PM_6_19'), [10, 19], ALL, 1),
    ('ign-2024', 2024, 'Air photographs, 2024', ign(O + '2024', 'normal', 'jpeg', 'PM_6_19'), [10, 19], ALL, 1),
    ('cassini', 1756, 'Carte de Cassini', ign('BNF-IGNF_GEOGRAPHICALGRIDSYSTEMS.CASSINI', 'normal', 'png', 'PM_6_14'), [10, 14], ALL, 0),
    ('etat-major', 1840, "Carte de l'état-major, surveyed 1825 to 1866", ign(G + 'ETATMAJOR40', 'normal', 'jpeg', 'PM_6_15'), [10, 15], ALL, 0),
    ('carte-1906', 1906, 'Carte de France, 1906', ign(G + '1900TYPEMAPS', 'normal', 'jpeg', 'PM_10_15'), [10, 15], [2.14, 48.74, 2.64, 49.04], 0),
    ('carte-1957', 1957, 'Carte de France au 1:50 000, sheets of 1954 to 1959', ign(G + 'MAPS.SCAN50.1950', 'SCAN50_1950', 'jpeg', 'PM_3_15'), [10, 15], ALL, 0),
]
credit = {'cassini': 'Archives nationales and IGN, from the originals at the Bibliothèque nationale de France'}
maps = [dict(id=i, year=y, name=n, credit=credit.get(i, 'IGN'), url=u, b=b, z=z, photo=bool(p)) for i, y, n, u, z, b, p in rows]
for n, year, name, who, b, z in [
    (2704, 1550, 'Truschet and Hoyau, drawn in perspective, positions approximate', 'Basel University Library', [2.3145, 48.8261, 2.3811, 48.8678], 17),
    (1366, 1657, 'Plan de Paris, drawn in perspective, positions approximate', 'Geheugen van Nederland', [2.3011, 48.8305, 2.3884, 48.8790], 17),
    (3115, 1705, 'De Fer, huitième plan de Paris', 'David Rumsey Map Collection', [2.2907, 48.8241, 2.4019, 48.8905], 18),
    (5985, 1739, "Turgot's bird's-eye plan, positions approximate", 'Leventhal Map Center', [2.2962, 48.8227, 2.3974, 48.8899], 19),
    (6003, 1792, 'Paris in the Revolution, 1790 to 1794, drawn in 1887', 'Paris Musées', [2.2718, 48.8217, 2.4169, 48.8967], 18),
    (10524, 1814, 'Picquet, plan routier de Paris', 'Barry Lawrence Ruderman Antique Maps', [2.2696, 48.8272, 2.4185, 48.8873], 18),
    (6101, 1834, 'Jacoubet, plan de Paris', 'Paris Musées', [2.2750, 48.8261, 2.4089, 48.8939], 18),
    (5377, 1868, 'Atlas administratif des 20 arrondissements', 'David Rumsey Map Collection', [2.2479, 48.8153, 2.4218, 48.9048], 19),
    (9832, 1870, 'Deschamps, plan de Paris', 'Barry Lawrence Ruderman Antique Maps', [2.2070, 48.8073, 2.4174, 48.9097], 18),
    (5738, 1871, 'Paris in May 1871, the army against the Commune', 'Paris Musées', [2.2204, 48.7944, 2.4479, 48.9090], 18),
    (6242, 1926, 'Guilmin, plan de Paris', 'Bibliothèque nationale de France', [2.2502, 48.8144, 2.4170, 48.9038], 18),
    (6050, 1937, 'Dufrénoy, plan de Paris', 'Wikimedia Commons', [2.2252, 48.8073, 2.4393, 48.9104], 18)]:
    maps.append(dict(id=f'commons-{n}', year=year, name=name, credit=f'{who}, via Wikimedia Commons' if who != 'Wikimedia Commons' else who, url=f'https://warper.wmflabs.org/maps/tile/{n}/{{z}}/{{x}}/{{y}}.png', b=b, z=[12, z], photo=False))
maps.sort(key=lambda m: (m['year'], m['id'])); v = hashlib.sha256(json.dumps(maps, sort_keys=True).encode()).hexdigest()[:10]
json.dump({'v': v, 'maps': maps}, open(OUT + '/past/maps.json', 'w'), separators=(',', ':'), ensure_ascii=False); print(len(maps), 'maps,', maps[0]['year'], 'to', maps[-1]['year'], '| version', v)
