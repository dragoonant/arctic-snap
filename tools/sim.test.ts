// Rough difficulty check: a simple bot plays whole climbs. Run with:
//   npx vitest run --config tools/vitest.sim.config.ts
import { it } from 'vitest';
import { Battle } from '../src/core/battle';
import { Run, Stop } from '../src/core/run';
import { buildCradle } from '../src/core/watch';
import { CLIMB, MODS, ORDNANCE_POOL, PILOTS, RECRUITS, SENTINEL, WATCH_ZERO } from '../src/data/content';

const parts = { zero: WATCH_ZERO, sentinel: SENTINEL, forms: Object.fromEntries(PILOTS.map((p) => [p.ace.id, p.form])) };
const RUNS = 40;

let steps = 0;

/** Throws on a rules violation; runs after every bot step. */
function check(b: Battle): void {
  steps++;
  const s = b.state;
  if (s.result === 'ongoing' && b.legalActions().length === 0) throw new Error('legalActions is empty while the fight is on');
  for (const side of ['player', 'enemy'] as const) {
    for (const lane of s.lanes[side]) {
      if (lane.length > 3) throw new Error(`a ${side} lane holds ${lane.length} units`);
      for (const u of lane) if (!(u.hull > 0 && u.hull <= u.def.hull)) throw new Error(`${u.def.name} has hull ${u.hull} of ${u.def.hull}`);
    }
  }
  if (steps % 10 === 0 && JSON.stringify(Battle.fromState(JSON.parse(JSON.stringify(s))).state) !== JSON.stringify(s)) throw new Error('state changed across a JSON round trip');
}

function playFight(b: Battle): void {
  let guard = 0;
  while (b.state.result === 'ongoing' && guard++ < 800) {
    check(b);
    const s = b.state;
    const foes = b.allUnits('enemy');
    const boss = foes.find((u) => u.def.boss);
    const front = boss ?? foes[0];
    const allies = b.allUnits('player');
    const ace = allies[0];
    const find = (pred: (c: (typeof s.hand)[number]) => boolean) => s.hand.findIndex(pred);
    const eff = (key: string) => find((c) => c.kind === 'ordnance' && !c.free && (c.effect as Record<string, unknown>)[key] !== undefined);

    const scrap = find((c) => c.id === 'scrap');
    const hurt = allies.find((u) => u.hull <= u.def.hull - 2);
    if (scrap >= 0 && hurt && find((c) => c.id === 'scrap-cannon') < 0) {
      b.playCard(scrap, { uid: hurt.uid });
      continue;
    }
    let done = false;
    const unitCard = find((c) => c.kind === 'unit');
    if (unitCard >= 0) done = b.playCard(unitCard, { lane: 1 }) || b.playCard(unitCard, { lane: 0 });
    if (!done && front) {
      const scraps = s.hand.filter((c) => c.id === 'scrap').length;
      const order = [scraps >= 2 ? 'scrapDamage' : '', 'corrode', front.lockOn ? '' : 'lockOn', 'damage', 'jam'].filter(Boolean);
      for (const key of order) {
        const i = eff(key);
        if (i >= 0) {
          done = b.playCard(i, { uid: front.uid });
          if (done) break;
        }
      }
    }
    if (!done) {
      const weakest = [...allies].sort((x, y) => x.hull / x.def.hull - y.hull / y.def.hull)[0];
      for (const key of ['repair', 'gainScrap', 'overclockAllies', 'overclock']) {
        const i = eff(key);
        if (i < 0) continue;
        if (key === 'repair' && weakest.hull > weakest.def.hull - 3) continue;
        done = b.playCard(i, { uid: key === 'repair' ? weakest.uid : ace.uid });
        if (done) break;
      }
    }
    if (!done) {
      if (s.resupply >= s.resupplyMax) b.resupply();
      else if (s.hand.filter((c) => !c.id.startsWith('scrap')).length <= 2) b.resupply();
      else b.pass();
    }
  }
  check(b);
}

const deaths = new Map<string, number>();

function climb(pilot: (typeof PILOTS)[number], seed: number): { status: string; band: string } {
  const cradle: Stop = { kind: 'fight', encounter: buildCradle(null, parts), boss: true, cradle: true, band: 'The Cradle' };
  const run = new Run({ ace: pilot.ace, deck: pilot.deck, stops: [...CLIMB, cradle], recruits: RECRUITS, ordnance: ORDNANCE_POOL, mods: MODS }, seed);
  let band = '';
  while (run.status === 'active') {
    const stop = run.current()!;
    band = stop.band ?? band;
    if (stop.kind === 'fight') {
      const b = run.startBattle();
      playFight(b);
      if (b.state.result === 'ongoing') b.state.result = 'lost';
      if (b.state.result === 'lost') deaths.set(stop.encounter.name, (deaths.get(stop.encounter.name) ?? 0) + 1);
      run.finishBattle(b);
      continue;
    }
    const wingmates = run.deck.filter((c) => c.kind === 'unit').length;
    const kind = stop.options.includes('holdfast') && wingmates < 5 ? 'holdfast' : stop.options.includes('salvage') ? 'salvage' : stop.options[0];
    const offers = run.makeOffers(kind);
    const mod = offers.find((o) => o.type === 'mod');
    if (kind === 'holdfast' && offers[0]?.type === 'card') run.addCard(offers[0].card);
    else if (mod?.type === 'mod') run.applyMod(mod.mod, 'ace');
    run.advance();
  }
  return { status: run.status, band };
}

it('climb difficulty', () => {
  const bands = ['The Wastes', 'The Cloud Layer', 'The Dead Docks', 'Orbit', 'The Cradle'];
  console.log('ROW ' + 'pilot'.padEnd(14) + bands.map((b) => ('died:' + b.replace('The ', '').slice(0, 6)).padStart(13)).join('') + '   won');
  for (const pilot of PILOTS) {
    const died = new Map<string, number>();
    let won = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      const r = climb(pilot, seed);
      if (r.status === 'won') won++;
      else died.set(r.band, (died.get(r.band) ?? 0) + 1);
    }
    console.log('ROW ' + pilot.ace.pilot!.padEnd(14) + bands.map((b) => String(died.get(b) ?? 0).padStart(13)).join('') + String(won).padStart(6));
  }
  console.log('ROW deaths by fight: ' + [...deaths].map(([k, v]) => `${k} ${v}`).join(', '));
});
