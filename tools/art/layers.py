#!/usr/bin/env python3
"""Cut an approved figure (src/assets/art/figures/<id>.webp) into layers for the rig (src/ui/rig/), using a
colour-coded part map of the same picture (tools/art/part-map.py draws one).

The layers are the approved picture's own pixels: put back together untouched they are that picture exactly.
The map only says which pixel belongs to which part. Its regions are snapped to the drawn outlines, and
each layer is grown a little way under the parts in front of it, so nothing opens up when a part moves a
few pixels. Joints are measured from the parts (a shoulder is the top of an arm, a knee is where the shin meets
its thigh, a neck is where the head meets the chest), never set by hand.

Usage: python3 tools/art/layers.py <unit id> <map picture> [--debug out.png]
The unit's parts are listed in tools/art/kits.json. Writes src/assets/art/kits/<id>/<part>.webp and kit.json.
Needs: pillow numpy opencv-python-headless
"""
import sys, os, json
import numpy as np, cv2
from PIL import Image

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
GROW = 14  # how far a layer reaches under the parts in front of it, in pixels of the 512 figure


def align(shape, alpha):
    """The map is drawn over the picture but may sit a few pixels off or a few percent larger: find the fit."""
    H, W = alpha.shape
    best = (-1, 1.0, 0, 0)
    target = alpha > 0.5
    for s in np.arange(0.94, 1.061, 0.01):
        M0 = np.float32([[s, 0, (1 - s) * W / 2], [0, s, (1 - s) * H / 2]])
        scaled = cv2.warpAffine(shape.astype(np.uint8), M0, (W, H)) > 0
        for dy in range(-14, 15, 2):
            for dx in range(-14, 15, 2):
                moved = np.roll(np.roll(scaled, dy, 0), dx, 1)
                iou = (moved & target).sum() / max(1, (moved | target).sum())
                if iou > best[0]:
                    best = (iou, s, dx, dy)
    iou, s, dx, dy = best
    return np.float32([[s, 0, (1 - s) * W / 2 + dx], [0, s, (1 - s) * H / 2 + dy]]), iou


def main():
    unit, map_path = sys.argv[1], sys.argv[2]
    debug = sys.argv[sys.argv.index('--debug') + 1] if '--debug' in sys.argv else None
    spec = json.load(open(os.path.join(ROOT, 'tools/art/kits.json')))[unit]
    parts = spec['parts']
    fig = np.array(Image.open(os.path.join(ROOT, 'src/assets/art/figures', unit + '.webp')).convert('RGBA'))
    H, W = fig.shape[:2]
    rgb, alpha = fig[..., :3], fig[..., 3].astype(np.float32) / 255
    solid = alpha > 0.5
    m = np.array(Image.open(map_path).convert('RGB').resize((W, H), Image.LANCZOS)).astype(np.float32)
    M, iou = align(m.min(axis=2) < 215, alpha)
    m = cv2.warpAffine(m, M, (W, H), borderValue=(255, 255, 255))
    print(f'{unit}: map fits the picture with overlap {iou:.3f}')

    # Each map pixel goes to the nearest part colour. No part is black: a map often keeps black outlines.
    names = list(parts)
    cols = np.array([[int(parts[n]['colour'][i:i + 2], 16) for i in (1, 3, 5)] for n in names], np.float32)
    dist = np.linalg.norm(m[:, :, None, :] - cols[None, None], axis=3)
    near = dist.argmin(axis=2)
    sure = dist.min(axis=2) < 90
    markers = np.zeros((H, W), np.int32)
    for k, n in enumerate(names):
        region = ((near == k) & sure & solid).astype(np.uint8)
        thick = 5
        seed = cv2.erode(region, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (thick, thick)))
        markers[seed > 0] = k + 2
    markers[~cv2.dilate(solid.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool)] = 1
    # Watershed floods from the seeds and stops on strong edges: the ink lines between parts.
    cv2.watershed(cv2.GaussianBlur(rgb, (0, 0), 0.8), markers)
    label = np.where(markers >= 2, markers - 2, -1)
    # Ridge and stray pixels take the label of the nearest decided pixel.
    undecided = (label < 0) & solid
    if undecided.any():
        _, idx = cv2.distanceTransformWithLabels((label < 0).astype(np.uint8), cv2.DIST_L2, 3, labelType=cv2.DIST_LABEL_PIXEL)
        ys, xs = np.where(label >= 0)
        lut = np.zeros(idx.max() + 1, np.int32)
        lut[idx[ys, xs]] = label[ys, xs]
        label[undecided] = lut[idx[undecided]]
    label[~solid] = -1
    # A part is one piece (or as many as the spec allows): small islands join whatever surrounds them.
    for k, n in enumerate(names):
        cn, cl, st, _ = cv2.connectedComponentsWithStats((label == k).astype(np.uint8), connectivity=8)
        keep = sorted(range(1, cn), key=lambda i: -st[i, cv2.CC_STAT_AREA])[: parts[n].get('pieces', 1)]
        # A part cut in two by something held across it (a rifle over a chest) keeps both halves.
        total = sum(st[i, cv2.CC_STAT_AREA] for i in range(1, cn))
        keep += [i for i in range(1, cn) if i not in keep and st[i, cv2.CC_STAT_AREA] >= 0.12 * total]
        for i in range(1, cn):
            if i in keep:
                continue
            island = cl == i
            ring = cv2.dilate(island.astype(np.uint8), np.ones((5, 5), np.uint8)).astype(bool) & ~island & (label >= 0)
            if ring.any():
                label[island] = np.bincount(label[ring]).argmax()

    out_dir = os.path.join(ROOT, 'src/assets/art/kits', unit)
    os.makedirs(out_dir, exist_ok=True)
    for f in os.listdir(out_dir):
        os.remove(os.path.join(out_dir, f))
    kit = {'id': unit, 'name': spec['name'], 'size': W, 'faces': spec.get('faces', 'left'), 'parts': {}}
    mask = {n: label == k for k, n in enumerate(names)}
    z = {n: parts[n]['z'] for n in names}
    ell = cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * GROW + 1, 2 * GROW + 1))
    for n in names:
        own = mask[n]
        if not own.any():
            sys.exit(f'{unit}: no pixels for {n}')
        front = np.zeros((H, W), bool)
        for o in names:
            if z[o] > z[n]:
                front |= mask[o]
        grow = cv2.dilate(own.astype(np.uint8), ell).astype(bool) & front
        # Paint the hidden strip from the part's own edge colours.
        holes = (~own).astype(np.uint8)
        painted = cv2.inpaint(rgb, holes, 5, cv2.INPAINT_TELEA)
        far = cv2.distanceTransform((~own).astype(np.uint8), cv2.DIST_L2, 3)
        a = np.where(own, alpha, 0)
        a = np.where(grow, np.clip((GROW - far) / 5.0, 0, 1), a)
        ys, xs = np.where(a > 0.02)
        x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
        # The hidden strip darkens toward ink as it leaves the part, so what shows in a gap reads as shadow.
        shade = np.clip(far / GROW, 0, 1)[..., None] * 0.75
        strip = painted * (1 - shade) + np.array([27, 21, 17], np.float32) * shade
        rgba = np.dstack([np.where(own[..., None], rgb, strip), (a * 255).astype(np.uint8)])[y0:y1, x0:x1]
        Image.fromarray(rgba.astype(np.uint8), 'RGBA').save(os.path.join(out_dir, n + '.webp'), 'WEBP', quality=92, alpha_quality=100, method=6)
        oy, ox = np.where(own)
        top, bottom = oy.min(), oy.max()
        band = lambda lo, hi: (oy >= top + (bottom - top) * lo) & (oy <= top + (bottom - top) * hi)
        centre = lambda sel: [round(float(ox[sel].mean()), 1), round(float(oy[sel].mean()), 1)]
        kind = parts[n]['kind']
        parent = parts[n].get('parent')
        touch = None
        if parent:
            t = own & cv2.dilate(mask[parent].astype(np.uint8), np.ones((7, 7), np.uint8)).astype(bool)
            if t.sum() > 12:
                ty, tx = np.where(t)
                touch = [round(float(tx.mean()), 1), round(float(ty.mean()), 1)]
        if kind == 'arm':
            pivot = centre(band(0.05, 0.3))
        elif kind == 'thigh':
            pivot = centre(band(0, 0.3))
        elif kind == 'shin':
            # The knee: where the shin meets its thigh.
            pivot = touch or centre(band(0, 0.15))
        elif kind in ('chest', 'torso'):
            pivot = touch if kind == 'chest' and touch else [centre(band(0, 1))[0], centre(band(0.8, 1))[1]]
        elif kind == 'head':
            pivot = touch or centre(band(0.85, 1))
        else:
            pivot = touch or centre(band(0, 1))
        entry = {'kind': kind, 'x': int(x0), 'y': int(y0), 'w': int(x1 - x0), 'h': int(y1 - y0), 'z': z[n], 'pivot': pivot}
        if parent:
            entry['parent'] = parent
        if kind in ('arm', 'thigh', 'shin'):
            entry['end'] = centre(band(0.78, 1))
            entry['side'] = parts[n]['side']
        kit['parts'][n] = entry
        print(f'  {n}: {x1 - x0}x{y1 - y0} pivot {pivot}')
    json.dump(kit, open(os.path.join(out_dir, 'kit.json'), 'w'), indent=1)

    if debug:
        vis = (rgb * 0.35 + 255 * 0.65 * 0).astype(np.float32)
        for k, n in enumerate(names):
            vis[label == k] = vis[label == k] + cols[k] * 0.5
        vis = np.clip(vis, 0, 255).astype(np.uint8)
        for n in names:
            px, py = kit['parts'][n]['pivot']
            cv2.circle(vis, (int(px), int(py)), 5, (255, 255, 255), -1)
            cv2.circle(vis, (int(px), int(py)), 5, (0, 0, 0), 1)
        Image.fromarray(vis).resize((W * 2, H * 2), Image.NEAREST).save(debug)


if __name__ == '__main__':
    main()
