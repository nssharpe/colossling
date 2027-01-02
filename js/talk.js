// What Posset and Urk have to say. p is Posset, the moon-snail with a lamp in its shell: kind, fussy, hopeful.
// u is Urk, the sea urchin with one large eye: grumbly, nosy, and usually right about what will go wrong.
// They argue about what will happen, never about who is good. {n} is the creature, {v} a village.
export const TALK = {
  hello: [
    'p:Oh! You can see us. I’m Posset. I live on your bracelet.',
    'u:Urk. Same bracelet. Worse view.',
    'p:You’re a god now. It happens. Have a look around first: drag the ground, turn, and zoom.',
  ],
  helloAgain: [
    'p:Hello! I’m Posset. We’ve been on your bracelet this whole time, working up the courage.',
    'u:Urk. I wasn’t scared. I was asleep.',
    'p:Click me when you want an idea, and I’ll tell you the gentle way.',
    'u:Click me for the quick way. If we talk too much, grab one of us and fling. I don’t bruise.',
  ],
  egg: [
    'p:There’s an egg by the Spire, and it’s cold. Rub it slowly, the way you’d stroke a cat you’ve just met.',
    'u:Whatever comes out will copy you. All day. No pressure.',
  ],
  feed: [
    'p:It’s hungry! Press and hold on the storehouse, carry the food over, and let go by its feet.',
    'u:Miss dinner and it’ll find its own. The villagers are about the right size.',
  ],
  wood: [
    'p:Cocklebay needs wood. Hold on to a tree and it comes right up. Set it down by the storehouse.',
    'u:Set it down. If you flick it, that’s a throw, and that’s somebody’s roof.',
  ],
  cast: [
    'p:Now the good part. Press Space, hold the button, draw a circle, then click where the food should fall.',
    'u:It doesn’t have to be a nice circle. I’ve seen potatoes work.',
  ],
  teach: [
    'p:When {n} does something, tell it what you think. A slow stroke says yes.',
    'u:And a quick swat says no. Say nothing, and it makes up its own rules.',
  ],
  call: [
    'p:Your power only reaches so far, but it goes wherever {n} goes. Point somewhere and press C.',
    'u:So if you want to bother people who live a long way off, bring the animal.',
  ],
  // The little one.
  sticks: ['p:{n} has put some sticks down. In a pile. Quite a neat one.', 'u:It’s tidying up. That’s how it starts.'],
  coatSticks: [
    'p:{n} keeps picking up sticks and putting them in its coat. It only does it when you’re not asking for anything.',
    'u:It’s not stealing if it’s sticks. I looked into it.',
  ],
  moreSticks: [
    'p:It’s turning each one around until it fits. Oh, I do hope this is what I think it is.',
    'u:If it’s a bonfire, I’d like to be told.',
  ],
  newEgg: [
    'p:An egg! {n} will keep it warm, even if you two have things to do. Rub it, or stroke {n}, and it’ll be quicker.',
    'u:So there’ll be two of them. Nobody asked the bracelet.',
  ],
  hatchling: [
    'p:It’ll follow {n} everywhere and try whatever {n} does. It won’t be very good at it.',
    'u:So if you’ve ever wondered what you’ve been teaching, watch the short one.',
  ],
  copies: [
    'p:You can stroke it when it does something nice. It listens to you, just like the big one.',
    'u:Or don’t. This one’s allowed to turn out terrible. Nobody gets hurt. I checked. I was disappointed.',
  ],
  seaward: [
    'p:It’s nearly grown. It would like an island to look after, but only when you’re ready.',
    'u:Say not yet until it’s forty. It won’t mind. I would.',
  ],
  grownup: [
    'p:Look how big it’s getting! Click it, and it’ll tell you how it has been. Or it can show you around.',
    'u:It has its own place, and nobody telling it what to do. I’m not jealous. I’m a bracelet.',
  ],
  grownwant: [
    'p:It wants something! There’s always more than one way to help. Look under {n}’s card.',
    'u:And one of them’s usually funny. I’ve marked that one for you.',
  ],
  lessonsDone: [
    'p:That’s all the lessons! Reedmere and Highcairn have never heard of you. Grant their wishes, and they’ll talk of nothing else.',
    'u:Or frighten them. Both work. Just don’t do the same trick all day. Even terror gets boring.',
    'p:Click either of us whenever you’re stuck.',
  ],
  skipped: [
    'u:No lessons. Finally, somebody with places to be.',
    'p:Click me if you get stuck. I’ll have been ready the whole time.',
  ],

  // Said once a lesson has gone on for a while.
  stuck_look: ['p:Hold the left button on bare ground and drag. Q and E turn you around, and the wheel zooms.'],
  stuck_egg: ['p:Press Show me to find the egg. Then hold the button down on it and move back and forth.'],
  stuck_feed: [
    'p:Put the ring on the storehouse, press, and don’t let go until you’re over {n}.',
    'u:The ring shows what you’re about to grab. I noticed that ages ago.',
  ],
  stuck_wood: [
    'p:Point at a tree until the ring sits under it, then press and hold. The gold ring shows where it’ll land.',
  ],
  stuck_cast: ['p:Press 1 if you’d rather not draw. That picks Bounty right away. Then click the ground.'],
  stuck_teach: ['p:Watch for the Good and Bad buttons in {n}’s panel. They show up right after it does something.'],
  stuck_call: ['p:Point at the ground, away from {n}, and tap the C key.'],

  // The first time something happens.
  thrown: [
    'u:Ha! Look at the distance on that one.',
    'p:That was a person, with a name. Point at them and you can read it.',
    'u:If they land badly, people get scared. Scared people believe in you too. They just stop waving.',
  ],
  eaten: [
    'p:{n} ate somebody. I’m going inside my shell for a minute.',
    'u:Give it a swat right now, or it’ll start thinking about seconds.',
  ],
  praise: ['p:It liked that! It’ll want to do it again.', 'u:Careful. It believes you.'],
  scold: [
    'p:It felt that. Next time, it’ll think twice.',
    'u:Watch it now. It’ll check your face before it does anything.',
  ],
  hatched: ['p:Oh, look at its FEET.', 'u:It’s small. Things that start small around here don’t stay that way.'],
  believer: [
    'p:{v} believes in you! More believers means more Wonder, and more Wonder means more miracles.',
    'u:It also means more people asking for things.',
  ],
  lost: [
    'u:{v} has stopped believing in you. That’s what happens when nobody turns up.',
    'p:They’ll come back. Do something they haven’t seen before.',
  ],
  sleep: [
    'p:Shh. It’s dreaming about what you’ve taught it. You can read its dreams in its panel.',
    'u:Some of them are about you. Those are the loud ones.',
  ],
  night: ['p:It’s getting dark. I’ll put my lamp on.', 'u:Every night. Right in my eye. I only have the one.'],
  kindly: [
    'p:Look at {n}! You can see how it’s been raised, right there on the outside.',
    'u:Nobody runs away from it anymore. I’m not saying that’s bad. I’m saying it used to be able to get a seat.',
  ],
  wicked: [
    'u:New spikes on {n}. I have views on spikes, and those are good spikes.',
    'p:People cross the road when it comes by now. There’s only one road.',
  ],
  yougold: [
    'p:Your hand has started to glow. Children wave at it.',
    'u:I can’t sleep down here. It’s like living on a lamp. I ALREADY live next to a lamp.',
  ],
  youdark: [
    'u:You’ve got claws coming in. Mind the bracelet.',
    'p:People go indoors when your shadow comes over. They don’t even finish their sandwiches.',
  ],
  oddpair: [
    'u:Funny. You’re being lovely, and {n} isn’t.',
    'p:It doesn’t get credit for your good deeds. Praise it for its own, and it’ll come around.',
  ],
  oddpair2: [
    'p:Everyone hides from you and runs to {n}. It makes up its own mind, you know.',
    'u:Upstaged by your own pet. I’d be furious.',
  ],
  wonders: [
    'p:{n} isn’t sure when you mean. Tap a picture to tell it. Leave it be, and it’ll take that as always.',
    'u:It’s asking a question. Be careful how you answer. That’s how it gets opinions.',
  ],
  exception: [
    'p:It remembered when! All by itself! I only taught mine “left.”',
    'u:It follows instructions with conditions in them now. Next it’ll want to see them in writing.',
  ],
  copied: [
    'p:{n} learned a miracle just by watching you!',
    'u:Now there are two of you. Has anybody thought about that?',
  ],
  knack: [
    'p:{n} is ready to get good at something. There’s a button in its panel.',
    'u:Pick what you’ll use. Nobody ever says “thank goodness it’s a bit better at naps.”',
  ],
  finery: [
    'u:You found something for it to wear. We’ve raised a giant, and the giant has an outfit.',
    'p:It’s in the Wardrobe. Press M, and you’ll see it. Please, please try it on.',
  ],
  shell: [
    'p:Did you hear that? There’s a line of a song in every shell.',
    'u:Somebody went to a lot of trouble to lose that song. Just saying.',
  ],
  canbuild: [
    'p:{v} has wood to spare. Click its name at the top, and choose something for them to build.',
    'u:They’d build a wall, if anybody asked me. Nobody asked me.',
  ],
  build: [
    'p:They’re building! It goes up faster when more people are free to help.',
    'u:You picked that one. If it’s ugly, it’s your ugly.',
  ],
  trial: [
    'u:A challenge. At last, something with a clock on it.',
    'p:It’s only for fun. Nobody in the village minds if you lose. I asked.',
  ],
  medal: ['p:A medal! I’m going to polish it.', 'u:There are shinier ones.'],
  marked: ['p:You painted {n}! It keeps looking at itself in puddles.', 'u:It looks ridiculous. Do more.'],
  skiphint: [
    'p:Flat water, and you’re holding a rock! Throw it low and fast, right out over the sea.',
    'u:It’s the only sport I respect.',
  ],
  dooropen: [
    'p:It opened! Nobody alive has seen that. Except us. And you.',
    'u:Paint. All right. But there’s a stair behind it, and it goes down. Click the door.',
  ],
  knots: [
    'u:That door’s open, and there’s a stair behind it. I can smell rope.',
    'p:Click the door, and we’ll hold your bracelet tight.',
  ],
  wildling: [
    'p:Somebody lives here! Somebody LIVES here! Shall I bake something?',
    'u:Don’t feed it, or it’ll tell its friends. Oh. Right. That’s what we want.',
  ],
  puzzling: [
    'u:They’re fussy, the wild ones. Read the clue, build the thing, wait.',
    'p:The little dots in the field guide show how close you are. And you can always ask me.',
  ],
  ravel: [
    'u:That rope in the cellar doesn’t stop at the floor. It goes on down.',
    'p:How far?',
    'u:I dropped a pebble. I’m still listening.',
  ],
  rings: [
    'p:{n} got a ring! Not one to wear. On the inside, like a tree has.',
    'u:It gets one when you two do something you’ve never done before. Doing it twice doesn’t count. I checked.',
    'p:And what kind it gets depends on what it’s been up to! Press M, and you’ll see all of them.',
  ],
  unmade: [
    'p:Did you feel that? Something just came up out of the sea!',
    'u:A sandbank. Empty. Looks like somebody packed it all away. It’s on the sea chart, if you want a whole island to mess up.',
  ],
  carved: [
    'p:They carved {n} in stone! It’ll look like that forever, whatever happens next.',
    'u:So that’s what they’ll remember. I hope it was a good day.',
  ],
  toppled: [
    'u:Down it comes. If they start believing again, they’ll carve a new one. It’ll look like {n} looks NOW, so think about that.',
  ],
  skips: ['p:You can skip stones! Low and fast, right out over the sea.', 'u:Finally. A rock with ambition.'],
  ball: ['p:Somebody left a ball out! Throw it, and see if {n} brings it back.', 'u:The ball, or the animal?'],

  // Tussles, whelks, other hands, and home.
  straw: [
    'p:That’s Strawbert. It’s only practice, and Strawbert loves it. Watch what it does before you press anything.',
    'u:Charging, sidestep. Swinging, brace. Showing off, shove. That’s the whole sport.',
  ],
  tussle: [
    'u:Right. Watch the other one, then make the call. Keys 1 to 4, or click.',
    'p:{n} will try things on its own, but it does much better with your help.',
  ],
  tricked: [
    'u:It started one thing and did another! Wait a blink before you call.',
    'p:That isn’t cheating. I checked.',
  ],
  wonbout: [
    'p:{n} won! Now watch how it treats the loser, and tell it what you think.',
    'u:It’ll either help the other one up or crow about it. I know which I’d pick.',
  ],
  lostbout: ['p:Nobody’s hurt. {n} just needs a sit-down.', 'u:Losing’s free. Go again.'],
  dare: ['u:That one wants a tussle. Click it, and say yes. Please say yes.'],
  rival_groat: [
    'u:Oh, wonderful. Another hand. This one’s made of buttons.',
    'p:Groat’s paying people to believe in it. I don’t think anybody’s ever given it a present.',
    'u:Or have {n} sit on Dumpling. Twice.',
  ],
  rival_thistle: [
    'p:Madam Thistledrift! She does seven encores. Most people leave after none.',
    'u:Nobody’s ever clapped. You can see it in the wrist.',
    'p:If {n} danced for her, or you made something pretty close by, I think she’d cry.',
  ],
  rival_nobody: [
    'p:There’s a mitten up there. It’s empty. It’s waving.',
    'u:Don’t wave back. Posset. Stop waving.',
    'p:It only wants company. Keep your hand beside it for a while, and don’t be in a hurry.',
  ],
  rivalfriend: ['p:Oh, it’s a friend! They’ve only come to visit.', 'u:Visitors. I’ll hide the good rocks.'],
  act_groat: ['u:Buttons. They’re changing gods for BUTTONS.', 'p:They are very nice buttons.'],
  act_thistle: ['p:I clapped a little. Was that wrong?', 'u:You have one foot. What did you clap with?'],
  act_nobody: [
    'p:It tucked everybody in. Even the mayor.',
    'u:Somebody’s tucked ME in. I don’t know when. I’m annoyed at how well I slept.',
  ],
  madefriend: [
    'p:You made a friend! I knew it. Well, I hoped it, very loudly.',
    'u:So now there’s more than one of you being nice. I’m outnumbered.',
  ],
  sawoff: [
    'u:And don’t come back! Unless you’d like to lose again. Tuesdays are good.',
    'p:They’ve left some of their things. Should we post them?',
  ],
  whelk: [
    'p:A whelk has washed up! Somebody corked a miracle inside. Pick it up and throw it, and out it comes.',
    'u:Or set it down by the Spire and keep it for an emergency. You only get to use it once.',
  ],
  kept: [
    'p:You can see your whelks just above your miracles. Click one when you need it.',
    'u:No Wonder needed, and it works anywhere. Even places you can’t reach.',
  ],
  spire: [
    'p:Did you know you can go inside the Spire? Click it, or press H. It’s your house!',
    'u:There’s a straw animal in there you’re allowed to hit. Best thing in it.',
  ],
  small: [
    'p:Have you ever wanted to be our size? Press X. Your hand goes small, and you can walk around down here.',
    'u:On two fingers. Bring {n}. You can ride it.',
  ],
  smallBack: [
    'p:You’re back! You were so little. I could nearly have carried you.',
    'u:There are beads lying around down there. Very small, and they hum. I’m not saying whose bracelet they fell off.',
  ],
  asleep: [
    'p:Shh. {n} is dreaming. If you went small and walked up very quietly, you could climb in by its ear.',
    'u:I went once. There was a sandwich. I don’t want to talk about it.',
  ],
  dreamBack: [
    'p:What was it like in there? Was it nice? I hope it was nice.',
    'u:If there’s anything twinkly stuck to you, that’s winks. It has forty. Everybody has forty.',
  ],
  hum: [
    'p:{n} loves being hummed to. Go small, stand by its feet and press N, and it nods right off.',
    'u:And once it’s asleep there’s a way in. By the ear. That’s all I’m saying.',
  ],
  tune: [
    'p:There’s a thumb piano in the Spire now. Whatever you make up, the whole island will play.',
    'u:Even if it’s bad. ESPECIALLY if it’s bad.',
  ],
  home: [
    'p:It’s nice to have a home. Did you see the cushion? {n} picked the color.',
    'u:I looked in the trunk. Don’t ask what I was after.',
  ],

  // Tips. These can come up again, but not often.
  wonder: ['p:You’re nearly out of Wonder. It fills up by itself, and faster when more people believe in you.'],
  hungry: ['u:{n} is starving. Feed it soon, or somebody’s woollop is going to have a very short day.'],
  famine: [
    'p:{v} has almost nothing to eat. Bounty over the storehouse would fix it.',
    'u:Or do nothing, and have fewer believers to feed. That fixes it too, once.',
  ],
  fire: [
    'p:Something’s on fire in {v}! Rain would put it out.',
    'u:Or leave it. They’ll build a new one. They’ll also remember who was watching.',
  ],
};

// Said as often as it happens: a village that believes in you is in trouble.
export const TROUBLE_TALK = {
  burning: [
    'p:{v} is burning, and they believe in you! Rain puts a fire out. So does Frost.',
    'u:They’re all looking up. Guess who at.',
  ],
  ate: [
    'p:{n} has just eaten somebody! Tell it no, right now. Press B, or give it a swat.',
    'u:That’s one less person to look up at you. Feed it something that hasn’t got a name.',
  ],
};
// What to do with an island that’s already yours. Each comes with something to show. {v} a village, {b} a building, {t} what it’s
// for or a challenge’s name, {k} a picture on the list and {h} its hint, {o} the island you shape, {f} a floor of the Ravel.
export const IDEAS = {
  knot: [
    'p:There’s a Knot tied up behind the old door. Undo just one, and something big comes up out of the sea.',
    'u:Something’s tied to the sea floor, and it’s been tugging all night. Undo a Knot. Some of us need sleep.',
  ],
  knotMore: [
    'p:There are still Knots behind the old door here. Each one sends something new to build with.',
    'u:More string behind that door. I’d love a word with whoever keeps tying it.',
  ],
  town: [
    'p:{v} has wood to spare. How about a {b}? {t}',
    'u:{v} is sitting on a heap of wood, waiting to be told what to do. Tell them to build a {b}.',
  ],
  trial: [
    'p:Have you tried “{t}” yet? You can’t really lose. You just do it again, with more giggling.',
    'u:“{t}.” There’s a clock, and there are medals. I’d be very good at it if I had arms.',
  ],
  dream: [
    'p:When {n} is asleep, you can go small and climb in by its ear. There are winks to find in its dreams.',
    'u:{n} dreams all day and never tells us anything. Go in and look. Bring me back a wink.',
  ],
  small: [
    'p:There are lost beads on this island, too tiny for your big hand. Go small, and listen for humming.',
    'u:Go small and play hide and seek in the village. Nobody’s allowed to hide behind me. It’s been tried.',
  ],
  pics: [
    'p:There’s a list of pictures to take while you’re small. “{k}” is a good one. {h}',
    'u:Somebody wants a picture called “{k}.” Go small and press P. If they want my good side, it’s all of me.',
  ],
  own: [
    'p:{o} is waiting for you. A pond, some trees, a hill with a view, and somebody will move in.',
    'u:You’ve got an island that’s mostly sand, and you’re standing on this one. Go and dig something.',
  ],
  turnBad: [
    'p:{n} turned out so kind! There’s another side to it, if you’re ever curious. It all depends what you praise.',
    'u:Bored of {n} being lovely? Praise it when it’s rude. It’ll look quite different in no time.',
  ],
  turnGood: [
    'p:It’s never too late for {n}. Praise every kind thing it does, even the tiny ones, and watch its looks change.',
    'u:{n} could go soft, if you praised it for being nice. I’m not saying do it. I’m saying it’d work.',
  ],
  shells: [
    'p:There’s a singing shell here that you haven’t heard yet. Look for something pink that glitters.',
    'u:Somebody hid shells all over this island. One of them is singing at me. Please find it.',
  ],
  wardrobe: [
    'p:{n} has things in the Wardrobe that it’s never worn. A hat can change a whole day.',
    'u:{n} owns clothes, and walks around with nothing on. I’m the one who has to look at it.',
  ],
  ravel: [
    'p:The rope under the old door goes on down. I’m sure it’s lovely at the bottom.',
    'u:You stopped at floor {f}. I’m not judging. The rope might be.',
  ],
};

// One each, the first time you land on an island.
export const ISLE_TALK = {
  own: [
    'p:Oh! It’s all sand. Somebody forgot to do this one.',
    'u:No, somebody took it apart. There’s a difference. Start with a hill. Everybody starts with a hill.',
  ],
  ember: [
    'p:Warm sand! Oh, my poor foot. Snails only get the one.',
    'u:That mountain is smoking. Learn Frost or keep Rain ready, unless you like hot gravel.',
  ],
  snow: [
    'p:Look at the snow! Everyone here has a scarf. I’d like a scarf.',
    'u:You’d need one long scarf and no neck. People freeze in the storms here. Lanterns help.',
  ],
  tide: [
    'u:Home sweet home. Well, near enough. Watch the sea: when it goes out a long way, it comes back in a hurry.',
    'p:Frost will stop the wave, and a Ward keeps a village dry.',
  ],
  sand: [
    'p:The dunes are singing. Can you hear it?',
    'u:I can hear sand getting into my eye. Storms here bury the fields. Gust or Rain will settle them.',
  ],
  gloam: [
    'p:It’s so dark! Finally, a place where my lamp is useful.',
    'u:And everything here can see it. Things in these woods steal food at night. They can’t stand Lantern light.',
  ],
  crown: ['p:Listen.', 'u:I can’t hear anything.', 'p:That’s what I meant.'],
};
export const TITAN_TALK = {
  grumble: [
    'p:He isn’t angry, he has a headache. Rain on his head would be lovely.',
    'u:Or keep hitting him until he sits down. Save your fire, though. He’s a volcano.',
  ],
  drumlin: [
    'p:Poor thing, it’s freezing. Hang a Lantern close by, and bring it something hot.',
    'u:Fire hurts it a lot. That’s either a warning or a plan.',
  ],
  nan: [
    'p:We knocked on her boat and woke her up. We should at least mend the roof.',
    'u:Lightning. She’s soaking wet. Think about it.',
  ],
  skitter: [
    'p:It hates noise. Send it to sleep, or put a nice quiet Ward around it.',
    'u:It’s made of glass, and you know Quake. I’ll leave that with you.',
  ],
  lampeater: ['p:It’s only hungry. Feed it light. Not MY light. Other light.', 'u:Give it hers.'],
  hush: [
    'p:It’s forgotten what noise is for. Dance for it, or send birds, or an Echo.',
    'u:Or break the bell and keep the quiet. I like quiet. I didn’t think I’d want quite this much.',
  ],
};
export const PERIL_TALK = {
  eruption: [
    'p:The mountain’s about to cough! Rain or Frost, right over the top.',
    'u:Or stand back and see who’s quick on their feet.',
  ],
  blizzard: [
    'p:A blizzard’s coming. A Gust could turn it away, and Lanterns keep people warm.',
    'u:Or let it snow, and be the one who digs them out. People adore whoever digs them out.',
  ],
  tide: [
    'p:The sea’s going out. That isn’t a good sign. Frost, when it comes back!',
    'u:Or a Ward, if you only like one village.',
  ],
  sandstorm: ['p:Sandstorm! A Gust or some Rain will settle it.', 'u:I’m closing my eye. Tell me how it goes.'],
  murks: ['p:Murks! Shine a Lantern on them and they turn into something much nicer.', 'u:Or fling them. They bounce.'],
  silence: [
    'p:Everything’s gone quiet, and people are forgetting you. Make some noise!',
    'u:Any noise. Have {n} roar. Nobody’s fussy in an emergency.',
  ],
};
// What each of them thinks you should do about a village's story.
export const TALE_TALK = {
  child: [
    'p:Little Pim is all alone on the beach! Call {n} north so you can reach.',
    'u:Carry the kid home slowly. No swinging.',
  ],
  strays: [
    'p:Three woollops, three trips. They like being carried, I think. They hum.',
    'u:Keep {n} away from them. Or don’t, and count again.',
  ],
  boulder: [
    'p:If {n} is big enough, call it right up to the rock. It loves to help.',
    'u:Or blow it up. Rocks don’t complain.',
  ],
  festival: [
    'p:Call {n} to Reedmere, and if it dances, praise it so it keeps going!',
    'u:If it roars instead, that’s also a show. A short one.',
  ],
  beacon: [
    'p:A Fireball, right on top of the beacon. Aim carefully.',
    'u:Everything near the beacon is made of wood, by the way.',
  ],
  pie: [
    'p:Carry the pie home the long way, around {n}.',
    'u:It can smell turnip from the other side of the island. I give the pie one minute.',
  ],
  nightlight: [
    'p:Odile would feel so safe with {n} outside her window.',
    'u:Or have it roar at the shadows. That tells the whole village who’s in charge of the dark.',
  ],
  statue: ['p:Two rocks, and then {n} has to hold still. Praise it while it waits.', 'u:Hold still. {n}. Good luck.'],
  postbag: ['p:People have been waiting for those letters.', 'u:The sea’s closer.'],
  heights: [
    'p:Carry Tobin up gently, and let him look for as long as he likes.',
    'u:Technically, there’s a faster way for him to come down.',
  ],
  kettle: [
    'p:Fireball the kettle, and it’s tea for everybody!',
    'u:Aim for the kettle. The village is right behind the kettle.',
  ],
  hotstones: [
    'p:Their poor feet! Three of them, back to Sootholm.',
    'u:From here it looks like dancing. I’d leave it another minute.',
  ],
  ashfall: [
    'p:A Gust or some Rain, twice, and they can hang the washing out again.',
    'u:More ash would also hide the washing.',
  ],
  cinderbaby: [
    'p:There’s an egg! Bring it to the hearth before it rolls away.',
    'u:Don’t let {n} carry it. Not in its mouth, anyway.',
  ],
  glassblower: [
    'p:Lightning on wet sand makes glass. Isn’t that wonderful?',
    'u:Check the beach for people first. Or after. First is better.',
  ],
  smokesignal: [
    'p:Nine years without speaking, over a ladder. Take the letter!',
    'u:Drop it in the sea, and it’ll be ten.',
  ],
  warmbaths: [
    'p:Call {n} right up to the boulder, then give the spring some Rain.',
    'u:And don’t use Frost, unless you want to hear a whole village sit down on ice.',
  ],
  soup: [
    'p:One onion! Bounty by the storehouse, as much as you can.',
    'u:If {n} has been stealing from storehouses, now would be the time to have a word.',
  ],
  mittens: [
    'p:Four mittens. Look for bright colors in the snow.',
    'u:That’s two people with warm hands, or four people arguing.',
  ],
  frozenbell: [
    'p:Thaw it gently with a Lantern, and it can finish its bong.',
    'u:Lightning would finish it too. In a different sense.',
  ],
  snowbound: [
    'p:Old Berrit just needs a path. {n} has lovely big feet for it.',
    'u:A Fireball melts snow. It isn’t picky about what else it melts.',
  ],
  sledrun: ['p:All three children to the top, and don’t forget to watch them come down!', 'u:You could skip the sled.'],
  longnight: [
    'p:Two Lanterns, or a Dawn if you can manage one.',
    'u:Or send them all to sleep. It’s night. That’s what it’s for.',
  ],
  icefisher: [
    'p:He’s frightened. Pick him up slowly.',
    'u:A man afraid of ice, who fishes on ice. I’d leave him there to think.',
  ],
  ferry: ['p:The boat’s all by itself. Bring it home to Stiltsby.', 'u:Or set fire to it, and sell them a bridge.'],
  driftchest: ['p:It says STILTSBY on the lid. It’s Stiltsby’s.', 'u:It says that on the lid. Lids come off.'],
  eelsong: [
    'p:Eels love dancing. I’ve never understood it, but they do.',
    'u:Lightning brings up eels as well. They’re less cheerful about it.',
  ],
  lowtide: [
    'p:Five pearls! Click each one before the sea wants them back.',
    'u:Know what a pearl is? A clam’s worst day.',
  ],
  whale: [
    'p:Keep it wet with Rain, then help it back in. Poor sleepy thing.',
    'u:Bubble. Then stand back and watch a fish the size of three barns go by overhead.',
  ],
  floodwatch: ['p:Save some Wonder for Frost. When the sea draws back, be ready.', 'u:Or let them learn to swim.'],
  outoftune: [
    'p:The shells know the note. A Flock will tell you where they are.',
    'u:Three shells. And that’s three times I have to listen to it.',
  ],
  thirst: [
    'p:Two good Rains over Dunmarrow, and the cisterns are full.',
    'u:They’ve been drinking dust. The bar is very low. Impress them.',
  ],
  songdune: [
    'p:{n} could stamp it back into tune! That’s dancing with a purpose.',
    'u:Quake. One jump and it’s fixed. So is everything on their shelves.',
  ],
  glassheart: [
    'p:The pieces sparkle. Look around the edge of the village.',
    'u:Don’t step on them. You don’t have feet. Carry on.',
  ],
  caravan: [
    'p:Those two must be so thirsty. Carry both of them to Wellspring.',
    'u:Never take a short cut from a man named Mo.',
  ],
  buried: [
    'p:Three Gusts, and we’ll see what’s under there!',
    'u:Things get buried for a reason. I want to see it too, though.',
  ],
  mirage: [
    'p:He believes in his lake so much. Rain on it, and he’s right.',
    'u:Or don’t, and he’s a man who shouts at sand.',
  ],
  kitefolk: [
    'p:One Gust, just outside the village. They’ve been painting those kites all year.',
    'u:Too close and you’ll fly the children.',
  ],
  firstlamp: [
    'p:Light it! Oh, light it. Something softer than Lightning, if you can.',
    'u:There are moths living in it. Knock first.',
  ],
  whispers: ['p:Slumber will settle those trees right down.', 'u:Wait. What are they saying about the mayor?'],
  mushroomking: [
    'p:Maybe {n} could ask it to move. By lifting it.',
    'u:Or a Fireball. Mushrooms for dinner. Mushrooms for a month.',
  ],
  glimparade: [
    'p:Murks turn into glims in Lantern light. Five of them, and we’ve got a parade!',
    'u:Leave some food out and they’ll come to you.',
  ],
  lostshadow: [
    'p:It’s sulking in the woods. Pick it up gently and take it home to Bettan.',
    'u:Or hang a Lantern and give her a new one. I’ve never been attached to mine.',
  ],
  bedtime: ['p:Slumber, or let {n} dance until they drop.', 'u:One good roar and they’ll stay in bed until spring.'],
  mothball: [
    'p:A Lantern first, and then {n} has to dance. I’m not crying. Snails are just damp.',
    'u:A room full of moths, and she’s made of lamp. This should be good.',
  ],
  firstword: [
    'p:Let {n} be gentle with somebody. I think that child is so close.',
    'u:You could give them something to shout about. It’d be a word. It wouldn’t be a nice one.',
  ],
  stonechoir: [
    'p:Click all three bells. Nobody’s rung them in so long.',
    'u:There’s usually a reason nobody touches a thing.',
  ],
  namesake: ['p:Three shells, and the village gets its name back.', 'u:Or we name it. I have a list. They’re all Urk.'],
  lullaby: [
    'p:An Echo would give them the rest of the song.',
    'u:Or {n} could dance it. How do you dance a lullaby? Lying down?',
  ],
  colorthief: ['p:Three Groves. Green, and green, and more green!', 'u:Fire is a color.'],
  lastlamp: ['p:Two Lanterns, quickly, before it goes out.', 'u:Bring the Dawn. Go big. It’s nearly the end.'],
  friends: [
    'p:All of them are listening. Fill it up with noise and see if it remembers.',
    'u:Or break it, and it stays quiet for good. Your choice. It always has been, you know.',
  ],
};
// What each would do about another hand, when asked.
export const RIVAL_TALK = {
  groat: [
    'p:Set something down right beside Groat. A tree, some food, anything. It hasn’t worked out what a present is yet.',
    'u:Click Groat, and have {n} tussle Dumpling. Win twice, and that’s the end of it.',
  ],
  thistle: [
    'p:Have {n} dance near Madam Thistledrift, or put something pretty in the air beside her. Lanterns. Bubbles. She’d melt.',
    'u:Click her, and have {n} tussle Perpetua. Win twice, and she’ll flounce off.',
  ],
  nobody: [
    'p:Just sit with Old Nobody. Keep your hand near the mitten, with nothing in it. That’s all it wants.',
    'u:Click the mitten, and have {n} tussle Hark. Twice. I’ll feel bad about it later.',
  ],
};
// Clicking or flinging them.
export const POKE = {
  fling: [
    'p:Oh! Oh no! Whee!',
    'u:I’ll remember thi',
    'p:I’ll be right back! Probably!',
    'u:WORTH IT',
    'p:My lamp! Mind my laaaaamp',
    'u:Again! No, not again! Ag',
  ],
  back: [
    'p:I’m back. I landed on somebody’s bread.',
    'u:I’m back. I bounced twice.',
    'p:Back! What did I miss?',
    'u:That was a long walk for something with no feet.',
  ],
  idle: [
    'p:I think it’s all going rather well.',
    'u:I’ve got nothing. Go and look at something.',
    'p:I like the view from here.',
    'u:Still here. Still spiky.',
  ],
};

// The first time you come near the old door on each island.
export const DOOR_TALK = {
  home: [
    'p:An old door! Those stones in front of it all want something. Look at the pictures.',
    'u:One of them just wants you to hold still. You’ll hate that one.',
  ],
  ember: [
    'p:Another old door! This one wants to be warm, and then it doesn’t.',
    'u:Set it on fire. That’s not me being me. That’s the actual answer.',
  ],
  snow: [
    'p:A door in the snow! I think it’s lonely. Look what it’s asking for.',
    'u:It wants a toy, a woollop and a night-light. It’s a door. It’s older than the hill.',
  ],
  tide: [
    'p:This door likes visitors. Look at the pictures, and mind your manners.',
    'u:One of these wants a rock thrown at it. From far away. I love this door.',
  ],
  sand: [
    'p:There used to be a garden here. I think the door misses it.',
    'u:It wants a tree. In a desert. Doors get like that.',
  ],
  gloam: ['p:Shh. This door is a quiet one. Mostly.', 'u:Then it wants a rock thrown at it. LOUDLY. Finally.'],
  crown: [
    'p:The last old door. It only wants to remember what a nice day was like.',
    'u:Lunch, a tree and big feet. That’s a nice day. I’ve got no jokes about it.',
  ],
};

// Clicking a picture stone in front of an old door. [who says it, what]
export const HINTS = {
  tree: ['p', 'A tree! Pull one up and set it down right on the stone.'],
  rock: ['u', 'It wants a rock. Finally, somebody with taste.'],
  woollop: ['p', 'Something woolly. Carry a woollop over, gently.'],
  food: ['p', 'It’s hungry. Take some food from a storehouse and put it here.'],
  ball: ['p', 'The woolly ball! Roll it right onto the stone.'],
  creature: ['p', 'Those are big footprints. Point here and press C to call {n}.'],
  hand: ['p', 'That’s your hand. Hold it still over the stone, and count to three.'],
  thump: ['u', 'It wants to be hit with a rock. THROWN. I love this door.'],
  fire: ['u', 'Fire. Put some fire on it.'],
  rain: ['p', 'It’s thirsty. A little rain would do it.'],
  ward: ['p', 'It wants to feel safe. Cast a Ward here.'],
  gust: ['u', 'Wind. Blow on it. Not you, a Gust.'],
  lantern: ['p', 'It’s afraid of the dark. Leave a Lantern here.'],
  frost: ['u', 'It wants to be cold. Takes all sorts. Frost.'],
  bubble: ['p', 'A Bubble, right on top. Pop!'],
  bounty: ['p', 'A feast from nowhere. That sounds like Bounty.'],
  flock: ['p', 'Birds! Call a Flock.'],
  dawn: ['p', 'It’s waiting for morning.'],
};

// What was tied into each Knot: notes from whoever did the tidying, a long time ago. They can be found in any order.
export const KNOT_NOTES = {
  home1: 'The drain here gurgled, so I tied it shut. Tidy places don’t gurgle. I’ve missed it ever since.',
  home2:
    'Somebody kept leaving this light on. I tied it off to save it. Nobody could tell me what I was saving it for.',
  home3:
    'Bells at breakfast, every one at a different time! I knotted them together so they’d agree. They agreed to be quiet.',
  ember1:
    'A jar of sparks. I counted them each night. Forty, forty, forty. Then I put the lid on, so it would always be forty.',
  ember2: 'Two kettles and a stone that wouldn’t sit level. I said nobody could go home until they did.',
  ember3: 'Hot water went wherever it liked here. I gave it one pipe and a firm talking-to.',
  snow1: 'They ran across the ice carrying soup. I put rocks out to slow them down. They made it into a game.',
  snow2: 'There’s a hole in this mitten. I tied it in a Knot so that no more of it could get away.',
  snow3: 'I wrapped these bells in snow to keep them nice. You can’t hear something being nice.',
  tide1: 'Fresh in one jar, salt in the other, labels facing front. The sea wouldn’t read the labels.',
  tide2: 'I put up a sign about the wet floor. They said, that’s the beach. I said that was no excuse.',
  tide3: 'At noon a shadow ought to fit under its owner. I spent a whole summer folding them in.',
  sand1:
    'I inspected every sandcastle, and not one was finished. So I put them where the tide couldn’t finish them either.',
  sand2: 'The scales were never level, because people kept buying things. I closed the shop. Perfectly level.',
  sand3: 'A hem has to end somewhere. I kept sewing so that it wouldn’t have to.',
  gloam1: 'Asleep, humming, glowing. Three moods is two more than a bell needs.',
  gloam2: 'One lamp for everybody seemed fair. They all had to sit so close together. I hadn’t planned for that part.',
  gloam3:
    'I marked the ice THIN and went to fetch a rope. By the time I got back they’d all crossed it, laughing. I still have the rope.',
  crown1:
    'Everything in its place. I said so every evening, to an island with nobody left on it to put anything out of place.',
  crown2: 'There were two shadows left, the island’s and mine. I folded up the island’s. Mine wouldn’t lie flat.',
  crown3:
    'So this is the whole cloth. I tied it all away so nothing could ever spoil it. If you’re reading this, you’ve undone it. Good. Make a mess.',
};
// The same hand, further down. One to a floor of the Ravel, and then a few that somebody else seems to have tied on.
export const RAVEL_NOTES = [
  'You’ve found the end of the rope. I was rather hoping it didn’t have one.',
  'Everything upstairs is tied to something down here. I do mean everything. I was very thorough.',
  'Mind your head. Mind your feet. Mind, while I’m at it, your own business.',
  'A landing. I put one every four floors, so that people could sit down and think better of it.',
  'I started using stronger rope about here. You’ll have noticed. I’m sorry. I’m not very sorry.',
  'I came down to tie up a draft. Then I had to tie up whatever the draft was coming from.',
  'You can’t hear the sea from here. I tied up the sound of it. It was going on and on.',
  'Second landing. I planted a hedge here, in a Knot, so that it would keep still. It grew. I’ve written to it about that.',
  'A laugh got loose on this floor. It took me eleven days. It never did stop. It only got quieter.',
  'Somebody asked me what all this was for. Neatness, I said. They asked what neatness was for. I tied that up too.',
  'If you’re lost, go up. If you’re not lost, I’d like to know how you’re doing it.',
  'Third landing. I hung some lanterns so I could see how tidy it was. It was very tidy. There was nobody to show.',
  'Nobody could ever undo one of these. I have that on good authority. It was me.',
  'This one has my lunch in it. Please don’t look at the date.',
  'I used to count the floors going down. Then I counted them going up instead, because that number got smaller.',
  'Fourth landing. I dug a well here to put the quiet in. It never filled up. It just hummed.',
  'Everything on this floor is something that somebody loved and left out.',
  'A kite. One left shoe. Half a song. I wrote labels until I ran out of names, and after that I only wrote “somebody’s”.',
  'They had stopped leaving things out by now. I thought that meant I’d won.',
  'Fifth landing. There were worms here that glow. I asked them to form a line. They thought it was a dance.',
  'I found I missed being interrupted. So I put that in a box, and the box in a Knot, and the Knot down here.',
  'You’re a long way past where I thought anybody would come. Hello.',
  'My shadow came this far down with me, and then it sat on the step and wouldn’t.',
  'Sixth landing. This was a merry-go-round. It made people late. I never asked what they were late for.',
  'I had forgotten which end I started from, so I kept going. People do.',
  'These are the tight ones. I wasn’t putting things away any more. I was only holding on.',
  'If you’ve come this far, you don’t give things up either. It’s a good thing to have in you. Keep an eye on it.',
  'Seventh landing. I threw a rope up from here once, in case anybody wanted to take the other end. Give it a tug. You never know.',
  'I can nearly remember why I learned to tie things. It was small. It was a nice day.',
  'Somebody had asked me to. That was it. Nobody had asked me to do anything before.',
  'It was a shoelace.',
  'Here it is. Somebody small couldn’t do their shoe, so I knelt down and tied it, and they ran off. It’s the best Knot I ever made. It was only supposed to hold for an afternoon.',
];
export const DEEP_NOTES = [
  'There’s no note on this one. The rope seems to be doing it by itself now.',
  'A blank label, very neatly cut.',
  'It says “further”, with an arrow.',
  'Somebody has written “still here?” and, under that, “yes”.',
  'A pressed daisy. No label.',
  'It says “mind the step”. There isn’t a step.',
  'A drawing of a shoe.',
  'It says “nearly”. It looks as if it has been saying that for some time.',
  'A very small bow, for practice.',
];

// What they think about the letter on the card: Posset knows how to do it properly, and Urk knows how not to.
// [answering after you were kind there, answering after you weren't]
export const LETTER_TALK = {
  shop: [
    [
      'p:Walk {n} right up against that pie and wait for the crunch. Crusts are brave, but they aren’t that brave.',
      'u:Or roar at the line until there isn’t one. No line, no problem, all the pie.',
    ],
    [
      'p:Call {n} to the pie, and then don’t help. Twenty seconds is a long time to look at a pie. I’d be very proud.',
      'u:It’s a pie. It’s right there. Nobody ever wrote a song about somebody who didn’t eat a pie.',
    ],
  ],
  sculptor: [
    [
      'p:Press M and give {n} something to wear. Then call it over to the marker, and tell it that it looks lovely.',
      'u:Give them a good scare halfway through. I’d like to see a statue with that face.',
    ],
    [
      'p:Go small, find the block, and stand still. Think about something slow. I think about me.',
      'u:One little roar and you’ll have a whole garden of people running away. That’s a collection.',
    ],
  ],
  patrol: [
    [
      'p:Somebody in Reedmere will play if you go small and ask. Look behind things. Then look behind them again.',
      'u:A patrol that’s looking for shapes, in the dark, and you’ve got {n}. I’m only saying what we’re all thinking.',
    ],
    [
      'p:Wait for dark, and call {n} to Reedmere. It only has to stand there. Standing there can be very kind.',
      'u:They’ve put the thing they’re scared of in charge of the gate. Nobody checks my work either.',
    ],
  ],
  committee: [
    [
      'p:Press H and sit down at the thumb piano. Any tune will do. They’ve waited a year, they aren’t going to be picky.',
      'u:They want noise? Lightning’s a noise.',
    ],
    [
      'p:Twenty-four wood, into Reedmere’s storehouse. Whole trees count, and {n} can help you carry.',
      'u:A refund! Give them another roar. That one’s free too.',
    ],
  ],
  teacup: [
    [
      'p:Go small and walk up to the little door. Then wait. It takes her a while to find her slippers.',
      'u:Knock with a Quake. She’ll hear that.',
    ],
    [
      'p:Frost on the kettle, and then Frost again. Draw it right over the top.',
      'u:Or put a Fireball under it and give them tea that fights back.',
    ],
  ],
  sticks: [
    [
      'p:The ball’s beside the Spire. Three good throws to the marker. It doesn’t mind if you miss. It likes the running.',
      'u:Throw it in the crater. Then we’ll find out how much it really likes fetching.',
    ],
    [
      'p:Call {n} to her and let it be quiet. Some things are too big to say, and standing there says them.',
      'u:She’s being polite. Throw a rock. Let’s see how polite.',
    ],
  ],
  ladder: [
    [
      'p:The marker’s exactly halfway. I measured. It took me since Tuesday.',
      'u:Just give it to one of them. Either one. Then sit back, because that’s dinner and a show.',
    ],
    [
      'p:Lift Uncle Brack gently, and put him down gently in Sootholm. He’ll say he knew the way.',
      'u:He’s lost, he’s loud, and he’d go such a long way if you threw him.',
    ],
  ],
  scarf: [
    [
      'p:Three balls of wool, over to Icicle Row. He’ll ask for them back. He told you he would.',
      'u:Fetch him three more woollops. Let’s see how big this gets before somebody cries.',
    ],
    [
      'p:Go small, climb on {n}, and ride from flag to flag. Hold on with both fingers.',
      'u:Nobody said the lake had to be frozen the whole way through. Or you could freeze him to it.',
    ],
  ],
  bongs: [
    [
      'p:Wait until it’s dark, and then cast Slumber on the bell. Bells need their sleep too.',
      'u:Hit it with Lightning. Four thousand bongs, all at once. Get it over with.',
    ],
    [
      'p:Thirty wood would do it. Or click the village’s name and help them put something up. Something with a door.',
      'u:What’s left standing over there? Exactly. Finish the job.',
    ],
  ],
  sledders: [
    [
      'p:Climb on {n}, ride up to the high flag, and then all the way down. Somebody should scream a little. It’s good manners.',
      'u:They want to go downhill fast. You’ve got a throwing arm. I don’t see why it needs an animal.',
    ],
    [
      'p:Go small, ask somebody in the Row for a game, and look for feet. They always forget about feet.',
      'u:One good roar and you’d know exactly where they are. So would everybody.',
    ],
  ],
  socks: [
    [
      'p:The chest’s on the sand near Eelmarket. Carry it home to Stiltsby, and mind the water on the way.',
      'u:Drop it in the sea. Let them walk in circles. It’s exercise.',
    ],
    [
      'p:Go small and look at the boots. All three pairs. Stay by each one long enough to be sure.',
      'u:You don’t need proof. You need Lightning and a loud voice.',
    ],
  ],
  pardon: [
    [
      'p:I think it’s trying to give something back. Throw the whelk out by the fish, and let’s see its face.',
      'u:Throw it at the village. Then they can stop saying “pardon” and start saying “help”.',
    ],
    [
      'p:Pick up the hat and throw it out to sea. I’m sure it’ll suit whoever’s out there.',
      'u:It’s big, it’s slow, and it’s right next to the beach. I’ve got one word for you, and it’s Fireball.',
    ],
  ],
  eels: [
    [
      'p:Praise {n} whenever it dances, and it’ll want to again. Then move your hand right away, and don’t peek.',
      'u:Lightning goes lovely with water. Ask the eels. Ask them quickly.',
    ],
    [
      'p:Three helpings of food, set down at the marker. Nicely. They’ve asked for the table, not the floor.',
      'u:Number three on the list says no lightning. So that’s the first thing I’d try.',
    ],
  ],
  overdue: [
    [
      'p:It’s in the dunes on the far side. Carry it to the marker, and keep it well away from {n}. It does look delicious.',
      'u:Let {n} have a look at it. It loves books. It’ll get right through that one.',
    ],
    [
      'p:Do three kind things by Wellspring, and make them different ones. Water, food and a dance, say. It’s a good chapter.',
      'u:Three dreadful things, all different. That’s the book I’d buy.',
    ],
  ],
  pemble: [
    [
      'p:Lift him out of the boat and take him home to Dunmarrow. He’ll tell you it was a long voyage. Say yes.',
      'u:A Gust would get that boat moving. I didn’t say where.',
    ],
    [
      'p:You have to lose, so do everything wrong. Brace when you should jump. {n} won’t mind once it’s explained.',
      'u:Win. Flatten it. It’s straw, and he said it’d be lovely.',
    ],
  ],
  shade: [
    [
      'p:Four trees, set down softly at the marker. Or draw a Grove there, and they’ll come up by themselves.',
      'u:They want to sit somewhere dark? A Fireball leaves everything nice and black.',
    ],
    [
      'p:Call {n} to Dunmarrow and wait for it to dance. It can’t watch people dancing for long and not join in.',
      'u:Eleven steps to keep you away. Go and make it twelve.',
    ],
  ],
  mayor: [
    [
      'p:Go small, and stand right up against each of the crooked trees. They don’t speak up. They’re shy.',
      'u:Burn them and tell him they said nothing. Trees can’t argue. Not after.',
    ],
    [
      'p:Five young trees, set down gently at the marker, or a Grove. They’ll be polite if they’re brought up nicely.',
      'u:They’re talking about you. Are you going to stand for that? You’ve got Fireball.',
    ],
  ],
  moths: [
    [
      'p:Press M and make {n} as bright as you can. Then take it along, and let it dance.',
      'u:Bring it along and have it roar. Best party trick there is. Very short party.',
    ],
    [
      'p:Hang the Lanterns at the marker, not in the village. They’ll go wherever it’s brightest. So would I.',
      'u:It’s only curtains. Scare the mayor out of his barrel, that’s what I’d do.',
    ],
  ],
  grandmothers: [
    [
      'p:Ride {n} into the village and Roar. A friendly one. Or bring the Dawn, if you’d like it gentler.',
      'u:Nine days of quiet, and they want it to stop? Slumber. Put the grandmothers under too.',
    ],
    [
      'p:Call {n} to the village, go small, stand beside it and hum. They need to see that it sleeps. Everything does.',
      'u:They’ve got saucepans. You’ve got {n}. Roar once and count how many get dropped.',
    ],
  ],
  again: [
    [
      'p:Put your hand near Stillwater, and then don’t do anything for a whole minute. I’m good at this one. Watch me.',
      'u:They’d stop if something blew up. People generally do.',
    ],
    [
      'p:Go small, walk right into the middle, and just be there. You don’t have to say anything clever.',
      'u:“Run” is a good word. It’s short, and it works. Go and remind them what it’s for.',
    ],
  ],
  colors: [
    [
      'p:Press M and paint {n} any color you like. Then call it to Stillwater, and let them have a good long look.',
      'u:Show them orange. The hot kind. That’s two colors, if you count the black afterward.',
    ],
    [
      'p:The sticks are at the marker, down by the water. Fireball, right on top, and nowhere else.',
      'u:The roofs are closer. They’d have a much better view.',
    ],
  ],
};
