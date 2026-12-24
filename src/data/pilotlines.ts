import { Rng } from '../core/rng';

/**
 * Short, dry text lines for every pilot: no voice, one sentence each. `pilotLine` picks one for a moment. The map uses
 * them in events and rescues; the fight screen can call the same helper at fight start, on a skill, on a kill, when the
 * mech is hurt and when it is wrecked.
 */
export type Moment = 'start' | 'skill' | 'kill' | 'hurt' | 'wrecked';

export const MOMENTS: Moment[] = ['start', 'skill', 'kill', 'hurt', 'wrecked'];

type Lines = Record<Moment, string[]>;

export const PILOT_LINES: Record<string, Lines> = {
  // ---- aces ----
  mako: {
    start: ['Okay. Okay. I have fixed worse than this.', 'If it rattles, it still works.', 'Nobody tell the cart I climbed this high.', 'I have a wrench and a bad idea.', 'Sleeping in a crashed hull was good practice for this.'],
    skill: ['Bit of wire, bit of luck.', 'Hold still, I am only borrowing a bolt.', 'That was supposed to be spare.', 'Patched. Do not ask me how.', 'Free parts are the best parts.'],
    kill: ['Scrap. Good scrap.', 'That one is going on my bench.', 'Did I do that? Huh.', 'Sorry. I am keeping the arm.', 'Plenty of parts there.'],
    hurt: ['I have more dents than paint now.', 'That is the loud kind of hurt.', 'Everything still turns. Mostly.', 'I have had worse. Not by much.', 'Hold together. Please.'],
    wrecked: ['Well. That is going to need a lot of wire.', 'I will fix it again. I will fix it again.', 'Leave the wreck for me.'],
  },
  bram: {
    start: ['Seen worse hills than this one.', 'Same as every time. Do not let them near the pilot.', 'My knees say rain, and my knees are never wrong.', 'Quiet start. Do not trust it.', 'I turned back once. I will not do it twice.'],
    skill: ['Feet planted.', 'You learn to dig in, or you learn to sing.', 'Let them come to me.', 'Old trick. Still works.', 'Slow is how you finish.'],
    kill: ['One less to worry about.', 'Down. Next.', 'That is how you do it, kid.', 'No speeches. Just the work.', 'Counted.'],
    hurt: ['I have been shot at by better.', 'A scratch, which is a lie.', 'Walk it off, old man.', 'That one will feel it in the morning.', 'Still standing. That is enough.'],
    wrecked: ['That is the second time I have gone down on a hill.', 'I will be back. The mech will not.', 'Somebody write down where I fell.'],
  },
  ione: {
    start: ['A little quiet, and then the sound.', 'Tune your drones. We begin.', 'The stair is a long hymn. This is the first verse.', 'Nobody sings alone up here.', 'Keep the time, and the rest is easy.'],
    skill: ['All together now.', 'Crescendo.', 'Let them hear it.', 'On my hand. Now.', 'Every voice, every drone.'],
    kill: ['A clean note.', 'Silenced.', 'That one will not be harmonising.', 'Rest, now.', 'One voice less in their choir.'],
    hurt: ['I have lost the second verse.', 'A flat note. A very flat note.', 'Do not let the drones see me flinch.', 'Keep singing. It helps.', 'The mech is humming and it should not be.'],
    wrecked: ['The conductor leaves the stage.', 'The song goes on without me.', 'Somebody finish the verse.'],
  },
  twins: {
    start: ['Pip says left. Pop says right. We go left.', 'Pop says we are early. Pip says Pop is slow.', 'We have a plan. It is different for each of us.', 'Two seats, one steering wheel, a lot of opinions.', 'Pop, stop humming. Pip, stop fidgeting.'],
    skill: ['Switch. No, my seat. No, mine.', 'Pop took the controls again.', 'Pip says it was her idea. It was not.', 'Move over. I said move over.', 'We agree, once, to hold on.'],
    kill: ['Pop says it was his shot. Pip says it was hers.', 'Two for one, as promised.', 'We got it. I will argue about who later.', 'That counts for both of us.', 'Down, and no arguments. Yet.'],
    hurt: ['Pip is bleeding, and Pop is complaining about it.', 'Please do not make us pick a side.', 'That hurt twice. Once for each of us.', 'Pop says we should stop. Pip says no.', 'It is getting loud in here.'],
    wrecked: ['Nobody tell Mother we scratched it.', 'Pop says it was Pip. Pip says it was Pop.', 'We both said duck. Neither of us did.'],
  },
  kestrel: {
    start: ['Eleven wins. Let us make it twelve.', 'Better opponents have tried.', 'One at a time. I have all day.', 'Keep your guard up. I intend to keep mine.', 'Look sharp. I am about to.'],
    skill: ['Right there.', 'No second chances. Not for you.', 'I called it. It happened.', 'Straight in.', 'You will not see which way I go.'],
    kill: ['Next.', 'Clean.', 'Do better.', 'You made it easy, which I did not enjoy.', 'One more for the wall.'],
    hurt: ['That one landed.', 'I have been hit before. Never this often.', 'Do not look at the gauge.', 'The crowd would have gasped.', 'It changes nothing. It changes everything.'],
    wrecked: ['That is not a loss. That is a rest.', 'The arena never taught me how to fall.', 'Do not clap. It is not over.'],
  },
  falk: {
    start: ['It is warmer at home than this.', 'I would like to see the harbour again.', 'A long way from the water.', 'The docks smelled of rope and rain. Not of this.', 'Hurry up and get it over with. I want to go home.'],
    skill: ['Venting. Stand clear.', 'Letting it out. That is all.', 'Hot. Hot. Hot.', 'Everything I have, forward.', 'Do not make me do that twice.'],
    kill: ['Sorry. It had to be done.', 'That is one of mine. Not that one, I mean.', 'They sent worse home.', 'I will not remember that tomorrow.', 'Quick. That is what I owe them.'],
    hurt: ['I miss my mother\'s kitchen.', 'This is not what I was told the Spire would be.', 'It stings. Everything stings.', 'I came down to get away from this.', 'Heat is climbing and so is my temper.'],
    wrecked: ['I would give a lot for the tide right now.', 'Tell the docks I tried.', 'Not here. I am not ending here.'],
  },
  // ---- wingmates ----
  tomo: {
    start: ['Burn bright, burn short, I always say.', 'Is it hot in here, or just me?', 'Light it up.'],
    skill: ['Flare up!', 'Everything in the red. Good.', 'Hotter. Hotter!'],
    kill: ['Smoke. Lovely smoke.', 'That is the stuff.', 'Nothing left to say about that one.'],
    hurt: ['That is going to leave a scar.', 'Getting too warm in here.', 'That was rude.'],
    wrecked: ['That was a very hot way to go.', 'I will cool off later.'],
  },
  sable: {
    start: ['I do not blink first.', 'Look at me. No, at me.', 'Whenever you are ready. I am.'],
    skill: ['Hold it right there.', 'You will wait.', 'Look away and see what happens.'],
    kill: ['Done.', 'That was the end of that.', 'Not one word from you.'],
    hurt: ['I have been stared down by worse.', 'Do not look at the dent.', 'That is the last one you get.'],
    wrecked: ['Someone else can do the staring now.', 'Do not call it a loss.'],
  },
  juno: {
    start: ['Range is good. Wind is bad.', 'Breathe in. Breathe out. There.', 'Give me one clear line.'],
    skill: ['Marked.', 'Right where I said.', 'There is the soft spot.'],
    kill: ['One shot. One.', 'As planned.', 'Exactly what I said it would do.'],
    hurt: ['They came closer than they should.', 'My aim is off. That is a first.', 'Hold still. Hold still.'],
    wrecked: ['I will take that shot back, if I may.', 'Someone else will find a better angle.'],
  },
  nell: {
    start: ['Tell me who is hurt before it is worse.', 'I have a kit and a bad feeling.', 'Everyone keep their hands where I can see them.'],
    skill: ['Hold still, this stings.', 'There. Do not touch it.', 'That will hold for an hour. Maybe two.'],
    kill: ['I do not enjoy that part.', 'It was them or us.', 'Please do not make me do that again.'],
    hurt: ['I treat other people. I am a terrible patient.', 'Somebody hand me a bandage. Any bandage.', 'It is fine. It is fine. It is not fine.'],
    wrecked: ['I will patch you all. Later. I promise.', 'Somebody tell the others not to wait for me.'],
  },
  gus: {
    start: ['Big hammer. Big problem. Fine.', 'I work with what I have, and I have this.', 'Move aside.'],
    skill: ['Hammer down.', 'That is a heavy one.', 'Stand still.'],
    kill: ['That settles it.', 'Flat.', 'Did you hear that? No, you did not need to.'],
    hurt: ['That will leave a mark. A big one.', 'I have broken things bigger than this.', 'Still got my hands.'],
    wrecked: ['That is the loudest I have ever been.', 'Do not tell them it was a small one.'],
  },
  tam: {
    start: ['Do you have a minute? You are about to.', 'I will keep you busy.', 'Nothing personal. Just nothing helpful.'],
    skill: ['Pinned.', 'Hold on. No, do not.', 'Stay.'],
    kill: ['That was easy. It should not have been.', 'I lost count of how many that was.', 'Sorry. Not sorry.'],
    hurt: ['I did not have time for that.', 'Somebody took a swing. Rude.', 'I need a second. I do not get one.'],
    wrecked: ['That was not in the plan.', 'Somebody make a note that I tried.'],
  },
  ravi: {
    start: ['Everything is tuned. Almost.', 'I have a list, and you will not like item three.', 'Cycles are only numbers. Numbers lie.'],
    skill: ['Tuned.', 'A little faster, if you please.', 'There. That is all it needed.'],
    kill: ['Predictable.', 'Their timing was off by a whole beat.', 'A good end for a bad schedule.'],
    hurt: ['That was not in the specifications.', 'I need a moment to recalibrate.', 'A little off-key there.'],
    wrecked: ['I wrote the manual, and this is not in it.', 'Somebody retune me.'],
  },
  osha: {
    start: ['A bell for the living, and one for the rest.', 'Take a breath. We are all here.', 'Slowly now. Slowly.'],
    skill: ['Toll.', 'One for every one of you.', 'Stand and be mended.'],
    kill: ['Rest well, whoever you were.', 'A bell for that one, too.', 'It is quiet now.'],
    hurt: ['The bell is cracked, but it rings.', 'A little tired. A little loud.', 'I carry worse in my coat.'],
    wrecked: ['The bell has stopped. Someone ring it for me.', 'It was a good tune while it lasted.'],
  },
  lio: {
    start: ['Drones out. Do not touch the shiny one.', 'They like it when I whistle.', 'The little ones are nervous. So am I.'],
    skill: ['Out you go!', 'There. Another one.', 'Find something to bite.'],
    kill: ['Good drone. Good drone.', 'They are getting better at that.', 'The little ones did that, honest.'],
    hurt: ['Hold on, little ones.', 'That one went through the canopy.', 'I will be all right. They worry too much.'],
    wrecked: ['Somebody feed the drones.', 'Tell them I will whistle again soon.'],
  },
  odile: {
    start: ['Stand behind me. I mean it.', 'Plate up. We are not leaving anyone out.', 'It is only a wall. I am good at walls.'],
    skill: ['Shield wall.', 'I have you.', 'Behind the plate. Now.'],
    kill: ['Not today.', 'Nobody gets past me.', 'There. Safe enough.'],
    hurt: ['I have taken plenty for you already.', 'The plate is thin, but it holds.', 'Not yet. Not yet.'],
    wrecked: ['The wall was supposed to stay up.', 'Somebody stand where I stood.'],
  },
  ren: {
    start: ['Is it too late to go first?', 'In and out. Easy.', 'Nobody told me to be careful.'],
    skill: ['Diving!', 'Coming through!', 'No time to think. Go.'],
    kill: ['Got it!', 'Did you see that? Tell me you saw that.', 'Lucky. And fast.'],
    hurt: ['That was a little too close.', 'I really should have looked first.', 'Ow. Fine. Ow.'],
    wrecked: ['I went in too hard. Again.', 'That is why they told me to wait.'],
  },
  abel: {
    start: ['Reload. Check. Reload again.', 'I count the seconds. You count the shots.', 'Everything in its place.'],
    skill: ['Reloaded.', 'Quick as I can be, which is quick.', 'That was one second faster than yesterday.'],
    kill: ['Counted and cleared.', 'That was a tidy one.', 'One down. Rounds accounted for.'],
    hurt: ['That was not in my count.', 'The chamber is jammed. Hold on.', 'I do not like the noise it is making.'],
    wrecked: ['The count stops here.', 'Somebody finish the checklist.'],
  },
  wren: {
    start: ['Brooms ready. Dust is coming.', 'There is a lot of floor to clear.', 'In neat rows, please.'],
    skill: ['Sweep.', 'Both lanes, just like that.', 'Clean sweep.'],
    kill: ['Tidy.', 'A little lighter on the floor.', 'That is two with one stroke.'],
    hurt: ['That was messy.', 'A scratch. I will sweep it up.', 'It is hard to be tidy with all this smoke.'],
    wrecked: ['The floor is not clean. Somebody finish for me.', 'I left a mess.'],
  },
  dara: {
    start: ['Slow breath. Cool head.', 'Everything runs hot up here. Not me.', 'Keep your temperature, keep your temper.'],
    skill: ['Quench.', 'Cooling. Stay still.', 'There, that should help.'],
    kill: ['That was calm work.', 'Over. Breathe.', 'Nothing to be proud of. Nothing to be sorry for.'],
    hurt: ['I have a very long way to cool down.', 'Steady. Steady.', 'That was warm. Too warm.'],
    wrecked: ['Cooling off. Permanently.', 'Pass me the bucket.'],
  },
  ib: {
    start: ['Oh, good. More of this.', 'I brought a bad mood and a worse idea.', 'Somebody has to start the fight. Might as well be me.'],
    skill: ['Rile them up a bit.', 'Corrode. Enjoy.', 'There is a lovely little burn.'],
    kill: ['Not a great loss.', 'Everyone cheer. Quietly.', 'That is what you get.'],
    hurt: ['I have had worse. Not much, but worse.', 'I feel it. I will complain about it later.', 'Fine. Fine. A little hurt.'],
    wrecked: ['That went about how I expected.', 'Everyone tell the others I said so.'],
  },
};

/** One line for a pilot at a moment, or an empty string for a pilot with no lines. `rng` picks which. */
export function pilotLine(pilotId: string, moment: Moment, rng: Rng = Math.random): string {
  const list = PILOT_LINES[pilotId]?.[moment];
  if (!list || list.length === 0) return '';
  return list[Math.floor(rng() * list.length) % list.length];
}

/** The pilot id for the name printed on a mech: "Old Bram" is `bram`. */
export const pilotId = (name: string): string => {
  const key = name.toLowerCase();
  const alias: Record<string, string> = { 'old bram': 'bram', 'pip and pop': 'twins' };
  return alias[key] ?? key.replace(/[^a-z]/g, '');
};
