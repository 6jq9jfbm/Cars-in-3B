import os, csv
from PIL import Image

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
rows = list(csv.DictReader(open(os.path.join(root, 'scripts/art_gap_priority.csv'), encoding='utf-8-sig')))
bad = []
for r in rows:
    sprite = (r['planned_sprite'] or r['id']).strip()
    p = os.path.join(root, 'public/assets/cars', sprite + '.webp')
    im = Image.open(p)
    w, h = im.size
    rgba = im.convert('RGBA')
    bbox = rgba.getbbox()
    alpha = rgba.getchannel('A')
    opaque = sum(1 for v in alpha.getdata() if v > 8) / (w * h)
    bottom_gap = h - bbox[3] if bbox else -1
    top_gap = bbox[1] if bbox else -1
    left_gap = bbox[0] if bbox else -1
    right_gap = w - bbox[2] if bbox else -1
    flags = []
    if (w, h) != (800, 400): flags.append(f'size {w}x{h}')
    if not bbox: flags.append('EMPTY')
    if bottom_gap != 24: flags.append(f'bottom_gap {bottom_gap}')
    if min(left_gap, right_gap, top_gap) < 6: flags.append(f'edge_touch L{left_gap} R{right_gap} T{top_gap}')
    if opaque < 0.05: flags.append(f'too_sparse {opaque:.2%}')
    if opaque > 0.75: flags.append(f'too_full {opaque:.2%}')
    status = 'OK' if not flags else 'CHECK'
    if flags: bad.append((sprite, flags))
    print(f'{status:<5} {sprite:<24} bbox={bbox} bottom={bottom_gap} opaque={opaque:.1%} {"; ".join(flags)}')

print('\nissues:', len(bad))
for s, f in bad: print(' ', s, f)