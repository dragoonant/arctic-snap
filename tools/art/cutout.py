#!/usr/bin/env python3
"""Cut every mech picture (src/assets/art/mechs/<id>.jpg) out of its paper background.

Method: rembg (isnet-general-use) gives the body mask; then the concrete floor and its shadow are removed
by colour in the band at the feet, thin crack lines by an opening, and thin mech parts (lances, antennae,
cables, drones) are restored above the ground band by geodesic growth. Edge fringe is darkened to ink.
The result is shifted so the feet touch the bottom edge of a 512x512 WebP with alpha, centred on x.

Usage: python3 tools/art/cutout.py [id ...]       (default: all)
Needs: pillow numpy opencv-python-headless rembg onnxruntime (the isnet-general-use model downloads on first run)
"""
import sys, glob, os
import numpy as np, cv2
from PIL import Image
from rembg import remove, new_session

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
SRC = os.path.join(ROOT, 'src/assets/art/mechs')
DST = os.path.join(ROOT, 'src/assets/art/figures')
INK = np.array([27, 21, 17], np.float32)


_session = None


def cutout(path):
    global session
    session = _session
    rgb = np.array(Image.open(path).convert('RGB'))
    H, W, _ = rgb.shape
    f = rgb.astype(np.float32)
    lum = f @ np.array([.299, .587, .114], np.float32)
    # paper level: median of the border ring
    ring = np.concatenate([lum[:6].ravel(), lum[-6:].ravel(), lum[:, :6].ravel(), lum[:, -6:].ravel()])
    paper = np.median(ring)
    mx, mn = f.max(2), f.min(2)
    sat = (mx - mn)
    hsv = cv2.cvtColor(rgb, cv2.COLOR_RGB2HSV)
    ink_all = ((lum < paper - 70) | (hsv[..., 1] > 90) | (lum < 70)).astype(np.uint8)
    # salient-object model gives the body; our own rules below remove the ground it drags along
    sal = np.array(remove(Image.fromarray(rgb), session=session).split()[-1]).astype(np.float32) / 255
    fg = (sal > 0.5).astype(np.uint8)
    # ground shadow: low-saturation mid grey below the feet line
    ysf = np.where(fg.any(1))[0]
    fy, ty = ysf.max(), ysf.min()
    gband = fy - int((fy - ty) * 0.16)
    rr, bb = f[..., 0], f[..., 2]
    ground = (sat < 30) & (lum > 62) & (lum < 120) & (bb < rr + 6)  # the soft shadow on the floor
    ground[:gband] = False
    fg[ground] = 0
    # remove cracks: thin things via opening, then restore thin parts above the ground band
    core = cv2.morphologyEx(fg, cv2.MORPH_OPEN, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (9, 9)))
    cn, cl, st, _ = cv2.connectedComponentsWithStats(core, connectivity=8)
    if cn <= 1:
        return None
    areas = st[1:, cv2.CC_STAT_AREA]
    big = areas.max()
    keep = np.zeros_like(core)
    for i in range(1, cn):
        if st[i, cv2.CC_STAT_AREA] >= max(150, big * 0.012):
            keep[cl == i] = 1
    ys = np.where(keep.any(1))[0]
    foot = ys.max()
    top = ys.min()
    band = foot - int((foot - top) * 0.10)  # below this y thin things are cracks
    restrict = np.maximum(fg, cv2.dilate(ink_all, np.ones((3, 3), np.uint8)))
    restrict[band:] = 0
    restrict = np.maximum(restrict, keep)
    cur = keep.copy()
    k = np.ones((3, 3), np.uint8)
    for _ in range(60):  # geodesic dilation, 60 px reach for lances and antennae
        nxt = cv2.dilate(cur, k) & restrict
        if (nxt == cur).all():
            break
        cur = nxt
    mask = cur.astype(np.float32)
    # fill pinholes inside the figure
    inv = (mask == 0).astype(np.uint8)
    nn, ll = cv2.connectedComponents(inv, connectivity=4)
    outside = set(np.unique(np.concatenate([ll[0], ll[-1], ll[:, 0], ll[:, -1]])))
    holes = ~np.isin(ll, list(outside)) & (inv > 0)
    # holes smaller than 400 px are filled (gaps between legs stay open)
    hn, hl, hs, _ = cv2.connectedComponentsWithStats(holes.astype(np.uint8), connectivity=4)
    for i in range(1, hn):
        if hs[i, cv2.CC_STAT_AREA] < 400:
            mask[hl == i] = 1
    alpha = cv2.GaussianBlur(mask, (0, 0), 0.8)
    alpha = np.clip((alpha - 0.25) / 0.5, 0, 1)
    # edge colour: pull light fringe pixels toward ink so nothing glows on dark floors
    edge = np.clip(1 - cv2.erode(mask, np.ones((5, 5), np.uint8)), 0, 1) * (mask > 0)
    edge = cv2.GaussianBlur(edge, (0, 0), 0.8)
    out = f * (1 - edge[..., None] * 0.55) + INK * (edge[..., None] * 0.55)
    rgba = np.dstack([np.clip(out, 0, 255), alpha * 255]).astype(np.uint8)
    # shift: feet on the bottom edge, bbox centred on x
    ys, xs = np.where(alpha > 0.5)
    y1, x0, x1 = ys.max(), xs.min(), xs.max()
    canvas = np.zeros((H, W, 4), np.uint8)
    dx = int(W / 2 - (x0 + x1) / 2)
    dy = H - 2 - y1
    M = np.float32([[1, 0, dx], [0, 1, dy]])
    canvas = cv2.warpAffine(rgba, M, (W, H), flags=cv2.INTER_LINEAR, borderValue=(0, 0, 0, 0))
    return canvas


def main():
    global _session
    _session = new_session('isnet-general-use')
    ids = sys.argv[1:] or [os.path.basename(p)[:-4] for p in sorted(glob.glob(os.path.join(SRC, '*.jpg')))]
    os.makedirs(DST, exist_ok=True)
    for i in ids:
        c = cutout(os.path.join(SRC, i + '.jpg'))
        if c is None:
            print('FAILED', i)
            continue
        Image.fromarray(c, 'RGBA').save(os.path.join(DST, i + '.webp'), 'WEBP', quality=88, alpha_quality=95, method=6)
        print('ok', i)


if __name__ == '__main__':
    main()
