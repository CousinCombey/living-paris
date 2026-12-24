"""What the building cards need beyond IGN's map, once each; delete a file to refresh it.
  fetch_records.py <G>/records
    ban<departement>.csv.gz    every address, from the Base Adresse Nationale (Licence Ouverte 2.0)
    mh.csv                     protected monuments, from the Ministry of Culture's Mérimée base (Licence Ouverte 2.0)"""
import os, sys, requests

OUT = sys.argv[1]; os.makedirs(OUT, exist_ok=True); H = {'User-Agent': 'open-data-client/1.0'}
FILES = {f'ban{d}.csv.gz': f'https://adresse.data.gouv.fr/data/ban/adresses/latest/csv/adresses-{d}.csv.gz' for d in ('75', '77', '78', '91', '92', '93', '94', '95')}
FILES['mh.csv'] = 'https://www.data.gouv.fr/api/1/datasets/r/3a52af4a-f9da-4dcc-8110-b07774dfb3bc'
for name, url in FILES.items():
    f = f'{OUT}/{name}'
    if os.path.exists(f) and os.path.getsize(f): continue
    print('downloading', url, flush=True)
    with requests.get(url, headers=H, stream=True, timeout=60) as r:
        r.raise_for_status()
        with open(f + '.part', 'wb') as o:
            for b in r.iter_content(1 << 20): o.write(b)
    os.replace(f + '.part', f)
