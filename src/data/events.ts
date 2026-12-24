import { EventDef } from '../core/events';

/**
 * Story events: 5 for each band (grounded in that band's people and place) and 4 that can turn up anywhere. A choice
 * lists what it costs and what it does in `sure`, or rolls in `gamble`; the preview line under each button is built
 * from those, so the words and the rules cannot drift apart.
 */

const WASTES = 'The Wastes';
const CLOUD = 'The Cloud Layer';
const DOCKS = 'The Dead Docks';
const ORBIT = 'Orbit';

export const EVENTS: EventDef[] = [
  // ---- The Wastes: the Tithe, raiders who pay the fleet in scrap to be left alone ----
  {
    id: 'wastes-toll-booth',
    band: WASTES,
    title: 'The Toll Booth',
    text: 'A Tithe toll booth stands alone on a dead road, with a raider asleep across the counter. The cashbox is open beside his elbow. A painted sign says the toll is eight, and nobody has ever argued with it twice.',
    choices: [
      { label: 'Pay the toll', sure: [{ t: 'salvage', n: -8 }, { t: 'buff', stat: 'power', n: 1 }], done: 'He counts the coins without opening his eyes, then mutters where the next picket sleeps. You go in knowing it.' },
      { label: 'Take the cashbox', gamble: { odds: [2, 3], win: [{ t: 'salvage', n: 14 }], lose: [{ t: 'hull', who: 'ace', n: -3 }], winText: 'Fourteen in coin and not a sound. You are down the road before he turns over.', loseText: 'He was not asleep. A wrench finds your shoulder before you reach the road.' } },
      { label: 'Walk around the booth', sure: [], done: 'You give the booth a wide berth. The raider never stirs.' },
    ],
  },
  {
    id: 'wastes-dry-well',
    band: WASTES,
    title: 'The Dry Well',
    text: 'A Rustwright cistern, long dry, with a rusted ladder and a rope still tied to a post. Something metal glints at the bottom, about twenty metres down. The rope looks old.',
    choices: [
      { label: 'Climb down yourself', sure: [{ t: 'hull', who: 'ace', n: -2 }, { t: 'mod', }], done: 'The ladder gives out halfway, and you drop the rest. You come up bruised, with a part worth bolting on.' },
      { label: 'Lower a wingmate on the rope', gamble: { odds: [2, 3], win: [{ t: 'mod' }], lose: [{ t: 'hull', who: 'wing', n: -3 }], winText: 'The rope holds. What comes up is clean and fits a frame.', loseText: 'The rope snaps. Your wingmate lands hard, and what was down there is lost.' } },
      { label: 'Fill the canteens in the shade', sure: [{ t: 'hull', who: 'squad', n: 1 }, { t: 'salvage', n: -3 }], done: 'Rainwater in a tank behind the well. It tastes of iron, and costs a little in filters.' },
    ],
  },
  {
    id: 'wastes-wrecked-hauler',
    band: WASTES,
    title: 'The Wrecked Hauler',
    text: 'A freight hauler lies on its side across the road, its cargo bays split open. Next to it, a wingmate mech that did not make it is slumped against a wall. The hauler is full of good plate.',
    choices: [
      { label: 'Strip the hauler', sure: [{ t: 'salvage', n: 10 }, { t: 'hull', who: 'ace', n: -2 }], done: 'A loose panel comes down on your arm as you pull it free. The haul is worth it.' },
      { label: 'Rebuild the wreck from the hauler', sure: [{ t: 'lose', how: 'pick' }, { t: 'unwreck' }], needs: [{ t: 'wrecked' }], done: 'You trade one part of your kit for the rest, and the Wrecked mechs stand up again.' },
      { label: 'Leave it as it lies', sure: [], done: 'The Tithe will be along before dark. You are not.' },
    ],
  },
  {
    id: 'wastes-deserter',
    band: WASTES,
    title: 'The Deserter',
    text: 'A Tithe raider steps out from behind a rock with both hands up and no weapon. He says the Collector took his share one time too many. He has a map of the pickets, and a bag.',
    choices: [
      { label: 'Take the map and let him go', sure: [{ t: 'card', pool: 'ordnance' }], done: 'He hands over the map and a round from his own kit. He is gone before you finish reading it.' },
      { label: 'Hire him to carry the repair kit', sure: [{ t: 'salvage', n: -6 }, { t: 'hull', who: 'squad', n: 2 }], done: 'He works the whole night with a borrowed torch and does not complain. By dawn every mech is a little better.' },
      { label: 'Send him on his way', sure: [], done: 'He looks surprised, and then very quickly he is not there.' },
    ],
  },
  {
    id: 'wastes-sandstorm',
    band: WASTES,
    title: 'Sandstorm',
    text: 'A brown wall rolls across the flats. There is a drainage culvert a hundred metres off, big enough for the squad. The wind says you have maybe a minute.',
    choices: [
      { label: 'Shelter in the culvert', sure: [{ t: 'hull', who: 'squad', n: 1 }, { t: 'salvage', n: -3 }], done: 'Cramped, dark, and very loud. By the time it passes every mech has been looked over, and some rations are gone.' },
      { label: 'Push through it', gamble: { odds: [2, 3], win: [{ t: 'salvage', n: 8 }], lose: [{ t: 'hull', who: 'squad', n: -1 }], winText: 'The wind blows a buried crate clear of the sand right in front of you.', loseText: 'You cannot see your own feet. Every mech takes a beating from grit and flying scrap.' } },
    ],
  },

  // ---- The Cloud layer: the Vigil, a cult that venerates past Watch-holders ----
  {
    id: 'cloud-shrine-offering',
    band: CLOUD,
    title: 'The Shrine Offering',
    text: 'A small shrine to a Watch-holder whose name has worn off. In front of it is a bowl full of scrap and a hand-lettered card: LEAVE SOMETHING OF YOURS. Two Vigil watchers sit on the stair above, not quite looking at you.',
    choices: [
      { label: 'Leave a card at the shrine', sure: [{ t: 'lose', how: 'pick' }, { t: 'upgrade', how: 'pick' }], needs: [{ t: 'upgradable' }], done: 'The watchers nod once. A priest hands you something in exchange, and it is worth more than what you left.' },
      { label: 'Take the scrap from the bowl', gamble: { odds: [3, 4], win: [{ t: 'salvage', n: 12 }], lose: [{ t: 'salvage', n: 12 }, { t: 'hull', who: 'wing', n: -3 }], winText: 'Twelve in scrap, and the watchers say nothing at all.', loseText: 'You take the scrap. A thrown stone catches a wingmate on the way out. The watchers still say nothing.' } },
      { label: 'Bow and go on', sure: [{ t: 'buff', stat: 'plating', n: 1 }], done: 'The watchers let you pass unbothered, and one of them touches your plating as you go. It feels warm.' },
    ],
  },
  {
    id: 'cloud-lost-pilgrim',
    band: CLOUD,
    title: 'The Lost Pilgrim',
    text: 'An old pilgrim sits on the stair with a lantern, three steps from the top of a flight she cannot climb. She says she has been on the stair since the autumn. She asks whether you are going up.',
    choices: [
      { label: 'Carry her up the stair', sure: [{ t: 'hull', who: 'ace', n: -2 }, { t: 'mod' }], done: 'The stair is long and the air is thin. At the top she presses a part into your hand and says it belonged to someone who also never came back.' },
      { label: 'Ask her for a shortcut', gamble: { odds: [2, 3], win: [{ t: 'buff', stat: 'cycle', n: -1 }], lose: [{ t: 'hull', who: 'wing', n: -2 }], winText: 'She knows a way through the wall. You come out ahead of the guards, rested and quick.', loseText: 'She sends you down a stair that is not there any more. A wingmate takes the fall.' } },
      { label: 'Give her directions and go', sure: [], done: 'She thanks you, and she is already looking at the next person on the stair.' },
    ],
  },
  {
    id: 'cloud-whispering-vent',
    band: CLOUD,
    title: 'The Whispering Vent',
    text: 'A vent in the shrine wall hums a slow chant that has no singer. The Vigil say it is the voice of a Watch-holder, still on duty. The hum rises when you stand near it.',
    choices: [
      { label: 'Put your ear to the vent', gamble: { odds: [1, 2], win: [{ t: 'upgrade', how: 'random' }], lose: [{ t: 'hull', who: 'ace', n: -3 }], winText: 'For one breath you hear exactly what to change. You write it down before it leaves.', loseText: 'The hum becomes a scream. When it stops, your ears ring and you cannot stand straight.' } },
      { label: 'Plug the vent and take the pipe', sure: [{ t: 'salvage', n: 6 }], done: 'The chant stops. The pipe sells well, and the Vigil will not forgive you if they find out.' },
    ],
  },
  {
    id: 'cloud-saints-wardrobe',
    band: CLOUD,
    title: "The Saints' Wardrobe",
    text: 'A long room of racks: robes, helmets, plating, each tagged with the name of a Watch-holder. The Vigil keep them oiled. A caretaker is dozing at the far end.',
    choices: [
      { label: 'Try on a plate', gamble: { odds: [2, 3], win: [{ t: 'mod' }], lose: [{ t: 'hull', who: 'ace', n: -2 }], winText: 'It fits as if it was made for you. The caretaker, waking, shrugs and lets you keep it.', loseText: 'The plate catches on your frame and pins your arm. It takes both wingmates to free you.' } },
      { label: 'Sell a robe in the next camp', sure: [{ t: 'salvage', n: 10 }], done: 'No one will ever know. Ten in coin, and the racks look just as full.' },
      { label: 'Leave it alone', sure: [], done: 'You close the door softly behind you.' },
    ],
  },
  {
    id: 'cloud-white-out',
    band: CLOUD,
    title: 'White-Out',
    text: 'The cloud closes in until you cannot see your own hand. The rope bridge ahead has a warning bell, and it is not ringing. Somewhere below there is a very long drop.',
    choices: [
      { label: 'Wait for it to clear', sure: [{ t: 'hull', who: 'squad', n: 1 }], done: 'An hour of waiting, and nothing happens. Everyone gets a little rest.' },
      { label: 'Feel your way across', gamble: { odds: [3, 4], win: [{ t: 'salvage', n: 6 }], lose: [{ t: 'hull', who: 'ace', n: -3 }], winText: 'Halfway across you find a dropped satchel. Six in coin.', loseText: 'A plank gives way and you hang by one arm until the others haul you up.' } },
    ],
  },

  // ---- The Dead Docks: the Dockborn, the Spire crew's descendants ----
  {
    id: 'docks-ration-ledger',
    band: DOCKS,
    title: 'The Ration Ledger',
    text: 'A Dockborn clerk keeps a ledger of every meal anyone on the docks has eaten. He says that, by his book, you owe eight. He does not look at all unfriendly about it.',
    choices: [
      { label: 'Pay what the book says', sure: [{ t: 'salvage', n: -8 }, { t: 'hull', who: 'squad', n: 2 }], done: 'He stamps the page and sends a hot meal to every mech bay. Nobody argues with a full stomach.' },
      { label: 'Tear a page out of the ledger', gamble: { odds: [1, 2], win: [{ t: 'salvage', n: 12 }], lose: [{ t: 'hull', who: 'ace', n: -3 }], winText: 'The page was a list of debts owed to him. Twelve in coin is cleared out from under his nose.', loseText: 'He was only pretending to look away. A very quick elbow ends the argument.' } },
      { label: 'Say you are just passing', sure: [], done: 'He writes that down, too.' },
    ],
  },
  {
    id: 'docks-drowned-hold',
    band: DOCKS,
    title: 'The Drowned Hold',
    text: 'A flooded cargo hold, three decks down, with the water black and still. At the far side a sealed crate floats against a stanchion, stamped with a captain\'s seal. A pump station is just above, if it still works.',
    choices: [
      { label: 'Dive for the crate', sure: [{ t: 'hull', who: 'ace', n: -3 }, { t: 'card', pool: 'house' }], done: 'The water is cold enough to hurt. Inside the crate, wrapped in oilcloth, is something your house would use.' },
      { label: 'Drain the hold with the pump', gamble: { odds: [3, 4], win: [{ t: 'salvage', n: -6 }, { t: 'card', pool: 'house' }], lose: [{ t: 'salvage', n: -6 }], winText: 'The pump runs on six in fuel. The crate comes to you dry.', loseText: 'The pump runs on six in fuel. The crate was empty, and had been for years.' } },
      { label: 'Leave the hold flooded', sure: [], done: 'Some things should stay below.' },
    ],
  },
  {
    id: 'docks-the-wager',
    band: DOCKS,
    title: 'The Wager',
    text: 'A Dockborn crew plays dice on an upturned crate, in no hurry, and the oldest of them waves you over. He says there is always room for one more, and that the dice are honest. Nobody laughs when he says it.',
    choices: [
      { label: 'Bet 10 Salvage', gamble: { odds: [1, 2], win: [{ t: 'salvage', n: 10 }], lose: [{ t: 'salvage', n: -10 }], winText: 'The dice fall your way. The old man pushes the coins across with two fingers.', loseText: 'The dice do not fall your way. The old man pulls the coins in with two fingers.' } },
      { label: 'Bet a card from your deck', gamble: { odds: [1, 2], win: [{ t: 'card', pool: 'house' }], lose: [{ t: 'lose', how: 'random' }], winText: 'You win. The old man hands over something he claims he never wanted.', loseText: 'You lose a card to a crew who will use it for kindling.' }, needs: [{ t: 'cards', n: 6 }] },
      { label: 'Watch one hand and move on', sure: [], done: 'You learn nothing from it, and nobody bothers you on the way out.' },
    ],
  },
  {
    id: 'docks-old-crew-photo',
    band: DOCKS,
    title: 'The Crew Photograph',
    text: 'In a cold mess hall hangs a photograph of the Spire\'s first crew, forty faces in a row. An elder sits under it, peeling something. He says every Dockborn child has been taught the names, and he asks yours.',
    choices: [
      { label: 'Sit and eat with him', sure: [{ t: 'hull', who: 'ace', n: 3 }], done: 'It is a thin stew and an old story, and it does more good than it should.' },
      { label: 'Ask what he knows about the road ahead', sure: [{ t: 'buff', stat: 'power', n: 1 }], done: 'He draws the route up the next rampart in flour on the table. You will not forget it.' },
      { label: 'Take the brass frame', gamble: { odds: [1, 2], win: [{ t: 'salvage', n: 9 }], lose: [{ t: 'hull', who: 'ace', n: -3 }], winText: 'The elder looks at the wall and does not say anything. Nine in coin at the next stall.', loseText: 'The elder has a very good aim with a ladle. You leave without the frame.' } },
    ],
  },
  {
    id: 'docks-cold-bay',
    band: DOCKS,
    title: 'The Cold Bay',
    text: 'A repair bay with the lamps still on and a mech frame hanging on a rack, one arm off. A card on the bench reads FREE TO ANY WHO CAN USE IT. The Dockborn clearly mean it, which is odd for them.',
    choices: [
      { label: 'Rebuild the wrecks on the rack', sure: [{ t: 'salvage', n: -10 }, { t: 'unwreck' }], needs: [{ t: 'wrecked' }], done: 'Ten in parts and a long night with the torch. Every Wrecked mech stands again.' },
      { label: 'Strip the spare arm off the rack', sure: [{ t: 'mod' }], done: 'It is a good arm. You will have to decide who gets it.' },
      { label: 'Warm up under the lamps', sure: [{ t: 'hull', who: 'squad', n: 1 }], done: 'A quiet hour in the one warm room on the docks.' },
    ],
  },

  // ---- Orbit: the Wardens, the fleet's machines ----
  {
    id: 'orbit-silent-console',
    band: ORBIT,
    title: 'The Silent Console',
    text: 'A Warden console is still lit in a corridor with no air. It shows patrol routes as green lines, one of them very close to where you are standing. The panel flickers when you step near.',
    choices: [
      { label: 'Read the routes', sure: [{ t: 'hull', who: 'ace', n: -2 }, { t: 'buff', stat: 'cycle', n: -1 }], done: 'The console shocks you through the plate for the privilege. You will know where every gun on the next ring points.' },
      { label: 'Pull its power cell', gamble: { odds: [2, 3], win: [{ t: 'salvage', n: 10 }], lose: [{ t: 'hull', who: 'squad', n: -1 }], winText: 'The cell comes out clean. Ten in coin.', loseText: 'The console discharges through every frame in the corridor.' } },
      { label: 'Leave it lit', sure: [], done: 'It would only tell the fleet where you went.' },
    ],
  },
  {
    id: 'orbit-frozen-crew',
    band: ORBIT,
    title: 'The Frozen Crew',
    text: 'A hatch with a dozen crew inside, still in their flight gear, frozen in the postures they died in. Their lockers line the wall behind them. No Warden has bothered to move them.',
    choices: [
      { label: 'Search the lockers', gamble: { odds: [2, 3], win: [{ t: 'salvage', n: 12 }], lose: [{ t: 'hull', who: 'ace', n: -3 }], winText: 'Twelve in coin and a map that you will not need. You close the lockers afterwards.', loseText: 'The cold gets into your plating before you notice. By the time you are out you cannot feel your hands.' } },
      { label: 'Take a flight suit liner', sure: [{ t: 'mod' }], done: 'It was never going to be used again. You take it, and you say a word for the one who wore it.' },
      { label: 'Close the hatch and go', sure: [], done: 'You close it quietly, and nobody inside objects.' },
    ],
  },
  {
    id: 'orbit-solar-flare',
    band: ORBIT,
    title: 'Solar Flare',
    text: 'An alarm sounds, flat and unhurried: radiation front arriving, ninety seconds. The nearest hatch is a long run away. There are spare cells in the squad packs that could be burned for shielding.',
    choices: [
      { label: 'Take cover where you stand', sure: [{ t: 'hull', who: 'squad', n: -1 }], done: 'The plating holds, mostly. Everyone comes out a little scorched.' },
      { label: 'Run for the hatch', gamble: { odds: [2, 3], win: [{ t: 'buff', stat: 'power', n: 1 }], lose: [{ t: 'hull', who: 'ace', n: -4 }], winText: 'You make it with seconds to spare. The flare charges every cell on the way.', loseText: 'You are two steps short. The ace takes the worst of it.' } },
      { label: 'Burn spare cells for shielding', sure: [{ t: 'salvage', n: -6 }, { t: 'buff', stat: 'plating', n: 1 }], done: 'Six in cells, gone in a blue flash. Your plating glows for a while afterwards.' },
    ],
  },
  {
    id: 'orbit-the-offer',
    band: ORBIT,
    title: 'The Offer',
    text: 'A Warden service unit stands in a doorway, switched off but for a single light. In a flat voice it says it will open the parts bay behind it in exchange for one card as a pattern. The voice sounds almost sorry.',
    choices: [
      { label: 'Give it a card of your choice', sure: [{ t: 'lose', how: 'pick' }, { t: 'salvage', n: 12 }, { t: 'upgrade', how: 'pick' }], needs: [{ t: 'upgradable' }], done: 'The bay opens. A tray slides out with coin and a tuned part. The unit goes dark again.' },
      { label: 'Force the bay open', gamble: { odds: [1, 2], win: [{ t: 'mod' }], lose: [{ t: 'hull', who: 'squad', n: -2 }], winText: 'The door buckles, and a part falls out of the dark.', loseText: 'The unit stirs. The light goes red. By the time you are out every mech is bruised.' } },
      { label: 'Step around it', sure: [], done: 'The light follows you for a while, and then goes out.' },
    ],
  },
  {
    id: 'orbit-hull-breach',
    band: ORBIT,
    title: 'The Hull Breach',
    text: 'A corridor ends in a long tear in the hull, with the stars showing through and a seal-door halfway closed. Across the gap there is a locker with a Warden marking, and a dead pilot in a suit.',
    choices: [
      { label: 'Run through the gap', sure: [{ t: 'hull', who: 'ace', n: -3 }, { t: 'salvage', n: 14 }], done: 'The vent takes your breath and a little more. The locker has fourteen in coin.' },
      { label: 'Patch the breach with a card of your choice', sure: [{ t: 'lose', how: 'pick' }, { t: 'hull', who: 'squad', n: 2 }], needs: [{ t: 'hurt' }], done: 'The card is the right size and the right thickness. The air comes back, and everyone breathes easier.' },
      { label: 'Turn back', sure: [], done: 'The gap does not seem to mind.' },
    ],
  },

  // ---- anywhere on the climb ----
  {
    id: 'any-field-medic',
    band: 'any',
    title: 'The Field Medic',
    text: 'A medic with a handcart and a tent works a road that nobody else has bothered with. Her sign says PAY WHAT YOU CAN, and underneath, in smaller letters, that she does not do wrecks.',
    choices: [
      { label: 'Pay 8 Salvage', sure: [{ t: 'salvage', n: -8 }, { t: 'hull', who: 'squad', n: 3 }], needs: [{ t: 'hurt' }], done: 'She works down the line with a bag of clips and a quick hand. Everyone moves easier.' },
      { label: 'Pay with a card of your choice', sure: [{ t: 'lose', how: 'pick' }, { t: 'unwreck' }], needs: [{ t: 'wrecked' }], done: 'She looks at the card and says it is a fair price for a wreck, which she says she does not do. She does it anyway.' },
      { label: 'Shake her hand and go on', sure: [], done: 'She waves you off without looking up.' },
    ],
  },
  {
    id: 'any-abandoned-cache',
    band: 'any',
    title: 'The Abandoned Cache',
    text: 'A sealed crate sits at the side of the road with a faded tag tied to the handle. The tag says nothing that you can read. The seal looks newer than the crate.',
    choices: [
      { label: 'Break the seal', gamble: { odds: [3, 4], win: [{ t: 'card', pool: 'ordnance' }, { t: 'salvage', n: 6 }], lose: [{ t: 'hull', who: 'ace', n: -3 }], winText: 'Inside is a round of something heavy and a pouch of coin.', loseText: 'The seal was a trap, as the new seal suggested. The ace takes the worst of it.' } },
      { label: 'Leave it', sure: [], done: 'Some crates are for other people.' },
    ],
  },
  {
    id: 'any-stray-drone',
    band: 'any',
    title: 'The Stray Drone',
    text: 'A small scrap drone has been following the squad for a kilometre, keeping a polite distance. It stops when you stop. When you turn around, it tilts a little.',
    choices: [
      { label: 'Follow it', gamble: { odds: [2, 3], win: [{ t: 'salvage', n: 10 }], lose: [{ t: 'hull', who: 'wing', n: -2 }], winText: 'It leads you to a stash that someone was clearly saving. Ten in coin.', loseText: 'It leads you into a gully full of rust and one very upset raider. A wingmate takes the hit.' } },
      { label: 'Take its battery', sure: [{ t: 'salvage', n: 5 }], done: 'It does not resist. You do not look back at it.' },
      { label: 'Wave it off', sure: [], done: 'It trails behind you a little farther and then gives up.' },
    ],
  },
  {
    id: 'any-quiet-night',
    band: 'any',
    title: 'A Quiet Night',
    text: 'A ruin with four walls, a roof, and nobody in it. For once there is no one shooting at anyone. The squad looks at you to see what you want to do with it.',
    choices: [
      { label: 'Everyone sleeps', sure: [{ t: 'hull', who: 'squad', n: 2 }], done: 'A real night. Even the ace sleeps through it.' },
      { label: 'Stay up tinkering', sure: [{ t: 'upgrade', how: 'random' }, { t: 'hull', who: 'ace', n: -2 }], needs: [{ t: 'upgradable' }], done: 'You find the loose part and the right wrench. Come morning you are sure you got something right.' },
      { label: 'Trade stories by the stove', sure: [{ t: 'buff', stat: 'power', n: 1 }], done: 'Somebody tells a story about a fight they won. It goes to your head, in a good way.' },
    ],
  },
];

/** Event pictures: one file per id at `src/assets/events/<id>.jpg`; a plain panel shows until it exists. */
export const EVENT_IDS: string[] = EVENTS.map((e) => e.id);
