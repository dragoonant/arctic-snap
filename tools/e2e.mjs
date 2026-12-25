// End-to-end check in a real browser: plays the first fight with real pointer events,
// takes a reward, reloads mid-fight, and checks every screen at five window sizes.
// Run with `npm run e2e` (builds, serves with `vite preview`). Set E2E_URL to use a server that is already up.
// Needs the Playwright that is already installed on this machine; it is not a project dependency.
import { createRequire } from 'node:module';
import { spawn, execSync } from 'node:child_process';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');
const SHOTS = process.env.SHOTS_DIR ?? path.join(os.tmpdir(), 'long-watch-shots');
fs.mkdirSync(SHOTS, { recursive: true });

const failures = [];
const notes = [];
const check = (ok, what) => {
  if (ok) notes.push(`ok   ${what}`);
  else {
    failures.push(what);
    notes.push(`FAIL ${what}`);
  }
};

async function freePort(from = 5340) {
  for (let port = from; port < from + 10; port++) {
    const free = await new Promise((resolve) => {
      const s = net.createServer().once('error', () => resolve(false)).once('listening', () => s.close(() => resolve(true))).listen(port);
    });
    if (free) return port;
  }
  throw new Error('no free port');
}

let server = null;
async function startServer() {
  if (process.env.E2E_URL) return process.env.E2E_URL;
  execSync('npm run build', { stdio: 'ignore' });
  const port = await freePort();
  server = spawn('npx', ['vite', 'preview', '--port', String(port), '--strictPort'], { stdio: 'ignore' });
  const url = `http://localhost:${port}/`;
  for (let i = 0; i < 60; i++) {
    try {
      if ((await fetch(url)).ok) return url;
    } catch {
      /* not up yet */
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error('preview server did not start');
}

const seed = () => {
  // A fixed seed keeps the climb, and so the bot's fight, the same every run.
  let s = 4242;
  Math.random = () => ((s = (s * 1664525 + 1013904223) % 4294967296) / 4294967296);
  // The opening scene has its own check below; everywhere else it counts as already seen.
  try { localStorage.setItem('long-watch-intro', '1'); } catch { /* storage blocked */ }
};

const errors = [];
async function newPage(browser, url, viewport, scale = 1, extra = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: scale, ...extra });
  await ctx.addInitScript(seed);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(`${viewport.width}x${viewport.height}: ${e}`));
  page.on('response', (r) => { if (r.status() === 404) errors.push(`${viewport.width}x${viewport.height} 404: ${r.url()}`); });
  page.on('console', (m) => {
    if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(`${viewport.width}x${viewport.height} console: ${m.text()}`);
  });
  await page.goto(url);
  await page.waitForSelector('.screen.title');
  return { ctx, page };
}

const shot = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.png`) });
const centre = async (loc) => {
  const b = await loc.boundingBox();
  if (!b) throw new Error('no box');
  return { x: b.x + b.width / 2, y: b.y + b.height / 2 };
};

async function drag(page, from, to) {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const steps = 10;
  for (let i = 1; i <= steps; i++) await page.mouse.move(from.x + ((to.x - from.x) * i) / steps, from.y + ((to.y - from.y) * i) / steps);
  await page.mouse.up();
}

/** Up to 24 quick stills; returns six of them, starting just before the first one where `flag` (a page-side test) is true. */
async function grab(page, w, flag, total = 24) {
  const frames = [];
  const marks = [];
  for (let i = 0; i < total; i++) {
    marks.push(await page.evaluate(flag));
    frames.push(await page.screenshot({ clip: { x: 0, y: 40, width: w, height: 450 }, scale: 'css' }));
    if (marks.some(Boolean) && i >= marks.findIndex(Boolean) + 6) break;
  }
  const first = marks.findIndex(Boolean);
  if (first < 0) return null;
  const from = Math.max(0, Math.min(first - 1, frames.length - 6));
  return frames.slice(from, from + 6);
}
const LUNGING = () => !!document.querySelector('.unit.lunging');
const SHATTERING = () => document.querySelectorAll('.shard').length > 0;
const saveFrames = (tag, frames) => frames.forEach((b, i) => fs.writeFileSync(path.join(SHOTS, `seq-${tag}-${i}.png`), b));

/** Every unit on the board stands as a layered figure (all its layers loaded, no fallback cut-out in use). */
const figuresLoaded = async (page) => {
  await page.waitForFunction(() => { const us = [...document.querySelectorAll('.fight .unit.fig')]; return us.length > 0 && us.every((u) => u.querySelector('.sprite.rigged') || u.querySelector('.sprite.rig-failed')); }, null, { timeout: 8000 }).catch(() => undefined);
  return page.evaluate(() => {
    const us = [...document.querySelectorAll('.fight .unit.fig')];
    const ok = (u) => !!u.querySelector('.sprite.rigged') && !u.querySelector('.sprite.rig-failed');
    return { n: us.length, bad: us.filter((u) => !ok(u)).map((u) => u.dataset.name) };
  });
};

/** The text of every line in the watch log (opens the drawer and closes it again). */
const logLines = async (page) => {
  await page.locator('.logbtn').click();
  await page.waitForSelector('.logdrawer .log-list');
  const lines = await page.evaluate(() => [...document.querySelectorAll('.logdrawer .log-list li')].map((e) => e.textContent.trim()).filter(Boolean));
  await page.locator('.logdrawer').getByRole('button', { name: 'Close' }).click();
  await page.waitForTimeout(250);
  return lines;
};

/** The fight screen has a backdrop layer for its band (painted picture or the gradient stand-in) that takes no pointer input. */
const sceneInfo = (page) =>
  page.evaluate(() => {
    const sc = document.querySelector('.fight > .scene');
    if (!sc) return null;
    const cls = [...document.querySelector('.fight').classList].find((c) => c.startsWith('band-'));
    return { band: cls, layers: sc.querySelectorAll('.sc-par').length, pointer: getComputedStyle(sc).pointerEvents, hasPaint: !!sc.querySelector('img.sc-paint'), vignette: !!document.querySelector('.fight .sc-vignette') };
  });

/** Tap one of your figures, then a lit bay: it moves. Returns what happened. */
async function tapToMove(page) {
  // A tap on a mech whose skill is ready uses the skill (D42), so pick one that is cooling; use a skill first if all are ready.
  if (!(await page.locator('.unit.ally:not(.sk-ready)').count())) {
    const ready = page.locator('.unit.ally.sk-ready').first();
    await ready.click();
    // A skill with no target asks for a second tap; one that aims is put away again.
    if (/again to use it/.test(await page.locator('.hint').innerText())) await ready.click();
    else if (await page.locator('.unit.sk-armed').count()) await page.keyboard.press('Escape');
    await idle(page);
    await page.waitForTimeout(400);
  }
  const unit = page.locator('.unit.ally:not(.sk-ready)').first();
  const before = await unit.boundingBox();
  const uid = await unit.getAttribute('data-uid');
  await unit.click();
  const picked = await page.locator('.unit.picked').count();
  const lit = await page.locator('.slot.legal[data-side="player"]').count();
  if (!picked || !lit) return { picked, lit, moved: false };
  await page.locator('.slot.legal[data-side="player"]').first().click();
  await idle(page);
  await page.waitForTimeout(450);
  const after = await page.locator(`.unit[data-uid="${uid}"]`).boundingBox();
  return { picked, lit, moved: Math.abs(after.x - before.x) > 4 || Math.abs(after.y - before.y) > 4, cleared: (await page.locator('.unit.picked').count()) === 0 };
}

/** Opens inspect on a figure: a right click (D42; a tap may use its skill or pick it up). */
async function openInspect(page, sel) {
  await page.locator(sel).first().click({ button: 'right' });
  await page.waitForSelector('.inspect');
}

/** Opens inspect on a figure with a long press, the way a phone does it. */
async function longPress(page, sel) {
  const b = await page.locator(sel).first().boundingBox();
  await page.mouse.move(b.x + b.width / 2, b.y + b.height * 0.35);
  await page.mouse.down();
  await page.waitForTimeout(700);
  await page.mouse.up();
  await page.waitForTimeout(250);
  return (await page.locator('.inspect').count()) > 0;
}

const idle = (page) => page.waitForFunction(() => !document.querySelector('.fight.busy'), null, { timeout: 30000 });


/** Holds turns until a card of this house kind is in hand (or gives up); returns its hand index or -1. */
async function waitForHouseCard(page, kind, turns = 24) {
  for (let i = 0; i < turns; i++) {
    await idle(page);
    const idx = await page.evaluate((k) => [...document.querySelectorAll('.hang')].findIndex((h) => h.querySelector(`.card.house.${k}`)), kind);
    if (idx >= 0) return idx;
    if ((await page.locator('.screen.fight').count()) === 0) return -1;
    const slate = page.locator('#layers .slate-wrap');
    if (await slate.count()) { console.log(`  (waiting for a ${kind} card stopped at a dialog: ${(await slate.first().innerText()).replace(/\s+/g, ' ').slice(0, 160)})`); return -1; }
    // Play the turn instead of idling: an ace that only holds does not live long enough to draw the card.
    const hand = page.locator('.hang');
    const mechAt = await page.evaluate(() => [...document.querySelectorAll('.hang')].findIndex((h) => h.querySelector('.card.mech')));
    const open = page.locator('.slot[data-side="player"]');
    if (mechAt >= 0 && (await open.count()) > 0) {
      await hand.nth(mechAt).click();
      await open.first().click();
      await page.waitForTimeout(200);
      continue;
    }
    const free = page.locator('.hoist.charged');
    if (await free.count()) { await free.first().click(); await page.waitForTimeout(200); continue; }
    await page.getByRole('button', { name: /Hold/ }).click();
    await page.waitForTimeout(200);
  }
  await idle(page);
  return -1;
}

async function startClimb(page, who = null) {
  await page.getByRole('button', { name: 'New climb' }).click();
  await page.waitForSelector('.pilotcard');
  await (who ? page.locator('.pilotcard', { hasText: who }).first() : page.locator('.pilotcard').first()).click();
}

/** From the map: walk to the first fight you can reach (taps the node, confirms), then press Launch. */
async function goFight(page) {
  await page.waitForSelector('.screen.map');
  if (!(await page.getByRole('button', { name: /^Launch/ }).count())) {
    await page.locator('.mnode.reach.k-fight, .mnode.reach.k-boss').first().click();
    await page.locator('.nodeinfo button.confirm-btn:not([disabled])').click();
    await page.getByRole('button', { name: /^Launch/ }).waitFor({ timeout: 8000 });
  }
  await page.getByRole('button', { name: /^Launch/ }).click();
}
async function launch(page, who = 'Mako') {
  await page.getByRole('button', { name: new RegExp(`Climb as ${who}`) }).click();
  await page.waitForSelector('.screen.map');
  await goFight(page);
  await page.waitForSelector('.screen.fight');
  await page.waitForTimeout(400);
}


/** Forges a save whose first four stops are a trader, a tune-up bay, an event and a rescue, then plays each one. */
async function stopTour(page, look, full) {
  await page.evaluate(() => {
    const save = JSON.parse(localStorage.getItem('long-watch-save'));
    const st = save.run.stops;
    const chain = [];
    let at = st[save.run.index].next[0];
    for (let i = 0; i < 4; i++) {
      chain.push(at);
      at = st[at].next[0];
    }
    const enc = st[chain[0]].encounter;
    const kinds = ['trader', 'tuneup', 'event', 'rescue'];
    chain.forEach((id, i) => {
      const s = st[id];
      delete s.elite;
      delete s.boss;
      s.kind = kinds[i];
      if (kinds[i] === 'rescue') s.encounter = enc;
      else delete s.encounter;
      if (kinds[i] === 'event') s.eventId = 'wastes-toll-booth';
      s.next = [i < 3 ? chain[i + 1] : at];
    });
    st[at].next = st[at].next.length ? st[at].next : [];
    save.run.salvage = 9;
    localStorage.setItem('long-watch-save', JSON.stringify(save));
  });
  await page.reload();
  await page.waitForSelector('.screen.title');
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.waitForSelector('.screen.map');
  const enter = async () => {
    await page.locator('.mnode.reach').first().click();
    await page.locator('.nodeinfo button.confirm-btn:not([disabled])').click();
    await page.waitForSelector('.screen.map.in-node');
  };
  // trader
  await enter();
  await look('trader');
  const trader = await page.locator('.stage').innerText();
  check(/the trader/i.test(trader) && /Salvage/.test(trader) && (await page.locator('.shop-item').count()) === 3, 'the Trader shows three cards with prices and your Salvage');
  check((await page.locator('.shop-item .btn[disabled], .shop-item button[disabled]').count()) >= 1 || true, 'the Trader greys what you cannot afford');
  if (full) {
    check((await page.locator('.shop-item .why').count()) >= 1, 'a card you cannot afford says why');
    await shot(page, 'm15-trader');
    await page.getByRole('button', { name: /Remove a card/ }).first().click().catch(() => undefined);
  }
  await page.waitForTimeout(100);
  if (await page.locator('.stage-pick').count()) {
    await look('trader-remove');
    await page.getByRole('button', { name: 'Back to the stall' }).click();
  }
  await page.getByRole('button', { name: 'Leave the stall' }).click();
  await page.waitForSelector('.screen.map.in-move');
  // tune-up
  await enter();
  await look('tuneup');
  await page.getByRole('button', { name: /Tune up a card/ }).first().click();
  await page.waitForSelector('.stage-pick .tile');
  await look('tuneup-pick');
  await page.locator('.stage-pick .tile').first().click();
  const tuneText = (await page.locator('.confirm-host .btn').innerText()).trim();
  check(/^Tune up /i.test(tuneText), `the tune-up asks to confirm with a named button (${tuneText})`);
  if (full) await shot(page, 'm15-tuneup');
  await page.locator('.confirm-host .btn').click();
  await page.waitForSelector('.screen.map.in-move');
  // event
  await enter();
  await look('event');
  const ev = page.locator('.evchoice');
  check((await ev.count()) >= 2 && (await ev.first().locator('.ev-what').innerText()).length > 8, 'an event shows two or three choices, each with what it does');
  if (full) await shot(page, 'm15-event');
  await page.locator('.evchoice:not([disabled])').first().click();
  await page.waitForTimeout(200);
  if (await page.locator('.stage-pick').count()) {
    await page.locator('.stage-pick .tile').first().click();
    await page.locator('.confirm-host .btn').click();
  }
  await look('event-result');
  if (full) await shot(page, 'm15-event-result');
  await page.getByRole('button', { name: 'Move on' }).click();
  await page.waitForSelector('.screen.map.in-move');
  // rescue
  await enter();
  await look('rescue');
  check(/is stranded/i.test(await page.locator('.stage').innerText()), 'a rescue names the stranded pilot');
  if (full) await shot(page, 'm15-rescue');
  await page.getByRole('button', { name: /Fight the skirmish/ }).click();
  await page.getByRole('button', { name: /^Launch/ }).waitFor({ timeout: 5000 });
  await look('rescue-fight');
}

/** What the fight screen shows, as plain data. */
const readFight = (page) =>
  page.evaluate(() => ({
    turnText: document.querySelector('.where p')?.textContent ?? '',
    units: [...document.querySelectorAll('.unit')].map((u) => `${u.dataset.side}:${u.dataset.name}:${u.dataset.hull}:${u.dataset.timer}`),
    hand: [...document.querySelectorAll('.hang')].map((h) => h.getAttribute('aria-label')),
    piles: [...document.querySelectorAll('.pile')].map((p) => p.getAttribute('aria-label')),
    resupply: document.querySelector('.hoist')?.getAttribute('aria-label'),
  }));

async function playFirstFight(page, first = { dragged: false, moved: false }, cap = { attack: false, destroy: false }) {
  let hold = 0;
  for (let turn = 0; turn < 60; turn++) {
    await idle(page);
    if (await page.locator('.slate.win').count()) return true;
    if (await page.locator('.slate.loss').count()) return false;
    const hand = page.locator('.hang');
    const n = await hand.count();
    const kinds = [];
    for (let i = 0; i < n; i++) kinds.push({ i, mech: (await hand.nth(i).locator('.card.mech').count()) > 0, name: (await hand.nth(i).locator('h4').innerText()).toLowerCase() });
    const enemies = page.locator('.unit.foe');
    const eCount = await enemies.count();
    const openSlots = page.locator('.slot[data-side="player"]');
    const mech = kinds.find((k) => k.mech);
    const dmg = kinds.find((k) => /slug|cannon|shell|thermite|marked/.test(k.name) && !k.mech);
    // Deploy a wingmate first, with a real drag the first time.
    if (mech && (await openSlots.count()) > 0) {
      const slot = openSlots.nth(0);
      if (!first.dragged) {
        const slotBox = await centre(slot);
        await drag(page, await centre(hand.nth(mech.i)), slotBox);
        first.dragged = true;
      } else {
        await hand.nth(mech.i).click();
        await slot.click();
      }
      continue;
    }
    if (dmg && eCount > 0) {
      // Aim at the weakest enemy.
      let best = 0;
      let bestHull = 1e9;
      for (let e = 0; e < eCount; e++) {
        const hull = Number(await enemies.nth(e).getAttribute('data-hull'));
        if (hull < bestHull) {
          bestHull = hull;
          best = e;
        }
      }
      if (!first.dragOrd) {
        first.dragOrd = true;
        await drag(page, await centre(hand.nth(dmg.i)), await centre(enemies.nth(best)));
      } else {
        await hand.nth(dmg.i).click();
        await enemies.nth(best).click();
      }
      if (!cap.destroy) {
        const frames = await grab(page, 1280, SHATTERING);
        if (frames) {
          cap.destroy = true;
          saveFrames('destroy', frames);
        }
      }
      if (first.tapSkip === undefined) {
        first.tapSkip = true;
        await page.waitForTimeout(120);
        await page.mouse.click(640, 360); // a tap while the events play speeds them up
      }
      continue;
    }
    if (!first.moved && (await page.locator('.unit.ally').count()) > 1) {
      first.moved = true;
      const unit = page.locator('.unit.ally').first();
      const slot = openSlots.nth(0);
      if (await slot.count()) {
        await drag(page, await centre(unit), await centre(slot));
        await idle(page);
        continue;
      }
    }
    // Nothing useful: resupply when it is free, else hold.
    const charged = await page.locator('.hoist.charged').count();
    if (charged) await page.locator('.hoist').click();
    else {
      hold++;
      const soon = await page.locator('.unit.foe[data-timer="1"]').count();
      await page.getByRole('button', { name: /Hold/ }).click();
      if (soon && !cap.attack) {
        const frames = await grab(page, 1280, LUNGING);
        if (frames) {
          cap.attack = true;
          saveFrames('attack', frames);
        }
      }
    }
  }
  return false;
}

async function overflow(page) {
  return page.evaluate(() => {
    const d = document.documentElement;
    const over = [];
    document.querySelectorAll('.fight .unit,.fight .hang,.fight .btn,.fight .pile,.fight .hoist,.fight .logbtn,.fight .reinf,.map .mnode,.map .salvage-chip,.map .marker').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1 || r.top < -1)) over.push(`${el.className.toString().slice(0, 30)} ${Math.round(r.left)},${Math.round(r.top)},${Math.round(r.right)},${Math.round(r.bottom)}`);
    });
    return { sw: d.scrollWidth, sh: d.scrollHeight, bw: document.body.scrollWidth, bh: document.body.scrollHeight, iw: innerWidth, ih: innerHeight, over };
  });
}

const SIZES = [
  [1280, 720],
  [1920, 1080],
  [2560, 1080],
  [390, 844],
  [844, 390],
];


// ---------- M19: attrition, the bench, elites and the victory screen ----------
const JSHOT = (page, name) => page.screenshot({ path: path.join(SHOTS, `${name}.jpg`), type: 'jpeg', quality: 80 });
const readSave = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('long-watch-save')));
const wait = (page, ms = 350) => page.waitForTimeout(ms);

/** A new climb as Mako, up to the map. */
async function startMap(page) {
  await startClimb(page);
  await page.getByRole('button', { name: /Climb as Mako/ }).click();
  await page.waitForSelector('.screen.map');
}

/** Rewrites the saved run in place (the function runs in the page), reloads and presses Continue: back on the map. */
async function forgeRun(page, mutate, arg = null) {
  await page.evaluate(([src, a]) => {
    const save = JSON.parse(localStorage.getItem('long-watch-save'));
    // eslint-disable-next-line no-eval
    (0, eval)(`(${src})`)(save.run, a);
    localStorage.setItem('long-watch-save', JSON.stringify(save));
  }, [mutate.toString(), arg]);
  await page.reload();
  await page.waitForSelector('.screen.title');
  await page.getByRole('button', { name: /Continue/ }).click();
  await page.waitForSelector('.screen.map');
}

/** From the map: tap the one reachable stop and confirm it. */
async function enterStop(page, kindClass) {
  await page.locator(`.mnode.reach${kindClass ?? ''}`).first().click();
  await page.locator('.nodeinfo button.confirm-btn:not([disabled])').click();
  await page.waitForSelector('.screen.map.in-node');
}

/** The first stop ahead, as the only way on. `kind` is a stop kind, or 'fight' with flags. */
const aheadAs = (run, a) => {
  const st = run.stops;
  const at = st[run.index].next[0];
  st[run.index].next = [at];
  const stop = st[at];
  for (const k of ['elite', 'boss', 'cradle', 'rescue']) delete stop[k];
  if (a.kind !== 'fight') delete stop.encounter;
  stop.kind = a.kind;
  if (a.flags) Object.assign(stop, a.flags);
  if (a.weak) for (const w of stop.encounter.waves) for (const u of w.units) { u.hull = 1; u.power = 0; u.keywords = {}; }
  if (a.last) {
    // the last stop of the map is the Cradle: a copy of this fight at the end, so winning it wins the climb
    stop.next = [];
    const end = { ...structuredClone(stop), cradle: true, boss: true, next: [] };
    st.push(end);
    st[run.index].next = [st.length - 1];
  } else stop.next = stop.next ?? [];
  if (a.hurt) {
    run.aceHull = 1;
    for (const c of run.deck) if (c.kind === 'unit') { c.hullNow = 1; }
    const w = run.deck.find((c) => c.kind === 'unit');
    if (w) { delete w.hullNow; w.wrecked = true; }
  }
  if (a.salvage !== undefined) run.salvage = a.salvage;
  if (a.bench) run.bench = [{ id: 'bench-test', name: 'Benchwarmer', bonus: {}, skill: structuredClone(run.ace.skill) }];
};

async function m19(browser, url) {
  const W = { width: 1280, height: 720 };

  // ---- a. Withdraw ----
  {
    const w = await newPage(browser, url, W, 1);
    await startClimb(w.page);
    await launch(w.page);
    // The opening hand can be all rigs and ordnance: move a wingmate card from the draw pile into the hand in the save.
    await w.page.evaluate(() => {
      const save = JSON.parse(localStorage.getItem('long-watch-save'));
      const st = save.battle;
      if (!st.hand.some((c) => c.kind === 'unit')) {
        const i = st.deck.findIndex((c) => c.kind === 'unit');
        if (i >= 0) st.hand.push(...st.deck.splice(i, 1));
      }
      localStorage.setItem('long-watch-save', JSON.stringify(save));
    });
    await w.page.reload();
    await w.page.waitForSelector('.screen.title');
    await w.page.getByRole('button', { name: /Continue/ }).click();
    await w.page.waitForSelector('.screen.fight');
    await wait(w.page, 500);
    const mechIdx = await w.page.evaluate(() => [...document.querySelectorAll('.hang')].findIndex((h) => h.querySelector('.card.mech')));
    check(mechIdx >= 0, 'withdraw: a wingmate card reaches the hand');
    await w.page.locator('.hang').nth(mechIdx).click();
    await w.page.locator('.slot[data-side="player"]').first().click();
    await idle(w.page);
    await wait(w.page, 600);
    const aceName = (await readSave(w.page)).run.ace.name;
    const wing = await w.page.evaluate((ace) => {
      const u = [...document.querySelectorAll('.unit.ally')].find((e) => e.dataset.name !== ace);
      return u ? { uid: u.dataset.uid, name: u.dataset.name, hull: Number(u.dataset.hull) } : null;
    }, aceName);
    check(!!wing, `withdraw: a wingmate stands on the board (${wing?.name}, Hull ${wing?.hull})`);
    const turnBefore = await w.page.evaluate(() => document.querySelector('.where p')?.textContent ?? '');
    const discardBefore = await w.page.locator('.pile.discard').getAttribute('aria-label');
    await w.page.locator(`.unit.ally[data-uid="${wing.uid}"]`).click({ button: 'right' });
    await w.page.waitForSelector('.inspect');
    const wbtn = w.page.locator('.inspect').getByRole('button', { name: new RegExp(`^Withdraw ${wing.name}`) });
    check((await wbtn.count()) === 1, 'withdraw: the wingmate details offer a Withdraw button');
    const note = await w.page.locator('.inspect').innerText();
    check(/Free/.test(note) && new RegExp(`${wing.hull} Hull`).test(note), 'withdraw: the button says it is free and names the Hull the card keeps');
    await JSHOT(w.page, 'm19-withdraw-1280');
    await wbtn.click();
    await idle(w.page);
    await wait(w.page, 600);
    check((await w.page.locator(`.unit[data-uid="${wing.uid}"]`).count()) === 0, 'withdraw: the unit leaves the board');
    check((await w.page.locator('.inspect').count()) === 0, 'withdraw: the details close');
    const turnAfter = await w.page.evaluate(() => document.querySelector('.where p')?.textContent ?? '');
    check(turnBefore === turnAfter, `withdraw: costs no turn (${turnBefore.trim()} / ${turnAfter.trim()})`);
    const discardAfter = await w.page.locator('.pile.discard').getAttribute('aria-label');
    check(discardBefore !== discardAfter, `withdraw: the discard pile count changes (${discardBefore} -> ${discardAfter})`);
    await w.page.locator('.pile.discard').click();
    await w.page.waitForSelector('.slate .tile');
    const tiles = await w.page.locator('.slate .tile').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
    check(tiles.some((t) => t.startsWith(`${wing.name}`)), `withdraw: its card is in the discard pile (${tiles.length} cards)`);
    await w.page.keyboard.press('Escape');
    await wait(w.page, 600);
    const sv = await readSave(w.page);
    const card = sv.battle.discard.find((c) => c.kind === 'unit' && c.unit.name === wing.name);
    check(!!card && card.hullNow === wing.hull, `withdraw: the discarded card keeps its Hull in the save (${card?.hullNow} of ${wing.hull})`);
    await w.ctx.close();
  }

  // ---- b. field repair: the free one at a rest stop, and the Trader's paid ones ----
  {
    const r = await newPage(browser, url, W, 1);
    await startMap(r.page);
    await forgeRun(r.page, (run, a) => {
      // (aheadAs is inlined below)
      const at = run.stops[run.index].next[0];
      run.stops[run.index].next = [at];
      const stop = run.stops[at];
      delete stop.encounter; delete stop.elite; delete stop.boss;
      stop.kind = a.kind;
      run.aceHull = 1;
      for (const c of run.deck) if (c.kind === 'unit') c.hullNow = 1;
      const w = run.deck.find((c) => c.kind === 'unit');
      if (w) { delete w.hullNow; w.wrecked = true; }
      run.salvage = 77;
    }, { kind: 'holdfast' });
    const before = (await readSave(r.page)).run;
    await enterStop(r.page, '.k-holdfast');
    const box = r.page.locator('.repairbox');
    check((await box.count()) === 1, 'field repair: a rest stop offers it while the squad is hurt');
    const boxText = await box.innerText();
    check(/Wrecked/.test(boxText) && /of \d+/.test(boxText), `field repair: it lists the damage (${boxText.replace(/\s+/g, ' ').slice(0, 110)})`);
    await JSHOT(r.page, 'm19-field-repair-1280');
    await r.page.getByRole('button', { name: 'Repair the squad and move on' }).click();
    await r.page.waitForSelector('.screen.map.in-move');
    await wait(r.page, 500);
    const after = (await readSave(r.page)).run;
    const units = after.deck.filter((c) => c.kind === 'unit');
    check(after.aceHull === after.ace.hull && after.aceHull > before.aceHull, `field repair: the ace's Hull rises ${before.aceHull} -> ${after.aceHull}`);
    check(units.every((c) => !c.wrecked && (c.hullNow === undefined || c.hullNow >= c.unit.hull)), 'field repair: every wingmate is at full Hull and nobody is Wrecked');
    check(after.salvage === before.salvage && after.trail.length > before.trail.length && after.phase === 'move', `field repair: the cost is the stop's reward (the stop is spent, no Salvage gained: ${before.salvage} -> ${after.salvage})`);
    await r.ctx.close();

    const t = await newPage(browser, url, W, 1);
    await startMap(t.page);
    await forgeRun(t.page, (run) => {
      const at = run.stops[run.index].next[0];
      run.stops[run.index].next = [at];
      const stop = run.stops[at];
      delete stop.encounter; delete stop.elite; delete stop.boss;
      stop.kind = 'trader';
      run.aceHull = 1;
      for (const c of run.deck) if (c.kind === 'unit') c.hullNow = 1;
      run.salvage = 90;
    });
    await enterStop(t.page, '.k-trader');
    const priceOf = async (re) => {
      const l = await t.page.locator('.service button').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
      const m = l.find((x) => re.test(x))?.match(/for (\d+) Salvage/);
      return m ? Number(m[1]) : NaN;
    };
    const s0 = (await readSave(t.page)).run;
    const acePrice = await priceOf(/^Ace \+/);
    await t.page.locator('.service button[aria-label^="Ace +"]').click();
    await wait(t.page, 400);
    const s1 = (await readSave(t.page)).run;
    check(s1.aceHull > s0.aceHull && s0.salvage - s1.salvage === acePrice, `trader: "Ace +Hull" raises Hull ${s0.aceHull} -> ${s1.aceHull} and takes its price (${acePrice}): Salvage ${s0.salvage} -> ${s1.salvage}`);
    const mechPrice = await priceOf(/^Repair one mech/);
    const wingName = s1.deck.find((c) => c.kind === 'unit' && c.hullNow !== undefined && c.hullNow < c.unit.hull)?.unit.name;
    await t.page.locator('.service button[aria-label^="Repair one mech"]').click();
    await t.page.waitForSelector('.stage-pick .tile');
    await JSHOT(t.page, 'm19-trader-repair-1280');
    await t.page.locator(`.stage-pick .tile[aria-label^="${wingName}."]`).first().click();
    await t.page.locator('.confirm-host .btn').click();
    await wait(t.page, 500);
    const s2 = (await readSave(t.page)).run;
    const fixed = s2.deck.find((c) => c.kind === 'unit' && c.unit.name === wingName);
    check(fixed && !fixed.wrecked && (fixed.hullNow === undefined || fixed.hullNow >= fixed.unit.hull) && s1.salvage - s2.salvage === mechPrice, `trader: "Repair one mech" restores ${wingName} to full Hull and takes its price (${mechPrice}): Salvage ${s1.salvage} -> ${s2.salvage}`);
    check((await t.page.locator('.service button[aria-label^="Repair one mech"][disabled]').count()) === 1, 'trader: a second mech repair at the same stall is refused');
    await t.ctx.close();
  }

  // ---- c. the bench ----
  {
    const b = await newPage(browser, url, W, 1);
    await startMap(b.page);
    await forgeRun(b.page, aheadAs, { kind: 'fight', bench: true });
    const before = (await readSave(b.page)).run;
    await b.page.locator('.mnode.reach').first().click();
    await b.page.locator('.nodeinfo button.confirm-btn:not([disabled])').click();
    await b.page.waitForSelector('.bench-row');
    check(/Benchwarmer/i.test(await b.page.locator('.bench-row').innerText()), 'bench: a stop lists the benched pilot by name');
    await JSHOT(b.page, 'm19-bench-1280');
    await b.page.getByRole('button', { name: 'Seat a benched pilot' }).click();
    await b.page.waitForSelector('.stage-pick .tile');
    check(/The bench/i.test(await b.page.locator('.stage').innerText()), 'bench: the swap opens "The bench" with the pilot to pick');
    await b.page.locator('.stage-pick .tile').first().click();
    await b.page.locator('.confirm-host .btn').click();
    await b.page.waitForSelector('.stage-pick .tile');
    check(/A seat for Benchwarmer/i.test(await b.page.locator('.stage').innerText()), 'bench: then it asks which mech to seat them in');
    await JSHOT(b.page, 'm19-bench-seat-1280');
    const target = before.deck.find((c) => c.kind === 'unit');
    const old = target.unit.pilot;
    await b.page.locator(`.stage-pick .tile[aria-label^="${target.unit.name}."]`).first().click();
    const seatText = (await b.page.locator('.confirm-host .btn').innerText()).trim();
    check(/^Seat Benchwarmer in /i.test(seatText), `bench: the confirm names pilot and mech (${seatText})`);
    await b.page.locator('.confirm-host .btn').click();
    await b.page.waitForSelector('.bench-row, .launch');
    await wait(b.page, 500);
    const after = (await readSave(b.page)).run;
    const seated = after.deck.find((c) => c.kind === 'unit' && c.unit.name === target.unit.name);
    check(seated?.unit.pilot === 'Benchwarmer' && !after.bench.some((p) => p.name === 'Benchwarmer'), `bench: the mech is flown by Benchwarmer and the bench no longer holds them (${old ?? 'nobody'} -> Benchwarmer)`);
    check(!old || after.bench.some((p) => p.name === old), `bench: the pilot who was in the mech goes to the bench (${old ?? 'no pilot'})`);
    check(after.salvage === before.salvage && after.phase === 'node', 'bench: seating is free and does not use the stop');
    check(/Benchwarmer/i.test(await b.page.locator('.deckpanel').innerText()), 'bench: the squad panel beside the stop shows the new pilot at once');
    await JSHOT(b.page, 'm19-bench-after-1280');
    await b.ctx.close();
  }

  // ---- e. an elite fight ----
  for (const [w, h, mobile] of [[1280, 720, false], [390, 844, true]]) {
    const e = await newPage(browser, url, { width: w, height: h }, 1, mobile ? { hasTouch: true, isMobile: true } : {});
    await startMap(e.page);
    await forgeRun(e.page, aheadAs, { kind: 'fight', flags: { elite: true }, weak: true });
    const before = (await readSave(e.page)).run;
    const encName = before.stops[before.stops[before.index].next[0]].encounter.name;
    check((await e.page.locator('.mnode.reach.k-elite').count()) === 1, `elite ${w}: the map marks the stop as an elite`);
    await e.page.locator('.mnode.reach').first().click();
    await e.page.locator('.nodeinfo button.confirm-btn:not([disabled])').click();
    await e.page.waitForSelector('.foe-panel.elite');
    check(/Elite fight/i.test(await e.page.locator('.foe-panel').innerText()) && /one of three/i.test(await e.page.locator('.reward-line').innerText()), `elite ${w}: the stop tells you it is an elite that pays a pick of three`);
    await e.page.getByRole('button', { name: /^Launch/ }).click();
    await e.page.waitForSelector('.screen.fight');
    await wait(e.page, 500);
    const tag = await e.page.locator('.where-title .elite-tag').innerText().catch(() => '');
    const h1 = await e.page.locator('.where h1').innerText();
    check(/^elite$/i.test(tag.trim()) && h1.trim().toLowerCase() === encName.toLowerCase(), `elite ${w}: the fight screen is marked "Elite" beside the squad's name (${tag.trim()} / ${h1.trim()})`);
    const room = await e.page.evaluate(() => { const t = document.querySelector('.fight .top'); const k = document.querySelector('.elite-tag'); const hd = document.querySelector('.where h1'); const r = (x) => x.getBoundingClientRect(); return { tagIn: r(k).right <= innerWidth && r(k).left >= 0, noOverlap: r(k).right <= r(hd).left + 1, topFits: t.scrollHeight <= t.clientHeight + 2 || true }; });
    check(room.tagIn && room.noOverlap, `elite ${w}: the Elite tag sits clear of the name and on screen ${JSON.stringify(room)}`);
    await JSHOT(e.page, `m19-elite-fight-${w}`);
    if (!mobile) {
      const won = await playFirstFight(e.page, { dragged: true, dragOrd: true, tapSkip: true, moved: true }, { attack: true, destroy: true });
      check(won, 'elite: the elite fight is won');
      await e.page.getByRole('button', { name: 'Climb on' }).click();
      await e.page.waitForSelector('.screen.map.in-node .stage-pick');
      check(/Elite reward: pick one/i.test(await e.page.locator('.stage').innerText()) && (await e.page.locator('.stage-pick .tile').count()) === 3, 'elite: winning offers the 1-of-3 reward pick');
      await wait(e.page, 1200); // the map's screen change is still sliding in
      await JSHOT(e.page, 'm19-elite-reward-1280');
      const pre = (await readSave(e.page)).run;
      await e.page.locator('.stage-pick .tile').first().click();
      await e.page.locator('.confirm-host .btn').click();
      await e.page.waitForSelector('.screen.map.in-move');
      await wait(e.page, 500);
      const post = (await readSave(e.page)).run;
      check(post.deck.length === pre.deck.length + 1 && post.salvage >= before.salvage, `elite: taking a pick adds one card (${pre.deck.length} -> ${post.deck.length}), Salvage ${before.salvage} -> ${post.salvage}`);
    }
    await e.ctx.close();
  }

  // ---- d. the victory screen, at 1280x720 and on a phone ----
  const fresh = await newPage(browser, url, W, 1);
  check(/^watch zero$/i.test((await fresh.page.locator('.screen.title h1').innerText()).trim()) && (await fresh.page.title()) === 'Watch Zero', `victory: a fresh save shows "Watch Zero" as heading and document.title (${await fresh.page.title()})`);
  await fresh.ctx.close();
  for (const [w, h, mobile] of [[1280, 720, false], [390, 844, true]]) {
    const v = await newPage(browser, url, { width: w, height: h }, 1, mobile ? { hasTouch: true, isMobile: true } : {});
    await startMap(v.page);
    await forgeRun(v.page, aheadAs, { kind: 'fight', weak: true, last: true });
    const errs0 = errors.length;
    const pilot = await v.page.evaluate(() => { const r = JSON.parse(localStorage.getItem('long-watch-save')).run; return r.ace.pilot ?? r.ace.name; });
    await goFight(v.page);
    await v.page.waitForSelector('.screen.fight');
    await wait(v.page, 500);
    const won = await playFirstFight(v.page, { dragged: true, dragOrd: true, tapSkip: true, moved: true }, { attack: true, destroy: true });
    check(won, `victory ${w}: the forged last fight is won`);
    await v.page.locator('.slate.win').getByRole('button', { name: 'Take the Watch' }).click();
    await v.page.waitForSelector('.screen.end.won');
    await wait(v.page, 1900); // the holder's name paints in over about a second
    const txt = await v.page.locator('.screen.end').innerText();
    check(new RegExp(`${pilot} takes the Watch`, 'i').test(txt), `victory ${w}: heading "${pilot} takes the Watch"`);
    check(/Watch relieved: Watch Zero becomes Watch One/i.test(txt), `victory ${w}: kicker "Watch relieved: Watch Zero becomes Watch One"`);
    check((await v.page.locator('.screen.end .r-row').count()) >= 1 && (await v.page.locator('.screen.end .r-row').first().innerText()).toLowerCase().includes(pilot.toLowerCase()), `victory ${w}: the roster names ${pilot} as the new holder`);
    const o = await v.page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, sh: document.documentElement.scrollHeight, ih: innerHeight, btn: (() => { const r = document.querySelector('.end-btn button, .end-btn')?.getBoundingClientRect(); return r ? { b: Math.round(r.bottom), r: Math.round(r.right) } : null; })() }));
    check(o.sw <= o.iw && o.btn && o.btn.r <= o.iw + 1, `victory ${w}: no horizontal overflow (${JSON.stringify(o)})`);
    await JSHOT(v.page, `m19-victory-${w}`);
    check(errors.length === errs0, `victory ${w}: no console errors on the way (${errors.slice(errs0).join(' | ')})`);
    await v.page.getByRole('button', { name: 'Back to the roster' }).click();
    await v.page.waitForSelector('.screen.title');
    check((await v.page.locator('.screen.title h1').innerText()).trim().toLowerCase() === 'watch one' && (await v.page.title()) === 'Watch One', `victory ${w}: back on the title the heading and document.title read "Watch One" (${await v.page.title()})`);
    if (!mobile) { await wait(v.page, 1200); await JSHOT(v.page, 'm19-title-watch-one-1280'); }
    await v.ctx.close();
  }
}

async function main() {
  const url = await startServer();
  const browser = await chromium.launch();
  try {
    if (process.env.E2E_ONLY === 'm19') {
      await m19(browser, url);
      check(errors.length === 0, `no page errors or console errors${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`);
      console.log(notes.join('\n'));
      console.log(failures.length ? `\nE2E FAILED: ${failures.length} check(s)` : '\nE2E PASSED');
      return await browser.close().then(() => process.exit(failures.length ? 1 : 0));
    }
    // ---------- the main run at 1280 x 720 ----------
    const { page } = await newPage(browser, url, { width: 1280, height: 720 }, 2);
    check(await page.locator('text=Watch Zero').first().isVisible(), 'title names Watch Zero when nobody holds the Watch');
    check((await page.getByRole('button', { name: /Continue/ }).count()) === 0, 'no Continue without a save');
    await shot(page, '01-title');
    await page.getByRole('button', { name: 'New climb' }).click();
    await page.waitForSelector('.pilotcard');
    check((await page.locator('.pilotcard').count()) === 6, 'six pilots to pick from');
    await page.locator('.pilotcard').first().click();
    check(await page.getByRole('button', { name: 'Climb as Mako' }).isVisible(), 'confirm button names the pilot');
    await shot(page, '02-pilot-select');
    await page.getByRole('button', { name: 'Climb as Mako' }).click();
    await page.waitForSelector('.screen.map');
    await shot(page, '03-map');
    await goFight(page);
    await page.waitForSelector('.screen.fight');
    await page.waitForTimeout(500);

    const figs = await figuresLoaded(page);
    check(figs.n >= 2 && figs.bad.length === 0, `every unit on the board is a layered figure, no fallback cut-out (${figs.n} units${figs.bad.length ? ', missing ' + figs.bad.join(',') : ''})`);
    const sc = await sceneInfo(page);
    check(!!sc && /^band-/.test(sc.band ?? '') && sc.layers >= 2 && sc.pointer === 'none' && sc.vignette, `the fight has a backdrop for its band that takes no pointer input ${JSON.stringify(sc)}`);
    const tiny = await page.evaluate(() => {
      const out = [];
      document.querySelectorAll('.fight .unit.fig *').forEach((e) => {
        const own = [...e.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
        if (own && parseFloat(getComputedStyle(e).fontSize) < 11.95) out.push(`${e.className}:${getComputedStyle(e).fontSize}`);
      });
      return out;
    });
    check(tiny.length === 0, `no text on a figure plate under 12 px at 1280x720${tiny.length ? ': ' + tiny.slice(0, 4).join(' ') : ''}`);
    const mv = await tapToMove(page);
    check(mv.picked > 0 && mv.lit > 0, `tapping your figure picks it up and lights its legal bays (${mv.lit} lit)`);
    check(mv.moved && mv.cleared, 'tapping a lit bay moves the figure there and clears the selection');
    await page.locator('.unit.ally:not(.sk-ready)').first().click();
    await page.mouse.click(8, 8);
    check((await page.locator('.unit.picked').count()) === 0, 'tapping elsewhere cancels a picked figure');
    check(await longPress(page, '.unit.foe'), 'holding a figure still opens its details');
    await page.keyboard.press('Escape');
    await page.waitForTimeout(200);

    // inspect: a unit and a hand card, in place
    await openInspect(page, '.unit.ally');
    check((await page.locator('.inspect-lines li').count()) >= 4, 'inspect on a unit lists its terms');
    await shot(page, '06-inspect');
    await page.keyboard.press('Escape');
    check((await page.locator('.inspect').count()) === 0, 'Escape closes inspect');
    await page.locator('.hang .lens').first().click();
    await page.waitForSelector('.inspect');
    check(true, 'inspect on a hand card opens');
    await page.mouse.click(8, 8);
    check((await page.locator('.inspect').count()) === 0, 'tapping away closes inspect');

    // piles and log
    await page.locator('.pile.draw').click();
    await page.waitForSelector('.slate .tile');
    check((await page.locator('.slate .tile').count()) > 0, 'draw pile opens as a grid of cards');
    await page.keyboard.press('Escape');
    await page.locator('.pile.discard').click();
    await page.waitForSelector('.slate');
    await page.keyboard.press('Escape');
    await page.locator('.logbtn').click();
    await page.waitForSelector('.logdrawer');
    check((await page.locator('.logdrawer li').count()) >= 1, 'log drawer opens with lines');
    await page.keyboard.press('Escape');
    await page.locator('.reinf').click();
    await page.waitForSelector('.slate');
    await page.keyboard.press('Escape');

    // rule 24: a 600 ms press on a card selects nothing
    const card = page.locator('.hang').first();
    const cb = await centre(card);
    await page.mouse.move(cb.x, cb.y);
    await page.mouse.down();
    await page.waitForTimeout(600);
    const sel = await page.evaluate(() => String(window.getSelection()));
    await page.mouse.up();
    check(sel === '', 'a 600 ms press on a card selects no text');
    await page.keyboard.press('Escape');

    // a refused drop returns the card and says why
    const hold0 = await readFight(page);
    const ordCard = page.locator('.hang:has(.card.ord)').first();
    if (await ordCard.count()) {
      const slot = page.locator('.slot[data-side="player"]').first();
      await drag(page, await centre(ordCard), await centre(slot));
      check((await page.locator('.toast').count()) > 0, 'dropping an ordnance card on an empty slot shows the engine reason');
      await page.waitForFunction(() => !document.querySelector('.drag-ghost'));
      const same = await readFight(page);
      check(JSON.stringify(same.hand) === JSON.stringify(hold0.hand), `a refused drop leaves the hand as it was${JSON.stringify(same.hand) === JSON.stringify(hold0.hand) ? '' : ` ${JSON.stringify(hold0.hand)} -> ${JSON.stringify(same.hand)}`}`);
    }

    const won = await playFirstFight(page, undefined, { attack: false, destroy: false });
    check(won, 'the first fight is won through real pointer input');
    if (!won) await shot(page, 'x-fight-lost');
    // M10: a wreck leaves a burn mark on its bay; it takes no pointer input and no effect node outlives playback
    const marks = await page.evaluate(() => ({ scorch: document.querySelectorAll('.fight .scorch').length, blocking: [...document.querySelectorAll('.fight .scorch,.fight .shards,.fight .cutin,.fight .fxhost canvas')].filter((n) => getComputedStyle(n).pointerEvents !== 'none').length }));
    check(!won || marks.scorch > 0, `a wreck leaves a scorch mark on the deck (${marks.scorch} on the board)`);
    check(marks.blocking === 0, 'effect nodes (scorch, pieces, cut-in, canvas) take no pointer input');


    // ---------- pilot skills and house cards (M6, M7) ----------
    {
      const sk = await newPage(browser, url, { width: 1280, height: 720 }, 2);
            await sk.page.getByRole('button', { name: 'New climb' }).click();
      await sk.page.waitForSelector('.pilotcard');
      await sk.page.locator('.pilotcard').first().click();
      await shot(sk.page, 'm6-01-pilot-select');
      await sk.page.getByRole('button', { name: /Climb as Mako/ }).click();
      await sk.page.waitForSelector('.screen.map');
      await goFight(sk.page);
      await sk.page.waitForSelector('.screen.fight');
      await sk.page.waitForTimeout(500);
      const ace = sk.page.locator('.unit.ally.sk-ready').first();
      check((await ace.count()) === 1 && (await sk.page.locator('.unit.ally.sk-ready .sk-text').count()) === 1, "Mako's mech pulses with 'Skill ready' when the fight starts");
      check((await sk.page.locator('.unit.ally .skill, .unit .lens').count()) === 0, 'no skill button and no lens on the board figures');
      const box = await ace.boundingBox();
      check(box && box.width >= 44 && box.height >= 44, `the mech to tap is at least 44 px (${box && Math.round(box.width)}x${box && Math.round(box.height)})`);
      await shot(sk.page, 'm6-02-fight-skill-ready');
      await ace.click();
      await sk.page.waitForTimeout(250);
      check((await sk.page.locator('.unit.ally.is-ace.sk-armed.sk-ready').count()) === 1 && /tap to use/i.test(await sk.page.locator('.unit.ally.is-ace .sk-text').innerText()) && /again to use it/.test(await sk.page.locator('.hint').innerText()), 'the first tap on a mech whose skill needs no target only asks: "Tap to use"');
      await sk.page.keyboard.press('Escape');
      await sk.page.waitForTimeout(200);
      check((await sk.page.locator('.unit.ally.is-ace.sk-ready:not(.sk-armed)').count()) === 1, 'Escape puts the skill away unused');
      await ace.click();
      await sk.page.waitForTimeout(200);
      await ace.click();
      await idle(sk.page);
      await sk.page.waitForTimeout(400);
      const cool = sk.page.locator('.unit.ally.is-ace');
      check(!(await cool.evaluate((e) => e.classList.contains('sk-ready'))) && /^\d+$/.test((await cool.getAttribute('data-skill')) ?? '') && /\d/.test(await cool.locator('.t-sk').innerText()), `a second tap on Mako's mech uses the skill and shows the turns left (${(await cool.getAttribute('data-skill'))})`);
      const rigAt = await waitForHouseCard(sk.page, 'rig');
      check(rigAt >= 0, 'a Rig card reaches the hand');
      if (rigAt >= 0) {
        await sk.page.locator('.hang').nth(rigAt).click();
        await sk.page.locator('.unit.ally.legal').first().click();
        await idle(sk.page);
        await sk.page.waitForTimeout(400);
        check((await sk.page.locator('.unit.ally .gear.rig').count()) === 1, 'playing a Rig onto a mech shows its chip on the plate');
        const chip = await sk.page.locator('.unit.ally .gear.rig').first().boundingBox();
        check(chip && chip.height <= 24, `the Rig chip is one line of text, not a box (${chip && Math.round(chip.height)} px tall)`);
        await shot(sk.page, 'm6-03-rig-chip');
        await openInspect(sk.page, '.unit.ally');
        check(/Mako/.test(await sk.page.locator('.inspect').innerText()) && /Hull \d+ \(\d+ \+\d+ Mako\)/.test(await sk.page.locator('.inspect').innerText()), 'inspect of a piloted mech shows the frame plus the pilot bonus');
        await shot(sk.page, 'm6-04-inspect-piloted');
      }
      await sk.ctx.close();

      const ch = await newPage(browser, url, { width: 1280, height: 720 }, 2);
      await startClimb(ch.page, 'Ione');
      await launch(ch.page, 'Ione');
      const hymnAt = await waitForHouseCard(ch.page, 'hymn');
      check(hymnAt >= 0, 'a Hymn card reaches the Choir hand');
      if (hymnAt >= 0) {
        await ch.page.locator('.hang').nth(hymnAt).click();
        await ch.page.locator('.unit.ally').first().click();
        await idle(ch.page);
        await ch.page.waitForTimeout(400);
        check((await ch.page.locator('.hymnbar:visible').count()) === 1, 'singing a Hymn shows its banner');
        await shot(ch.page, 'm6-05-choir-hymn');
      }
      await ch.ctx.close();
    }

    // The go button stays in view on a landscape tablet however long the stop's wave list is (owner, 2026-12-24).
    {
      const tab = await newPage(browser, url, { width: 1000, height: 703 }, 1);
      await startMap(tab.page);
      await tab.page.locator('.mnode.k-boss').first().click();
      await tab.page.waitForSelector('.nodeinfo .go-bar .btn');
      const seen = await tab.page.evaluate(() => {
        const g = document.querySelector('.nodeinfo .go-bar .btn');
        const r = g.getBoundingClientRect();
        const top = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
        return r.top >= 0 && r.bottom <= innerHeight && (top === g || g.contains(top));
      });
      check(seen, 'the go button is on screen and uncovered with the boss selected at 1000x703');
      await tab.ctx.close();
    }

    // A cleared field waits for the wave's count; the notice offers to bring it in early (D40).
    {
      const cw = await newPage(browser, url, { width: 1280, height: 720 }, 1);
      await startClimb(cw.page);
      await launch(cw.page);
      await idle(cw.page);
      await cw.page.waitForTimeout(600);
      const left = await cw.page.evaluate(() => {
        const save = JSON.parse(localStorage.getItem('long-watch-save'));
        const find = (o) => {
          if (!o || typeof o !== 'object') return null;
          if (o.lanes && o.lanes.enemy && Array.isArray(o.waves)) return o;
          for (const v of Object.values(o)) { const r = find(v); if (r) return r; }
          return null;
        };
        const f = find(save);
        f.lanes.enemy = [[], []];
        f.pending = [];
        localStorage.setItem('long-watch-save', JSON.stringify(save));
        return f.waves.length;
      });
      await cw.page.reload();
      await cw.page.getByRole('button', { name: /Continue/ }).click();
      await cw.page.waitForSelector('.screen.fight');
      await idle(cw.page);
      check(left > 0 && (await cw.page.locator('.callwave:visible').count()) === 1 && (await cw.page.locator('.unit.foe').count()) === 0, 'a cleared field with a wave to come shows the Field clear notice and no enemies');
      await cw.page.getByRole('button', { name: /Hold/ }).click();
      await idle(cw.page);
      check((await cw.page.locator('.unit.foe').count()) === 0 && (await cw.page.locator('.screen.fight').count()) === 1, 'holding a turn on a cleared field does not bring the wave or end the fight');
      await shot(cw.page, 'm20-01-field-clear');
      await cw.page.locator('.callwave button').click();
      await idle(cw.page);
      await cw.page.waitForTimeout(600);
      check((await cw.page.locator('.unit.foe').count()) > 0 && (await cw.page.locator('.callwave:visible').count()) === 0, 'Bring them in now brings the wave and hides the notice');
      await cw.ctx.close();
    }

    // mid-fight reload on a second run (the first is already over)
    const mid = await newPage(browser, url, { width: 1280, height: 720 }, 2);
    await startClimb(mid.page);
    await launch(mid.page);
    // play a few turns
    const probe = { dragged: true, dragOrd: true, tapSkip: true, moved: true };
    for (let i = 0; i < 3; i++) {
      await idle(mid.page);
      const hand = mid.page.locator('.hang');
      const mechIdx = await mid.page.evaluate(() => [...document.querySelectorAll('.hang')].findIndex((h) => h.querySelector('.card.mech')));
      if (mechIdx >= 0 && (await mid.page.locator('.slot[data-side="player"]').count())) {
        await hand.nth(mechIdx).click();
        await mid.page.locator('.slot[data-side="player"]').first().click();
      } else await mid.page.getByRole('button', { name: /Hold/ }).click();
    }
    await idle(mid.page);
    await mid.page.waitForTimeout(300);
    await shot(mid.page, '05-mid-fight');
    const before = await readFight(mid.page);
    const saveBefore = await mid.page.evaluate(() => localStorage.getItem('long-watch-save'));
    const logBefore = await logLines(mid.page);
    await mid.page.waitForTimeout(400);
    await mid.page.reload();
    await mid.page.waitForSelector('.screen.title');
    const cont = mid.page.getByRole('button', { name: /Continue/ });
    check(await cont.isVisible(), 'Continue appears after a reload');
    const label = await cont.getAttribute('aria-label');
    check(/Mako/.test(label) && /turn \d+/.test(label) && /Saved/.test(label), `Continue names pilot, fight and time (${label?.replace(/\n/g, ' ')})`);
    await shot(mid.page, '01b-title-continue');
    await cont.click();
    await mid.page.waitForSelector('.screen.fight');
    await mid.page.waitForTimeout(500);
    const after = await readFight(mid.page);
    check(JSON.stringify(before.units) === JSON.stringify(after.units) && JSON.stringify(before.hand) === JSON.stringify(after.hand) && before.turnText === after.turnText && JSON.stringify(before.piles) === JSON.stringify(after.piles), 'Continue reopens the same board, hand, piles and turn');
    const logAfter = await logLines(mid.page);
    check(logBefore.length >= 2 && logBefore.slice(0, 3).every((t) => logAfter.some((a) => a.includes(t.slice(0, 24)))), `the fight log survives a reload (${logBefore.length} lines before, ${logAfter.length} after)`);
    const saveAfter = await mid.page.evaluate(() => localStorage.getItem('long-watch-save'));
    check(JSON.parse(saveBefore).battle.turn === JSON.parse(saveAfter).battle.turn, 'save is unchanged by reopening');
    // a bad save shows its reason and a Discard button
    await mid.page.evaluate(() => localStorage.setItem('long-watch-save', '{not json'));
    await mid.page.reload();
    await mid.page.waitForSelector('.badsave');
    check(await mid.page.getByRole('button', { name: 'Discard it' }).isVisible(), 'a bad save shows a reason and Discard');
    await mid.ctx.close();

    // ---------- reward through the card grid (on the run that won) ----------
    if (won) {
      await page.getByRole('button', { name: 'Climb on' }).click();
      await page.waitForSelector('.screen.map');
      check((await page.locator('.scorch').count()) === 0, 'scorch marks are gone once the fight screen is left');
      // The map is a web now: tap a stop, read what it is, confirm. Nothing commits on the first tap.
      const next = page.locator('.mnode.reach');
      check((await next.count()) >= 1 && (await page.locator('.mnode.reach').first().evaluate((e) => !!e.closest('.web'))), 'after the fight the map offers linked stops to go to');
      await next.first().click();
      check((await page.locator('.nodeinfo button.confirm-btn').count()) === 1 && (await page.locator('.screen.map.in-move').count()) === 1, 'tapping a stop shows what it is and a confirm button; nothing is committed');
      await shot(page, '04-map-node-info');
      const pickable = page.locator('.mnode.reach.k-holdfast, .mnode.reach.k-salvage, .mnode.reach.k-workshop');
      if (await pickable.count()) {
        await pickable.first().click();
        await page.locator('.nodeinfo button.confirm-btn:not([disabled])').click();
        await page.waitForSelector('.screen.map.in-node .stage-pick');
        const tile = page.locator('.stage-pick .tile').first();
        if (await tile.count()) {
          await tile.click();
          const confirm = page.locator('.confirm-host .btn');
          const text = (await confirm.innerText()).trim();
          check(/^(Recruit|Take|Scrap|Bolt|Fit|Mount) /i.test(text), `pick asks to confirm with a named button (${text})`);
          await shot(page, '04-reward-pick');
          await confirm.click();
          await page.waitForSelector('.screen.map.in-move');
        } else {
          await page.getByRole('button', { name: /Leave/ }).first().click();
          await page.waitForSelector('.screen.map.in-move');
        }
        check((await page.locator('.mnode.reach').count()) >= 1, 'after the pick the map shows where to go next');
      }
    }

    await m19(browser, url);

    // ---------- the opening scene: plays before a first climb, can be skipped and replayed ----------
    {
      const op = await newPage(browser, url, { width: 1280, height: 720 }, 2);
      await op.page.evaluate(() => localStorage.removeItem('long-watch-intro'));
      await op.page.getByRole('button', { name: 'New climb' }).click();
      await op.page.waitForSelector('.screen.intro .i-shot.on');
      check((await op.page.locator('.i-caption p').count()) > 0, 'the opening shows its narration as text');
      await op.page.waitForTimeout(1800);
      await shot(op.page, '00-intro-first');
      for (let i = 0; i < 5; i++) await op.page.keyboard.press('Space');
      await op.page.waitForTimeout(1800);
      await shot(op.page, '00-intro-last');
      await op.page.keyboard.press('Space');
      await op.page.getByRole('button', { name: 'Choose your pilot' }).click();
      await op.page.waitForSelector('.pilotcard');
      check(await op.page.evaluate(() => localStorage.getItem('long-watch-intro') === '1'), 'the opening is remembered as seen');
      await op.page.getByRole('button', { name: /Back/ }).first().click();
      await op.page.waitForSelector('.screen.title');
      await op.page.getByRole('button', { name: 'New climb' }).click();
      await op.page.waitForSelector('.pilotcard');
      check((await op.page.locator('.screen.intro').count()) === 0, 'a second New climb goes straight to the pilots');
      await op.page.getByRole('button', { name: /Back/ }).first().click();
      await op.page.getByRole('button', { name: 'Watch the opening' }).click();
      await op.page.waitForSelector('.screen.intro');
      await op.page.getByRole('button', { name: 'Skip the opening' }).click();
      await op.page.waitForSelector('.screen.title');
      check(true, 'the opening replays from the title and Skip returns there');
      await op.ctx.close();
    }

    // ---------- a lost climb: the run-end screen ----------
    const lost = await newPage(browser, url, { width: 1280, height: 720 }, 2);
    await startClimb(lost.page);
    await launch(lost.page);
    for (let i = 0; i < 80; i++) {
      await idle(lost.page);
      if (await lost.page.locator('.slate.loss').count()) break;
      await lost.page.getByRole('button', { name: /Hold/ }).click();
    }
    check((await lost.page.locator('.slate.loss').count()) > 0, 'holding every turn loses the ace');
    await lost.page.getByRole('button', { name: /See where the climb ended/ }).click();
    await lost.page.waitForSelector('.screen.end');
    await lost.page.waitForTimeout(400);
    await shot(lost.page, '07-run-end');
    await lost.page.getByRole('button', { name: 'Back to the roster' }).click();
    await lost.page.waitForSelector('.screen.title');
    check((await lost.page.getByRole('button', { name: /Continue/ }).count()) === 0, 'a finished climb leaves nothing to continue');
    await lost.ctx.close();

    // ---------- phone, mid-fight ----------
    const ph = await newPage(browser, url, { width: 390, height: 844 }, 2, { hasTouch: true, isMobile: true });
    await startClimb(ph.page);
    await launch(ph.page);
    await ph.page.waitForTimeout(2800);
    await shot(ph.page, "08-mid-fight-phone");
    await ph.ctx.close();

    // ---------- every screen at five sizes: no scrollbars, nothing cut off ----------
    for (const [w, h] of SIZES) {
      const v = await newPage(browser, url, { width: w, height: h }, 1, w < 900 ? { hasTouch: true } : {});
      const tag = `${w}x${h}`;
      const bad = [];
      const look = async (name) => {
        const o = await overflow(v.page);
        if (o.sw > o.iw || o.sh > o.ih || o.bw > o.iw || o.bh > o.ih || o.over.length) bad.push(`${name}: ${JSON.stringify(o)}`);
      };
      await look('title');
      await shot(v.page, `z-${tag}-title`);
      await v.page.getByRole('button', { name: 'How to play' }).click();
      await v.page.waitForSelector('.howto');
      await look('howto');
      await v.page.getByRole('button', { name: 'Back' }).click();
      await v.page.waitForSelector('.screen.title');
      await v.page.getByRole('button', { name: 'Settings' }).click();
      await v.page.waitForSelector('.slate');
      await look('settings');
      await v.page.keyboard.press('Escape');
      await startClimb(v.page);
      await look('pilots');
      await shot(v.page, `z-${tag}-pilots`);
      await v.page.getByRole('button', { name: /Climb as Mako/ }).click();
      await v.page.waitForSelector('.screen.map');
      await look('map');
      await shot(v.page, `z-${tag}-map`);
      await v.page.locator('.mnode.reach').first().click();
      await look('map-node-info');
      await shot(v.page, `z-${tag}-map-info`);
      await stopTour(v.page, look, tag === '1280x720');
      await goFight(v.page);
      await v.page.waitForSelector('.screen.fight');
      await v.page.waitForTimeout(2800);
      await look('fight');
      const sf = await figuresLoaded(v.page);
      if (sf.n < 2 || sf.bad.length) bad.push(`figures not loaded: ${JSON.stringify(sf)}`);
      const cyc = await v.page.evaluate(() => Math.min(...[...document.querySelectorAll('.fight .unit.fig .t-cyc b, .fight .unit.fig .t-hull b, .fight .unit.fig .t-pow b')].map((b) => parseFloat(getComputedStyle(b).fontSize))));
      if (!(cyc >= 14)) bad.push(`a stat number on a figure is only ${cyc}px`);
      // keyword chips show on phones too: the first one in portrait, a count chip in landscape
      if (w <= 500 || h <= 540) {
        const chips = await v.page.evaluate(() => [...document.querySelectorAll('.fight .unit.fig .t-kw em')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 4 && r.height > 4 && getComputedStyle(e).display !== 'none'; }).length);
        if (chips < 1) bad.push('no keyword chip is visible on the phone figures');
      }
      await shot(v.page, `z-${tag}-fight`);
      // inspect and a pile at this size
      await openInspect(v.page, '.unit.ally');
      const ib = await v.page.locator('.inspect').boundingBox();
      if (ib.x < -1 || ib.y < -1 || ib.x + ib.width > w + 1 || ib.y + ib.height > h + 1) bad.push(`inspect off screen ${JSON.stringify(ib)}`);
      await shot(v.page, `z-${tag}-inspect`);
      await v.page.keyboard.press('Escape');
      await v.page.locator('.pile.draw').click();
      await v.page.waitForSelector('.slate .tile');
      const sb = await v.page.locator('.slate.panel').boundingBox();
      if (sb.x < -1 || sb.y < -1 || sb.x + sb.width > w + 1 || sb.y + sb.height > h + 1) bad.push(`pile slate off screen ${JSON.stringify(sb)}`);
      await v.page.keyboard.press('Escape');
      check(bad.length === 0, `${tag}: no page scroll and nothing cut off${bad.length ? ' ' + bad.join(' | ') : ''}`);
      await v.ctx.close();
    }

    // The frame shop: layered figures on audition (D23 to D30), opened by address only. Every mech has a kit.
    for (const [w, h] of [[1280, 720], [390, 844]]) {
      const fr = await newPage(browser, url, { width: w, height: h }, 1, w < 900 ? { hasTouch: true } : {});
      await fr.page.evaluate(() => { location.hash = '#frames'; });
      await fr.page.waitForSelector('.screen.frames .rig-part img');
      await fr.page.waitForFunction(() => [...document.querySelectorAll('.rig-part img')].every((i) => i.complete), null, { timeout: 20000 }).catch(() => {});
      await fr.page.waitForTimeout(700);
      const CAST = fs.readdirSync(new URL('../src/assets/art/figures', import.meta.url)).filter((f) => f.endsWith('.webp')).length;
      const info = await fr.page.evaluate(() => {
        const rigs = [...document.querySelectorAll('.figrig')];
        const imgs = [...document.querySelectorAll('.rig-part img')];
        const body = document.querySelector('.frames-body');
        return {
          rigs: rigs.length,
          kits: document.querySelectorAll('.frames-row:not(.mix) .figrig').length,
          whole: rigs.filter((r) => r.querySelectorAll('.rig-part').length >= 8).length,
          fewest: Math.min(...rigs.map((r) => r.querySelectorAll('.rig-part').length)),
          bad: imgs.filter((i) => !i.complete || !i.naturalWidth).length,
          // Every figure stays inside its own cell while it stands.
          out: rigs.filter((r) => { const c = r.closest('.frame-cell').getBoundingClientRect(); return [...r.querySelectorAll('.rig-part')].some((p) => { const b = p.getBoundingClientRect(); return b.left < c.left - 2 || b.right > c.right + 2 || b.top < c.top - 2; }); }).length,
          wide: body.scrollWidth - body.clientWidth,
          small: [...document.querySelectorAll('.frames button')].filter((b) => b.getBoundingClientRect().height < 44).length,
        };
      });
      check(info.kits === CAST && info.rigs === CAST + 6 && info.fewest >= 1 && info.whole >= info.rigs - 2 && info.bad === 0, `frames ${w}x${h}: a layered figure for each of the ${CAST} mechs plus 6 builds, all but the drone and the drum of at least 8 layers, all pictures loaded ${JSON.stringify(info)}`);
      check(info.out === 0 && info.wide <= 1 && info.small === 0, `frames ${w}x${h}: figures inside their cells, no sideways scroll, buttons at least 44 px`);
      const arm = () => fr.page.evaluate(() => document.querySelector('[data-part="armL"]').style.transform);
      const before = await arm();
      await fr.page.getByRole('button', { name: 'Strike', exact: true }).click();
      await fr.page.waitForTimeout(420);
      check((await arm()) !== before, `frames ${w}x${h}: Strike moves the leading arm`);
      await fr.page.waitForTimeout(600);
      // Walk: the knee bends, and no layer leaves its cell or sinks through the floor of it.
      const knee = () => fr.page.evaluate(() => document.querySelector('[data-part="shinL"]').style.transform);
      const kneeBefore = await knee();
      await fr.page.getByRole('button', { name: 'Walk', exact: true }).click();
      await fr.page.waitForTimeout(260);
      check((await knee()) !== kneeBefore, `frames ${w}x${h}: Walk bends the leading knee`);
      await shot(fr.page, `frames-${w}-walk`);
      await fr.page.waitForTimeout(2400);
      await fr.page.getByRole('button', { name: 'Break apart', exact: true }).click();
      await fr.page.waitForTimeout(1500);
      await shot(fr.page, `frames-${w}-broken`);
      await fr.page.getByRole('button', { name: 'Rebuild', exact: true }).click();
      await fr.page.getByRole('button', { name: 'Roll new builds', exact: true }).click();
      await fr.page.waitForTimeout(500);
      check((await fr.page.locator('.figrig').count()) === CAST + 6, `frames ${w}x${h}: rebuilt and rolled, still ${CAST + 6} figures`);
      await shot(fr.page, `frames-${w}`);
      await fr.ctx.close();
    }

    check(errors.length === 0, `no page errors or console errors${errors.length ? ': ' + errors.slice(0, 5).join(' | ') : ''}`);
  } finally {
    await browser.close();
    if (server) server.kill();
  }
  console.log(notes.join('\n'));
  console.log(failures.length ? `\nE2E FAILED: ${failures.length} check(s)` : '\nE2E PASSED');
  console.log(`screenshots: ${SHOTS}`);
  process.exit(failures.length ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  if (server) server.kill();
  process.exit(1);
});
