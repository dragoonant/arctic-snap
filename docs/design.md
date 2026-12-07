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
- Ejecting: a destroyed wingmate is injured for the next fight and deploys at
  half Hull. Losing the ace ends the run.

Pilots: a mech's printed numbers are its frame. The pilot adds a bonus (Hull,
Power, Cycle or Heat cap) and one skill. Plates show the total; inspect shows
the split ("Hull 11 (9 +2 Mako)"). A skill is used from the round button on the
plate, costs no turn, then cools down for a set number of end-of-turns. A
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
Tithe Collector's Plating 4, which ignores every hit under 4 damage.

## Run shape

Four bands of two or three fights plus a boss, then the Cradle. Between fights:
holdfast (recruit), salvage (mods), workshop (upgrade or remove cards), event.

## Built so far

A full climb with any of six pilots: four bands, then the Cradle. Each band is
two fights and a boss, with a stop after each (25 stops in all).

### Bands as built

| Band | Enemies | Boss | Boss rule |
|---|---|---|---|
| The Wastes | Tithe raiders, gunners, drones | Tithe Collector | Plating 4: ignores hits under 4 |
| The Cloud Layer | Vigil acolytes (heal), zealots (Grit), thurifers (Barrage), relic bearers (Plating) | The Reliquary | Ward 2: attackers take 2, except while its timer is 2 or less |
| The Dead Docks | Dockborn marines, harpooners (Snipe), shieldbearers (Retaliate), deck gunners (Barrage) | Captains Arden and Voss | Tether: the survivor raises the other at half Hull unless both fall in one turn |
| Orbit | Warden lancers, aegis (Plating), hives (Drones), mortars (Barrage), scopes (Snipe) | Warden Furnace | Gains 1 Heat per hit; at 6 it vents onto your whole squad |
| The Cradle | Cradle sentinels | The Watch-holder | The previous winner's Watch-form, or Watch Zero |

### Houses as built

| House | Mechanics | Pilot | As ace | As Watch-holder |
|---|---|---|---|---|
| Rustwrights | Scrap (free junk cards that repair 2, or fuel for Scrap Cannon); Grit | Mako | Grit 1 | Absorb: +1 Power and repair 3 when one of your units falls |
| | | Old Bram | Scrapper 1 | Second Wind: returns at half Hull once, unless he has Heat |
| The Choir | Drones (up to 2 per side), Harmony, Mender | Ione | Hangar, Harmony 1 | Choir Shield: a Drone takes her damage for her |
| | | Pip and Pop | Attacks twice | Split: breaks into two halves at half Hull each |
| Emberlance | Heat | Kestrel | +1 Heat per attack | Riposte 2: a unit that hits her for less than her Power takes 2 |
| | | Falk | Barrage, +2 Heat per attack | Purge: his overheat vents onto your whole squad |

Pilot bonuses and skills as built (cooldown in turns): Mako +2 Hull, Jury-Rig
(repair 2, +1 Scrap, 6); Old Bram +1 Power, Dig In (Plating 2, 5); Ione +1 Heat
cap and +1 Hull, Crescendo (4); Pip and Pop -1 Cycle, Switch Seats (3); Kestrel
+1 Power, Called Shot (ignores defences, 4); Falk +2 Hull, Vent Forward (4).
Wingmates have a bonus and a skill too (Patch Up, Hammer Down, Pin Down, Toll,
Shield Wall, Quench and others).

House cards as built: Rigs Welded Plate, Spare Arm, Scrap Feeder, Ballast, Tow
Winch, Spite Spikes. Hymns Mending, Marching, Lullaby, Descant of Drones,
Requiem. Stances Lance Forward, Guard, Overdrive, Cold Iron, Sharpshooter,
Duelist. Starting decks are unit cards, at most three generic ordnance and four
or five house cards.

### Run and Watch rules as built

- Holdfast: recruit one of three wingmates (one shared pool for all houses).
- Salvage: take a mod (bolted onto one mech) or a piece of ordnance.
- Workshop: scrap one card.
- A wingmate destroyed in a won fight deploys at half Hull in the next one.
- Winning saves the ace and the two strongest wingmates, mods included. They
  are the next climb's Cradle boss (+20 Hull, plus the Watch-form; escorts get
  +6 Hull). The first boss is Watch Zero.
- The pilot holding the Watch cannot be picked until someone relieves them.
- Each relief gives every future ace +1 Hull, up to +5.
- The save lives in the browser's local storage.

Not built yet: events; house-specific recruits; real art; sound.

Difficulty has only been checked with a simple bot (`npm run sim`), which plays
whole climbs against Watch Zero and wins about a quarter of them. It has not
been tuned by human play, and the bot does poorly with Ione and Kestrel.

Code: fight rules in `src/core/battle.ts`, run rules in `src/core/run.ts`,
Watch rules in `src/core/watch.ts`, content in `src/data/content.ts`, screens
in `src/scenes/`.
