#!/usr/bin/env python3
"""Draw the colour-coded part map of an approved figure, for tools/art/layers.py to cut it by.

The image model repaints the figure in place as flat colours, one per part, as listed for the unit in
tools/art/kits.json (`colour` and `says`). No part may be black: the map often keeps black outlines, and a
black part then spreads along them. Look at the map before cutting; ask again if a part is missing.

Usage: python3 tools/art/part-map.py <unit id> <out.jpg>
Needs: pillow, and a session whose network signs requests to generativelanguage.googleapis.com (no key in
this file). The map is a working file and stays out of the repo.
"""
import sys, os, io, json, base64, urllib.request
from PIL import Image

MODEL = 'gemini-3-pro-image'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')
HEAD = ('Edit the attached picture into a flat colour-coded part map of the same machine. Keep the machine exactly where it is, '
        'at exactly the same size, pose and outline: every pixel of the machine stays in the same place. Replace all shading, paint, '
        'rust and line work with solid flat colours, one colour per part, with no outlines at all, no black lines anywhere, no gradients '
        'and no texture. The background stays pure white. Colours:')
TAIL = 'Every part of the machine must be covered by exactly one of these colours, and the colours meet edge to edge along the drawn boundaries between the parts.'


def main():
    unit, out = sys.argv[1], sys.argv[2]
    parts = json.load(open(os.path.join(ROOT, 'tools/art/kits.json')))[unit]['parts']
    fig = Image.open(os.path.join(ROOT, 'src/assets/art/figures', unit + '.webp')).convert('RGBA')
    page = Image.new('RGB', fig.size, (255, 255, 255))
    page.paste(fig, (0, 0), fig)
    if len(parts) == 1:
        # One part is the whole figure: no need to ask.
        flat = Image.new('RGB', fig.size, (255, 255, 255))
        flat.paste(Image.new('RGB', fig.size, next(iter(parts.values()))['colour']), (0, 0), fig.getchannel('A').point(lambda a: 255 if a > 127 else 0))
        flat.save(out)
        print('saved', out)
        return
    buf = io.BytesIO()
    page.resize((1024, 1024), Image.LANCZOS).save(buf, 'PNG')
    prompt = HEAD + '\n' + '\n'.join(f"- {p['says']}: {p['colour']}" for p in parts.values()) + '\n' + TAIL
    body = {
        'contents': [{'parts': [{'inlineData': {'mimeType': 'image/png', 'data': base64.b64encode(buf.getvalue()).decode()}}, {'text': prompt}]}],
        # A square canvas, like the figure: the model then edits in place instead of composing a new picture.
        'generationConfig': {'responseModalities': ['IMAGE', 'TEXT'], 'imageConfig': {'aspectRatio': '1:1', 'imageSize': '1K'}},
    }
    req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent', data=json.dumps(body).encode(), headers={'content-type': 'application/json', 'x-goog-api-key': 'set-by-the-network'})
    reply = json.load(urllib.request.urlopen(req, timeout=300))
    for cand in reply.get('candidates', []):
        for part in cand.get('content', {}).get('parts', []):
            if 'inlineData' in part:
                open(out, 'wb').write(base64.b64decode(part['inlineData']['data']))
                print('saved', out)
                return
    sys.exit(f'no picture came back: {json.dumps(reply)[:400]}')


if __name__ == '__main__':
    main()
