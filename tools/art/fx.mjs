// Painted effect pictures for the fight (Flux Studio, forwarded to localhost:7880). Each is drawn on pure black so
// tools/art/fxalpha.py can turn brightness into transparency. Usage: node tools/art/fx.mjs <out dir> [--only id,id] [--seed n]
import fs from 'fs';
const B = 'http://127.0.0.1:7880';
const out = process.argv[2];
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const only = arg('--only')?.split(','); const seed = +(arg('--seed') || 3301);
const Z = ' Hand-inked comic illustration, heavy black brush outlines, flat cel colour, no gradients. Isolated and centred with a wide empty margin on every side, on a plain pure black background. No text, no lettering, no border, nothing else in the picture.';
export const FX = {
  boom: 'One single round explosion fireball seen side-on: a white-hot core, thick lobes of orange and yellow flame, a ragged edge of dark red, a few flying sparks.',
  blast: 'One single spiky starburst impact flash: a bright yellow-white centre with eight jagged orange points of different lengths.',
  smoke: 'One single round puff of thick billowing smoke made of overlapping rounded lobes, pale grey with darker grey shading.',
  muzzle: 'One single gun muzzle flash seen side-on, pointing to the right: a long bright yellow-white tongue of flame flaring to the right with two short side flares, orange edges.',
  flame: 'One single long jet of fire seen side-on, blowing from left to right: a narrow white-yellow start on the left widening into rolling orange and red flame on the right.',
  scorch: 'One single irregular scorch mark seen from directly above: a flat charred soot stain with a ragged splattered edge and a few short radiating streaks, light grey on black.',
};
if (out) {
  fs.mkdirSync(out, { recursive: true });
  for (const [id, p] of Object.entries(FX)) {
    if (only && !only.includes(id)) continue;
    const r = await (await fetch(B + '/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'klein', prompt: p + Z, aspect: id === 'flame' || id === 'muzzle' ? '16:9' : '1:1', megapixels: 1, batch: 3, seed }) })).json();
    let j; for (let i = 0; i < 200; i++) { await new Promise((r) => setTimeout(r, 2000)); j = await (await fetch(B + '/api/jobs/' + r.id)).json(); if (['done', 'error', 'failed'].includes(j.status)) break; }
    console.log(id, j.status);
    for (const [i, f] of (j.images ?? []).entries()) fs.writeFileSync(`${out}/${id}-${i}.png`, Buffer.from(await (await fetch(`${B}/files/${r.id}/${f}`)).arrayBuffer()));
  }
}
