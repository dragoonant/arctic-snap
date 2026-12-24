// Paints the story-event pictures listed in events.mjs. Usage: node tools/art/events-paint.mjs <out dir> [--only id,id]
// The GPU PC is the normal route for art; this fallback paints through the Gemini image API when the PC cannot be
// reached. Run with NODE_USE_ENV_PROXY=1 behind the session proxy, which supplies the key (the one here is a dummy).
import fs from 'fs';
import { EVENT_ART, STYLE } from './events.mjs';
const out = process.argv[2];
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const only = arg('--only')?.split(','); const model = arg('--model') || 'gemini-3.1-flash-image';
fs.mkdirSync(out, { recursive: true });
for (const e of EVENT_ART) {
  if (only && !only.includes(e.id)) continue;
  if (!only && fs.existsSync(`${out}/${e.id}.png`)) continue;
  const body = { contents: [{ parts: [{ text: `${STYLE} Heavy black brush outlines, flat cel colour, weathered textures, landscape 4:3 picture that fills the whole image edge to edge with no border, no frame, no paper margin and no written words or currency symbols anywhere. ${e.prompt}` }] }], generationConfig: { responseModalities: ['IMAGE'], imageConfig: { aspectRatio: '4:3' } } };
  const r = await (await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-goog-api-key': 'dummy' }, body: JSON.stringify(body) })).json();
  const part = r.candidates?.[0]?.content?.parts?.find((p) => p.inlineData);
  console.log(e.id, part ? 'ok' : 'failed ' + JSON.stringify(r).slice(0, 220));
  if (part) fs.writeFileSync(`${out}/${e.id}.png`, Buffer.from(part.inlineData.data, 'base64'));
}
