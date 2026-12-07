# The Long Watch STATUS

Rewrite this file at the end of every milestone; do not append.

**As of:** 2026-12-07 | **Milestone:** M1 done; look audition, then M2

## What works now
| Area | State | Evidence |
|---|---|---|
| Fight rules | Lanes, Cycle timers, Heat, 20 keywords, waves | `npm test`: 51 tests |
| Run | 4 bands of 2 fights and a boss, 3 kinds of stop, injuries, then the Cradle | played through in a headless browser |
| The Watch | Winner saved as the next Cradle boss; holder locked; relief perk | `tests/watch.test.ts` |
| Houses | Rustwrights, the Choir, Emberlance; 6 pilots | `tests/houses.test.ts` |
| Balance | A simple bot wins about a quarter of climbs against Watch Zero | `npm run sim`; not tuned by human play |
| Engine contract | Plain-JSON fight and run state, `legalActions`, `whyNot`, `apply` | `tests/engine.test.ts`; sim invariants |
| Save/Continue (rule 22) | Autosave after every action; Continue reopens the exact board; bad saves say why | `tests/storage.test.ts`; browser restart check |
| Rule 24 | CSS and listeners in place | no e2e gate yet |
| Rules 28-35 | Not met | `PLAN.md` section 3 |
| Art | Stand-in shapes drawn in code | |
| Audio | None | |

## Gates (run before every commit)
`npm run build` | `npm test` | `npm run sim`

## Open
See `PLAN.md` section 2 (Q1 to Q6).

## Next
1. Look audition: three concepts mocked up (title and mid-fight), owner picks.
2. M2: screens rebuilt to rules 28-34 under the chosen look.
3. Pages deploy once the repo is public.
