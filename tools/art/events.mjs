// One picture for each story event on the climb map. Each prompt is one sentence for a wide ink-and-flat-colour
// illustration (4:3, saved as src/assets/events/<id>.jpg). War machines are described by measurements and materials only.
// Run `node tools/art/events.mjs` to print the list as JSON.

/** The look every picture shares, to put in front of each prompt. */
export const STYLE =
  'Wide ink-and-flat-colour illustration with bold black linework, flat colour fills, a limited palette and one strong source of light, no text, no lettering, 4:3.';

const WAR_MACHINE = 'a squat bipedal war machine about two heads tall with an oversized helmet-shaped head, broad riveted steel shoulders and short thick legs';

export const EVENT_ART = [
  // The Wastes: Tithe raiders on dry roads under a rust-coloured sky.
  { id: 'wastes-toll-booth', band: 'The Wastes', prompt: 'A lone corrugated-iron toll booth on a cracked desert road at dusk, a raider in a patched leather coat asleep across the counter beside an open tin cashbox, a hand-painted price board above him, and a battered squad war machine waiting in the long orange light behind the barrier pole.' },
  { id: 'wastes-dry-well', band: 'The Wastes', prompt: 'A round rusted-steel cistern in red dust with a worn rope tied to an iron post and running down into the dark, a small metallic glint far below, and a squat bipedal war machine about two heads tall with an oversized helmet-shaped head standing at the rim in hard noon light.' },
  { id: 'wastes-wrecked-hauler', band: 'The Wastes', prompt: `A long freight hauler lying on its side across a gravel road with its cargo bays split open and stacked steel plate spilling out, and beside it ${WAR_MACHINE} slumped against a stone wall with its helmet-shaped head bowed, lit by low gold sun.` },
  { id: 'wastes-deserter', band: 'The Wastes', prompt: 'A thin raider in a scarf and scrap-metal shoulder guard stepping out from behind a boulder with both empty hands raised and a canvas bag at his feet, holding a folded paper map, while a squad war machine in the middle distance turns its helmet-shaped head toward him under a hazy copper sky.' },
  { id: 'wastes-sandstorm', band: 'The Wastes', prompt: 'A towering brown wall of blowing sand rolling across flat desert toward the viewer, a round concrete drainage culvert in the foreground with a squad of squat bipedal war machines hurrying toward its mouth, and the sky turned the colour of tea.' },

  // The Cloud Layer: the Vigil cult, shrines and stairs above the cloud tops.
  { id: 'cloud-shrine-offering', band: 'The Cloud Layer', prompt: 'A small stone shrine on a windy landing above the clouds with a bowl of scrap metal and bolts in front of it and a lettered card propped against the bowl, two robed watchers in pale hoods sitting on the stair above with their eyes turned away, in cold blue light.' },
  { id: 'cloud-lost-pilgrim', band: 'The Cloud Layer', prompt: 'An old woman in a grey shawl sitting on a long steel staircase with a glowing paper lantern, three steps below the top of a flight that disappears into white cloud, with a squat bipedal war machine about two heads tall standing a few steps beneath her.' },
  { id: 'cloud-whispering-vent', band: 'The Cloud Layer', prompt: 'A round brass-grilled vent set into a tall shrine wall with curling lines of pale breath drifting out of it, candles in iron holders on the floor, and a squad war machine standing close with its helmet-shaped head tilted toward the grille, in violet evening light.' },
  { id: 'cloud-saints-wardrobe', band: 'The Cloud Layer', prompt: 'A long hall of wooden racks holding oiled robes, dented helmets and plate armour, each with a small hanging name tag, a caretaker asleep on a stool at the far end, and shafts of sunlight coming through high narrow windows.' },
  { id: 'cloud-white-out', band: 'The Cloud Layer', prompt: 'A narrow rope-and-plank bridge with a silent brass warning bell fading into thick white cloud, a squat bipedal war machine about two heads tall with an oversized helmet-shaped head stepping onto the first plank, and the faint outline of a huge drop below.' },

  // The Dead Docks: the Dockborn, flooded holds and cold bays.
  { id: 'docks-ration-ledger', band: 'The Dead Docks', prompt: 'A thin clerk in a long apron behind a high wooden desk on a dock, a huge open ledger in front of him and a mug of tea at his elbow, rows of stacked cargo containers behind him and a squad war machine waiting on the quay in green-grey light.' },
  { id: 'docks-drowned-hold', band: 'The Dead Docks', prompt: 'A flooded cargo hold three decks down with black still water, a sealed crate stamped with a captain\'s seal floating against a steel stanchion, a pump station with a lever on a gantry above, and a single hanging lamp throwing yellow light across the surface.' },
  { id: 'docks-the-wager', band: 'The Dead Docks', prompt: 'Four weathered dock workers sitting around an upturned crate playing dice under a swinging lamp, the oldest waving the viewer over with an open hand, stacked containers and dark water behind them and a squat war machine standing at the edge of the light.' },
  { id: 'docks-old-crew-photo', band: 'The Dead Docks', prompt: 'A cold mess hall with long steel tables and a huge framed photograph of forty faces in four rows hanging on the wall, an elderly man peeling a root vegetable on a stool beneath it, and pale light from a porthole.' },
  { id: 'docks-cold-bay', band: 'The Dead Docks', prompt: `A tidy repair bay with its lamps still on and ${WAR_MACHINE} hanging from a rack with one arm removed and set on the bench, beside a handwritten card, tools laid out in neat rows, in cold blue-green light.` },

  // Orbit: the Wardens, airless corridors and the fleet's pure machines.
  { id: 'orbit-silent-console', band: 'Orbit', prompt: 'A lit control console in a bare metal corridor with no air, a map of green patrol lines glowing on its panel and one line ending close to a small marker, frost on the walls, and a squad war machine standing before it with its helmet-shaped head lit green.' },
  { id: 'orbit-frozen-crew', band: 'Orbit', prompt: 'A round hatch opening onto a small compartment where a dozen crew in old flight suits sit frozen in the positions they died in, rows of numbered lockers along the wall behind them, covered in white frost and lit by one pale ceiling strip.' },
  { id: 'orbit-solar-flare', band: 'Orbit', prompt: 'A long curved corridor with a red warning lamp flashing, a wall of white-gold light pouring in through a viewport at the far end, and a squad of squat bipedal war machines about two heads tall crouched together opening panels in their chests to show glowing power cells.' },
  { id: 'orbit-the-offer', band: 'Orbit', prompt: 'A tall grey service machine with a narrow body, thin jointed arms and a single amber light standing switched off in a doorway, a half-open parts bay full of shelves behind it, and a squat bipedal war machine standing in front of it holding out one flat card.' },
  { id: 'orbit-hull-breach', band: 'Orbit', prompt: 'A corridor ending in a long jagged tear in the hull with stars and blackness showing through, a half-closed seal door, and across the gap a locker with a stripe marking and a figure in a pressure suit floating beside it, lit by a single hard white light.' },

  // Anywhere on the climb.
  { id: 'any-field-medic', band: 'any', prompt: 'A woman in a long coat beside a canvas tent and a wooden handcart full of bandages and jars on an empty road, a painted sign hanging from the tent pole, and a battered squad war machine kneeling in front of her in warm evening light.' },
  { id: 'any-abandoned-cache', band: 'any', prompt: 'A sealed steel crate with a faded paper tag tied to its handle sitting alone at the side of a quiet road, fresh bright seal wax on its lid, a long shadow stretching away from it, and the squad war machines small in the distance.' },
  { id: 'any-stray-drone', band: 'any', prompt: 'A small round scrap drone with two thin legs and one glass eye hovering a polite distance behind a squat bipedal war machine on a dusty road, tilting its body to one side as the war machine looks back over its shoulder, in soft morning light.' },
  { id: 'any-quiet-night', band: 'any', prompt: 'A ruined room with four standing walls and a roof of patched plates, a squad of squat bipedal war machines resting along the walls with their helmet-shaped heads bowed, a small lamp on a crate in the middle, and a clear night sky through a gap in the ceiling.' },
];

if (process.argv[1] && process.argv[1].endsWith('events.mjs')) console.log(JSON.stringify(EVENT_ART.map((e) => ({ ...e, prompt: `${STYLE} ${e.prompt}` })), null, 2));

export default EVENT_ART;
