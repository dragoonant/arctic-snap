# The Long Watch STATUS

Rewrite this file at the end of every milestone; do not append.

**As of:** 2026-12-07 | **Milestone:** M10 combat effects done; KB entry (M9) owed

## What works now
| Area | State | Evidence |
|---|---|---|
| Fight rules | Lanes, Cycle timers, Heat, 20 keywords, waves | `npm test`: 134 tests (the climb sim now runs only under `npm run sim`) |
| Run | 4 bands of 2 fights and a boss, 3 kinds of stop, injuries, then the Cradle | played through in a headless browser |
| The Watch | Winner saved as the next Cradle boss; holder locked; relief perk | `tests/watch.test.ts` |
| Houses | Rustwrights, the Choir, Emberlance; 6 pilots | `tests/houses.test.ts` |
| Balance | Tuned to the D16 target (a simple bot wins about 1 climb in 10): of 400 climbs Mako 55, Old Bram 60, Ione 44, Pip and Pop 59, Kestrel 52, Falk 47. Scrap repairs 1 and Scrap Cannon uses at most 3 Scrap. Not yet played by the owner | `npm run sim`; `docs/design.md` "Balance (as of M8)" |
| Opening scene | Six narrated panels before the first climb; skip, replay from the title, text always shown | `npm run e2e`; **narration and music not verified by ear** |
| Pilots | 21 pilots: stat bonus plus one cooldown skill each | `tests/pilots.test.ts` |
| House cards | Rigs (Rustwrights), Hymns (the Choir), Stances (Emberlance) | `tests/housecards.test.ts` |
| Engine contract | Plain-JSON fight and run state, `legalActions`, `whyNot`, `apply` | `tests/engine.test.ts`; sim invariants |
| Save/Continue (rule 22) | Autosave after every action; Continue reopens the exact board; bad saves say why | `tests/storage.test.ts`; browser restart check |
| Rule 24 | CSS and listeners in place | no e2e gate yet |
| Rules 28-34 | Duty-board screens: drag to play, inspect, card-grid picks, log drawer, fills any window | `npm run e2e`; `docs/shots/` |
| Art | 42 mechs (style approved by the owner), 6 pilots in manhwa style (owner has not confirmed), 1 backdrop | `tools/art/mechs.mjs` |
| Audio | 9 music tracks, 22 effects x 3 takes, volume and mute settings | `tools/audio/`; a browser check listed the sounds fired; **not verified by ear** |
| Combat effects | Ten weapon types with their own shots and sounds, hits scaled by damage, mechs that smoke when hurt and break into pieces when destroyed, boss-kill slow motion, pilot skill cut-ins | `npm run e2e`; `docs/shots/m10-*.jpg`; **sounds not verified by ear**, not all weapons viewed at phone size |
| Board | Animated cut-out figures on deck bays with stat plates; tap or drag to move | `npm run e2e`; `docs/shots/` |

## Where to play
https://dragoonant.github.io/arctic-snap/ (GitHub Pages, redeployed on every push to `main`). Every build that passes the gates is merged to `main`.

## Gates (run before every commit)
`npm run build` | `npm test` | `npm run sim` | `npm run e2e`

## Open
See `PLAN.md` section 2 (Q1 to Q6).

## Next
1. Owner plays the build with the new combat effects, watches the opening and listens to the audio.
2. Balance follow-ups if wanted: Switch Seats, Jury-Rig and Stare Down each carry a large share of their pilot's bot wins; the bot cannot solve the Reliquary or the Captains.
3. KB entry `the-long-watch.md` and gotchas in tabletop-kb.
