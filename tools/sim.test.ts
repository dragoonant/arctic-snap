// Rough difficulty check: a simple bot plays whole climbs. Run with:
//   npx vitest run --config tools/vitest.sim.config.ts
import { it } from 'vitest';
import { Battle, unitKeywords as unitKeywordsOf, unitMaxHull, unitPower } from '../src/core/battle';
import { Action, MAX_RIGS, Unit } from '../src/core/types';
import { Run, Stop } from '../src/core/run';
import { buildCradle } from '../src/core/watch';
import { CLIMB, MODS, ORDNANCE_POOL, PILOTS, RECRUITS, SENTINEL, WATCH_ZERO } from '../src/data/content';

const parts = { zero: WATCH_ZERO, sentinel: SENTINEL, forms: Object.fromEntries(PILOTS.map((p) => [p.ace.id, p.form])) };
// Knobs for ablation runs: SIM_RUNS, SIM_PILOT (ace pilot name), SIM_NO_SKILLS, SIM_OFF=skill-id,..., SIM_ACE_ONLY, SIM_WING_ONLY, SIM_NO_RIG, SIM_NO_STANCE, SIM_NO_HYMN, SIM_DROP=card-id,... (take those cards out of the deck and the reward pool), SIM_NAIVE_BOT (the pre-M8 bot: first Stance in hand on the first body, never Stoke or Coolant, any Hymn including Descant of Drones with no Drone out, hoards all Scrap while a Scrap Cannon is in hand, fires the Cannon only with 2 Scrap, vents Falk's Heat as soon as he has 2 instead of when he is 2 short of overheating).
const ENV = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const RUNS = Number(ENV.SIM_RUNS ?? 200);

let steps = 0;

/** Throws on a rules violation; runs after every bot step. */
function check(b: Battle): void {
  steps++;
  const s = b.state;
  if (s.result === 'ongoing' && b.legalActions().length === 0) throw new Error('legalActions is empty while the fight is on');
  for (const side of ['player', 'enemy'] as const) {
    for (const lane of s.lanes[side]) {
      if (lane.length > 3) throw new Error(`a ${side} lane holds ${lane.length} units`);
      for (const u of lane) {
        if (!(u.hull > 0 && u.hull <= unitMaxHull(u, s.hymn))) throw new Error(`${u.def.name} has hull ${u.hull} of ${unitMaxHull(u, s.hymn)}`);
        if (u.cd < 0) throw new Error(`${u.def.name} has a negative cooldown`);
        if (u.cd > (u.def.skill?.cooldown ?? 0)) throw new Error(`${u.def.name} cooldown ${u.cd} is above its skill's`);
        if (u.rigs.length > MAX_RIGS) throw new Error(`${u.def.name} carries ${u.rigs.length} Rigs`);
        if (side === 'enemy' && (u.rigs.length > 0 || u.stance)) throw new Error('an enemy holds a house card');
      }
    }
  }
  if (s.hymn && (s.hymn.left < 1 || s.hymn.left > s.hymn.card.turns)) throw new Error(`hymn has ${s.hymn.left} turns of ${s.hymn.card.turns}`);
  if (steps % 10 === 0 && JSON.stringify(Battle.fromState(JSON.parse(JSON.stringify(s))).state) !== JSON.stringify(s)) throw new Error('state changed across a JSON round trip');
}

type Card = Battle['state']['hand'][number];

/** Uses every ready skill that has a useful legal target. Returns how many fired. */
function useSkills(b: Battle): number {
  let used = 0;
  if (ENV.SIM_NO_SKILLS) return 0;
  for (let again = 0; again < 8; again++) {
    const s = b.state;
    const foes = b.allUnits('enemy');
    if (foes.length === 0) break;
    const boss = foes.find((u) => u.def.boss);
    const front = boss ?? foes[0];
    const allies = b.allUnits('player');
    const hurt = [...allies].sort((x, y) => x.hull / unitMaxHull(x, s.hymn) - y.hull / unitMaxHull(y, s.hymn))[0];
    const missing = (u: Unit): number => unitMaxHull(u, s.hymn) - u.hull;
    const hasDamage = s.hand.some((c) => c.kind === 'ordnance' && !c.free && c.effect.damage !== undefined);
    let fired = false;
    for (const u of allies) {
      const sk = u.def.skill;
      if (!sk || u.cd > 0) continue;
      if (ENV.SIM_OFF?.split(',').includes(sk.id) || (ENV.SIM_ACE_ONLY && !u.def.ace) || (ENV.SIM_WING_ONLY && u.def.ace)) continue;
      let action: Action | null = null;
      const on = (target?: Unit): Action => ({ type: 'skill', uid: u.uid, ...(target ? { target: { uid: target.uid } } : {}) });
      switch (sk.id) {
        case 'jury-rig': if (missing(u) >= 2) action = on(); break;
        case 'dig-in': if (foes.some((f) => f.timer <= 3)) action = on(); break;
        case 'crescendo': if (allies.some((a) => a.def.id === 'drone')) action = on(); break;
        case 'switch-seats': if (u.timer >= 2) action = b.legalActions().find((a) => a.type === 'skill' && a.uid === u.uid) ?? null; break;
        case 'called-shot': if (front && ((unitKeywordsOf(front).plating ?? 0) > 0 || front.def.keywords?.ward || front.def.keywords?.riposte || (unitKeywordsOf(front).retaliate ?? 0) > 0)) action = on(); break;
        case 'vent-forward': if (u.heat >= (ENV.SIM_NAIVE_BOT ? 2 : u.def.heatCap - 2)) action = on(); break;
        case 'flare-up': if (u.heat < u.def.heatCap - 2) action = on(); break;
        case 'stare-down': if (front && front.timer <= 2) action = on(front); break;
        case 'mark': if (front && !front.lockOn && hasDamage) action = on(front); break;
        case 'patch-up': if (hurt && missing(hurt) >= 3) action = on(hurt); break;
        case 'hammer-down': case 'pin-down': action = on(front); break;
        case 'tune': action = on(allies[0]); break;
        case 'toll': if (allies.some((a) => missing(a) >= 2)) action = on(); break;
        case 'scramble': if (allies.filter((a) => a.def.id === 'drone').length < 2) action = on(); break;
        case 'shield-wall': action = on(allies.find((a) => a.def.ace) ?? allies[0]); break;
        case 'dive': case 'clean-sweep': action = on(); break;
        case 'quick-reload': if (u.timer >= 3) action = on(); break;
        case 'quench': if (u.heat >= 2 || missing(u) >= 3) action = on(); break;
        case 'rile': if (front && front.corrode === 0) action = on(front); break;
      }
      if (action && b.whyNot(action) === null && b.apply(action)) {
        used++;
        fired = true;
        check(b);
        break;
      }
    }
    if (!fired) break;
  }
  return used;
}

/** Which Stance in hand to hold: the first of a fixed preference. Returns the hand index, or -1. */
function pickStance(hand: Card[], front: Unit | undefined): number {
  const plated = (front && (unitKeywordsOf(front).plating ?? 0) > 0) || !!front?.def.boss;
  const pref = plated
    ? ['overdrive', 'lance-forward', 'duelist', 'guard', 'sharpshooter', 'cold-iron']
    : ['duelist', 'overdrive', 'lance-forward', 'guard', 'sharpshooter', 'cold-iron'];
  for (const id of pref) {
    const i = hand.findIndex((c) => c.id === id);
    if (i >= 0) return i;
  }
  return -1;
}

/** Emberlance's heat cards: Stoke a unit that has room to run hot, Coolant one about to overheat or hurt. */
function playHeatCards(b: Battle, allies: Unit[], ace: Unit): boolean {
  const s = b.state;
  const stoke = s.hand.findIndex((c) => c.kind === 'ordnance' && c.effect.heat !== undefined && c.effect.damage === undefined);
  if (stoke >= 0) {
    const target = [ace, ...allies].find((u) => !u.stance?.stance.cold && u.def.heatPerAttack > 0 && u.heat + 2 <= u.def.heatCap - 2 && u.def.id !== 'drone');
    if (target && b.playCard(stoke, { uid: target.uid })) return true;
  }
  const cool = s.hand.findIndex((c) => c.kind === 'ordnance' && c.effect.coolant);
  if (cool >= 0) {
    const target = [ace, ...allies].find((u) => u.heat >= u.def.heatCap - 1 && u.heat >= 3) ?? (ace.hull <= unitMaxHull(ace, s.hymn) - 3 ? ace : undefined);
    if (target && b.playCard(cool, { uid: target.uid })) return true;
  }
  return false;
}

function playFight(b: Battle, stats: { skills: number; houseCards: number }): void {
  let guard = 0;
  while (b.state.result === 'ongoing' && guard++ < 800) {
    check(b);
    stats.skills += useSkills(b);
    if (b.state.result !== 'ongoing') break;
    const s = b.state;
    const foes = b.allUnits('enemy');
    const boss = foes.find((u) => u.def.boss);
    const front = boss ?? foes[0];
    const allies = b.allUnits('player');
    const ace = allies.find((u) => u.def.ace) ?? allies[0];
    const find = (pred: (c: Card) => boolean) => s.hand.findIndex(pred);
    const eff = (key: string) => find((c) => c.kind === 'ordnance' && !c.free && (c.effect as Record<string, unknown>)[key] !== undefined);

    const scrap = find((c) => c.id === 'scrap');
    const hurt = allies.find((u) => u.hull <= unitMaxHull(u, s.hymn) - 2);
    // Scrap heals unless a Scrap Cannon is held; then it keeps 1 for the Cannon (Scrap in hand also blocks the hand refilling to 5) and spends the rest (the pre-M8 bot hoarded all of it).
    const scrapHeld = s.hand.filter((c) => c.id === 'scrap').length;
    const keepForCannon = find((c) => c.id === 'scrap-cannon') >= 0 ? (ENV.SIM_NAIVE_BOT ? Infinity : 1) : 0;
    if (scrap >= 0 && hurt && scrapHeld > keepForCannon) {
      b.playCard(scrap, { uid: hurt.uid });
      continue;
    }
    let done = false;
    const unitCard = find((c) => c.kind === 'unit');
    if (unitCard >= 0) done = b.playCard(unitCard, { lane: 1 }) || b.playCard(unitCard, { lane: 0 });

    // House cards: keep a Hymn going, bolt Rigs on the ace or the strongest ally, give the front attacker a Stance.
    if (!done) {
      const hymn = find((c) => c.kind === 'hymn' && (c.id !== 'hymn-lullaby' || foes.some((f) => f.timer <= 1)) && (c.id !== 'hymn-descant' || !!ENV.SIM_NAIVE_BOT || allies.some((a) => a.def.id === 'drone')) && s.hymn?.card.id !== c.id);
      if (hymn >= 0 && !s.hymn && !ENV.SIM_NO_HYMN) done = b.playCard(hymn, {});
      if (done) stats.houseCards++;
    }
    if (!done) {
      const strongest = [...allies].filter((u) => u.def.id !== 'drone').sort((x, y) => unitPower(y, s.lanes) - unitPower(x, s.lanes))[0];
      const order = [ace, strongest, ...allies].filter((u): u is Unit => !!u);
      for (const kind of ['rig', 'stance'] as const) {
        if (ENV['SIM_NO_' + kind.toUpperCase()]) continue;
        const i = kind === 'stance' && !ENV.SIM_NAIVE_BOT ? pickStance(s.hand, front) : find((c) => c.kind === kind);
        if (i < 0 || done) continue;
        for (const u of order) {
          if (kind === 'stance' && !ENV.SIM_NAIVE_BOT && u.stance) continue;
          if (b.whyNot({ type: 'play', hand: i, target: { uid: u.uid } }) === null) {
            done = b.playCard(i, { uid: u.uid });
            if (done) stats.houseCards++;
            break;
          }
        }
      }
    }
    if (!done && front) {
      const scraps = s.hand.filter((c) => c.id === 'scrap').length;
      const order = [scraps >= (ENV.SIM_NAIVE_BOT ? 2 : 1) ? 'scrapDamage' : '', 'corrode', front.lockOn ? '' : 'lockOn', 'damage', 'jam'].filter(Boolean);
      for (const key of order) {
        const i = eff(key);
        if (i >= 0) {
          done = b.playCard(i, { uid: front.uid });
          if (done) break;
        }
      }
    }
    if (!done && !ENV.SIM_NAIVE_BOT) done = playHeatCards(b, allies, ace);
    if (!done) {
      const weakest = [...allies].sort((x, y) => x.hull / unitMaxHull(x, s.hymn) - y.hull / unitMaxHull(y, s.hymn))[0];
      for (const key of ['repair', 'gainScrap', 'overclockAllies', 'overclock']) {
        const i = eff(key);
        if (i < 0) continue;
        if (key === 'repair' && weakest.hull > unitMaxHull(weakest, s.hymn) - 3) continue;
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
let pilotDeaths = new Map<string, number>();
let pilotReached = new Map<string, number>();

function climb(pilot: (typeof PILOTS)[number], seed: number, stats: { skills: number; houseCards: number }): { status: string; band: string } {
  const keep = (c: { id: string }): boolean => !ENV.SIM_DROP?.split(',').includes(c.id);
  const cradle: Stop = { kind: 'fight', encounter: buildCradle(null, parts), boss: true, cradle: true, band: 'The Cradle' };
  const run = new Run({ ace: pilot.ace, deck: pilot.deck.filter(keep), stops: [...CLIMB, cradle], recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: pilot.pool.filter(keep), mods: MODS }, seed);
  let band = '';
  while (run.status === 'active') {
    const stop = run.current()!;
    band = stop.band ?? band;
    if (stop.kind === 'fight') {
      const b = run.startBattle();
      pilotReached.set(stop.encounter.name, (pilotReached.get(stop.encounter.name) ?? 0) + 1);
      playFight(b, stats);
      if (ENV.SIM_TRACE === stop.encounter.name && b.state.result !== 'won') console.log('TRACE ' + b.takeEvents().map((e) => e.text).join(' | '));
      if (b.state.result === 'ongoing') b.state.result = 'lost';
      if (b.state.result === 'lost') {
          deaths.set(stop.encounter.name, (deaths.get(stop.encounter.name) ?? 0) + 1);
          pilotDeaths.set(stop.encounter.name, (pilotDeaths.get(stop.encounter.name) ?? 0) + 1);
        }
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

// Async with a pause after each climb: a long unbroken run starves the test runner's worker and fails the run on a slow machine.
it('climb difficulty', { timeout: 300000 }, async () => {
  const bands = ['The Wastes', 'The Cloud Layer', 'The Dead Docks', 'Orbit', 'The Cradle'];
  console.log('ROW ' + 'pilot'.padEnd(14) + bands.map((b) => ('died:' + b.replace('The ', '').slice(0, 6)).padStart(13)).join('') + '   won');
  for (const pilot of PILOTS) {
    if (ENV.SIM_PILOT && pilot.ace.pilot !== ENV.SIM_PILOT) continue;
    const died = new Map<string, number>();
    pilotDeaths = new Map();
    pilotReached = new Map();
    const stats = { skills: 0, houseCards: 0 };
    let won = 0;
    for (let seed = 1; seed <= RUNS; seed++) {
      const r = climb(pilot, seed, stats);
      if (r.status === 'won') won++;
      else died.set(r.band, (died.get(r.band) ?? 0) + 1);
      await new Promise((done) => setTimeout(done, 0));
    }
    console.log('ROW ' + pilot.ace.pilot!.padEnd(14) + bands.map((b) => String(died.get(b) ?? 0).padStart(13)).join('') + String(won).padStart(6));
    console.log(`REACHED ${pilot.ace.pilot}|` + [...pilotReached].map(([k, v]) => `${k}=${v}/${pilotDeaths.get(k) ?? 0}`).join('|'));
    console.log(`DEATHS ${pilot.ace.pilot}: ` + [...pilotDeaths].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '));
    console.log(`     ${pilot.ace.pilot}: ${stats.skills} skills used, ${stats.houseCards} house cards played over ${RUNS} climbs`);
  }
  console.log('ROW deaths by fight: ' + [...deaths].map(([k, v]) => `${k} ${v}`).join(', '));
});
