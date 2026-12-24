# The Long Watch STATUS

Rewrite this file at the end of every milestone; do not append.

**As of:** 2026-12-24 | **Milestone:** M20 (D42) done: the fight board has no plates; the mechs stand on the painted floor of repainted backdrops with heart, blade and hexagon badges, and a ready skill pulses with "Skill ready" and is used by tapping the mech. M15 to M19 and the D40 and D41 fixes are live from before. Nothing is in progress.

## What works now
| Area | State | Evidence |
|---|---|---|
| Title (D39) | Shown title counts the climbs won: "Watch Zero", "Watch One", ... on the title screen, the browser tab, the opening's last card and the victory screen | `tests/gametitle.test.ts`; `npm run e2e` (victory at 1280 and 390 wide) |
| Fight rules | Lanes, Cycle timers, Heat, 20 keywords; enemies at Cycle 0 act first; Withdraw. Waves come only when their count runs out, even on a cleared field; "Bring them in now" calls the next one early for free (D40) | `npm test`: 198 tests; `npm run e2e` |
| Attrition (D19 to D22) | Hull carries between fights; Wrecked, then lost; benched pilots reseated at stops; field repair | `tests/`; `npm run e2e` (Withdraw, field repair, bench) |
| Climb map (D32, D33, D37) | A branching web of stops per band, about 24 stops and 15 fights a climb. Stops: fights, elite fights, bosses, wrecks (3 mods offered), traders, tune-up bays, rescues, 24 story events. Fights pay Salvage; traders and rescues spend it | `tests/map.test.ts`, `tests/stops.test.ts`; `npm run e2e`; `docs/shots/m15-*.jpg` |
| Painted scenes (D34, D35, D42) | A painted backdrop per band on the map and in fights, with parallax and weather in fights. The five fight backdrops were repainted on 2026-12-24 from a raised camera so the floor fills the lower half, and each is lifted and zoomed per band so the floor sits behind both rows; 24 event pictures | `docs/shots/m20-*.jpg`; `?scene=<band>` preview |
| Fight board (D42) | Mechs stand on the scene's own floor, back row smaller; no plates, decks or star button. Badges: Hull heart, Power blade, Cycle hexagon, Heat flame pips, name and keywords. A ready skill pulses with "Skill ready"; tap the mech to use it; hold still or right-click for details. Layered animated figures (44 kits) with idle motion, flinch and slump; lit shots, ten weapon types, break-apart deaths, pilot speech tags | `npm run e2e` (skill tap, long press, right-click inspect, phone chips); `docs/shots/m20-*.jpg` |
| Balance (D36) | Look-ahead bot, 100 climbs a pilot, with the D40 wave rule: Kestrel 52, Pip and Pop 49, Ione 49, Mako 48, Old Bram 48, Falk 41 | `npm run sim`; `docs/design.md` "Balance (as of M18)" |
| The Watch | Winner saved as the next Cradle boss; holder locked; relief perk | `tests/watch.test.ts` |
| Houses, pilots, house cards | 3 houses, 6 aces, 21 pilots with a stat bonus and a cooldown skill, Rigs, Hymns, Stances, short pilot lines | `tests/houses.test.ts`, `tests/pilots.test.ts`, `tests/housecards.test.ts` |
| Engine contract | Plain-JSON fight and run state, `legalActions`, `whyNot`, `apply`; run-level `legalMoves`, `moveTo` | `tests/engine.test.ts`; sim invariants |
| Save/Continue (rule 22) | Autosave after every action; save version 4, older climbs refused with a Discard button, Watch roster kept; fight log kept across a reload | `tests/storage.test.ts`; `npm run e2e` |
| Opening scene | Six narrated panels before the first climb; skip, replay, text always shown | `npm run e2e`; **narration and music not verified by ear** |
| Audio | Music per band and screen, 37 effects x 3 takes, volume and mute | **not verified by ear** |

## Where to play
https://dragoonant.github.io/arctic-snap/ (GitHub Pages, redeployed on every push to `main`). Every build that passes the gates is merged to `main`.

## Gates (run before every commit)
`npm run build` | `npm test` | `npm run sim` (about 5 minutes) | `npm run e2e` (about 5 minutes; `E2E_ONLY=m19` for the cleanup block alone)

## Open
No open questions. Defaults the owner has not yet seen in play: D21 (Withdraw is free), D22 (field repair), the Salvage prices and payouts, the D36 retune, and the D42 controls (tap a ready mech to use its skill; hold or right-click for details).

## Short of done
- **Art source:** the GPU PC could not be reached on 2026-12-24, so the backdrops and 24 event pictures came from hosted image services and are more painterly than the mechs. The five fight backdrops were repainted again for D42 through the Gemini image API from the old pictures (the Hugging Face route is out of credit); the zoom that puts their floor behind the back row softens them a little (up to 1.4 times in the Docks). The Cradle map panel is the weakest. Two event pictures (toll booth, shrine) show in-world lettering. Repaint with `tools/art/scenes.mjs` and `tools/art/events.mjs` on the PC.
- `dock-marine` and `warden-lancer` have no art or kit and use the stand-in figure.
- Balance: Falk sits at the bottom of the band (41) since D40; the Wastes killed nobody in 600 bot climbs; 45 of Ione's 52 losses are the Furnace (her 6 Hull against its vent of 6, decided by whether a Reinforced Frame is offered); Mako wins 24 of 100 without Jury-Rig; Pip and Pop's losses lean early (20 in the Cloud layer). The bot cannot solve the puzzle bosses and never reseats a benched pilot.
- Turn length measured about 11% longer after the battle makeover on a machine with no GPU; not measured on a real one.
- e2e does not cover an elite win on a phone or the victory screen in phone landscape.
- Nobody has played a full climb by hand on this build, and no audio has been heard.
- Layered kits: ground shadows lift with the foot on some mechs; a few parts are cut to the neighbouring layer.
- D42: on very wide windows (21:9) the painting fits by width, so its floor can sit lower than the back row. A mech whose skill needs no target fires on the first tap; there is no confirm. The KB entry (`the-long-watch.md` in tabletop-kb) does not yet describe D42: that repository is outside this session's reach.

## Next
1. Owner plays the live build: the new fight board (mechs in the scene, the badges, tap-to-use skills, hold for details), the map and its stops, the difficulty, Withdraw and repairs; listens to the audio and narration.
2. Owner looks over the kits on `#frames` and names any that are cut or move wrong.
3. Repaint backdrops and event pictures on the GPU PC; paint `dock-marine` and `warden-lancer`.
4. Weaken Jury-Rig and give Mako's frame Hull back; soften the Furnace cliff for Ione; make the Wastes bite a little.
