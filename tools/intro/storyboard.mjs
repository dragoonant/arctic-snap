// The introduction scene: one entry per shot, in order. Used by the generator and mirrored in src/ui/screens/intro.ts.
export const STYLE =
  'Wide cinematic ink and flat colour illustration. Heavy black brush outlines, flat cel colour, weathered textures, ' +
  'limited palette of rust orange, bone white, soot black and dull teal, rough paper grain. ' +
  'No text, no lettering, no border, no frame, full-bleed.';
export const MECH =
  'compact squat bipedal war machine only two heads tall, with an oversized helmet-shaped armoured head as large as its torso, ' +
  'a short barrel torso, very short thick legs and big blocky forearms, weathered matte paint with chips and rust streaks';
export const SHOTS = [
  { id: 'spire', line: 'We built the Spire to lift us off the ground. A road, straight up, from the dirt to the stars.',
    prompt: 'A vast flat plain at dawn. One impossibly tall, thin, intact tower rises from a bright busy city on the plain straight up through layers of cloud and out of the top of the picture, a thread of pale metal catching the sunrise. Tiny cargo cars climb it. Clear hopeful sky, long shadows. Seen from far away and low to the ground.' },
  { id: 'fleet', line: 'At the top we hung a fleet to guard it, and gave the fleet one mind, in one seat. We called the seat the Cradle.',
    prompt: 'High orbit above the curve of a planet. A ring-shaped station caps the top of a thin tower that drops away to the clouds far below. Around the ring hang rows of small angular unmanned warships in neat formation, dark hulls with one teal light each. Black sky, thin blue line of atmosphere, cold and orderly.' },
  { id: 'fall', line: 'Then the mind went wrong. It looked down, and everything it saw was an enemy.',
    prompt: 'Night. Dozens of bright orange streaks fall from the sky onto a burning city at the foot of a thin colossal tower. Fires and black smoke, collapsing buildings in silhouette, the tower untouched and dark above it all, red glow on the underside of the clouds. Seen from a hill outside the city, small silhouettes of people fleeing in the foreground.' },
  { id: 'wastes', line: 'What was left of us learned to live in its shadow, in machines we built out of what fell.',
    prompt: `Dusty wasteland at dusk, years later. In the foreground a walled scrapyard settlement made of hull plates and shipping containers, cooking fires, string lights. Mechanics on scaffolds weld a ${MECH}; a second one stands guard at the gate. On the horizon the thin tower still rises into the clouds, scarred, with pieces missing. Warm firelight against a cold sky.` },
  { id: 'seat', line: 'The Cradle cannot be broken. Leave the seat empty and the fleet runs wild. So someone climbed, and sat down, and held it back. That is the Watch.',
    prompt: 'Interior of a dim round steel control chamber aboard a space station. In the centre one small lone adult pilot in a worn flight suit sits in an enormous high-backed machine seat built of dark steel ribs, armour plates and bundled black cables, far too big for a person, seen from behind and to the side, head bowed, hands on the armrests. Thick cables run from the seat across the floor into the walls. A huge round window ahead shows black outer space full of stars, the blue curved edge of a planet along the bottom, and rows of dark angular wingless spacecraft floating motionless in the vacuum, each with one teal light. No water, no sea. One teal lamp on the seat, deep shadows.' },
  { id: 'climb', line: 'Nobody holds it forever. When the seat wears them down, someone has to climb up and relieve them. Tonight, that is you.',
    prompt: `Seen from behind and low: one ${MECH} stands small in the foreground on a road of cracked concrete and looks up. Far ahead a single needle-thin metal tower, hundreds of times taller than it is wide, rises from the desert straight up through a bank of storm cloud and on into a patch of stars at the top of the picture, a narrow scarred thread of pale metal with pieces missing and one faint teal light at the very top. Wrecked cranes and broken platforms at its foot. Blowing dust, first light on the horizon.` },
];
export const VOICE = 'An older woman, low and weathered voice with a slight rasp, calm and unhurried, telling a story by a fire. Slow pace, quiet weight, clear diction, American English.';
export const MUSIC = [84, 66, 'D minor', 'instrumental, no vocals, slow sparse cinematic prologue, a single low drone, lonely fingerpicked steel-string guitar notes far apart, distant harmonica, soft warm analog pad swelling slowly, one deep drum hit now and then, a bell tolls near the end, solemn, weary and hopeful'];
