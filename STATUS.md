# The Long Watch STATUS

Rewrite this file at the end of every milestone; do not append.

**As of:** 2026-12-11 | **Milestone:** M12 layered-figure audition, second version, waiting on the owner's look check (the first was rejected); M11 attrition rules done and not yet played by the owner; KB entry (M9) still owed

## What works now
| Area | State | Evidence |
|---|---|---|
| Fight rules | Lanes, Cycle timers, Heat, 20 keywords, waves. Enemies at Cycle 0 act before the player's mechs. Withdraw (free) pulls a wingmate back to the discard pile with its Hull | `npm test`: 142 tests (the climb sim runs only under `npm run sim`) |
| Attrition (D19 to D22) | Hull carries between fights for the ace and wingmates; destroyed once is Wrecked (half Hull ceiling), destroyed again the mech is lost and its pilot is benched; benched pilots can be seated in another wingmate's mech at any stop; a stop can be spent on a full squad repair; a band boss repairs everyone | `tests/run.test.ts`, `tests/battle.test.ts`; driven by hand in a browser at 1280 x 720 and 390 x 844 (**no e2e gate for these yet**) |
| Run | 4 bands of 2 fights and a boss, 3 kinds of stop plus field repair, then the Cradle | played through in a headless browser |
| The Watch | Winner saved as the next Cradle boss; holder locked; relief perk | `tests/watch.test.ts` |
| Houses | Rustwrights, the Choir, Emberlance; 6 pilots | `tests/houses.test.ts` |
| Balance | Retuned for the attrition rules to the D16 target (a simple bot wins about 1 climb in 10): of 400 climbs Mako 29, Old Bram 38, Ione 67, Pip and Pop 48, Kestrel 50, Falk 63. Ione is just over the band. Not yet played by the owner | `npm run sim`; `docs/design.md` "Balance (as of M11)" |
| Opening scene | Six narrated panels before the first climb; skip, replay from the title, text always shown | `npm run e2e`; **narration and music not verified by ear** |
| Pilots | 21 pilots: stat bonus plus one cooldown skill each | `tests/pilots.test.ts` |
| House cards | Rigs (Rustwrights), Hymns (the Choir), Stances (Emberlance) | `tests/housecards.test.ts` |
| Engine contract | Plain-JSON fight and run state, `legalActions`, `whyNot`, `apply` (now with `withdraw`) | `tests/engine.test.ts`; sim invariants |
| Save/Continue (rule 22) | Autosave after every action; Continue reopens the exact board; bad saves say why. Save version is 3: a climb saved before M11 is refused with "saved by an older version" | `tests/storage.test.ts`; `npm run e2e` |
| Rule 24 | CSS and listeners in place | no e2e gate yet |
| Rules 28-34 | Duty-board screens: drag to play, inspect, card-grid picks, log drawer, fills any window | `npm run e2e` |
| Art | 42 mechs (style approved by the owner), 6 pilots in manhwa style (owner has not confirmed), 1 backdrop | `tools/art/mechs.mjs` |
| Audio | 9 music tracks, 22 effects x 3 takes, volume and mute settings | `tools/audio/`; a browser check listed the sounds fired; **not verified by ear** |
| Combat effects | Ten weapon types with their own shots and sounds, hits scaled by damage, mechs that smoke when hurt and break into pieces when destroyed, boss-kill slow motion, pilot skill cut-ins | `npm run e2e`; `docs/shots/m10-*.jpg`; **sounds not verified by ear**, not all weapons viewed at phone size |
| Board | Animated cut-out figures on deck bays with stat plates; tap or drag to move | `npm run e2e`; `docs/shots/` |
| Layered figures (audition, D23 to D29) | Homesick and the Tithe Gunner cut into layers from their approved pictures (19 layers; each leg is a thigh and a shin), with joints measured from the parts; a rig that moves them a little at those joints (idle, fire, strike, hit, a knee-lift walk, break apart) and hangs parts from one kit on another, repainted. Shown only on the frame shop page, https://dragoonant.github.io/arctic-snap/#frames; the fight board still uses the cut-outs | layers put back together match the approved picture (0.01% of pixels differ); `npm run e2e` (8 figures, pictures loaded, inside their cells, Strike moves an arm, Walk bends a knee, at 1280 x 720 and 390 x 844); looked at in a headless browser. The first version was rejected by the owner; **this one has not been seen by the owner** |

## Where to play
https://dragoonant.github.io/arctic-snap/ (GitHub Pages, redeployed on every push to `main`). Every build that passes the gates is merged to `main`.

## Gates (run before every commit)
`npm run build` | `npm test` | `npm run sim` | `npm run e2e`

## Open
See `PLAN.md` section 2 (Q5, Q6). D21 (Withdraw is free) and D22 (field repair is a full squad repair) are defaults the owner has not seen.

## Short of done
- Layered figures: an arm is one layer with no elbow; at the top of a knee lift a dark strip or a smudge can show at the hip, where the picture had nothing drawn behind the leg; a part hidden in the picture (the Gunner's far arm) is only as much as was drawn; swapped parts keep their own pose, so builds vary in fit; the test page has no muzzle flash or sound; nothing in a fight uses the rig yet.
- Withdraw is reached from a mech's details (tap it twice); there is no drag gesture or button on the figure for it.
- No sound or animation of its own for Withdraw, a wreck or a repair.
- Benched pilots have no portrait.
- A player can stall with one weak enemy left and heal before ending a fight.

## Next
1. Owner opens the frame shop (`#frames`) and says yes or no to the second version: the layered look, the motion, the new walk and the mixed builds (D26 to D29).
2. If yes, M13: the other 42 kits, the rig on the fight board, assembled enemies.
3. Owner plays the M11 build: is the pressure right, and are Withdraw and the repair trade clear? Also the M10 combat effects, the opening and the audio.
4. e2e steps for Withdraw, field repair and the bench.
5. Balance follow-ups: Ione at the Furnace, Emberlance at the Toll Road, Orbit.
6. KB entry `the-long-watch.md` and gotchas in tabletop-kb.
