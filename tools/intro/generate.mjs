// Generates the intro's panels (Flux Studio), narration and music (Audio Studio) from the storyboard.
// Usage: node tools/intro/generate.mjs <out dir> [--only panels|voice|music] [--ids a,b] [--seed n]
import fs from 'fs';
import { SHOTS, STYLE, VOICE, MUSIC } from './storyboard.mjs';
const out = process.argv[2];
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const only = arg('--only'); const ids = arg('--ids')?.split(','); const seed = +(arg('--seed') || 5150);
const api = (b) => ({
  post: (body) => fetch(b + '/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json()),
  wait: async (id) => { for (let i = 0; i < 400; i++) { await new Promise((r) => setTimeout(r, 2000)); const j = await (await fetch(`${b}/api/jobs/${id}`)).json(); if (['done', 'error', 'failed', 'cancelled'].includes(j.status)) return j; } return { status: 'timeout' }; },
  save: async (id, file, to) => fs.writeFileSync(to, Buffer.from(await (await fetch(`${b}/files/${id}/${file}`)).arrayBuffer())),
});
const flux = api('http://127.0.0.1:7880'), audio = api('http://127.0.0.1:7890');
fs.mkdirSync(out, { recursive: true });
const want = (kind, id) => (!only || only === kind) && (!ids || ids.includes(id));
for (const s of SHOTS) {
  if (!want('panels', s.id)) continue;
  const r = await flux.post({ model: 'klein', prompt: `${STYLE} ${s.prompt}`, aspect: '16:9', megapixels: 1, batch: 2, seed });
  const j = await flux.wait(r.id); console.log('panel', s.id, j.status, JSON.stringify(j.images ?? j.files ?? j.outputs ?? Object.keys(j)));
  const imgs = j.images ?? j.files ?? j.outputs ?? [];
  for (let i = 0; i < imgs.length; i++) { const f = typeof imgs[i] === 'string' ? imgs[i] : imgs[i].file ?? imgs[i].name; await flux.save(r.id, f.split('/').pop(), `${out}/${s.id}-${seed}-${i}.png`); }
}
for (const s of SHOTS) {
  if (!want('voice', s.id)) continue;
  const r = await audio.post({ mode: 'voice', model: 'qwen-design', text: s.line, language: 'English', instruct: VOICE, seed });
  const j = await audio.wait(r.id); console.log('voice', s.id, j.status);
  if (j.status === 'done') await audio.save(r.id, 'voice.wav', `${out}/voice-${s.id}-${seed}.wav`);
}
if (want('music', 'intro')) {
  const [duration, bpm, key, prompt] = MUSIC;
  const r = await audio.post({ mode: 'music', prompt, lyrics: '[Instrumental]', duration, bpm, key, timesig: '4', batch: 1, seed });
  const j = await audio.wait(r.id); console.log('music', j.status);
  if (j.status === 'done') await audio.save(r.id, 'audio_0.flac', `${out}/music-intro.flac`);
}
