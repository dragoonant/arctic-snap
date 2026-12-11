#!/usr/bin/env python3
"""Draw the parts sheets for one layered figure (D23): the approved picture of a machine goes in as the
design reference, and the image model redraws it as separate whole pieces on flat magenta.

Two sheets of four pieces each. Twelve pieces on one sheet came back with whole arms and legs in half the
cells; four at a time is reliable. A square canvas makes the model edit the reference instead of drawing a
new picture (the old machine and its floor show through), so the sheets are 4:3.

Usage: python3 tools/art/kit-sheets.py <unit id> <out dir> "<fourth body piece>"
  e.g. python3 tools/art/kit-sheets.py tithe-gunner /tmp/sheets "the long scavenged rifle alone, with its taped scope and wooden stock, lying horizontal with its muzzle toward the viewer's left. No hands on it."
Writes <out dir>/<unit id>-body.jpg (head, chest, hips, fourth piece) and <unit id>-limbs.jpg (upper arm,
forearm, thigh, shin). Look at both, then cut them with tools/art/kit.py. The sheets are masters and stay out
of the repo; only the cut pieces are committed.

Needs a session whose network signs requests to generativelanguage.googleapis.com (no key in this file).
Prompt words follow tabletop-kb rule 23: measurements and materials only.
"""
import sys, os, json, base64, urllib.request

MODEL = 'gemini-3-pro-image'
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')

HEAD = """The attached picture is one compact bipedal war machine, only two heads tall. Redraw pieces of this exact same machine, in exactly the same art style (heavy black brush outlines, flat cel colour, weathered matte paint with chips and rust streaks), as a parts sheet for a jointed paper puppet.

Layout: exactly four pieces in a grid of 2 columns and 2 rows on a plain flat pure magenta (#FF00FF) background. One piece per cell, centred in its cell, with a wide empty magenta gap on every side so that no piece touches another. No shadows, no floor, no text, no labels, no numbers, no grid lines. Nothing else in the picture. This is a brand new picture, not an edit of the attached one: the attached picture is only a design reference, and no part of it, its standing machine or its cracked floor may show through. The magenta is perfectly flat and even from edge to edge.

Every piece is drawn whole, in the same front three-quarter view as in the picture with its front turned toward the viewer's left, at one common scale, upright as it sits on the standing machine. Keep the proportions of the picture: short, thick and heavy. Draw each piece complete, including the areas normally hidden behind other pieces.
"""

BODY = """Top left: the head alone, with a short dark steel neck ring under it.
Top right: the chest block alone: no head, no arms, no cloak, no weapon, nothing on its back; a round dark steel socket on each side where an arm attaches and a dark steel collar ring on top where the head sits.
Bottom left: the hip block alone, with a dark steel ball on each side where a leg attaches and a dark steel waist ring on top.
Bottom right: {fourth}
"""

LIMBS = """The four pieces are the two halves of one arm and the two halves of one leg, each limb cut in two at its middle joint. A cell never shows a whole arm or a whole leg.
Top left: the top half of the arm only: the rounded shoulder armour and the short upper arm below it, hanging straight down, ending at the elbow in a dark steel ball. No forearm and no hand in this cell.
Top right: the bottom half of the arm only: the thick armoured forearm with its closed fist, one straight vertical piece hanging straight down with the fist at the very bottom, not bent, with a dark steel socket at its top end where the elbow goes. No upper arm and no shoulder armour in this cell.
Bottom left: the top half of the leg only: the short thick thigh from hip to knee, upright, with a dark steel socket at its top and a dark steel ball at the knee end. No shin and no foot in this cell.
Bottom right: the bottom half of the leg only: the shin with the foot, upright, foot flat on the ground with the toe pointing to the left edge of the picture, and a dark steel socket at its top where the knee goes. No thigh in this cell.
"""


def draw(ref, prompt, out):
    body = {
        'contents': [{'parts': [{'inlineData': {'mimeType': 'image/jpeg', 'data': base64.b64encode(open(ref, 'rb').read()).decode()}}, {'text': prompt}]}],
        'generationConfig': {'responseModalities': ['IMAGE', 'TEXT'], 'imageConfig': {'aspectRatio': '4:3', 'imageSize': '2K'}},
    }
    req = urllib.request.Request(f'https://generativelanguage.googleapis.com/v1beta/models/{MODEL}:generateContent', data=json.dumps(body).encode(), headers={'content-type': 'application/json', 'x-goog-api-key': 'set-by-the-network'})
    reply = json.load(urllib.request.urlopen(req, timeout=300))
    for cand in reply.get('candidates', []):
        for part in cand.get('content', {}).get('parts', []):
            if 'inlineData' in part:
                open(out, 'wb').write(base64.b64decode(part['inlineData']['data']))
                print('saved', out)
                return
    sys.exit(f'no picture came back for {out}: {json.dumps(reply)[:400]}')


def main():
    unit, out, fourth = sys.argv[1], sys.argv[2], sys.argv[3]
    ref = os.path.join(ROOT, 'src/assets/art/mechs', unit + '.jpg')
    os.makedirs(out, exist_ok=True)
    draw(ref, HEAD + '\n' + BODY.format(fourth=fourth), os.path.join(out, unit + '-body.jpg'))
    draw(ref, HEAD + '\n' + LIMBS, os.path.join(out, unit + '-limbs.jpg'))


if __name__ == '__main__':
    main()
