// Generates the game's music and effects on the Audio Studio (GPU PC, forwarded to localhost:7890).
// Usage: node tools/audio/generate.mjs <out dir> [--reroll n] [--only id,id]
import fs from 'fs';
const B = 'http://127.0.0.1:7890';
const out = process.argv[2];
const arg = (k) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const reroll = +(arg('--reroll') || 0);
const only = arg('--only')?.split(',');
const BASE = 'instrumental, no vocals, ';
export const MUSIC = {
  title: [150, 84, 'D minor', BASE + 'lonely post-apocalyptic frontier theme, slow fingerpicked steel-string guitar, distant harmonica, warm analog synth pad, soft brushed drums entering late, hopeful and weary, wide open desert at dusk'],
  wastes: [150, 96, 'E minor', BASE + 'dusty desert march, twangy baritone guitar riff, junkyard percussion made of pipes and oil drums, upright bass, steady walking tempo, gritty and determined'],
  cloud: [150, 88, 'A minor', BASE + 'airy processional, pump organ drone, small bells and chimes, bowed cello, slow hand drum, solemn and windswept, high altitude, reverent but uneasy'],
  docks: [150, 108, 'G minor', BASE + 'tense nautical work rhythm, low brass stabs, ship bell hits, driving toms, accordion-like reed organ, metallic clanks in time, swagger and menace'],
  orbit: [150, 100, 'C minor', BASE + 'cold sparse electronic pulse, glassy arpeggiated synth, sub bass, distant choir pad, precise ticking percussion, weightless and clinical, machine sentinels in vacuum'],
  boss: [140, 132, 'D minor', BASE + 'urgent battle theme, distorted baritone guitar chugs, pounding taiko and junk-metal percussion, brass swells, relentless driving rhythm, high stakes duel'],
  cradle: [160, 120, 'B minor', BASE + 'solemn heroic final duel, tolling bell, full strings ostinato, lone trumpet melody, war drums building, bittersweet and grand, two old friends who must fight'],
  victory: [24, 90, 'D major', BASE + 'short triumphant but gentle fanfare, steel guitar and trumpet, warm strings, a bell rings once at the end, relief and pride'],
  defeat: [20, 70, 'D minor', BASE + 'short mournful cadence, solo harmonica over a low pad, a single slow drum, wind, quiet ending'],
};
const NO = 'music, melody, voice, speech, singing';
export const SFX = {
  'card-play': [1.5, 'a stiff metal plate slapped down flat on a steel workbench, short dry clack'],
  'card-draw': [1.5, 'a thin metal tag sliding off a hook with a brief scrape and light clink'],
  shuffle: [2.5, 'a stack of thin metal plates riffled and knocked square on a bench, clattering'],
  deploy: [2.5, 'a multi-ton walking machine dropping onto a steel deck, deep heavy thud with a rattle of loose bolts'],
  'hit-light': [1.5, 'a metal fist punching sheet steel, sharp clang with a short ring'],
  'hit-heavy': [2.5, 'a massive cannon shell slamming into thick armour plate, booming impact and crunch of metal'],
  blocked: [1.5, 'a projectile ricocheting off thick armour plate, bright ping and whine, no damage'],
  destroyed: [4, 'a large machine collapsing, grinding metal, a burst, parts clattering across a concrete floor, then settling'],
  vent: [2.5, 'a burst of high-pressure steam venting from a valve, loud hiss that fades'],
  overheat: [3.5, 'an overheated engine alarm buzzer followed by a violent steam blast and metal groan'],
  repair: [2.5, 'a ratchet wrench turning quickly then a short arc-welder crackle'],
  tick: [1, 'a single heavy mechanical counter clicking over one digit, solid clunk'],
  'turn-end': [2, 'a big breaker lever thrown down with a clunk and a low electrical hum starting'],
  wave: [4, 'a hand-cranked air raid siren winding up briefly over distant heavy footsteps of machines'],
  hoist: [3, 'a chain hoist running, rattling chain links and a hook catching with a clank'],
  'ui-click': [1, 'a small toggle switch flicked once, crisp click'],
  'ui-confirm': [1.5, 'a rubber stamp pressed firmly onto a metal plate, thump and click'],
  drone: [2.5, 'a small quadcopter drone spinning up and zipping away'],
  jam: [2, 'a burst of radio static and a warbling electronic scramble that cuts out'],
  'lock-on': [1.5, 'two rising targeting beeps then a solid confirming tone'],
  skill: [2.5, 'a reactor power surge, rising electrical whine that peaks with a punchy thump'],
  // Weapons and the bigger moments (combat effects pass).
  'shot-autocannon': [1.5, 'a heavy machine gun firing a short burst of four rapid shots, punchy and metallic'],
  'shot-cannon': [2.5, 'a single huge tank cannon firing, deep concussive boom with a sharp crack and a short echo'],
  'shot-missile': [2.5, 'a rocket launching from a tube, sharp ignition whoosh that roars away into the distance'],
  'shot-rail': [2, 'a rising electric charge whine then a sharp high-powered rifle crack with a metallic zing'],
  'shot-lance': [2.5, 'a plasma cutter torch firing, loud electric crackle and hot hissing sizzle that stops abruptly'],
  'shot-flame': [2.5, 'a flamethrower burst, roaring whoosh of burning fuel'],
  'shot-sonic': [2.5, 'a deep resonant bell-like sonic pulse, low thrumming tone that swells and fades'],
  slash: [1.5, 'a large steel blade swung fast through the air and cutting into sheet metal, whoosh then a ringing slice'],
  punch: [1.5, 'a giant metal fist slamming into armour plate, heavy dull crunch with a short clang'],
  explosion: [3.5, 'a large fiery explosion, deep boom followed by a crackling roar and falling metal debris'],
  'explosion-small': [2, 'a small sharp explosion, a pop and a burst with a few bits of metal scattering'],
  shield: [1.5, 'an energy shield flaring as it deflects a hit, electric zap with a glassy shimmer'],
  'cut-in': [1.5, 'a fast dramatic whoosh sweeping past, ending in a hard metallic stinger hit'],
  weld: [2, 'bolts driven in fast by a pneumatic impact wrench, three quick bursts and a clank'],
  aura: [2, 'a warm rising shimmer of power, a soft swelling hum with a bright chime at the top'],
  'fight-start': [3, 'a heavy hangar shutter rolling up with rattling slats and stopping with a bang'],
};
const post = (body) => fetch(B + '/api/jobs', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then((r) => r.json());
const wait = async (id) => { for (let i = 0; i < 300; i++) { await new Promise((r) => setTimeout(r, 2000)); const j = await (await fetch(`${B}/api/jobs/${id}`)).json(); if (['done', 'error', 'failed', 'cancelled'].includes(j.status)) return j; } return { status: 'timeout' }; };
const save = async (id, file, to) => fs.writeFileSync(to, Buffer.from(await (await fetch(`${B}/files/${id}/${file}`)).arrayBuffer()));
if (out) {
  fs.mkdirSync(out, { recursive: true });
  for (const [id, [duration, bpm, key, prompt]] of Object.entries(MUSIC)) {
    if (only && !only.includes(id)) continue;
    const to = `${out}/music-${id}.flac`; if (fs.existsSync(to) && !reroll) continue;
    const r = await post({ mode: 'music', prompt, lyrics: '[Instrumental]', duration, bpm, key, timesig: '4', batch: 1, seed: 2207 + reroll });
    const j = await wait(r.id); console.log('music', id, j.status);
    if (j.status === 'done') await save(r.id, 'audio_0.flac', to);
  }
  for (const [id, [seconds, prompt]] of Object.entries(SFX)) {
    if (only && !only.includes(id)) continue;
    if (fs.existsSync(`${out}/sfx-${id}-0.flac`) && !reroll) continue;
    const r = await post({ mode: 'sfx', prompt: prompt + ', close recording, clean, no music, no voices', negative: NO, seconds, batch: 4, seed: 5100 + reroll });
    const j = await wait(r.id); console.log('sfx', id, j.status);
    if (j.status === 'done') for (let n = 0; n < 4; n++) await save(r.id, `audio_${n}.flac`, `${out}/sfx-${id}-${n + reroll * 4}.flac`).catch(() => {});
  }
  console.log('ALLDONE');
}
