import json, os
from collections import Counter, defaultdict

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
am = json.load(open(os.path.join(root, 'src/data/assetManifest.json'), encoding='utf-8'))
cars = set(am['cars']); sils = set(am['silhouettes'])
models = []
mdir = os.path.join(root, 'src/data/models')
for f in sorted(os.listdir(mdir)):
    if not f.endswith('.json') or f == 'manifest.json':
        continue
    d = json.load(open(os.path.join(mdir, f), encoding='utf-8'))
    for m in (d['models'] if isinstance(d, dict) else d):
        models.append(m)

def status(m):
    sid = (m.get('sprite_id') or '').strip()
    fb = (m.get('fallback_tpl') or '').strip()
    if sid in cars: return 'car'
    if sid in sils: return 'sil'
    if fb in sils: return 'tpl'
    return 'none'

st = Counter(status(m) for m in models)
print('status:', dict(st), 'total', len(models))
used = Counter(m['sprite_id'] for m in models if m.get('sprite_id') in cars)
print('distinct car sprites used:', len(used), 'models with car art:', sum(used.values()))
print('shared art (sprite used by >1 model):', sum(1 for s, c in used.items() if c > 1), 'sprites')
print('unused manifest cars:', sorted(cars - set(used)))

dead = [m for m in models if (m.get('sprite_id') or '').strip() and m['sprite_id'] not in cars and m['sprite_id'] not in sils]
print('planned-but-missing sprite files:', len(dead), sorted({m['sprite_id'] for m in dead}))

rates = {'N': 0.69, 'R': 0.23, 'SR': 0.062, 'SSR': 0.016, 'UR': 0.002}
art = 0
for r, p in rates.items():
    pool = [m for m in models if m['rarity'] == r]
    a = sum(1 for m in pool if status(m) == 'car')
    print(f'{r:<3} pool={len(pool):>4} art={a:>4} ({a/len(pool)*100:.1f}%)')
    art += p * a / len(pool)
print('expected pull share showing photo:', round(art * 100, 1), '%')

by_rar = Counter()
for m in models:
    if status(m) != 'car':
        by_rar[m['rarity']] += 1
print('lacking art by rarity:', dict(by_rar), 'total', sum(by_rar.values()))

# verify the 36 legend counterparts
import re
legends = open(os.path.join(root, 'src/data/legends.js'), encoding='utf-8').read()
ids = re.findall(r"modelId:\s*'([^']+)'", legends)
byid = {m['id']: m for m in models}
miss = [i for i in ids if i in byid and status(byid[i]) != 'car']
print('legend counterparts lacking art:', miss)