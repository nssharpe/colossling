// What Posset and Urk have to say. p is Posset, the moon-snail with a lamp in its shell: kind, fussy, hopeful.
// u is Urk, the sea urchin with one large eye: grumbly, nosy, and usually right about what will go wrong.
// They argue about what will happen, never about who is good. {n} is the creature, {v} a village.
export const TALK = {
  hello: ['p:Oh! You can see us. I’m Posset. I live on your bracelet.', 'u:Urk. Same bracelet. Worse view.', 'p:You’re a god now. It happens. Have a look around first: drag the ground, turn, and zoom.'],
  helloAgain: ['p:Hello! I’m Posset. We’ve been on your bracelet this whole time, working up the courage.', 'u:Urk. I wasn’t scared. I was asleep.', 'p:Click me when you want an idea, and I’ll tell you the gentle way.', 'u:Click me for the quick way. If we talk too much, grab one of us and fling. I don’t bruise.'],
  egg: ['p:There’s an egg by the Spire, and it’s cold. Rub it slowly, the way you’d stroke a cat you’ve just met.', 'u:Whatever comes out will copy you. All day. No pressure.'],
  feed: ['p:It’s hungry! Press and hold on the storehouse, carry the food over, and let go by its feet.', 'u:Miss dinner and it’ll find its own. The villagers are about the right size.'],
  wood: ['p:Cocklebay needs wood. Hold on to a tree and it comes right up. Set it down by the storehouse.', 'u:Set it down. If you flick it, that’s a throw, and that’s somebody’s roof.'],
  cast: ['p:Now the good part. Press Space, hold the button, draw a circle, then click where the food should fall.', 'u:It doesn’t have to be a nice circle. I’ve seen potatoes work.'],
  teach: ['p:When {n} does something, tell it what you think. A slow stroke says yes.', 'u:And a quick swat says no. Say nothing, and it makes up its own rules.'],
  call: ['p:Your power only reaches so far, but it goes wherever {n} goes. Point somewhere and press C.', 'u:So if you want to bother people who live a long way off, bring the animal.'],
  lessonsDone: ['p:That’s all the lessons! Reedmere and Highcairn have never heard of you. Isn’t that exciting?', 'u:Amaze them or frighten them. Both work. They just tell the story differently afterward.', 'p:Click either of us whenever you’re stuck.'],
  skipped: ['u:No lessons. Finally, somebody with places to be.', 'p:Click me if you get stuck. I’ll have been ready the whole time.'],

  // Said once a lesson has gone on for a while.
  stuck_look: ['p:Hold the left button on bare ground and drag. Q and E turn you around, and the wheel zooms.'],
  stuck_egg: ['p:Press Show me to find the egg. Then hold the button down on it and move back and forth.'],
  stuck_feed: ['p:Put the ring on the storehouse, press, and don’t let go until you’re over {n}.', 'u:The ring shows what you’re about to grab. I noticed that ages ago.'],
  stuck_wood: ['p:Point at a tree until the ring sits under it, then press and hold. The gold ring shows where it’ll land.'],
  stuck_cast: ['p:Press 1 if you’d rather not draw. That picks Bounty right away. Then click the ground.'],
  stuck_teach: ['p:Watch for the Good and Bad buttons in {n}’s panel. They show up right after it does something.'],
  stuck_call: ['p:Point at the ground, away from {n}, and tap the C key.'],

  // The first time something happens.
  thrown: ['u:Ha! Look at the distance on that one.', 'p:That was a person, with a name. Point at them and you can read it.', 'u:If they land badly, people get scared. Scared people believe in you too. They just stop waving.'],
  eaten: ['p:{n} ate somebody. I’m going inside my shell for a minute.', 'u:Give it a swat right now, or it’ll start thinking about seconds.'],
  praise: ['p:It liked that! It’ll want to do it again.', 'u:Careful. It believes you.'],
  scold: ['p:It felt that. Next time, it’ll think twice.', 'u:Watch it now. It’ll check your face before it does anything.'],
  hatched: ['p:Oh, look at its FEET.', 'u:It’s small. Things that start small around here don’t stay that way.'],
  believer: ['p:{v} believes in you! More believers means more Wonder, and more Wonder means more miracles.', 'u:It also means more people asking for things.'],
  lost: ['u:{v} has stopped believing in you. That’s what happens when nobody turns up.', 'p:They’ll come back. Do something they haven’t seen before.'],
  sleep: ['p:Shh. It’s dreaming about what you’ve taught it. You can read its dreams in its panel.', 'u:Some of them are about you. Those are the loud ones.'],
  night: ['p:It’s getting dark. I’ll put my lamp on.', 'u:Every night. Right in my eye. I only have the one.'],
  kindly: ['p:Look at {n}! You can see how it’s been raised, right there on the outside.', 'u:Nobody runs away from it anymore. I’m not saying that’s bad. I’m saying it used to be able to get a seat.'],
  wicked: ['u:New spikes on {n}. I have views on spikes, and those are good spikes.', 'p:People cross the road when it comes by now. There’s only one road.'],
  yougold: ['p:Your hand has started to glow. Children wave at it.', 'u:I can’t sleep down here. It’s like living on a lamp. I ALREADY live next to a lamp.'],
  youdark: ['u:You’ve got claws coming in. Mind the bracelet.', 'p:People go indoors when your shadow comes over. They don’t even finish their sandwiches.'],
  oddpair: ['u:Funny. You’re being lovely, and {n} isn’t.', 'p:It doesn’t get credit for your good deeds. Praise it for its own, and it’ll come around.'],
  oddpair2: ['p:Everyone hides from you and runs to {n}. It makes up its own mind, you know.', 'u:Upstaged by your own pet. I’d be furious.'],
  copied: ['p:{n} learned a miracle just by watching you!', 'u:Now there are two of you. Has anybody thought about that?'],
  knack: ['p:{n} is ready to get good at something. There’s a button in its panel.', 'u:Pick what you’ll use. Nobody ever says “thank goodness it’s a bit better at naps.”'],
  finery: ['u:You found something for it to wear. We’ve raised a giant, and the giant has an outfit.', 'p:It’s in the Wardrobe, under Mind. Please, please try it on.'],
  shell: ['p:Did you hear that? There’s a line of a song in every shell.', 'u:Somebody went to a lot of trouble to lose that song. Just saying.'],
  build: ['p:They’re building! Villages put things up faster if you leave wood at the storehouse.', 'u:And you can choose what they build. Click the village’s name at the top.'],
  trial: ['u:A challenge. At last, something with a clock on it.', 'p:It’s only for fun. Nobody in the village minds if you lose. I asked.'],
  medal: ['p:A medal! I’m going to polish it.', 'u:There are shinier ones.'],
  marked: ['p:You painted {n}! It keeps looking at itself in puddles.', 'u:It looks ridiculous. Do more.'],
  skiphint: ['p:Flat water, and you’re holding a rock! Throw it low and fast, right out over the sea.', 'u:It’s the only sport I respect.'],
  dooropen: ['p:It opened! Nobody alive has seen that. Except us. And you.', 'u:All that, for paint. Good paint, though.'],
  carved: ['p:They carved {n} in stone! It’ll look like that forever, whatever happens next.', 'u:So that’s what they’ll remember. I hope it was a good day.'],
  toppled: ['u:Down it comes. If they start believing again, they’ll carve a new one. It’ll look like {n} looks NOW, so think about that.'],
  skips: ['p:You can skip stones! Low and fast, right out over the sea.', 'u:Finally. A rock with ambition.'],
  ball: ['p:Somebody left a ball out! Throw it, and see if {n} brings it back.', 'u:The ball, or the animal?'],

  // Tussles, whelks, other hands, and home.
  straw: ['p:That’s Strawbert. It’s only practice, and Strawbert loves it. Watch what it does before you press anything.', 'u:Charging, sidestep. Swinging, brace. Showing off, shove. That’s the whole sport.'],
  tussle: ['u:Right. Watch the other one, then make the call. Keys 1 to 4, or click.', 'p:{n} will try things on its own, but it does much better with your help.'],
  tricked: ['u:It started one thing and did another! Wait a blink before you call.', 'p:That isn’t cheating. I checked.'],
  wonbout: ['p:{n} won! Now watch how it treats the loser, and tell it what you think.', 'u:It’ll either help the other one up or crow about it. I know which I’d pick.'],
  lostbout: ['p:Nobody’s hurt. {n} just needs a sit-down.', 'u:Losing’s free. Go again.'],
  dare: ['u:That one wants a tussle. Click it, and say yes. Please say yes.'],
  rival_groat: ['u:Oh, wonderful. Another hand. This one’s made of buttons.', 'p:Groat’s paying people to believe in it. I don’t think anybody’s ever given it a present.', 'u:Or have {n} sit on Dumpling. Twice.'],
  rival_thistle: ['p:Madam Thistledrift! She does seven encores. Most people leave after none.', 'u:Nobody’s ever clapped. You can see it in the wrist.', 'p:If {n} danced for her, or you made something pretty close by, I think she’d cry.'],
  rival_nobody: ['p:There’s a mitten up there. It’s empty. It’s waving.', 'u:Don’t wave back. Posset. Stop waving.', 'p:It only wants company. Keep your hand beside it for a while, and don’t be in a hurry.'],
  rivalfriend: ['p:Oh, it’s a friend! They’ve only come to visit.', 'u:Visitors. I’ll hide the good rocks.'],
  act_groat: ['u:Buttons. They’re changing gods for BUTTONS.', 'p:They are very nice buttons.'],
  act_thistle: ['p:I clapped a little. Was that wrong?', 'u:You have one foot. What did you clap with?'],
  act_nobody: ['p:It tucked everybody in. Even the mayor.', 'u:Somebody’s tucked ME in. I don’t know when. I’m annoyed at how well I slept.'],
  madefriend: ['p:You made a friend! I knew it. Well, I hoped it, very loudly.', 'u:So now there’s more than one of you being nice. I’m outnumbered.'],
  sawoff: ['u:And don’t come back! Unless you’d like to lose again. Tuesdays are good.', 'p:They’ve left some of their things. Should we post them?'],
  whelk: ['p:A whelk has washed up! Somebody corked a miracle inside. Pick it up and throw it, and out it comes.', 'u:Or set it down by the Spire and keep it for an emergency. You only get one go.'],
  kept: ['p:You can see your whelks just above your miracles. Click one when you need it.', 'u:No Wonder needed, and it works anywhere. Even places you can’t reach.'],
  spire: ['p:Did you know you can go inside the Spire? Click it, or press H. It’s your house!', 'u:There’s a straw animal in there you’re allowed to hit. Best thing in it.'],
  home: ['p:It’s nice to have a home. Did you see the cushion? {n} picked the color.', 'u:I looked in the trunk. Don’t ask what I was after.'],

  // Tips. These can come up again, but not often.
  wonder: ['p:You’re nearly out of Wonder. It fills up by itself, and faster when more people believe in you.'],
  hungry: ['u:{n} is starving. Feed it soon, or somebody’s woollop is going to have a very short day.'],
  famine: ['p:{v} has almost nothing to eat. Bounty over the storehouse would fix it.', 'u:Or do nothing, and have fewer believers to feed. That fixes it too, once.'],
  fire: ['p:Something’s on fire in {v}! Rain would put it out.', 'u:Or leave it. They’ll build a new one. They’ll also remember who was watching.'],
};

// One each, the first time you land on an island.
export const ISLE_TALK = {
  ember: ['p:Warm sand! Oh, my poor foot. Snails only get the one.', 'u:That mountain is smoking. Learn Frost or keep Rain ready, unless you like hot gravel.'],
  snow: ['p:Look at the snow! Everyone here has a scarf. I’d like a scarf.', 'u:You’d need one long scarf and no neck. People freeze in the storms here. Lanterns help.'],
  tide: ['u:Home sweet home. Well, near enough. Watch the sea: when it goes out a long way, it comes back in a hurry.', 'p:Frost will stop the wave, and a Ward keeps a village dry.'],
  sand: ['p:The dunes are singing. Can you hear it?', 'u:I can hear sand getting into my eye. Storms here bury the fields. Gust or Rain will settle them.'],
  gloam: ['p:It’s so dark! Finally, a place where my lamp is useful.', 'u:And everything here can see it. Things in these woods steal food at night. They can’t stand Lantern light.'],
  crown: ['p:Listen.', 'u:I can’t hear anything.', 'p:That’s what I meant.'],
};
export const TITAN_TALK = {
  grumble: ['p:He isn’t angry, he has a headache. Rain on his head would be lovely.', 'u:Or keep hitting him until he sits down. Save your fire, though. He’s a volcano.'],
  drumlin: ['p:Poor thing, it’s freezing. Hang a Lantern close by, and bring it something hot.', 'u:Fire hurts it a lot. That’s either a warning or a plan.'],
  nan: ['p:We knocked on her boat and woke her up. We should at least mend the roof.', 'u:Lightning. She’s soaking wet. Think about it.'],
  skitter: ['p:It hates noise. Send it to sleep, or put a nice quiet Ward around it.', 'u:It’s made of glass, and you know Quake. I’ll leave that with you.'],
  lampeater: ['p:It’s only hungry. Feed it light. Not MY light. Other light.', 'u:Give it hers.'],
  hush: ['p:It’s forgotten what noise is for. Dance for it, or send birds, or an Echo.', 'u:Or break the bell and keep the quiet. I like quiet. I didn’t think I’d want quite this much.'],
};
export const PERIL_TALK = {
  eruption: ['p:The mountain’s about to cough! Rain or Frost, right over the top.', 'u:Or stand back and see who’s quick on their feet.'],
  blizzard: ['p:A blizzard’s coming. A Gust could turn it away, and Lanterns keep people warm.', 'u:Or let it snow, and be the one who digs them out. People adore whoever digs them out.'],
  tide: ['p:The sea’s going out. That isn’t a good sign. Frost, when it comes back!', 'u:Or a Ward, if you only like one village.'],
  sandstorm: ['p:Sandstorm! A Gust or some Rain will settle it.', 'u:I’m closing my eye. Tell me how it goes.'],
  murks: ['p:Murks! Shine a Lantern on them and they turn into something much nicer.', 'u:Or fling them. They bounce.'],
  silence: ['p:Everything’s gone quiet, and people are forgetting you. Make some noise!', 'u:Any noise. Have {n} roar. Nobody’s fussy in an emergency.'],
};
// What each of them thinks you should do about a village's story.
export const TALE_TALK = {
  child: ['p:Little Pim is all alone on the beach! Call {n} north so you can reach.', 'u:Carry the kid home slowly. No swinging.'],
  strays: ['p:Three woollops, three trips. They like being carried, I think. They hum.', 'u:Keep {n} away from them. Or don’t, and count again.'],
  boulder: ['p:If {n} is big enough, call it right up to the rock. It loves to help.', 'u:Or blow it up. Rocks don’t complain.'],
  festival: ['p:Call {n} to Reedmere, and if it dances, praise it so it keeps going!', 'u:If it roars instead, that’s also a show. A short one.'],
  beacon: ['p:A Fireball, right on top of the beacon. Aim carefully.', 'u:Everything near the beacon is made of wood, by the way.'],
  pie: ['p:Carry the pie home the long way, around {n}.', 'u:It can smell turnip from the other side of the island. I give the pie one minute.'],
  nightlight: ['p:Odile would feel so safe with {n} outside her window.', 'u:Or have it roar at the shadows. That tells the whole village who’s in charge of the dark.'],
  statue: ['p:Two rocks, and then {n} has to hold still. Praise it while it waits.', 'u:Hold still. {n}. Good luck.'],
  postbag: ['p:People have been waiting for those letters.', 'u:The sea’s closer.'],
  heights: ['p:Carry Tobin up gently, and let him look for as long as he likes.', 'u:Technically, there’s a faster way for him to come down.'],
  kettle: ['p:Fireball the kettle, and it’s tea for everybody!', 'u:Aim for the kettle. The village is right behind the kettle.'],
  hotstones: ['p:Their poor feet! Three of them, back to Sootholm.', 'u:From here it looks like dancing. I’d leave it another minute.'],
  ashfall: ['p:A Gust or some Rain, twice, and they can hang the washing out again.', 'u:More ash would also hide the washing.'],
  cinderbaby: ['p:There’s an egg! Bring it to the hearth before it rolls away.', 'u:Don’t let {n} carry it. Not in its mouth, anyway.'],
  glassblower: ['p:Lightning on wet sand makes glass. Isn’t that wonderful?', 'u:Check the beach for people first. Or after. First is better.'],
  smokesignal: ['p:Nine years without speaking, over a ladder. Take the letter!', 'u:Drop it in the sea, and it’ll be ten.'],
  warmbaths: ['p:Call {n} right up to the boulder, then give the spring some Rain.', 'u:And don’t use Frost, unless you want to hear a whole village sit down on ice.'],
  soup: ['p:One onion! Bounty by the storehouse, as much as you can.', 'u:If {n} has been stealing from storehouses, now would be the time to have a word.'],
  mittens: ['p:Four mittens. Look for bright colors in the snow.', 'u:That’s two people with warm hands, or four people arguing.'],
  frozenbell: ['p:Thaw it gently with a Lantern, and it can finish its bong.', 'u:Lightning would finish it too. In a different sense.'],
  snowbound: ['p:Old Berrit just needs a path. {n} has lovely big feet for it.', 'u:A Fireball melts snow. It isn’t picky about what else it melts.'],
  sledrun: ['p:All three children to the top, and don’t forget to watch them come down!', 'u:You could skip the sled.'],
  longnight: ['p:Two Lanterns, or a Dawn if you can manage one.', 'u:Or send them all to sleep. It’s night. That’s what it’s for.'],
  icefisher: ['p:He’s frightened. Pick him up slowly.', 'u:A man afraid of ice, who fishes on ice. I’d leave him there to think.'],
  ferry: ['p:The boat’s all by itself. Bring it home to Stiltsby.', 'u:Or set fire to it, and sell them a bridge.'],
  driftchest: ['p:It says STILTSBY on the lid. It’s Stiltsby’s.', 'u:It says that on the lid. Lids come off.'],
  eelsong: ['p:Eels love dancing. I’ve never understood it, but they do.', 'u:Lightning brings up eels as well. They’re less cheerful about it.'],
  lowtide: ['p:Five pearls! Click each one before the sea wants them back.', 'u:Know what a pearl is? A clam’s worst day.'],
  whale: ['p:Keep it wet with Rain, then help it back in. Poor sleepy thing.', 'u:Bubble. Then stand back and watch a fish the size of three barns go by overhead.'],
  floodwatch: ['p:Save some Wonder for Frost. When the sea draws back, be ready.', 'u:Or let them learn to swim.'],
  outoftune: ['p:The shells know the note. A Flock will tell you where they are.', 'u:Three shells. And that’s three times I have to listen to it.'],
  thirst: ['p:Two good Rains over Dunmarrow, and the cisterns are full.', 'u:They’ve been drinking dust. The bar is very low. Impress them.'],
  songdune: ['p:{n} could stamp it back into tune! That’s dancing with a purpose.', 'u:Quake. One jump and it’s fixed. So is everything on their shelves.'],
  glassheart: ['p:The pieces sparkle. Look around the edge of the village.', 'u:Don’t step on them. You don’t have feet. Carry on.'],
  caravan: ['p:Those two must be so thirsty. Carry both of them to Wellspring.', 'u:Never take a short cut from a man named Mo.'],
  buried: ['p:Three Gusts, and we’ll see what’s under there!', 'u:Things get buried for a reason. I want to see it too, though.'],
  mirage: ['p:He believes in his lake so much. Rain on it, and he’s right.', 'u:Or don’t, and he’s a man who shouts at sand.'],
  kitefolk: ['p:One Gust, just outside the village. They’ve been painting those kites all year.', 'u:Too close and you’ll fly the children.'],
  firstlamp: ['p:Light it! Oh, light it. Something softer than Lightning, if you can.', 'u:There are moths living in it. Knock first.'],
  whispers: ['p:Slumber will settle those trees right down.', 'u:Wait. What are they saying about the mayor?'],
  mushroomking: ['p:Maybe {n} could ask it to move. By lifting it.', 'u:Or a Fireball. Mushrooms for dinner. Mushrooms for a month.'],
  glimparade: ['p:Murks turn into glims in Lantern light. Five of them, and we’ve got a parade!', 'u:Leave some food out and they’ll come to you.'],
  lostshadow: ['p:It’s sulking in the woods. Pick it up gently and take it home to Bettan.', 'u:Or hang a Lantern and give her a new one. I’ve never been attached to mine.'],
  bedtime: ['p:Slumber, or let {n} dance until they drop.', 'u:One good roar and they’ll stay in bed until spring.'],
  mothball: ['p:A Lantern first, and then {n} has to dance. I’m not crying. Snails are just damp.', 'u:A room full of moths, and she’s made of lamp. This should be good.'],
  firstword: ['p:Let {n} be gentle with somebody. I think that child is so close.', 'u:You could give them something to shout about. It’d be a word. It wouldn’t be a nice one.'],
  stonechoir: ['p:Click all three bells. Nobody’s rung them in so long.', 'u:There’s usually a reason nobody touches a thing.'],
  namesake: ['p:Three shells, and the village gets its name back.', 'u:Or we name it. I have a list. They’re all Urk.'],
  lullaby: ['p:An Echo would give them the rest of the song.', 'u:Or {n} could dance it. How do you dance a lullaby? Lying down?'],
  colorthief: ['p:Three Groves. Green, and green, and more green!', 'u:Fire is a color.'],
  lastlamp: ['p:Two Lanterns, quickly, before it goes out.', 'u:Bring the Dawn. Go big. It’s nearly the end.'],
  friends: ['p:All of them are listening. Fill it up with noise and see if it remembers.', 'u:Or break it, and it stays quiet for good. Your choice. It always has been, you know.'],
};
// What each would do about another hand, when asked.
export const RIVAL_TALK = {
  groat: ['p:Set something down right beside Groat. A tree, some food, anything. It hasn’t worked out what a present is yet.', 'u:Click Groat, and have {n} tussle Dumpling. Win twice, and that’s the end of it.'],
  thistle: ['p:Have {n} dance near Madam Thistledrift, or put something pretty in the air beside her. Lanterns. Bubbles. She’d melt.', 'u:Click her, and have {n} tussle Perpetua. Win twice, and she’ll flounce off.'],
  nobody: ['p:Just sit with Old Nobody. Keep your hand near the mitten, with nothing in it. That’s all it wants.', 'u:Click the mitten, and have {n} tussle Hark. Twice. I’ll feel bad about it later.'],
};
// Clicking or flinging them.
export const POKE = {
  fling: ['p:Oh! Oh no! Whee!', 'u:I’ll remember thi', 'p:I’ll be right back! Probably!', 'u:WORTH IT', 'p:My lamp! Mind my laaaaamp', 'u:Again! No, not again! Ag'],
  back: ['p:I’m back. I landed on somebody’s bread.', 'u:I’m back. I bounced twice.', 'p:Back! What did I miss?', 'u:That was a long walk for something with no feet.'],
  idle: ['p:I think it’s all going rather well.', 'u:I’ve got nothing. Go and look at something.', 'p:I like the view from here.', 'u:Still here. Still spiky.'],
};

// The first time you come near the old door on each island.
export const DOOR_TALK = {
  home: ['p:An old door! Those stones in front of it all want something. Look at the pictures.', 'u:One of them just wants you to hold still. You’ll hate that one.'],
  ember: ['p:Another old door! This one wants to be warm, and then it doesn’t.', 'u:Set it on fire. That’s not me being me. That’s the actual answer.'],
  snow: ['p:A door in the snow! I think it’s lonely. Look what it’s asking for.', 'u:It wants a toy, a woollop and a night-light. It’s a door. It’s older than the hill.'],
  tide: ['p:This door likes visitors. Look at the pictures, and mind your manners.', 'u:One of these wants a rock thrown at it. From far away. I love this door.'],
  sand: ['p:There used to be a garden here. I think the door misses it.', 'u:It wants a tree. In a desert. Doors get like that.'],
  gloam: ['p:Shh. This door is a quiet one. Mostly.', 'u:Then it wants a rock thrown at it. LOUDLY. Finally.'],
  crown: ['p:The last old door. It only wants to remember what a nice day was like.', 'u:Lunch, a tree and big feet. That’s a nice day. I’ve got no jokes about it.'],
};

// Clicking a picture stone in front of an old door. [who says it, what]
export const HINTS = {
  tree: ['p', 'A tree! Pull one up and set it down right on the stone.'], rock: ['u', 'It wants a rock. Finally, somebody with taste.'], woollop: ['p', 'Something woolly. Carry a woollop over, gently.'], food: ['p', 'It’s hungry. Take some food from a storehouse and put it here.'], ball: ['p', 'The woolly ball! Roll it right onto the stone.'],
  creature: ['p', 'Those are big footprints. Point here and press C to call {n}.'], hand: ['p', 'That’s your hand. Hold it still over the stone, and count to three.'], thump: ['u', 'It wants to be hit with a rock. THROWN. I love this door.'],
  fire: ['u', 'Fire. Put some fire on it.'], rain: ['p', 'It’s thirsty. A little rain would do it.'], ward: ['p', 'It wants to feel safe. Cast a Ward here.'], gust: ['u', 'Wind. Blow on it. Not you, a Gust.'], lantern: ['p', 'It’s afraid of the dark. Leave a Lantern here.'], frost: ['u', 'It wants to be cold. Takes all sorts. Frost.'],
  bubble: ['p', 'A Bubble, right on top. Pop!'], bounty: ['p', 'A feast from nowhere. That sounds like Bounty.'], flock: ['p', 'Birds! Call a Flock.'], dawn: ['p', 'It’s waiting for morning.'],
};
