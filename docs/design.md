# The Long Watch: design bible

A roguelike deck-builder about mecha pilots climbing a ruined orbital elevator.
Post-apocalyptic but warm. Cards show mechs drawn about 2 to 2.5 head-heights tall with large heads; pilots appear as
manga-style portrait cut-ins.

## Premise

Humanity built the Spire, an orbital elevator whose defense fleet is commanded
from a seat at the top called the Cradle. The fleet's control mind went wrong
and now treats everything below as hostile. The Cradle cannot be destroyed:
without a mind in it the fleet goes feral. Whoever wins the climb must take the
seat and hold the fleet back, until the seat wears them down and the next pilot
has to climb up and relieve them.

- The final boss is the player's previous winner, using that run's build.
- On a first run the boss is Watch Zero, the nameless founder.
- Beating the boss relieves that pilot, who retires to the home holdfast and
  grants a small permanent perk.

## Houses and pilots

Each pilot has a Watch-form: the boss rule they gain if they win.

| House | Doctrine | Pilot / mech | Watch-form |
|---|---|---|---|
| Rustwrights | Junk as fuel; stronger when battered | Mako / Potluck | Absorbs the wrecks of your fallen units |
| Rustwrights | | Old Bram / Second Wind | Revives unless beaten a specific way |
| The Choir | Drone swarms and linked units | Ione / Cantor | Endless drones until links break in order |
| The Choir | | Pip and Pop / twin half-mechs | Splits and re-merges |
| Emberlance | Build heat for big hits | Kestrel / Last Word | Counters every careless hit |
| Emberlance | | Falk / Homesick | Vents stored heat across your board |

## The Spire

| Band | Faction | Notes |
|---|---|---|
| Wastes | The Tithe | Raiders who pay the fleet scrap to be spared |
| Cloud layer | The Vigil | Cult that venerates past Watch-holders |
| Dead Docks | Dockborn | Descendants of the original crew; morally gray |
| Orbit | Wardens | The fleet's pure machines; hardest puzzle bosses |
| Cradle | The Watch-holder | Your last winner |

The Vigil and Dockborn also supply recruitable wingmates and events.

## Combat

- Two lanes, three slots per side. Units attack the front enemy in their lane,
  or the other lane if theirs is empty.
- A turn: play one card, then every Cycle timer ticks down and units at 0 act.
- Moving your own units is free.
- Resupply redraws the hand. It is free when charged, otherwise it uses the turn.
- Heat: each point adds 1 Power. At the cap a unit overheats: it vents its heat
  as damage to neighbours, resets to 0 and loses its next action. Enemies have
  heat too.
- Superseded by "Attrition rules (M11)" below. Was: a destroyed wingmate is injured for the next fight and deploys at
  half Hull. Losing the ace ends the run.

Pilots: a mech's printed numbers are its frame. The pilot adds a bonus (Hull,
Power, Cycle or Heat cap) and one skill. The board shows the total; inspect shows
the split ("Hull 8 (7 +1 Mako)"). A ready skill makes the mech pulse with
"Skill ready" over it; tapping the mech uses it (D42). It costs no turn, then
cools down for a set number of end-of-turns, shown as a small badge. A
jammed unit cannot use it, and a unit keeps its cooldown when moved. The
Watch-holder boss and its escorts keep their pilot's skill and the enemy uses
it when ready.

House card types (besides unit cards and generic ordnance):
- Rig (Rustwrights): bolted onto one mech, at most two per mech. The card
  leaves the deck for the fight; Rigs go to the discard if the mech falls.
- Hymn (Choir): played to the whole board for a few turns. One at a time; a new
  one replaces it, the active one cannot be replayed, Lullaby is used up.
- Stance (Emberlance): one per mech, replaced by a new one or lost when the
  mech falls; the card goes to the discard.
Salvage offers draw from the generic pool plus the run's own house pool.

Keywords: Jam, Overclock, Plating, Retaliate, Lock-on, Corrode, Tether,
Barrage, Snipe, Sweep.

Puzzle bosses use one or two rules that punish careless play, for example the
Tithe Collector's Plating 3, which ignores every hit under 3 damage.

## Run shape

Four bands, each a small web of stops with a boss at the top, then the Cradle.
The squad picks its own route up each web (M15, see "The climb map" below).

## Built so far

A full climb with any of six pilots: four bands, then the Cradle. Each band is a
branching web of 4 or 5 rows and a boss (about 24 stops on any route).

### Bands as built

| Band | Enemies | Boss | Boss rule |
|---|---|---|---|
| The Wastes | Tithe raiders, gunners, drones | Tithe Collector | Plating 3: ignores hits under 3 |
| The Cloud Layer | Vigil acolytes (heal), zealots (Grit), thurifers (Barrage), relic bearers (Plating) | The Reliquary | Ward 2: attackers take 2, except while its timer is 2 or less |
| The Dead Docks | Dockborn marines, harpooners (Snipe), shieldbearers (Retaliate), deck gunners (Barrage) | Captains Arden and Voss | Tether: the survivor raises the other at half Hull unless both fall in one turn |
| Orbit | Warden lancers, aegis (Plating), hives (Drones), mortars (Barrage), scopes (Snipe) | Warden Furnace | Gains 1 Heat per hit; at 6 it vents onto your whole squad |
| The Cradle | Cradle sentinels | The Watch-holder | The previous winner's Watch-form, or Watch Zero |

### Houses as built

| House | Mechanics | Pilot | As ace | As Watch-holder |
|---|---|---|---|---|
| Rustwrights | Scrap (free junk cards that repair 1, or fuel for Scrap Cannon: 3 damage each, at most 3 Scrap); Grit | Mako | Grit 1 | Absorb: +1 Power and repair 3 when one of your units falls |
| | | Old Bram | Scrapper 1 | Second Wind: returns at half Hull once, unless he has Heat |
| The Choir | Drones (up to 2 per side), Harmony, Mender | Ione | Hangar, Harmony 1 | Choir Shield: a Drone takes her damage for her |
| | | Pip and Pop | Attacks twice | Split: breaks into two halves at half Hull each |
| Emberlance | Heat | Kestrel | +1 Heat per attack | Riposte 2: a unit that hits her for less than her Power takes 2 |
| | | Falk | Barrage, +2 Heat per attack | Purge: his overheat vents onto your whole squad |

Pilot bonuses and skills as built (cooldown in turns): Mako +1 Hull, Jury-Rig
(repair 1, +1 Scrap, 6); Old Bram +1 Power, Dig In (Plating 2, 5); Ione +1
Power, Crescendo (3); Pip and Pop +1 Hull, Switch Seats (6); Kestrel +1 Power and
+1 Heat cap, Called Shot (ignores Plating, Ward, Riposte and Retaliate, 4); Falk
+2 Hull, Vent Forward (4). Wingmates have a bonus and a skill too (Patch Up
repairs 2, Toll repairs every ally 1, Quench repairs 1, Stare Down adds 1 to a
Cycle timer, Flare Up takes 2 off the Cycle for 1 Heat, Hammer Down, Pin Down,
Shield Wall and others).

House cards as built: Rigs Welded Plate, Spare Arm, Scrap Feeder, Ballast, Tow
Winch, Spite Spikes. Hymns Mending, Marching, Lullaby, Descant of Drones,
Requiem. Stances Lance Forward, Guard, Overdrive, Cold Iron, Sharpshooter,
Duelist. Starting decks are unit cards, at most three generic ordnance and four
or five house cards.

### Run and Watch rules as built

- Holdfast: recruit one of three wingmates (one shared pool for all houses).
- Wreck (kind id `salvage`): take a mod (bolted onto one mech) or a piece of ordnance.
- Workshop: scrap one card.
- A wingmate destroyed in a won fight deploys at half Hull in the next one.
- Winning saves the ace and the two strongest wingmates, mods included. They
  are the next climb's Cradle boss (+20 Hull, plus the Watch-form; escorts get
  +6 Hull). The first boss is Watch Zero.
- The pilot holding the Watch cannot be picked until someone relieves them.
- Each relief gives every future ace +1 Hull, up to +5.
- The save lives in the browser's local storage.

Not built yet: house-specific recruits; most real art.

Difficulty is measured with a bot (`npm run sim`), which plays whole climbs
against Watch Zero. Since 2026-12-12 that bot looks ahead (PLAN D31); the
content was tuned against the older, much weaker bot and has not been tuned by
human play. See Balance below.

## Layered figures (M12 and M13, PLAN D23 to D30)
Not in the game yet: all 44 mechs have a kit and stand on the frame shop page (`#frames`) beside their approved pictures.

- **Kit.** One approved figure cut into layers where its parts already are: head, chest and hips (or one torso), two arms, two legs each cut into a thigh and a shin with its foot (D29), and where it has them a back unit, a weapon held in both hands, or gear: a thing carried in one hand or on one arm (shield, sword, spear), cut as its own layer and fixed to that arm so it goes where the arm goes. Arms are one piece (D30). The drone is a single layer; the scrap drone's drum is head and torso in one. The layers are the picture's own pixels, so put back together they are the approved picture.
- **How a kit is cut.** `tools/art/kits.json` lists a unit's parts, each with a map colour, a paint order and a short description. `tools/art/part-map.py` has the image model repaint the figure in place as flat colours, one per part. `tools/art/layers.py` snaps those regions to the drawn outlines (a watershed from the map's regions over the picture), lifts each part's pixels into `src/assets/art/kits/<id>/<part>.webp`, grows each layer 14 px under the parts in front of it so nothing opens when a part moves, and writes `kit.json`.
- **Joints** are measured, not set by hand: a shoulder is the top of an arm, a hip the top of a thigh, a knee where the shin meets its thigh, a neck where the head meets the chest.
- **Recipe.** A base kit, with its head, arms (with the weapon they hold), legs or back unit taken from another kit and hung on the base's joints, plus an optional repaint (weapons keep their colours).
- **Rig** (`src/ui/rig/rig.ts`). Layers are flat siblings in the page, each placed by one matrix a frame. The upper body rocks on the waist; head, arms, back unit and weapon ride on it with a few degrees of their own; hips and legs stand. Moves are short pushes that die away: fire (the rifle and both hands jump back, or the back unit kicks when unarmed), strike, hit, walk, break apart and rebuild. The walk is one leg at a time: the thigh comes up 34 degrees, the shin folds back under it so the foot rises level, it holds, then stamps, and the body drops with the stamp. With one-piece legs the same walk could only swing from the hip, which the owner called a waddle. It honours the reduce-motion setting.
- **What the first version got wrong** (rejected by the owner, 2026-12-11). Parts were redrawn as loose pieces on sheets and joined at joints placed by eye. The redraw changed the design and the proportions, the guessed joints put arms in the wrong places, and full limb swings on a squat machine looked like a puppet. Cutting the approved picture fixes the first two by construction.
- **Cutting the whole cast (D30).** Maps were asked for two at a time (eight at once was refused as too many requests). Every cut was checked as a colour overlay; eight of the 42 maps were asked for again. A part split in two by something held across it (a chest behind a rifle or an axe) keeps both halves if the smaller is at least 12% of the part: before that rule the hidden half was handed to the weapon. Layer files are never inlined into the script (`vite.config.ts`), or hundreds of small ones would ride in the game's startup bundle.
- **Found while building.** The vision model's own mask output timed out or came back corrupt; a repainted colour map was reliable. A part must not be black in the map: the map keeps black outlines and the black part spreads along them. A square canvas makes the image model edit in place, which is what a map needs.

## The fight board (D42, 2026-12-24)
The mechs stand on the painted floor of the band's scene, as if fighting there; there are no plates under them.
- **Scene.** Each fight backdrop is painted from a raised camera so its floor fills the lower half (`tools/art/scenes.mjs`, now with a `--via gemini --ref` route that repaints the current picture with only the framing changed). `src/ui/scene.css` lifts and zooms each painting so its floor (which starts `--hz` of the way down it) begins about a third of the way down the screen (`--T`), behind the back row; on a portrait phone it starts near the top.
- **Rows.** Two rows a side. The back row (lane 1) is drawn smaller and closer together and a little lower than its grid cell, so the two rows read as near and far on one floor. Empty spots are four faint painted brackets round an oval, with chevrons on the front spot; they light amber with a beam when something can land there.
- **Numbers.** Badges on the figure, each with a heavy outline so it reads over any floor: Hull in a red heart at the lower left (it beats when at half or less), Power by a steel blade at the lower right (amber when raised), the Cycle countdown in a chalk hexagon under the feet (red and ticking at 1), Heat as flame pips under the heart. Name below, with the ace's portrait; then up to two keyword or gear chips and a count (phones: the first chip in portrait, a count in landscape).
- **Skills.** Ready: the figure beats with an amber glow and "Skill ready" fades in and out over it. Tap the mech to aim the skill (the figure turns blue and the label reads "Pick a target"), or, for a skill with no target, to ask first: the label reads "Tap to use", the hint gives the skill's text, and a second tap on the mech uses it (owner, 2026-12-25). Escape or a tap away puts it back. Cooling: a dark badge with the turns left; jammed: a red "!". An enemy's ready skill shows a red "!" badge.
- **Touch.** Tap: use a ready skill, else pick the mech up to move it, else details. Drag: move. Hold still (about half a second) or right-click: details, with Withdraw where it applies. Keyboard: Enter is a tap, I opens details.

## The climb map (M15)

Owner, 2026-12-13: "a more visually vibrant overworld screen" and "more choices
for stops in the overworld... it seems too vanilla". They chose branching
routes and all of these new stops: elite fights, story events, traders with a
currency, tune-up bays and rescues.

**Shape.** Each band is a web generated from the run's seeded RNG when the run
starts and stored in the run as plain JSON (`Run.stops`), so a save reopens the
same map. A gate (row 0), then rows of 2 or 3 stops, then the band boss. Rows:
Wastes 4, Cloud layer 5, Dead Docks 5, Orbit 5. Every stop links to 1 or 2 stops
in the next row, links never cross, every stop can be reached, every route ends
at the boss. The Cradle is a gate and one fight after Orbit's boss. Row 1 is
always fights. On every route: at least 2 ordinary fights, at most 1 elite, at
least 1 non-fight stop, a Holdfast somewhere, and a Holdfast or Trader in the row
before the boss. At most 3 Holdfasts per band. About 3.3 to 3.8 fights per route
per band including the boss; 24 stops visited per climb (the owner's brief also
said "12 to 16"; it could not be met together with "about 5 rows" and "about 3
fights a band", so the fight count was kept close to the old 25 stops).
Stop weights (middle rows): fight 27, event 17, Wreck 10, tune-up 9, elite 9,
trader 8, workshop 7, rescue 7, holdfast 3. A plan is rejected unless a band has
an elite, an event, and a tune-up, rescue or trader.

**Moving.** `legalMoves()` lists the stops linked to where the squad stands;
`whyNot(id)` says why another is refused. Moving to a stop lays out what is
there (`Run.visit`, plain JSON). A band boss's single link goes to the next
band's gate, which `advance()` steps through.

**Currency: Salvage.** A number on the run, never below 0. The salvage stop is
renamed **Wreck** on screen (its kind id stays `salvage`) so the currency and
the stop are not the same word; "Scrap" stays the Rustwrights' battle resource.
Fights pay (4 + band) for an ordinary fight, (10 + 2 x band) for an elite,
(12 + 2 x band) for a boss, (3 + band) for a rescue skirmish, nothing for the
Cradle. Shown on the map header and in the fight result.

| Stop | What it does |
|---|---|
| Fight | An ordinary fight from the band's three. |
| Elite | Named squad, optional. Pays more; then pick 1 of 3 tuned-up cards (two house cards and an unowned wingmate). |
| Boss | As before; repairs the whole squad. |
| Holdfast | Recruit one of three wingmates (or field repair instead). |
| Wreck | Take a mod or ordnance (or field repair instead). |
| Workshop | Scrap a card (or field repair instead). |
| Trader | 3 cards: common 8, uncommon 14, rare 22 Salvage. Repair one mech 12. Ace +6 Hull 8. Remove a card 10, +5 each time this climb. Can leave without buying. |
| Tune-up bay | Free: upgrade one card, or remove one (or field repair instead). |
| Rescue | A stranded pilot (a wingmate the squad does not have, at half Hull). Fight a one-wave skirmish, or pay 14 Salvage, or pass by. If every pilot is already aboard the stop gives a 6 Salvage cache. |
| Event | A picture, 2 to 4 sentences, 2 or 3 choices. Each button states its cost and outcome, or "n in m" odds, rolled from the run RNG. No event repeats in a climb. |

**Elite squads** (built from the band's own units, with a twist): Wastes, The
Sergeant's Detail (Plating 1, more Hull) and The Scrap Swarm (three waves);
Cloud layer, The Censer Procession (double Hull thurifers) and The Penitents'
Climb (Grit 2, three waves); Dead Docks, The Boarding Party (Retaliate 1) and
The Quartermaster's Lock (three waves); Orbit, The Patrol Wing (extra Hull and a
hangar) and The Bulwark Detail (Plating 3, three waves).

**Upgrades.** Every card has one tuned-up form (`upgraded: true`, name ends in
+): ordnance gets +1 to its main number (Stoke and Target Paint become Free);
Rigs, Hymns and Stances get +1 or a small bonus; a mech card gains +2 Hull and
a Tuned up tag. Card text is rewritten to show the new numbers. A card is tuned
up once.

**Events** (24, none repeats in a climb; ids are also the picture names in
`src/assets/events/<id>.jpg`, prompts in `tools/art/events.mjs`):
Wastes: wastes-toll-booth, wastes-dry-well, wastes-wrecked-hauler,
wastes-deserter, wastes-sandstorm. Cloud layer: cloud-shrine-offering,
cloud-lost-pilgrim, cloud-whispering-vent, cloud-saints-wardrobe,
cloud-white-out. Dead Docks: docks-ration-ledger, docks-drowned-hold,
docks-the-wager, docks-old-crew-photo, docks-cold-bay. Orbit:
orbit-silent-console, orbit-frozen-crew, orbit-solar-flare, orbit-the-offer,
orbit-hull-breach. Anywhere: any-field-medic, any-abandoned-cache,
any-stray-drone, any-quiet-night. Outcomes can change Hull, Salvage, cards, mods,
a next-fight buff (+Power, +Plating or -Cycle on the ace for one fight), lose a
card, rebuild Wrecked mechs, or tune a card up. A choice is disabled, with a
reason, when it needs something the squad lacks (Salvage, a Wrecked mech, two
cards, a hurt mech).

**Pilot lines** (`src/data/pilotlines.ts`, `pilotLine(pilotId, moment, rng)`):
short, dry lines for all 21 pilots at five moments (start, skill, kill, hurt,
wrecked). Aces have 5 lines per moment (3 wrecked); the rest 3 (2 wrecked). The
map and the stops use them; the fight screen can call the same helper.

**Screen.** The current band's web over a full-screen painted backdrop
(`src/assets/map/<band>.jpg`, gradient until it exists), a slim Spire strip with a
blinking Cradle light, round icon tokens, glowing links, a marker that walks to
the stop you confirm. Tap a stop to read about it (fights show the enemy squad
and the reward); nothing is committed until the confirm button. Motion is off
under `.reduce`. Saves from before the map (version 3 and older) are refused with
a plain reason and the Discard button; the Watch roster still loads.

## Attrition rules (M11, PLAN D19 to D22)

- **Enemies act first.** At the end of a turn, enemy mechs whose Cycle reaches 0
  act before the player's. A mech destroyed before its turn never attacks.
- **Hull carries.** The ace and every wingmate start a fight with the Hull they
  ended the last one with. Repairs made during a fight stay.
- **Wrecked, then lost.** A destroyed wingmate is Wrecked: half Hull ceiling.
  Destroyed again while Wrecked, the mech is gone for the climb. Its pilot goes
  to the bench.
- **Bench.** At any stop a benched pilot can take a seat in a wingmate's mech,
  free. The mech keeps frame, mods, damage and Wrecked state and takes the new
  pilot's bonus and skill; the old pilot goes to the bench.
- **Withdraw.** Free action: a wingmate leaves the board and its card goes to
  the discard pile with its Hull and Rigs. The ace cannot.
- **Repair.** Each stop offers a field repair instead of its reward (whole
  squad to full, Wrecked cleared). Beating a band boss does the same.
- The ace is never Wrecked: destroyed, the climb ends.

Open soft spot in the rules: with one weak enemy left, a player can stall and
heal with a Mender, the Hymn of Mending or Scrap before finishing the fight.

## Balance (as of M18)

Target (PLAN D36): the look-ahead bot wins 40% to 60% of climbs with every ace.
Climbs won of 100 per pilot, `npm run sim`, seeds 1 to 100 (the run is
deterministic, so the same content gives the same table). The look-ahead bot
before M18 had won Pip and Pop 100, Mako 98, Old Bram 95, Kestrel 91, Falk 86,
Ione 26.

| Pilot | Won | Died in Wastes | Cloud | Docks | Orbit | Cradle |
|---|---|---|---|---|---|---|
| Mako | 55 | 0 | 8 | 11 | 24 | 2 |
| Kestrel | 51 | 0 | 12 | 12 | 25 | 0 |
| Falk | 51 | 0 | 12 | 19 | 18 | 0 |
| Old Bram | 48 | 0 | 10 | 21 | 21 | 0 |
| Pip and Pop | 52 | 0 | 20 | 12 | 15 | 1 |
| Ione | 48 | 0 | 2 | 1 | 49 | 0 |

All six sit between 48 and 55. The sample is 100 climbs a pilot, so one result
is good to about plus or minus 5 points; the pilots are not told apart finer
than that. Things this table does not hide:
- **The Wastes kill nobody** (0 deaths in 600 climbs; the care a bot takes
  there passes the first boss every time). The ace still loses about 1.5 Hull
  a fight there. A person will die there more often than the bot.
- **Ione's losses are the Furnace** (45 of her 52 losses). Her ace has 6 Hull
  and the Furnace vent is 6, so she survives it only with a Reinforced Frame,
  and whether one is offered on the way up is luck. The Wreck changes below
  put that at about 1 climb in 2. Her other 7 losses are spread out; without
  the Furnace her win rate would be about 93%.
- **Deaths are not evenly spread by band**: Cloud 2 to 20, Docks 1 to 21,
  Orbit 15 to 49 (Ione's Furnace), Cradle 0 to 2.

What changed (old, then new):
- **Stop mix.** Wreck weight 10 to 22 (the plain middle-row table in
  `src/core/map.ts`; Wreck had become rare, and a Reinforced Frame is Ione's
  only way past the Furnace). A Wreck offers three mods instead of two (`makeOffers`
  in `src/core/run.ts`); the card slot is unchanged.
- **Wastes.** Tithe Raider Hull 4 to 5; Tithe Gunner Power 2 to 3; Tithe Bruiser
  Power 3 to 4; Tithe Collector Hull 24 to 32, Power 4 to 5. The Toll Road's last
  wave and the Raider Camp's second wave each gain a Tithe Gunner.
- **Cloud layer.** Zealot Hull 6 to 7, Power 2 to 3; Relic Bearer Hull 8 to 9,
  Power 2 to 3; Thurifer Hull 5 to 6, Power 2 to 3; the Reliquary Hull 26 to 30,
  Power 3 to 4.
- **Dead Docks.** Dock Marine Hull 9 to 10, Power 2 to 3; Shieldbearer Hull 11
  to 12, Power 1 to 2; Harpooner Hull 5 to 6, Power 3 to 4; Deck Gunner Hull 6
  to 7, Power 2 to 4; Captain Arden Hull 21 to 25; Captain Voss Hull 21 to 25,
  Power 2 to 3.
- **Orbit.** Warden Lancer Hull 9 to 10; Warden Aegis Hull 11 to 12, Power 2 to
  3; Warden Scope Hull 5 to 6, Power 3 to 4; Warden Mortar Power 3 to 4. The
  second wave of the Outer Ring gains a Scope, that of the Kill Corridor and the
  Dry Dock a Mortar. The Furnace is unchanged (Hull 36, vents at 6).
- **Why Power on the reach units.** Snipe and Barrage units were raised most:
  a squad that keeps its ace at the back and lets wingmates, Drones and
  Wrecks soak every hit (the Choir above all) lost almost no ace Hull until
  something reached past the wall. Raising Power on ordinary units did not
  move Ione or Pip and Pop at all (a Drone takes a 4 as readily as a 1).
- **Aces.** Pip and Pop: Duet Hull 7 to 6, Cycle 6 to 7. Switch Seats cooldown 6
  to 8. Jury-Rig cooldown 6 to 8. Ione, Old Bram and the Emberlance aces are
  unchanged; Dig In stays at 5.
- **Repairs.** Weld 4 to 3 and Patch Kit 4 to 3 (their tuned-up forms 5 to 4,
  text updated in `src/core/upgrade.ts` and the cards). Field repair, the
  Trader's prices and the Salvage payouts are unchanged.

How much a skill carries (look-ahead bot, 100 climbs, the same content, the six
aces' skills taken out together with `SIM_OFF=jury-rig,dig-in,crescendo,switch-seats,called-shot,vent-forward`):

| Pilot | Skill | With | Without |
|---|---|---|---|
| Mako | Jury-Rig | 55 | 24 |
| Old Bram | Dig In | 48 | 38 |
| Falk | Vent Forward | 51 | 43 |
| Pip and Pop | Switch Seats | 52 | 47 |
| Ione | Crescendo | 48 | 45 |
| Kestrel | Called Shot | 51 | 52 |

Stare Down (Sable, an Emberlance wingmate) taken out alone: Kestrel 51 to 45,
Falk 51 to 48. Switch Seats and Stare Down do not carry the climb; Jury-Rig
does. The reason is not Scrap alone: taking Jury-Rig down to "repair 1" (no
Scrap) puts Mako at 38, "repair 2" at 50, and the shipped "repair 1 and 1 Scrap"
at 52 to 55. With an ace of 7 Hull, 1 or 2 Hull a fight is the margin. Its
cooldown hardly matters (8 and 10 gave 55 and 52): a fight lasts 15 turns
and the skill is ready at the start of every fight, so it fires once whatever the
cooldown. Left as it is; to cut the dependence, make Jury-Rig weaker and give
Mako's frame the Hull back.

Knobs the sim gained: `SIM_OFF=skill-id,...` now also takes skills away from the
look-ahead bot's climbs; `SIM_TRACE_ALL='Encounter name'` prints seed 1's fight
there; the report has an `ACE HULL LOST A FIGHT` line per pilot by band (a
Rustwright can show a negative number: Ballast and Absorb give Hull in the fight).

## Balance as the look-ahead bot sees it (2026-12-12, PLAN D31)

No content changed; only the bot did. Climbs won of 100 per pilot
(`npm run sim`), beside the old bot on the same content
(`SIM_BOT=simple SIM_RUNS=200 npm run sim`).

| Pilot | Look-ahead bot | Old bot | Where the look-ahead bot died |
|---|---|---|---|
| Mako | 100 of 100 | 14 of 200 (7.0%) | nowhere |
| Old Bram | 100 of 100 | 17 of 200 (8.5%) | nowhere |
| Ione | 93 of 100 | 28 of 200 (14.0%) | the Furnace, 7 |
| Pip and Pop | 100 of 100 | 23 of 200 (11.5%) | nowhere |
| Kestrel | 100 of 100 | 25 of 200 (12.5%) | nowhere |
| Falk | 100 of 100 | 33 of 200 (16.5%) | nowhere |

A climb costs the look-ahead bot 2 to 4 wrecks (the old bot: about 9), under
one field repair for four pilots (Falk 1.1, Kestrel 0.5), no mech lost for
good, and fights last 9.5 to 14 turns (the old bot: 15).

What the bot does (`tools/bot.ts`):
- Each turn it lists the legal actions, tries each on a copy of the fight,
  lets four turns run with no more cards played, and scores the board at each
  of them: Hull kept (the ace counts double, and more again below 6), wrecks,
  enemy Hull and striking power left, its own striking power. Free actions
  (moves, skills, Withdraw, Scrap) are taken one at a time while they raise
  that score.
- It does not know the order of its deck: a redraw is judged on two shuffled
  samples. It does know which waves are coming, as a player on a second climb
  does.
- Against a band boss it values Hull less, since the win repairs everyone.
- Between fights: field repair at half ace Hull or two wrecks (as before),
  otherwise salvage, then a recruit (up to five wingmates), then the workshop.
  Mods go on the ace by a ranking: Reinforced Frame first while the ace has
  under 10 Hull.

How the numbers moved while it was built (100 climbs a pilot unless said):
- Look-ahead in fights, old choices between fights: 96 to 99 for five pilots,
  Ione 54, every Ione loss at the Furnace.
- Ranked mods (Frame first for a low-Hull ace): Ione 92.
- Counting Heat on the Furnace as a cost, and paying for a redraw when the
  hand in front of it loses the fight (an ace alone against the Outer Ring's
  first volley): five pilots 100, Ione 93.

What this says about the content:
- The M8 and M11 tuning to "1 climb in 10" measured the old bot's mistakes:
  it always shot the first enemy in lane 0, never looked at who would strike
  next, and took the first reward offered. Played with care, no fight but the
  Furnace stops a climb.
- The Furnace is a hard counter to Ione. Its vent deals 6 to the whole squad
  and her ace has 6 Hull, so without a Reinforced Frame the sixth hit on it ends the
  climb. All 7 of her losses are this: climbs where no Frame was offered.
- The old soft spots (Toll Road for Emberlance, Orbit for everyone) were the
  old bot's, not the content's.

## Balance (as of M11, old bot)

Target unchanged (PLAN D16). Bot climbs won of 400 per pilot
(`SIM_RUNS=400 npm run sim`), then the climbs that ended in each band.

| Pilot | Won | Wastes | Cloud | Docks | Orbit | Cradle |
|---|---|---|---|---|---|---|
| Mako | 29 (7.3%) | 15 | 76 | 75 | 174 | 31 |
| Old Bram | 38 (9.5%) | 9 | 52 | 64 | 201 | 36 |
| Ione | 67 (16.8%) | 47 | 27 | 32 | 225 | 2 |
| Pip and Pop | 48 (12.0%) | 35 | 61 | 41 | 187 | 28 |
| Kestrel | 50 (12.5%) | 67 | 37 | 123 | 106 | 17 |
| Falk | 63 (15.8%) | 83 | 36 | 123 | 80 | 15 |

Over the 2,400 climbs the bot took 4,840 field repairs, had 23,085 wrecks, lost
1,204 mechs for good and withdrew 5,339 times.

How the numbers were reached (each line is a sim run, 50 to 100 climbs a pilot):
- New rules with the M8 bot and M8 content: 0 wins for every pilot.
- Bot taught to arrange its lanes (Drones and the healthiest wingmates in front,
  ace behind, ace one step forward against Snipe): 0 to 8%.
- Same bot, every mech fully repaired after every fight: 25% to 55%. So
  enemy-first order alone is more than paid for by sensible positioning; the
  cost is in what carries over.
- Hull repaired but wrecks kept, or wrecks cleared but Hull kept: 0 to 6% for
  five pilots either way. Both halves cost about the same.
- Field repair as "one mech in full, others +2" or "+4": no change from no
  repair at all. As a full squad repair: 2% to 10% for four pilots.
- Withdraw at the cost of the turn: worse than no Withdraw. Free: about level
  for the bot (it withdraws a front wingmate at 1 Hull that is about to be hit).

Levers pulled in M11 (old to new):
- Cargo Ring and Long Gantry lose a unit from each wave (a Harpooner and a Deck
  Gunner; a Deck Gunner and a Marine). Outer Ring and Kill Corridor lose a unit
  from the second wave (a Scope; a Lancer).
- Emberlance: Last Word frame Hull 10 to 11, Homesick 8 to 10, Flint 5 to 6,
  Sparrow 3 to 4. They had no way to absorb the first strike.
- Choir: Cantor Hull 7 to 6 and Cycle 3 to 4, Duet Hull 8 to 7. Drones are free
  bodies to stand in front, which is worth much more under these rules.

Known soft spots (M11):
- Ione is just over the band, and 150 of her 333 deaths are at the Furnace (it
  vents onto the whole squad, Drones included).
- Falk and Kestrel lose 17% to 21% of climbs in the Wastes, mostly at the Toll
  Road; the Wastes were meant to teach.
- Orbit is the biggest band of deaths for four pilots (the Outer Ring and the
  Kill Corridor).
- The bot wrecks about ten wingmates a climb. A person who withdraws and
  rotates should do far better, so these rates understate a person's chances
  more than the M8 ones did.
- The bot never reseats a benched pilot.

## Balance (as of M8, before the attrition rules)

Target (PLAN D16): a simple bot wins about 1 climb in 10 with every pilot
(6% to 16%, no pilot more than about 2.5 times another), deaths spread over the
climb with no fight above about 30% of a pilot's deaths, at least 60% of climbs
past the first boss, and every house winning by its own card type and skills. A
human plays better than the bot, so this should feel like losing the first few
climbs.

Final table: bot climbs won of 400 per pilot (`SIM_RUNS=400 npm run sim`), then
the climbs that ended in each band.

| Pilot | Won | Wastes | Cloud | Docks | Orbit | Cradle |
|---|---|---|---|---|---|---|
| Mako | 55 (13.8%) | 2 | 74 | 61 | 144 | 64 |
| Old Bram | 60 (15.0%) | 1 | 116 | 36 | 135 | 52 |
| Ione | 44 (11.0%) | 11 | 102 | 51 | 129 | 63 |
| Pip and Pop | 59 (14.8%) | 41 | 99 | 48 | 125 | 28 |
| Kestrel | 52 (13.0%) | 34 | 66 | 107 | 94 | 47 |
| Falk | 47 (11.8%) | 41 | 128 | 114 | 47 | 23 |

The biggest single fight is 16% to 19% of a pilot's deaths for Mako, Bram, Pip and
Pop and Kestrel (the Cradle, Hall of Saints, the Pilgrim Stair, the Outer Ring),
29% for Ione (the Furnace) and 24% for Falk (the Reliquary). At least 89% of climbs get past the Toll Road for
every pilot. For comparison the pre-M8 numbers were (of 120) Mako 86, Bram 86,
Pip and Pop 57, Ione 19, Falk 11, Kestrel 6.

Levers pulled (old to new, why):
- Scrap repairs 2 to 1 and Scrap Cannon 3 each with no limit to 3 each and at most
  3 Scrap used (new `scrapMax`): Scrap can still be fuel or a heal, not both
  without limit. Jury-Rig repairs 2 to 1 (it kept Mako alive), Mako's bonus +2
  Hull to +1, Old Bram's frame Hull 11 to 9.
- Rigs: Welded Plate Plating +1 to +2, so Rigs are worth about a quarter of
  Mako's wins and almost half of Bram's.
- Emberlance: Stances were net losses for the bot (Falk won 55 of 120 with no
  Stances at all, 19 with them). Lance Forward +2 to +3 Power; Guard loses its -1
  Power; Overdrive no longer adds an extra Heat per attack; Cold Iron gains +2
  Power. They had no healing, so the deck now holds two Coolant Flush (repair 2) and
  one Stoke (was the reverse). Called Shot also ignores
  Retaliate. Stare Down adds 1 to a Cycle timer (was 2). Flare Up takes 2 off the
  Cycle (was 1) and Tomo has +2 Heat cap, because it was overheating onto the ace.
  Kestrel +1 Heat cap, Falk +1 Hull (was +2), Homesick frame Hull 10 to 8.
- Choir: Hymns last 4 turns (was 3) except Lullaby; Descant of Drones gives
  Drones +2 Power (was +1) so a Drone gets through Plating 3. Ione's bonus is +1
  Power (was +1 Hull and +1 Heat cap, which she cannot use), Cantor Hull 8 to 7,
  Crescendo cooldown 4 to 3. Duet Hull 10 to 9 and Cycle 5 to 6; Pip and Pop's
  bonus is +1 Hull (was -1 Cycle); Switch Seats cooldown 3 to 6.
- Healing skills each -1: Toll 1 per ally, Quench repairs 1, Patch Up repairs 2.
- Enemies, per fight (no global multiplier): Tithe Collector Plating 4 to 3 and
  Hull 18 to 24; Scrap Line, Weigh Station and Toll Road each gain a Raider or
  Gunner; Pilgrim Stair, Hall of Saints, Cargo Ring and Long Gantry gain a unit
  in a wave; Reliquary Hull 22 to 26; Dock Marine Hull 7 to 9, Shieldbearer 10 to
  11; Captains Hull 13 to 21 and the Table opens with a Shieldbearer; Warden
  Lancer Hull 8 to 9, Aegis 10 to 11; Outer Ring, Kill Corridor and Furnace gain
  units and the Furnace Hull 30 to 36; Watch Zero Hull 40 to 48, Cradle Sentinel
  Hull 9 to 10. Changes that spiked one house and were dropped: a Hive in the
  Kill Corridor, a Thurifer in the Hall of Saints, Reliquary Power 4.

Ablations (`SIM_NO_*`, `SIM_OFF`, wins of 300; full table in the M8 log): with all
skills off every pilot wins 0 to 7. Rigs off: Mako 37 to 28, Bram 40 to 21. Hymns
off: Ione 31 to 1, Pip and Pop 38 to 6. Stances off: Kestrel 40 to 7, Falk 30 to
18. The ace's own skill off: Mako 37 to 17, Bram 40 to 31, Ione 31 to 26, Pip and
Pop 38 to 13, Kestrel 40 to 28, Falk 30 to 23.

Known soft spots:
- The bot never moves units, so Switch Seats (which can move Pip and Pop out of
  the front slot) is worth about two thirds of that pilot's wins, and Jury-Rig
  about half of Mako's. A human can already move any unit for free, so Switch
  Seats is worth less to them than to the bot.
- Stare Down is about 40% to 50% of the Emberlance wins and healing wingmate
  skills (Patch Up, Toll, Quench) about 35% to 40% of the Rustwrights' and Pip and
  Pop's: when 1 climb in 10 is won, any one source of survival is a large share.
- The bot cannot solve the puzzle bosses (it never saves its hits for the
  Reliquary's open window and cannot focus the Captains), so those fights are
  harder for the bot than for a person.
- Falk dies at the Reliquary (24% of his deaths) and Ione at the Furnace (29%).
- The sim bot was changed in M8 (a Stance chosen by situation and never swapped
  on a mech that has one, Stoke and Coolant played, Descant only with a Drone out,
  Scrap spent on heals while a Cannon is held, Falk venting before he overheats,
  Called Shot against Retaliate). On the final numbers, `SIM_NAIVE_BOT=1` (the
  old bot) wins of 300: Mako 47, Bram 41, Ione 31, Pip and Pop 25, Kestrel 6,
  Falk 2; the new bot wins about 41, 45, 33, 44, 39 and 35.

Code: fight rules in `src/core/battle.ts`, run rules in `src/core/run.ts`,
Watch rules in `src/core/watch.ts`, content in `src/data/content.ts`, screens
in `src/ui/screens/`.

### Waves keep their timer (D40, 2026-12-24)

Clearing the field no longer brings the next wave at once. It arrives when its
count runs out, and until then the player keeps playing cards. "Bring them in
now" (the `callWave` action, free) calls it early, from the Field clear notice
or the wave drawer. `npm run sim` with the rule, 100 climbs a pilot: Kestrel 52,
Pip and Pop 49, Ione 49, Mako 48, Old Bram 48, Falk 41. No content numbers were
changed for it. The look-ahead bot almost never calls a wave early.
