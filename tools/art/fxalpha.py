"""Turns effect pictures painted on black into transparent WebP: brightness becomes alpha, colour is un-multiplied.
Usage: python3 tools/art/fxalpha.py <raw dir> <out dir> id-n[:newname] ..."""
import sys, os
import numpy as np
from PIL import Image
raw, out = sys.argv[1], sys.argv[2]
os.makedirs(out, exist_ok=True)
for spec in sys.argv[3:]:
    src, _, name = spec.partition(':')
    name = name or src
    kind = src.split('-')[0]
    a = np.asarray(Image.open(f'{raw}/{src}.png').convert('RGB')).astype(np.float32) / 255
    if kind == 'muzzle':  # drop the painted barrel stub on the left
        cols = np.where(a.max(axis=2).max(axis=0) > 0.2)[0]
        a[:, : cols[0] + int((cols[-1] - cols[0]) * 0.1)] = 0
    m = a.max(axis=2)
    alpha = np.clip((m - 0.06) / (0.5 if kind in ('smoke', 'scorch') else 0.75), 0, 1)
    rgb = np.clip(a / np.maximum(m, 1e-3)[..., None] * np.maximum(m, 0.35)[..., None] if kind != 'scorch' else a * 0 + 0.07, 0, 1)
    if kind == 'scorch': alpha *= 0.8
    im = Image.fromarray((np.dstack([rgb, alpha]) * 255).astype(np.uint8), 'RGBA')
    im = im.crop(im.getchannel('A').point(lambda v: 255 if v > 12 else 0).getbbox())
    im.thumbnail((384, 384) if kind == 'flame' else (256, 256), Image.LANCZOS)
    im.save(f'{out}/{name}.webp', quality=88, method=6)
    print(name, im.size)
