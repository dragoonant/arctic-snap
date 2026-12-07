# Look audition brief (shared by all three mock-ups)

Each concept gets two static mock-up pages, hand-written HTML and CSS (inline SVG allowed, no JavaScript frameworks, no network requests): `title.html` and `fight.html` in its own folder. They are pictures for the owner to choose from, not working screens.

## Art (shared, do not regenerate or edit)
`../art/`: mechs on plain warm-grey paper, 512 x 512: `potluck.jpg` (yellow salvage mech), `lastword.jpg` (red lancer), `cantor.jpg` (teal carrier with drones), `collector.jpg` (black boss with shield), `raider.jpg` (rust enemy). Pilot ink portraits about 448 x 514 on pale paper: `mako.jpg`, `kestrel.jpg`. Backdrop 1344 x 768: `spire.jpg` (the ruined orbital elevator at dusk). The mech art has a paper background: frame it so that reads as deliberate (a plate, a photo, a page), or use `mix-blend-mode: multiply` on a light surface.

## The game in one paragraph
The Long Watch: a roguelike deck-builder. Mech pilots from scattered holdfasts climb a ruined orbital elevator, the Spire. Whoever reaches the Cradle at the top holds the Watch, and is the final boss of the next climb until someone relieves them. Post-apocalyptic but warm.

## Title screen must show
- The name "The Long Watch".
- Who holds the Watch now: "Watch Zero" (first climb), plus a line that this climb is "Relief no. 1".
- A Continue button naming what it reopens: "Continue: Mako in Potluck, The Wastes, stop 3 of 6, saved today 21:40".
- "New climb", "How to play", "Settings".
- Credit "a game by evilgouki". No other person's name anywhere.

## Fight screen must show (use exactly this board)
Fight "The Toll Road", turn 4, The Wastes.
- Player side, two lanes of up to three slots (front slot nearest the enemy):
  - Lane 1: **Potluck** (pilot Mako, the ace) Hull 14/16, Power 3, Cycle timer 2, Heat 2 of 5, keyword Grit 1. Behind it: **Cantor** Hull 9/9, Power 1, Cycle 3, Heat 0 of 4, keywords Hangar, Harmony 1.
  - Lane 2: **Last Word** (pilot Kestrel) Hull 6/10, Power 4, Cycle 1, Heat 3 of 4, keyword Riposte 2. Two empty slots.
- Enemy side:
  - Lane 1: **Tithe Collector** (boss) Hull 22/26, Power 4, Cycle 3, keyword Plating 4.
  - Lane 2: **Toll Raider** Hull 5/7, Power 2, Cycle 1. Behind it **Toll Raider** Hull 7/7, Power 2, Cycle 4.
- A hand of five cards centred along the bottom: "Scrap Cannon" (ordnance: deal 3 damage), "Coolant Flush" (ordnance: remove all Heat), "Rivet" (ordnance: repair 3), "Lock On" (ordnance: next hit on the target is doubled), "Second Wind" (a mech card, use `potluck.jpg` cropped small). One card ("Scrap Cannon") is shown lifted as if being dragged toward the Tithe Collector, with a "3 damage, blocked by Plating 4" forecast label near the target.
- Draw pile to the left of the hand showing 7, discard pile to the right showing 3. Both look clickable.
- Resupply control: charge 3 of 4. A "Hold" (end turn) control.
- A log drawer handle, with the last line visible: "Toll Raider hits Last Word for 2".
- Next wave indicator: "Reinforcements in 2 turns".
- Mako's portrait attached to Potluck and Kestrel's to Last Word (ace and pilot identity must read).

## Hard rules
- Each page fills the browser window at any size with no letterbox bars and no scrollbars: test at 1280 x 720, 1920 x 1080 and 390 x 844 (phone portrait; things may restack, nothing may be cut off or overlap).
- No pixel-art or 8/16-bit look. Smooth type. Use at most two typefaces chosen from system-safe stacks or write `@font-face` rules pointing at fonts you place in the concept folder ONLY if they are already on this machine under an open licence (check `fc-list`); otherwise use careful system stacks.
- Text is readable: nothing under 12 px at 1280 x 720, good contrast.
- Numbers on units must be unmistakable at a glance: Hull, Power, Cycle timer (the most important number in this game: when it reaches 0 the unit acts), Heat.
- No lettering, logos or names from any existing game or mecha property. Do not imitate the interface of any existing card game.
- Never use any person's real name, email or home path.
- Do not run git commands that change the repo. Write only inside your concept folder.

## Deliver
`title.html`, `fight.html`, and screenshots made with the pre-installed Playwright (`require('playwright')`, `chromium.launch()`; do not install anything): `title-1280.png`, `fight-1280.png` (1280 x 720, deviceScaleFactor 2), `fight-1920.png` (1920 x 1080, scale 1), `fight-phone.png` (390 x 844, scale 2). Open pages by `file://` path. Look at your own screenshots with the Read tool and fix what is ugly, cramped, overlapping or cut off before finishing; do at least two rounds of looking and fixing. Put screenshot scripts in /tmp/claude-0/s/965182316071/scratchpad/aud/, not in the repo.
