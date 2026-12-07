# The Long Watch PLAN

Made from the 3d-game-generation `templates/PLAN.md`. Rewrite, do not append. Rule numbers are tabletop-kb `rules.md` unless marked 3D (3d-game-generation `rules.md`).

**Status:** M2 done 2026-12-07: duty-board screens on the real engine with all 42 mech pictures and six pilot portraits. Audio (M4) and the public URL (waiting on the repo being made public) are next.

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
| 9, 35 Audio judged by ear, several takes | No audio yet |
| 11 Privacy | Commits are authored as Claude; nothing names the owner |
| 12, 20 Questions in the UI, never block | In use |
| 19 KB entry each milestone | Owed: no `the-long-watch.md` in tabletop-kb yet |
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
| M3 | Art | Style audition picked by the owner; every mech, pilot and card has a plate; contact sheets reviewed | | |
| M4 | Audio | Music states, effects with several takes, `sounds.html`; "not verified by ear" until the owner listens | | |
| M5 | On a URL, KB entry | Playable link; `the-long-watch.md` in tabletop-kb | | |

## 5. Out of scope for now
Events between fights, house-specific recruits, a deck builder, meta-progression beyond the relief perk, voice acting.

## Sources
The owner's messages of 2026-12-06 in the kickoff session; tabletop-kb `rules.md`, `card-games.md`, `recipe.md`; 3d-game-generation `recipe.md`, `rules.md`, `templates/`.
