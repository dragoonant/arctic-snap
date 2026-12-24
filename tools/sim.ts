// Rough difficulty check: a simple bot plays whole climbs. Run with:
//   npm run sim   (one test file a pilot in tools/sim/, so they run side by side)
import { it } from 'vitest';
import { Battle, unitKeywords as unitKeywordsOf, unitMaxHull, unitPower } from '../src/core/battle';
import { Action, MAX_RIGS, Unit } from '../src/core/types';
import { Run, RunContent } from '../src/core/run';
import { buildCradle } from '../src/core/watch';
import { BOSS, FIGHT, chooseRoute, playFight as playSmart, playStop, STOPS, StopPolicy, Weights } from './bot';
import { EVENTS } from '../src/data/events';
import { BANDS, MODS, ORDNANCE_POOL, PILOT_DEFS, PILOTS, RECRUITS, SENTINEL, WATCH_ZERO } from '../src/data/content';

const parts = { zero: WATCH_ZERO, sentinel: SENTINEL, forms: Object.fromEntries(PILOTS.map((p) => [p.ace.id, p.form])) };
// SIM_BOT=simple plays the old rule-following bot below instead of the look-ahead bot in `bot.ts`; SIM_TUNE and SIM_POLICY override the look-ahead bot's weights and stop choices; SIM_TRACE='The Furnace' prints the end of every fight lost there.
// Knobs for ablation runs (most act on the old bot only): SIM_RUNS, SIM_PILOT (ace pilot name), SIM_NO_SKILLS, SIM_OFF=skill-id,..., SIM_ACE_ONLY, SIM_WING_ONLY, SIM_NO_RIG, SIM_NO_STANCE, SIM_NO_HYMN, SIM_DROP=card-id,... (take those cards out of the deck and the reward pool), SIM_NAIVE_BOT (the pre-M8 bot: first Stance in hand on the first body, never Stoke or Coolant, any Hymn including Descant of Drones with no Drone out, hoards all Scrap while a Scrap Cannon is in hand, fires the Cannon only with 2 Scrap, vents Falk's Heat as soon as he has 2 instead of when he is 2 short of overheating).
const ENV = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env;
const RUNS = Number(ENV.SIM_RUNS ?? 100);
const WITHDRAW_AT = Number(ENV.SIM_WITHDRAW_AT ?? 1);
/** SIM_TUNE='{"horizon":5}' overrides the look-ahead bot's weights for a trial run. */
const TUNE: Partial<Weights> = ENV.SIM_TUNE ? JSON.parse(ENV.SIM_TUNE) : {};
/** SIM_POLICY='{"squad":4}' overrides what the look-ahead bot does between fights. */
const POLICY: StopPolicy = { ...STOPS, ...(ENV.SIM_POLICY ? JSON.parse(ENV.SIM_POLICY) : {}) };
const tally = { repairs: 0, wrecked: 0, lost: 0, withdrawn: 0, fights: 0, turns: 0, stops: 0, elites: 0, traders: 0, tuneups: 0, rescues: 0, events: 0, salvage: 0, bought: 0, saves: 0 };

let steps = 0;

// SIM_OFF=skill-id,... also takes those skills away from every pilot of the look-ahead bot's climbs (to measure how much a skill carries).
if (ENV.SIM_OFF && ENV.SIM_BOT !== 'simple') {
  const off = ENV.SIM_OFF.split(',');
  const strip = (u: Unit['def']): void => {
    if (u.skill && off.includes(u.skill.id)) delete (u as { skill?: unknown }).skill;
  };
  for (const p of PILOTS) {
    strip(p.ace);
    for (const c of [...p.deck, ...p.pool]) if (c.kind === 'unit') strip(c.unit);
  }
  for (const c of RECRUITS) strip(c.unit);
}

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

/**
 * Free moves before each action, now that enemies strike first and Hull is not repaired between fights: Drones and the
 * healthiest wingmates stand in front, the ace stands behind them, and a small squad shares one lane.
 */
function arrange(b: Battle): void {
  if (ENV.SIM_NO_ARRANGE) return;
  const s = b.state;
  const units = b.allUnits('player');
  if (units.length < 2) return;
  const rank = (u: Unit): number => (u.def.ace ? -1000 : u.def.id === 'drone' ? 1000 : u.wrecked ? -100 : 0) + u.hull + (unitKeywordsOf(u).plating ?? 0) * 3;
  const sorted = [...units].sort((x, y) => rank(y) - rank(x));
  const target: Unit[][] = [[], []];
  if (sorted.length <= 3) target[0] = sorted;
  else {
    // Two fronts, then fill behind them; the ace (last) ends up at the back of the shorter lane.
    sorted.forEach((u, i) => target[i % 2 === 0 || target[1].length >= 3 ? (target[0].length >= 3 ? 1 : 0) : 1].push(u));
  }
  // A Snipe enemy hits the rearmost mech: the ace steps one forward if someone can stand behind it.
  if (b.allUnits('enemy').some((f) => unitKeywordsOf(f).snipe)) {
    for (const row of target) {
      const i = row.findIndex((u) => u.def.ace);
      if (i === row.length - 1 && i >= 2) [row[i - 1], row[i]] = [row[i], row[i - 1]];
    }
  }
  for (let guard = 0; guard < 24; guard++) {
    let moved = false;
    for (let lane = 0; lane < 2 && !moved; lane++) {
      for (let slot = 0; slot < target[lane].length && !moved; slot++) {
        const want = target[lane][slot];
        if (s.lanes.player[lane][slot]?.uid === want.uid) continue;
        if (!b.apply({ type: 'move', uid: want.uid, lane, slot })) return;
        moved = true;
      }
    }
    if (!moved) return;
  }
}

function playFight(b: Battle, stats: { skills: number; houseCards: number }): void {
  let guard = 0;
  while (b.state.result === 'ongoing' && guard++ < 800) {
    check(b);
    arrange(b);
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
    // Pull back a wingmate that the next enemy strike would destroy, while the ace can afford to stand in for it.
    if (!ENV.SIM_NO_WITHDRAW) {
      const soon = foes.filter((f) => f.timer <= 1).reduce((n, f) => n + unitPower(f, s.lanes), 0);
      const doomed = allies.find((u) => !u.def.ace && u.def.id !== 'drone' && s.lanes.player.some((row) => row[0]?.uid === u.uid) && soon > 0 && u.hull <= Math.min(soon, WITHDRAW_AT) && ace.hull > unitMaxHull(ace, s.hymn) * 0.4);
      if (doomed && b.apply({ type: 'withdraw', uid: doomed.uid })) {
        tally.withdrawn++;
        continue;
      }
    }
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

/** Ace Hull lost in fights, by band: [Hull lost, fights, fights where the ace was destroyed or left under 3]. */
let aceLoss = new Map<string, [number, number, number]>();
let pilotDeaths = new Map<string, number>();
let pilotReached = new Map<string, number>();

/** A save made now must reopen exactly. Throws when it does not. */
function roundTrip(run: Run, content: RunContent): void {
  tally.saves++;
  const text = JSON.stringify(run.toJSON());
  if (text.includes('undefined') || text.includes('NaN')) throw new Error('the saved run holds undefined or NaN');
  const back = Run.fromJSON(content, JSON.parse(text));
  if (JSON.stringify(back.toJSON()) !== text) throw new Error(`a run saved at ${run.here().kind} did not reopen the same`);
  if (back.salvage < 0 || run.salvage < 0) throw new Error('Salvage went below zero');
}

function climb(pilot: (typeof PILOTS)[number], seed: number, stats: { skills: number; houseCards: number }): { status: string; band: string } {
  const keep = (c: { id: string }): boolean => !ENV.SIM_DROP?.split(',').includes(c.id);
  const content: RunContent = { ace: pilot.ace, deck: pilot.deck.filter(keep), bands: BANDS, cradle: buildCradle(null, parts), events: EVENTS, recruits: RECRUITS, ordnance: ORDNANCE_POOL, housePool: pilot.pool.filter(keep), mods: MODS, pilots: PILOT_DEFS };
  const run = new Run(content, seed);
  let band = '';
  for (let guard = 0; run.status === 'active'; guard++) {
    if (guard > 400) throw new Error(`the climb did not end (seed ${seed}, at ${run.here().kind})`);
    if (run.phase === 'move') {
      const moves = run.legalMoves();
      if (moves.length === 0) throw new Error(`stuck on the map at ${run.here().kind} (seed ${seed})`);
      const to = ENV.SIM_ROUTE === 'first' ? moves[0] : chooseRoute(run, POLICY);
      if (!run.moveTo(to)) throw new Error('the bot chose a stop it cannot reach');
      tally.stops++;
      const here = run.here();
      if (here.kind === 'fight' && here.elite) tally.elites++;
      if (here.kind === 'trader') tally.traders++;
      if (here.kind === 'tuneup') tally.tuneups++;
      if (here.kind === 'rescue') tally.rescues++;
      if (here.kind === 'event') tally.events++;
      roundTrip(run, content);
      continue;
    }
    const stop = run.current()!;
    band = stop.band ?? band;
    if (stop.kind === 'fight' && run.visit?.type !== 'reward') {
      const b = run.startBattle();
      const aceBefore = run.aceHull;
      pilotReached.set(stop.encounter.name, (pilotReached.get(stop.encounter.name) ?? 0) + 1);
      if (ENV.SIM_BOT === 'simple') playFight(b, stats);
      else {
        const wrecked = new Set(run.deck.flatMap((c) => (c.kind === 'unit' && c.wrecked ? [c.unit.id] : [])));
        const w: Weights = { ...(stop.boss ? BOSS : FIGHT), ...TUNE };
        const counts = { skills: 0, houseCards: 0, withdrawn: 0 };
        playSmart(b, { w, wrecked, onStep: check, stats: counts });
        stats.skills += counts.skills;
        stats.houseCards += counts.houseCards;
        tally.withdrawn += counts.withdrawn;
      }
      tally.fights++;
      tally.turns += b.state.turn;
      if ((ENV.SIM_TRACE === stop.encounter.name && b.state.result !== 'won') || (ENV.SIM_TRACE_ALL === stop.encounter.name && seed === 1)) console.log(`TRACE seed ${seed} ${run.ace.name} hull ${run.aceHull}/${run.ace.hull} mods ${(run.ace.mods ?? []).join('+') || 'none'}, deck ${run.deck.map((c) => c.id).join(' ')}\n` + b.takeEvents().slice(-Number(ENV.SIM_TRACE_LAST ?? 60)).map((e) => e.text).join(' | '));
      if (b.state.result === 'ongoing') b.state.result = 'lost';
      {
        const aceNow = b.allUnits('player').find((u) => u.def.ace)?.hull ?? 0;
        const row = aceLoss.get(stop.band ?? '') ?? [0, 0, 0];
        row[0] += aceBefore - Math.max(0, aceNow);
        row[1]++;
        if (aceNow < 3) row[2]++;
        aceLoss.set(stop.band ?? '', row);
      }
      if (b.state.result === 'lost') {
        pilotDeaths.set(stop.encounter.name, (pilotDeaths.get(stop.encounter.name) ?? 0) + 1);
      }
      run.finishBattle(b);
      tally.salvage += run.lastReport.salvage;
      if (ENV.SIM_FULLHEAL) run.repairAll();
      if (ENV.SIM_HEAL_HULL) { run.aceHull = run.ace.hull; for (const c of run.deck) if (c.kind === 'unit') delete c.hullNow; }
      if (ENV.SIM_HEAL_ACE) run.aceHull = run.ace.hull;
      if (ENV.SIM_CLEAR_WRECK) for (const c of run.deck) if (c.kind === 'unit') delete c.wrecked;
      if ((run.status as string) !== 'lost') {
        tally.wrecked += run.lastReport.wrecked.length;
        tally.lost += run.lastReport.lost.length;
        roundTrip(run, content);
      }
      continue;
    }
    if (run.visit?.type === 'rescue' && run.visit.fighting) throw new Error('a rescue fight is on but the stop is not a fight');
    if (playStop(run, POLICY) === 'repair') tally.repairs++;
    roundTrip(run, content);
  }
  return { status: run.status, band: band || run.here().band };
}

/**
 * Registers the climb test for some of the pilots. Each file in `tools/sim/` calls it for one pilot, so the test runner
 * plays the pilots side by side on separate cores. Async with a pause after each climb: a long unbroken run starves the
 * test runner's worker and fails the run on a slow machine.
 */
export function simPilots(indices: number[]): void {
  const bands = ['The Wastes', 'The Cloud Layer', 'The Dead Docks', 'Orbit', 'The Cradle'];
  for (const pilot of indices.map((i) => PILOTS[i])) {
    const skip = !!ENV.SIM_PILOT && !ENV.SIM_PILOT.split(',').includes(pilot.ace.pilot!);
    it.skipIf(skip)(`climb difficulty: ${pilot.ace.pilot}`, { timeout: 3600000 }, async () => {
      const died = new Map<string, number>();
      pilotDeaths = new Map();
      pilotReached = new Map();
      aceLoss = new Map();
      for (const key of Object.keys(tally) as (keyof typeof tally)[]) tally[key] = 0;
      const stats = { skills: 0, houseCards: 0 };
      let won = 0;
      for (let seed = 1; seed <= RUNS; seed++) {
        const r = climb(pilot, seed, stats);
        if (r.status === 'won') won++;
        else died.set(r.band, (died.get(r.band) ?? 0) + 1);
        await new Promise((done) => setTimeout(done, 0));
      }
      const name = pilot.ace.pilot!;
      const per = (n: number): string => (n / RUNS).toFixed(1);
      console.log(
        [
          `ROW ${name.padEnd(12)} won ${String(won).padStart(4)} of ${RUNS} (${((100 * won) / RUNS).toFixed(1)}%) | died in: ` + bands.map((b) => `${b.replace('The ', '')} ${died.get(b) ?? 0}`).join(', '),
          `REACHED ${name}|` + [...pilotReached].map(([k, v]) => `${k}=${v}/${pilotDeaths.get(k) ?? 0}`).join('|'),
          `DEATHS ${name}: ` + [...pilotDeaths].sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', '),
          `ACE HULL LOST A FIGHT ${name}: ` + bands.map((bn) => { const r = aceLoss.get(bn); return r ? `${bn.replace('The ', '')} ${(r[0] / r[1]).toFixed(1)} (${r[1]} fights, ${r[2]} under 3 Hull)` : ''; }).filter(Boolean).join(', '),
          `PER CLIMB ${name}: field repairs ${per(tally.repairs)}, wingmates wrecked ${per(tally.wrecked)}, mechs lost ${per(tally.lost)}, withdrawals ${per(tally.withdrawn)}, skills ${per(stats.skills)}, house cards ${per(stats.houseCards)}, turns a fight ${(tally.turns / Math.max(1, tally.fights)).toFixed(1)}`,
          `MAP ${name}: stops ${per(tally.stops)}, fights ${per(tally.fights)}, elites ${per(tally.elites)}, traders ${per(tally.traders)}, tune-ups ${per(tally.tuneups)}, rescues ${per(tally.rescues)}, events ${per(tally.events)}, Salvage paid ${per(tally.salvage)}, saves checked ${per(tally.saves)}`,
        ].join('\n'),
      );
    });
  }
}
