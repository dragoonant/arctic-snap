# The Long Watch PLAN

Made from the 3d-game-generation `templates/PLAN.md`. Rewrite, do not append. Rule numbers are tabletop-kb `rules.md` unless marked 3D (3d-game-generation `rules.md`).

**Status:** M12 audition, second version, up 2026-12-11: the owner rejected the first (redrawn parts) the same day, so Homesick and the Tithe Gunner are now cut into layers from their approved pictures and moved with small, heavy motion (D27, D28), legs split at the knee for a knee-lift walk (D29), with six builds mixed from their parts, on the test page `#frames`. The game itself still uses the cut-out figures. M11 (attrition rules) done 2026-12-08 and not yet played by the owner. KB entry still owed (M9).

## 1. Decisions
| # | Topic | Decision | Who / when | Source |
|---|---|---|---|---|
| D1 | Stack | TypeScript, Phaser 3, Vite, Vitest | owner, 2026-12-06 | picked "TypeScript + Phaser" in the question UI |
| D2 | Premise | A spiritual successor to a lane-and-countdown deck-builder: mecha pilots climb a ruined orbital elevator; the winner holds the Watch and is the next climb's final boss. Original names, art and setting (3D rule 29) | owner, 2026-12-06 | "I want to build a spiritual successor to that game ... based around mecha and their pilots" |
| D3 | Tone and enemies | Post-apocalyptic; human factions as well as machines | owner, 2026-12-06 | "yes, post apocalyptic"; "Yes for all of those reasons" |
| D4 | Art direction as first asked | Large-head mechs and comic-ink pilots | owner, 2026-12-06 | the owner's kickoff message; proportions are open as Q1 because rule 7 moved the house figure style to about 2.8 head-heights |
| D5 | Questions | Through the multiple-choice UI | owner, 2026-12-06 | "Do all questions in the project in api please." (rule 12) |
| D6 | Build order so far | Run map, then the Watch boss, then the other houses, then the other three bands | owner, 2026-12-06 | four picks in the question UI |
| D7 | Knowledge bases | tabletop-kb and 3d-game-generation drive the project from here | owner, 2026-12-06 | "Use our two KBs ... to kickstart the project." |
| D9 | Art style | Mechs as in the audition set (about 2 head-heights, ink outline, flat colour, worn paint). Pilots redrawn in Korean webcomic (manhwa) style | owner, 2026-12-07 | "Mecha are fine, pilots do them Manhwa Style."; on seeing the full mech set: "I absolutely love those mecha styles" (2026-12-07). The mech prompt base is locked: do not change it |
| D10 | Screens | Built as HTML and CSS from the approved mock-up so they fill any window (rule 28); Phaser stays as the effects layer over the board (rule 34) | default, 2026-12-07 | the mock-up is HTML; a fixed canvas cannot restack for a phone |
| D11 | Playtest verdict | "Its ok for now. Too similar to [the inspiration]"; too easy (Mako's scrap heals and deals 3 to 9 damage); pilots do nothing for their mechs; units on the board should be animated figures, not cards; audio comes next | owner, 2026-12-07 | first playtest of the M2 build |
| D12 | Board units | Animated 2D figures cut from the approved mech pictures (idle, attack lunge, recoil, heat glow, break apart), stats on a base plate under each; cards remain only in the hand | owner, 2026-12-07 | question UI |
| D13 | Pilots | Every pilot adds stat bonuses to their mech and has one named skill the player triggers on a cooldown; pilots stay with their own mech | owner, 2026-12-07 | question UI |
| D14 | Own identity | Keep lanes and countdown timers; add one card type per house that no other house has (Rustwrights: Rigs bolted onto mechs; the Choir: Hymns that stay in effect for several turns; Emberlance: Stances that change how a mech fights), plus D13. One card per turn stays | owner, 2026-12-07 | question UI |
| D15 | Difficulty | Not tuned until the mechanic changes are in | owner, 2026-12-07 | "Leave difficulty for now since you're making mechanic changes. We'll balance after those are completed" |
| D16 | Balance target | A simple bot wins about 1 climb in 10 with every pilot (6% to 16%), deaths spread over the climb, the Wastes teach rather than wall | owner, 2026-12-08 | Owner thought under 15% "really low", then chose "Keep 1 in 10 for now" until they have played the balanced build. The figure is the bot's, not a person's; revisit after the owner's playtest (offered: 1 in 4, 1 in 2, difficulty levels) |
| D17 | Introduction scene | A directed opening scene that sets the stage, shown before the first climb and replayable from the title | owner, 2026-12-07 | "direct a introduction scene that sets the stage for the game" |
| D18 | Combat effects pass | Each mech has a cosmetic weapon type assigned from its art and role (no rules change); distinct shot, hit and death effects per type; "punchy" intensity (shake scaled to damage, short freeze on heavy hits, slow motion on boss kills only); turns stay the same length; effects drawn in code plus a few painted sheets (explosions, smoke, muzzle flashes) | owner, 2026-12-08 | owner asked for particles on hits, pieces blown off on death, and every attack differentiated; all four recommended options chosen |
| D19 | Attrition | The run should ask the player to keep units safe, as the inspiration does, without copying it. Enemies whose Cycle reaches 0 act before the player's mechs. Hull is not repaired between fights. Each stop offers a field repair (whole squad, Wrecked cleared) instead of its reward, and beating a band boss repairs everyone. The ace follows the same rule and losing it still ends the climb | owner, 2026-12-08 | "I like the strategy that the player needs to win the run"; three picks in the question UI (enemies first; carries over, repair at stops; ace Hull carries, destroyed ends the climb) |
| D20 | Wingmates | Destroyed once: Wrecked, half Hull ceiling. Destroyed while Wrecked: the mech is lost for the climb, but the pilot lives, waits on a bench and can be seated in another wingmate's mech at any stop for free (the pilot who was there goes to the bench). This replaces "pilots stay with their own mech" in D13 for wingmates; the ace's seat does not change | owner, 2026-12-08 | typed into the question UI: "wrecked then the mech is lost, but pilot lives and can be moved to another mech" |
| D21 | Withdraw | A free action pulls a wingmate off the board; its card goes to the discard pile with the Hull it has left, and its Rigs with it. Added because the sim showed a deployed, damaged wingmate had no way out, so every fight spiralled into wrecks. Costing a whole turn made the bot worse, so it is free: the cost is drawing and replaying the card | default, 2026-12-08 | `npm run sim` ablations in `docs/design.md` "Balance (as of M11)"; not yet seen by the owner |
| D22 | Field repair size | A full repair of the whole squad, not a pick-one-mech repair: with a partial repair the bot won 0 climbs whatever the size | default, 2026-12-08 | same sim runs; differs slightly from the option text the owner picked ("a stop repair spent on it clears Wrecked") |
| D23 | Layered mechs: where parts come from | A shared frame kit. Every mech is redrawn in the locked style as separate whole pieces (head, chest, hips, upper arm, forearm, thigh, shin with foot, back unit, hand weapon), and every piece names its joints, so pieces from any two mechs fit each other. The far arm and leg reuse the near ones in shadow. The redrawn mechs need the owner's approval; the D9 prompt base for whole pictures is unchanged | owner, 2026-12-10 | "have our Mecha units built as layers, so we can build unlimited robots and also animate them a la live2d"; picked "Shared frame kit" in the question UI |
| D24 | Layered mechs: use in the game | Looks only. Enemies and wingmates may be assembled from mixed parts and repainted for variety, and new named mechs get cheaper to add. No rules change, no rebalance | owner, 2026-12-10 | question UI |
| D25 | Layered mechs: animation | Jointed parts with depth: each piece turns at its joint, feet stay planted, and head, chest, back unit and far arm shift against each other for a slight turn. No mesh warp; figures stay in the HTML board (D10) | owner, 2026-12-10 | question UI |
| D26 | Layered mechs: first step | An audition of two mechs (Homesick and one enemy) plus builds from their swapped parts, on a test page next to the approved pictures. The other 42 wait for the owner's yes on the look | owner, 2026-12-10 | question UI |
| D27 | Layered mechs: cut from the approved picture | Replaces the redrawn parts of D23. The approved picture itself is sliced into layers where its parts already are, and only the strip hidden behind each part is painted in. Standing still the figure is the approved picture. Parts still swap between mechs joint to joint, accepting that each mech was drawn in its own pose | owner, 2026-12-11 | on the first audition: "These look really messed up. The animations look unnatural, the arms are in the wrong places, and it looks very different original model"; then picked "Cut the approved picture" in the question UI |
| D28 | Layered mechs: motion | Heavy and restrained, replacing the full limb swings of the first audition: slow breathing, a slight head turn, a short recoil, a lean into a strike; parts turn a few degrees about joints measured from the picture and legs stay planted | owner, 2026-12-11 | same message; picked "Heavy and restrained" in the question UI |
| D29 | Layered mechs: legs in two parts | Each leg is a thigh and a shin with its foot, cut at the drawn knee, so a walk is a knee lift and a stamp, one leg at a time, in place of a one-piece leg swinging from the hip | owner, 2026-12-11 | "The walking animation is weird, it's like it's waddling. I think it's because the le[g] is just one piece. Let's segment to upper and lower leg so that we can make a more robot like walk[ing] animation" |
| D8 | Save key | `long-watch-save` (run in progress), `long-watch-watch` (who holds the Watch); the current key `the-long-watch/save-v1` is migrated in M1 | default | rule 22: every Pages game shares one origin |

## 2. Open questions (each with a default; never blocks work)
| # | Question | Recommended default (in use) | Asked | Answer |
|---|---|---|---|---|
| Q1 | Mech proportions on the cards | Large heads, about 2 to 2.5 head-heights, as asked at kickoff, described by measurement only (rule 23) | 2026-12-06, batch 1 | **Large heads**, owner, 2026-12-07 |
| Q2 | Presentation concept (rule 21) | "Holdfast duty board": see `docs/presentation-concept.md` | 2026-12-06, batch 1 | **Audition all three** (duty board, cockpit canopy, watch logbook): title and mid-fight mock-ups of each, owner picks from screenshots; owner, 2026-12-07. **Picked A, Holdfast duty board**, owner, 2026-12-07 (`docs/audition/a-duty-board/`) |
| Q3 | Hosting | A private claude.ai Artifact for playtests (3D rule 28); Pages needs the repo made public | 2026-12-06, batch 1 | **Public GitHub Pages**, owner, 2026-12-07. Waiting on the owner making the repo public; the deploy workflow is prepared meanwhile |
| Q4 | Where art and sound are made | The GPU PC studios over Tailscale (this session has the three connection variables); GPU work is announced first (rule 10) | 2026-12-06, batch 1 | **GPU PC studios**, owner, 2026-12-07 |
| Q5 | Working title | Keep "The Long Watch"; not yet checked against existing products (card-games.md section 9) | not yet asked | |
| Q6 | Pilot dialogue register | Not written yet; needs a register taken from the genre before any voice is recorded (grand-sortie entry) | not yet asked | |

## 3. Standing rules: met and owed
| Rule | State |
|---|---|
| 1 Playable first | Plays locally; no URL yet (Q3) |
| 8 No native tooltips, numbers from the engine, never assume a choice | Engine side met: `legalActions`, `whyNot`, `apply`; the screens use them from M2 |
| 9, 35 Audio judged by ear, several takes | Three takes of each of 22 effects, never the same twice running; 9 music tracks; levelled. Not verified by ear |
| 11 Privacy | Commits are authored as Claude; nothing names the owner |
| 12, 20 Questions in the UI, never block | In use |
| 19 KB entry each milestone | Owed: no `the-long-watch.md` in tabletop-kb yet (this session can only write to this repo) |
| 21 Own look and feel | Met: duty-board screens built from the approved mock-up |
| 22 Save and Continue | Met: autosave after every action, Continue names what it reopens, bad saves say why; checked in a browser across a restart |
| 24 No text selection on a long press | Met in CSS and listeners; no e2e gate yet |
| 28 Fill the window | Met in M2; checked by `npm run e2e` at five window sizes |
| 29 No pixel-look interface | Met: bundled stencil and sans typefaces |
| 30 Battle screen layout | Met in M2; checked by `npm run e2e` at five window sizes |
| 31 Drag to play | Met in M2; checked by `npm run e2e` at five window sizes |
| 32 Inspect in place | Met in M2; checked by `npm run e2e` at five window sizes |
| 33 Card picks as cards with a confirm | Met in M2; checked by `npm run e2e` at five window sizes |
| 34 Log-driven effects | Met in first form (strikes, numbers, blocked hits, vents, banners); owner has not judged the feel yet |
| 3D 29 Own the genre | Met: original names and setting |
| 3D 30 Balance claims need a sim | Met: `npm run sim` |
| Engine contract (3D recipe step 3) | Met for fights and runs: plain-JSON state with the RNG inside, `Battle.fromState`, `Run.fromJSON`, `legalActions`, `whyNot`; sim checks invariants and a save round trip each climb |

Rules 2, 3, 14 and 18 are about ports; 25 to 27 are about 3D boards. They do not apply.

## 4. Milestones
| # | Milestone | Done when | Status | Date |
|---|---|---|---|---|
| P0 | Prototype: fights, run, the Watch, three houses, four bands | Plays end to end locally | done | 2026-12-06 |
| K0 | Kickoff against the KBs | `PLAN.md`, `STATUS.md`, `CLAUDE.md`, concept draft, KB submodule, rule 24 | done | 2026-12-06 |
| M1 | Engine contract and saves | Plain-JSON state with the RNG inside it; `legalActions` and `whyNot`; autosave and Continue (rule 22); sim invariants and a save round trip | done | 2026-12-07 |
| M2 | Screens rebuilt to rules 28-34 under the approved concept | Battle, map and reward screens pass the rule walk at 1280 x 720, 1920 x 1080, 2560 x 1080 and a phone both ways; how-to-play and keyword help | done; still short: no tap-to-move for units (drag only), fight log not kept across a reload, victory screen not yet seen in a browser | 2026-12-07 |
| M3 | Art | 42 mechs and 6 pilots in the game, keyed by unit id | done (pilot style not yet confirmed by the owner) | 2026-12-07 |
| M4 | Audio | Music per band plus title and boss, several takes of every repeating sound, volume and mute settings; marked "not verified by ear" until the owner listens (rules 9, 35) | done; **not verified by ear**: the owner has not listened yet | 2026-12-07 |
| M5 | Board figures (D12) | Mechs stand on the board as animated cut-out figures with a base plate for Hull, Power, Cycle and Heat; e2e still green at five sizes | done; short: landscape phone board is cramped, keyword chips hidden on phone plates | 2026-12-07 |
| M6 | Pilots (D13) | Each of the 6 aces and every wingmate pilot gives stat bonuses and one cooldown skill; skills are engine actions with `legalActions`/`whyNot`, shown on the figure, covered by tests and the sim bot | done: 21 pilots, each a stat bonus and a cooldown skill; the Watch-holder boss uses its skill | 2026-12-07 |
| M7 | House card types (D14) | Rigs, Hymns and Stances in the engine and in each house's deck and reward pool; the shared generic ordnance is cut back so decks stop overlapping | done: 6 Rigs, 5 Hymns, 6 Stances; decks reworked; salvage offers generic plus own house | 2026-12-07 |
| M8 | Balance (D15, D16) | Scrap heal and scrap damage reined in, every pilot inside the D16 band, every change backed by `npm run sim` | done 2026-12-07. Bot wins of 400: Mako 55, Old Bram 60, Ione 44, Pip and Pop 59, Kestrel 52, Falk 47; over 89% of climbs pass the first boss. The sim bot was also taught to use Stances, Stoke, Coolant and vents, so before and after are not like for like. Soft spots in `docs/design.md` "Balance (as of M8)": a few single skills (Switch Seats, Jury-Rig, Stare Down) carry over a third of a pilot's bot wins | |
| M8b | Introduction scene (D17) | Storyboard, painted panels, narration and music; plays before the first climb, skippable, replayable from the title | done 2026-12-07: six narrated panels (`tools/intro/`, `src/ui/screens/intro.ts`), checked by `npm run e2e`; narration and music not verified by ear | |
| M10 | Combat effects (D18) | Weapon types per mech, per-weapon shots and sounds, weighted hits, break-apart deaths, card and skill effects | done 2026-12-08: ten weapon types (`src/ui/weapons.ts`), 13 painted sprites, 15 new sounds, frames in `docs/shots/m10-*.jpg`. Turn length unchanged (measured about 5% shorter). Rough spots: Hymn sweep, Stance aura, Jam crackle and scorch marks are faint; retaliation and Hymn effects are inferred from event text; new sounds not verified by ear | |
| M11 | Attrition rules (D19 to D22) | Enemy-first order, carried Hull, Wrecked and lost mechs, bench and reseating, Withdraw, field repair; screens show all of it; rebalanced by sim | done 2026-12-08. Bot wins of 400: Mako 29, Old Bram 38, Ione 67, Pip and Pop 48, Kestrel 50, Falk 63. The sim bot now arranges its lanes, withdraws and takes repairs, so M8 and M11 numbers are not like for like. Old saves (version 2) are refused with a reason. Short: no e2e gate for Withdraw, repair or the bench (driven by hand in a browser at 1280 x 720 and 390 x 844); Ione sits just over the D16 band | |
| M9 | URL and KB | Pages live; `the-long-watch.md` and gotchas in tabletop-kb | Pages live 2026-12-08 at https://dragoonant.github.io/arctic-snap/ (repo made public by the owner; every passing build is merged to `main` and deployed). KB entry still owed | |
| M12 | Layered figures: audition (D23 to D28) | Two mechs as layered figures that stand, breathe, fire, strike, take a hit, march and break apart, plus mixed and repainted builds, on a test page the owner can open | second version up 2026-12-11 at `#frames`; `npm run e2e` checks it at 1280 x 720 and 390 x 844. The first version (parts redrawn on sheets, joints set by eye) was rejected by the owner the same day. Now: layers cut from the approved picture (put back together they match it: 0.01% of pixels differ), joints measured from the parts. **The second version has not been seen by the owner.** Legs were then split at the knee and the walk rebuilt as a knee lift and stamp (D29), also not yet seen. Short: an arm is one layer (no elbow); a wide knee lift can show a dark strip or a smudge at the hip; the Gunner's far arm is only the part of it the picture shows; swapped parts keep the pose they were drawn in, so some builds fit better than others; no muzzle flash or sound on the test page; the fight board does not use the rig yet | |
| M13 | Layered figures: the whole cast, on the board | After the owner approves M12's look: the other 42 kits, the rig in place of the cut-outs on the fight board with the M10 effects driven through it, and assembled enemies | not started; waits on the owner | |


## 5. Out of scope for now
Events between fights, house-specific recruits, a deck builder, meta-progression beyond the relief perk, voice acting.

## Sources
The owner's messages of 2026-12-06 in the kickoff session; tabletop-kb `rules.md`, `card-games.md`, `recipe.md`; 3d-game-generation `recipe.md`, `rules.md`, `templates/`.
