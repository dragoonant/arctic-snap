# The Long Watch - agent orientation

An original roguelike deck-builder by **evilgouki** (never the owner's real name, email or home path). Mecha pilots climb a ruined orbital elevator; the pilot who wins holds the Watch and is the next climb's final boss. TypeScript, Phaser 3, Vite, Vitest.

Knowledge bases: `docs/knowledge-base/` is the **tabletop-kb** submodule (`git submodule update --init`); read its `rules.md` first, then `card-games.md` and `gotchas.md` for the area you touch. The sibling **3d-game-generation** KB (private repo `dragoonant/3d-game-generation`) supplies the original-game recipe, the engine contract and the templates these files were made from.

- **Orientation docs:** `PLAN.md` (decisions D#, open questions with defaults, milestones), `STATUS.md` (rewrite, never append), `docs/design.md` (setting, houses, bands, what is built), `docs/presentation-concept.md` (rule 21).
- **Code map:** fight rules `src/core/battle.ts`; run rules `src/core/run.ts`; Watch rules `src/core/watch.ts`; content `src/data/content.ts`; screens `src/ui/screens/`; layered figures `src/ui/rig/` (kits and joints in `kits.ts`, the rig in `rig.ts`), cut from the approved figures by `tools/art/part-map.py` and `tools/art/layers.py` (parts listed in `tools/art/kits.json`), on audition at `#frames` (`docs/design.md` "Layered figures"). No Phaser or DOM in `src/core/`.
- **Standing rules applied without re-asking:** tabletop-kb `rules.md` 1, 5, 6, 8-13, 19-24, 28-35 and 3d-game-generation rules 28-30. Rules 2, 3, 14 and 18 are about ports and do not apply; 25-27 are about 3D boards and do not apply. `PLAN.md` section 3 lists which are met and which are still owed.
- **Questions** go through the multiple-choice UI, at most two batches of four, recommended option first; write the default into `PLAN.md` and keep building (rules 12, 20).
- **Balance changes** need an `npm run sim` result (3d-game-generation rule 30). The sim plays whole climbs with a look-ahead bot (`tools/bot.ts`, D31), one test file a pilot in `tools/sim/`; `SIM_BOT=simple` plays the old rule-following bot that D16's 1 in 10 was measured with.
- **Image prompts** describe figures in measurements and materials only. The banned word list is tabletop-kb rule 23 and is not copied into this repo.
- **Own the genre, not the franchise** (3d-game-generation rule 29): the inspiration is a lane-and-countdown deck-builder; no names, characters, art or marks from it or from any mecha property.
- **Before every commit:** grep the staged diff for the owner's real name and home path (it must print nothing); commits end with the attribution lines the session provides.
- **Update the KB entry** (`the-long-watch.md` in tabletop-kb) at the end of every milestone, and add cross-project lessons to its `gotchas.md` (rule 19).
- **After every build that passes the gates** (owner, 2026-12-08: "After each build, commit push merge to main and update our branch to playtest"): commit, push the session's own branch, then fast-forward `main` to it (`git push origin <session-branch>:main`). The push to `main` runs the deploy workflow, which publishes the playtest site at https://dragoonant.github.io/arctic-snap/. Check the run succeeded and the site serves the new build.
- **Gates:** `npm run build` (type-check and bundle), `npm test`, `npm run sim`, `npm run e2e`.
