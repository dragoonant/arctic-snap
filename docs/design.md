# The Long Watch: design bible

A roguelike deck-builder about mecha pilots climbing a ruined orbital elevator.
Post-apocalyptic but warm. Cards show chunky SD mechs; pilots appear as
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

Keywords: Jam, Overclock, Plating, Retaliate, Lock-on, Corrode, Tether,
Barrage, Snipe, Sweep.

Puzzle bosses use one or two rules that punish careless play, for example the
Tithe Collector's Plating 4, which ignores every hit under 4 damage.

## Run shape

Four bands of two or three fights plus a boss, then the Cradle. Between fights:
holdfast (recruit), salvage (mods), workshop (upgrade or remove cards), event.

## Built so far

A full run through the Wastes with House Emberlance: three fights, a stop
between each, then the Tithe Collector.

- Holdfast: recruit one of three wingmates.
- Salvage: take a mod (bolted onto one mech) or a piece of ordnance.
- Workshop: scrap one card.
- A wingmate destroyed in a won fight deploys at half Hull in the next one.

Not built yet: the other three bands, the other houses, events, the Watch
snapshot boss, and real art.

Code: fight rules in `src/core/battle.ts`, run rules in `src/core/run.ts`,
content in `src/data/content.ts`, screens in `src/scenes/`.
