// Painted backdrops for the fight screen (backdrops/) and the climb map (map/), one per band, on Flux Studio
// (forwarded to localhost:7880). Usage: node tools/art/scenes.mjs <out dir> [--only id,id] [--seed n]
import fs from 'fs';
const B = 'http://127.0.0.1:7880';
const out = process.argv[2];
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const only = arg('--only')?.split(','); const seed = +(arg('--seed') || 7410);
const STYLE = 'Wide cinematic ink and flat colour background illustration, heavy black brush outlines, flat cel colour with bold saturated accents, weathered textures, rough paper grain. An empty scene with no people, no machines and no vehicles in it. No text, no lettering, no border, no frame, full-bleed.';
// Fight backdrops: the lower half stays open and darker, because the board stands in front of it.
const FIGHT = ' The lower half of the picture is an open, plain, darker stretch of ground or deck with little detail; the interest is in the upper half.';
// Map backdrops: seen from further away, with the tower running up through the picture.
const MAP = ' Seen from far away. A section of one colossal thin metal tower runs straight up through the middle of the picture, from the bottom edge out of the top edge.';
export const SCENES = {
  'backdrops/wastes': 'A dusty desert wasteland at golden hour: wrecked hull plates and broken pylons half buried in orange sand, a distant thin tower rising into a hazy amber sky, long shadows, blowing dust, a low red sun.' + FIGHT,
  'backdrops/cloud': 'High above the ground on the outside of a colossal tower: a wide rusted maintenance terrace above a sea of bright white and pink clouds at sunrise, prayer flags and bells strung from cables, pale blue sky, shafts of sunlight.' + FIGHT,
  'backdrops/docks': 'Inside a vast derelict orbital shipyard hangar: skeletal ship hulls hanging in cradles, gantry cranes, dangling cables and chains, sodium-orange work lamps and teal emergency lights, drifting sparks, deep shadows.' + FIGHT,
  'backdrops/orbit': 'The outer ring of a space station in orbit: an exposed armoured causeway under black space full of stars, the bright blue curve of a planet along one side, rows of dark angular wingless warships hanging in the distance with single teal lights, hard white sunlight.' + FIGHT,
  'backdrops/cradle': 'A huge round control chamber at the top of a space station: tall ribbed steel walls, bundles of black cables converging on a far-off throne-like machine seat glowing teal, a great round window with stars and a planet limb behind it, cold teal and white light, drifting motes.' + FIGHT,
  'map/wastes': 'A sweeping desert wasteland at golden hour with scrapyard settlements, raider camps with banners, wrecked hulls and broken roads scattered across orange dunes around the foot of the tower, amber sky, low red sun.' + MAP,
  'map/cloud': 'A sea of bright white and pink clouds at sunrise; shrines, bell towers and platforms hung with prayer flags cling to the outside of the tower, walkways and cables reaching out to floating platforms, pale blue sky.' + MAP,
  'map/docks': 'A vast derelict orbital shipyard wrapped around the tower: docking arms, skeletal ship hulls, cranes and container stacks lit by sodium-orange lamps and teal lights against a dark blue-black sky with the first stars.' + MAP,
  'map/orbit': 'Open space: rings and spokes of a great station around the tower, rows of dark angular wingless warships on patrol with teal lights, the bright blue curve of a planet below, black sky full of stars, hard white sunlight.' + MAP,
  'map/cradle': 'Black outer space full of stars, no ground and no clouds. The top of the tower ends in a crown-shaped armoured station with one great round window glowing teal, cables and antennae. A ring of small motionless dark angular wedge-shaped wingless warships hangs around it, each with one teal light. A thin blue arc of a planet far below at the bottom edge. Cold teal and white light.' + MAP,
};
// The GPU PC is the normal route. `--via hf` paints through the Hugging Face router instead (FLUX.1 dev on fal),
// for when the PC cannot be reached; the proxy supplies the key, so the token here is a dummy.
const via = arg('--via');
async function paint(prompt) {
  if (via === 'hf') {
    const urls = [];
    for (let n = 0; n < 2; n++) {
      const r = await (await fetch('https://router.huggingface.co/fal-ai/fal-ai/flux/dev', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer hf_dummy' }, body: JSON.stringify({ prompt, image_size: { width: 1344, height: 768 }, num_inference_steps: 28, seed: seed + n }) })).json();
      if (r.images?.[0]?.url) urls.push(r.images[0].url); else console.log('failed', JSON.stringify(r).slice(0, 200));
    }
    return Promise.all(urls.map(async (u) => Buffer.from(await (await fetch(u)).arrayBuffer())));
  }
  const r = await (await fetch(B + '/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ model: 'klein', prompt, aspect: '16:9', megapixels: 1, batch: 2, seed }) })).json();
  let j; for (let i = 0; i < 200; i++) { await new Promise((r) => setTimeout(r, 2000)); j = await (await fetch(B + '/api/jobs/' + r.id)).json(); if (['done', 'error', 'failed'].includes(j.status)) break; }
  return Promise.all((j.images ?? []).map(async (f) => Buffer.from(await (await fetch(`${B}/files/${r.id}/${f}`)).arrayBuffer())));
}
if (out) {
  for (const [id, p] of Object.entries(SCENES)) {
    if (only && !only.includes(id)) continue;
    fs.mkdirSync(`${out}/${id.split('/')[0]}`, { recursive: true });
    const imgs = await paint(`${STYLE} ${p}`);
    console.log(id, imgs.length);
    imgs.forEach((b, i) => fs.writeFileSync(`${out}/${id}-${seed}-${i}.png`, b));
  }
}
