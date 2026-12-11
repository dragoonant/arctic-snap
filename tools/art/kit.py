#!/usr/bin/env python3
"""Cut a parts sheet (pieces of one machine on flat magenta, made by tools/art/kit-sheets.py) into separate
transparent pictures for the layered figures (src/ui/rig.ts).

Usage: python3 tools/art/kit.py <kit id> <sheet.jpg> <rows> <name|-> [<name|-> ...]
Pieces are found as connected shapes, read row by row, left to right, and saved under the names given
('-' skips a piece) as src/assets/art/kits/<kit id>/<name>.webp at half the sheet's size.
Needs: pillow numpy opencv-python-headless
"""
import sys, os
import numpy as np, cv2
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SCALE = 0.5


def main():
    kit, sheet, rows, names = sys.argv[1], sys.argv[2], int(sys.argv[3]), sys.argv[4:]
    rgb = np.array(Image.open(sheet).convert('RGB')).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    # How magenta a pixel is: 1 on the background, 0 on ink and paint.
    m = np.clip((np.minimum(r, b) - g) / 200.0, 0, 1)
    bg = (m > 0.55).astype(np.uint8)
    fg = 1 - bg
    # A sheet sometimes comes back with ruled lines between its cells: a row or column that is ink almost all the way across.
    for axis in (0, 1):
        full = fg.mean(axis=1 - axis) > 0.97
        k = 0
        while k < len(full):
            if not full[k]:
                k += 1
                continue
            end = k
            while end < len(full) and full[end]:
                end += 1
            if end - k <= 24:  # a line, not a piece
                sl = slice(max(0, k - 4), end + 4)
                if axis == 0:
                    fg[sl, :] = 0; bg[sl, :] = 1
                else:
                    fg[:, sl] = 0; bg[:, sl] = 1
            k = end
    fg = cv2.morphologyEx(fg, cv2.MORPH_OPEN, np.ones((5, 5), np.uint8))
    n, lab, st, cen = cv2.connectedComponentsWithStats(fg, connectivity=8)
    H, W = fg.shape
    comps = [i for i in range(1, n) if st[i, cv2.CC_STAT_AREA] > H * W * 0.004]
    comps.sort(key=lambda i: cen[i][1])
    # Split into rows at the largest gaps between centres.
    gaps = sorted(range(1, len(comps)), key=lambda k: cen[comps[k]][1] - cen[comps[k - 1]][1], reverse=True)[: rows - 1]
    order, start = [], 0
    for cut in sorted(gaps) + [len(comps)]:
        order += sorted(comps[start:cut], key=lambda i: cen[i][0])
        start = cut
    if len(order) != len(names):
        sys.exit(f'{sheet}: found {len(order)} pieces, {len(names)} names given')
    # Soft edge: only pixels next to the background may be part see-through; the background colour is taken back out of them.
    near = cv2.dilate(bg, np.ones((7, 7), np.uint8)) > 0
    alpha = np.where(near, np.clip((0.9 - m) / 0.75, 0, 1), 1.0) * (1 - bg * (m <= 0.55))
    a3 = np.maximum(alpha, 0.05)[..., None]
    unmixed = (rgb - (1 - alpha[..., None]) * np.array([255, 0, 255], np.float32)) / a3
    out_rgb = np.where(near[..., None], np.clip(unmixed, 0, 255), rgb)
    dst = os.path.join(ROOT, 'src/assets/art/kits', kit)
    os.makedirs(dst, exist_ok=True)
    for i, name in zip(order, names):
        if name == '-':
            continue
        own = cv2.dilate((lab == i).astype(np.uint8), np.ones((9, 9), np.uint8)) > 0
        x, y, w, h = st[i, cv2.CC_STAT_LEFT], st[i, cv2.CC_STAT_TOP], st[i, cv2.CC_STAT_WIDTH], st[i, cv2.CC_STAT_HEIGHT]
        x0, y0, x1, y1 = max(0, x - 6), max(0, y - 6), min(W, x + w + 6), min(H, y + h + 6)
        a = (alpha * own)[y0:y1, x0:x1]
        rgba = np.dstack([out_rgb[y0:y1, x0:x1], a * 255]).astype(np.uint8)
        im = Image.fromarray(rgba, 'RGBA')
        im = im.resize((round(im.width * SCALE), round(im.height * SCALE)), Image.LANCZOS)
        im.save(os.path.join(dst, name + '.webp'), 'WEBP', quality=90, alpha_quality=95, method=6)
        print(f'{kit}/{name} {im.width}x{im.height}')


if __name__ == '__main__':
    main()
