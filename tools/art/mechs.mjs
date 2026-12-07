import fs from 'fs';
const B='http://127.0.0.1:7880';
const A='Full-body ink and flat colour illustration of one compact squat bipedal war machine, front three-quarter view, standing on cracked concrete. Its body is only two heads tall in total: an oversized helmet-shaped armoured head as large as the entire torso, a short barrel torso directly beneath it, very short thick legs that are shorter than the head, big blocky forearms and fists reaching the knees. Compact, heavy, wide stance, as wide as it is tall. ';
const Z=' Heavy black brush outlines, flat cel colour, weathered matte paint with chips and rust streaks. Plain warm grey paper background, no text, no lettering.';
const EM='Deep red and off-white paint with cooling fins on the back. ', RU='Mismatched salvage plates in mustard yellow and bare steel. ', CH='Pale teal and bone white paint with a high armoured collar and organ-pipe exhaust stacks. ', TI='Sand-coloured and rust-brown paint with a crude white stripe, loose cables. ', VI='Bone white enamel with tarnished gold trim, hung with cloth strips and small bells, a tall narrow faceplate. ', DO='Navy blue and sea-green paint with yellow hazard chevrons, rope coils and dock crane hooks. ', WA='Smooth pale grey-blue ceramic armour, no cockpit, a single cold blue sensor band across the head, clean factory finish with fine dust. ';
const M={
 'homesick':EM+'A heavy gunner: a wide multi-barrel rocket rack on both shoulders, a faded painted house emblem of a small cottage shape on the chest plate.',
 'flint':EM+'A light skirmisher with a short carbine and a spark igniter on the left wrist, a single antenna.',
 'ashguard':EM+'A guard machine with spiked knuckle guards and a scorched tower shield, ash-grey shoulder plates.',
 'sparrow':EM+'A marksman with a very long rifle held across the body, a telescopic eye lens on the right side of the head, small back wings.',
 'second-wind':RU+'An old patched veteran machine in faded brown and dull green, a sail-cloth cape over one shoulder, a big wrench in the right fist, a round porthole visor.',
 'tinker':RU+'A small repair machine with a welding torch arm, a toolbox strapped to the back and a magnet crane arm.',
 'anvil':RU+'A blacksmith machine in dark iron grey with a huge flat-topped head shaped like an anvil and a heavy hammer.',
 'rivet':RU+'A slim machine with a long rivet gun built into the right arm and a targeting monocle lens.',
 'duet':'Magenta-violet and bone white paint. This machine has TWO heads: two identical round helmet heads mounted side by side on top of one extra-wide shared torso, like twins joined at the shoulders, each head with its own dark visor. Four arms.',
 'descant':CH+'A slender machine with a bright mint-green tuning fork antenna on the head and a small speaker horn on the chest.',
 'bell':CH+'A machine in warm brass yellow whose head is shaped like a large bell, carrying a repair spray tank on the back.',
 'hive':CH+'A blue-violet carrier with a honeycomb rack of launch tubes on the back and one small round drone hovering above it.',
 'drone':'One small round flying drone the size of a helmet, pale teal shell, one lens, four small rotors, floating in the centre of the picture with a small soft shadow below it. Not a walking machine. Even plain background with no horizon line.',
 'bulwark':'Slate blue slab armour, extremely wide, with a double-thick riveted front plate like a bank vault door and tiny eye slits.',
 'longfuse':'Burnt orange and soot-black paint, a long mortar tube on the right shoulder with a dangling fuse cord and a crate of shells on the back.',
 'scythe':'Plum purple and steel paint, a huge curved harvesting blade mounted along the right arm, a hooded head plate.',
 'thorn':'Moss green paint covered with short welded steel spikes on shoulders, forearms and head, like a hedgehog.',
 'magpie':'Teal-green and black paint with a white chest patch, a very light fast scout build with thin armour, small back thrusters, a short twin-barrel carbine and a bundle of shiny salvaged trinkets hanging from one shoulder.',
 'kiln':'Burnt orange and soot-black paint, a round brick-lined oven door set in the chest glowing orange inside, a short smokestack on the back, thick heat-shield forearms, a flame projector nozzle on the right arm.',
 'scrap-drone':TI+'A crude walking scrap automaton with no pilot, built from a rusted oil drum with one flickering lamp for an eye and pincer hands.',
 'tithe-gunner':TI+'A sharpshooter with a long scavenged rifle, a ragged sun cloak and a scope taped to the head.',
 'tithe-bruiser':TI+'A brawler with oversized spiked iron fists, chains wrapped around the forearms and a dented jaw plate.',
 'vigil-acolyte':VI+'A small attendant machine holding a brass repair censer on a chain in one fist, head tilted down. Only the one machine is in the picture, nothing else beside it.',
 'vigil-zealot':VI+'A frenzied fighter with red painted hand prints across the chest and a pair of short maces.',
 'vigil-thurifer':VI+'A machine swinging a large smoking incense burner on a long chain, with a violet stole cloth.',
 'vigil-bearer':VI+'A heavy carrier with a large closed brass-bound chest strapped to its back and thick gold front plates. Only the one machine is in the picture, no people.',
 'vigil-reliquary':VI+'A towering shrine machine: an ornate golden cabinet torso with closed doors, a ring of candles behind the head, and a smooth blank white metal mask with two narrow dark slits instead of a face. A machine, not a person. Larger and more imposing than a normal machine.',
 'dock-harpooner':DO+'A machine with a long harpoon launcher on the right arm and a cable reel on the hip.',
 'dock-shield':DO+'A machine carrying a section of ship hull as a huge curved shield, barnacle-like rust on it.',
 'dock-gunner':DO+'A machine with a twin-barrel deck gun mounted on the left shoulder and ammunition belts across the chest, violet cap paint on the head.',
 'captain-arden':'Royal blue coat-like armour with gold epaulette plates, a tall captain hat-shaped head crest, a straight sabre in the right hand, a glowing blue cable trailing from the back.',
 'captain-voss':'Orange-red coat-like armour with gold epaulette plates, a tall captain hat-shaped head crest, a wide boarding axe held in both hands, a glowing blue cable trailing from the back.',
 'warden-aegis':WA+'A defender with two thick forearm shields held together in front.',
 'warden-hive':WA+'A carrier with hexagonal launch cells on its shoulders and a small round drone hovering above.',
 'warden-mortar':WA+'An artillery unit with a short wide mortar barrel set into the top of the back, sandy tan panels.',
 'warden-scope':WA+'A slim sniper unit whose whole head is one large telescope lens, with a long thin rifle arm, pale violet panels.',
 'warden-furnace':'Blackened iron armour with glowing orange cracks, a furnace door in the chest with fire visible inside, chimney stacks on the shoulders venting smoke, no cockpit, one burning orange eye, larger and more imposing than a normal machine.',
 'watch-zero':'Ancient white armour gone ivory with age, gold inlay lines, a tall crown-like sensor crest, a long halberd, a tattered grey cloak, a single calm amber eye, larger and more imposing than a normal machine, stars-and-dusk rim light.',
 'cradle-sentinel':'Ivory white and gold armour, a simple smooth dome head with one amber eye, a short spear and round shield, a ceremonial guard.',
};
await fetch(B+'/api/settings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({freeAfter:false})});
for(const [n,p] of Object.entries(M)){
  if(fs.existsSync(`mechs/${n}.png`))continue;
  const prompt=n==='drone'?'Ink and flat colour illustration. '+p+Z:A+p+Z;
  try{
  const r=await (await fetch(B+'/api/jobs',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({model:'klein',prompt,aspect:'1:1',megapixels:1,batch:1,seed:(globalThis.SEED||4107)})})).json();
  let j;for(let i=0;i<150;i++){await new Promise(r=>setTimeout(r,2000));j=await (await fetch(B+'/api/jobs/'+r.id)).json();if(['done','error','failed'].includes(j.status))break;}
  console.log(n,j.status);
  if(j.images)fs.writeFileSync(`mechs/${n}.png`,Buffer.from(await (await fetch(`${B}/files/${r.id}/${j.images[0]}`)).arrayBuffer()));
  }catch(e){console.log(n,'ERR',e.message)}
}
await fetch(B+'/api/settings',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({freeAfter:true})});
console.log('ALLDONE');
