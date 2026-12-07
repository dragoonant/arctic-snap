# The Long Watch STATUS

Rewrite this file at the end of every milestone; do not append.

**As of:** 2026-12-07 | **Milestone:** M2 done; audio and URL next

## What works now
| Area | State | Evidence |
|---|---|---|
| Fight rules | Lanes, Cycle timers, Heat, 20 keywords, waves | `npm test`: 58 tests |
| Run | 4 bands of 2 fights and a boss, 3 kinds of stop, injuries, then the Cradle | played through in a headless browser |
| The Watch | Winner saved as the next Cradle boss; holder locked; relief perk | `tests/watch.test.ts` |
| Houses | Rustwrights, the Choir, Emberlance; 6 pilots | `tests/houses.test.ts` |
| Balance | A simple bot wins about a quarter of climbs against Watch Zero | `npm run sim`; not tuned by human play |
| Engine contract | Plain-JSON fight and run state, `legalActions`, `whyNot`, `apply` | `tests/engine.test.ts`; sim invariants |
| Save/Continue (rule 22) | Autosave after every action; Continue reopens the exact board; bad saves say why | `tests/storage.test.ts`; browser restart check |
| Rule 24 | CSS and listeners in place | no e2e gate yet |
| Rules 28-34 | Duty-board screens: drag to play, inspect, card-grid picks, log drawer, fills any window | `npm run e2e`; `docs/shots/` |
| Art | 42 mechs (style approved by the owner), 6 pilots in manhwa style (owner has not confirmed), 1 backdrop | `tools/art/mechs.mjs` |
| Audio | None | |

## Where to play
A private playtest page (claude.ai artifact, owner only) is republished from `dist/` by hand until Pages is live.

## Gates (run before every commit)
`npm run build` | `npm test` | `npm run sim` | `npm run e2e`

## Open
See `PLAN.md` section 2 (Q1 to Q6).

## Next
1. Owner plays it; fix what they find.
2. Short items: tap-to-move for units, victory screen check, keep the fight log across a reload.
3. M4 audio (Audio Studio). 4. Pages once the repo is public. 5. KB entry.
