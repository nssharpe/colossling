// What the grown ones want out of life. Each of them wants three of these, one at a time. None is an errand: every one is a daft
// idea it has had by itself, and you help, or you help it be awful about it.
//
// To add one, copy one below and change everything. {k} is its name and {big} is your creature's.
//   want    how it's said: "{k} wants ..."   why   what it has to say about that   fits   when it can be asked for at all
//   open    what it does first (see ACTS in kin.js)
//   steps   what has to happen, in order. hint is what the card says, on is what it's waiting for, act is what it does about it
//   kind, wicked   the two ways it can end, and whichever happens first is the one. Same things as a step, and also:
//     end   what's said   left   [what it leaves on its island, what there is to read about it]. Drawn in view/kinThings.js
// What can be waited for:
//   land: [kinds]   something you put down near it. soft: put down, hard: thrown. by: 'spire' or 'sea' for somewhere else
//   cast: [miracles], night, big: {big} near it, stroke: seconds, rub: seconds of stroking {big}, tap: clicks, flick: pushes
//   still: seconds of your hand near it, not moving   gone: seconds of it not being near   snatch: times it was pulled away
//   n: how many times   differ: each one has to be a different thing   say: what it has to say about each, in turn
const knows = (m) => (w) => !!w.s.god.skills[m];
export const WANTS = {
  tall: {
    want: 'to be taller than the Spire',
    why: 'Just the once. It has been measuring.',
    open: [
      ['go', 'spire'],
      ['do', 'look', 2],
      ['hop', 1.6],
      ['do', 'look', 1.2],
      ['tell', '{k} has measured itself against the Spire. It isn’t close.'],
      ['go', 'yard'],
    ],
    steps: [],
    kind: {
      hint: 'Call {big} over, and it can stand on {big}’s head.',
      on: { big: true },
      act: [
        ['perch', 9],
        ['do', 'dance', 2],
      ],
      end: '{k} was taller than the Spire for nine seconds. It could see everything. There was more of it than it expected.',
      left: ['a very tall post', 'The notch at the top is {k}. The rest of it was {big}.'],
    },
    wicked: {
      hint: 'Or throw a rock at the foot of the Spire, to bring it down a bit.',
      on: { land: ['rock', 'boulder'], by: 'spire' },
      act: [
        ['go', 'spire'],
        ['do', 'look', 1.6],
        ['do', 'smash', 1.2],
        ['go', 'yard'],
      ],
      end: 'The Spire is as tall as it ever was. {k} has put up a sign that says it isn’t.',
      left: ['an official sign', 'THE SPIRE (SECOND), it says, and an arrow.'],
    },
  },
  cloud: {
    want: 'a cloud of its own',
    why: 'Only a small one. It would look after it.',
    fits: knows('rain'),
    open: [
      ['do', 'look', 2.4],
      ['hop', 1.2],
    ],
    steps: [
      {
        hint: 'Make it rain on {k}.',
        on: { cast: ['rain'] },
        act: [
          ['hop', 1.4],
          ['do', 'grab', 1.2],
          ['tell', '{k} jumped up and caught the end of it. It’s about the size of a cough.'],
        ],
      },
    ],
    kind: {
      hint: 'Stroke {k}, and it’ll let the cloud out on a string.',
      on: { stroke: 1.5 },
      act: [
        ['do', 'give', 1.2],
        ['do', 'dance', 2],
      ],
      end: 'The cloud can go anywhere it likes, as far as the end of the string. It likes it here.',
      left: ['a cloud on a string', 'It’s called Drip. It answers to its name, mostly on you.'],
    },
    wicked: {
      hint: 'Or give {k} a quick flick, and it’ll stuff it in a jar before it gets away.',
      on: { flick: 1 },
      act: [
        ['do', 'grab', 1.2],
        ['do', 'roar', 1.4],
      ],
      end: 'The cloud is in a jar. {k} shakes it when it wants some weather.',
      left: ['a cloud in a jar', 'It’s furious. Put your ear to the glass and you can hear it. Don’t.'],
    },
  },
  pet: {
    want: 'a pet',
    why: 'It has thought about it, and it would like a rock.',
    steps: [
      {
        hint: 'Put a rock down beside {k}. Gently. It might be shy.',
        on: { land: ['rock'], soft: true },
        act: [
          ['go', 'thing'],
          ['do', 'pat', 2.6],
          ['fx', 'hearts'],
          ['tell', '{k} has called it Gravel. Gravel hasn’t said anything yet.'],
        ],
      },
    ],
    kind: {
      hint: 'Throw the rock, and they’ll play fetch.',
      on: { land: ['rock'], hard: true, far: 48 },
      n: 3,
      say: [
        'Fetched! Gravel won.',
        '{k} went to get Gravel, and Gravel let it.',
        'Gravel has never once brought {k} back. They’re both very happy.',
      ],
      each: [
        ['go', 'thing'],
        ['do', 'pat', 1.4],
      ],
      act: [
        ['hop', 1.5],
        ['fx', 'hearts'],
      ],
      end: 'After three throws it’s clear that the rock is doing the fetching, and {k} is the pet.',
      left: ['Gravel’s kennel', 'Gravel lives here. Stay. Good boy. Stay.'],
    },
    wicked: {
      hint: 'Or call {big} over, and {k} will set Gravel on it.',
      on: { big: true },
      act: [
        ['face', 'big'],
        ['do', 'roar', 1.5],
        ['do', 'look', 2.5],
      ],
      end: '{k} set Gravel on {big}. Gravel is waiting for the right moment.',
      left: ['a chain and a warning', 'BEWARE OF THE ROCK. People have started walking around it.'],
    },
  },
  statue: {
    want: 'a statue of itself',
    why: 'There isn’t one. It has looked.',
    steps: [
      {
        hint: 'You’ll be the sculptor. Hold your hand still beside {k}, and try to look as if you’ve done this before.',
        on: { still: 5 },
        act: [
          ['do', 'look', 1.4],
          ['tell', '{k} says you’re holding the hand wrong, but go on.'],
        ],
      },
    ],
    pose: true,
    kind: {
      hint: 'It’s trying out poses. Click it while it’s waving, for a nice one.',
      on: { tap: 1, pose: 1 },
      act: [
        ['do', 'give', 2.2],
        ['fx', 'dust'],
      ],
      end: 'It’s a good likeness. {k} has stood beside it all morning, so that people can compare.',
      left: ['a statue of {k}', 'It’s waving at somebody. Wherever you stand, it’s you.'],
    },
    wicked: {
      hint: 'Or click it while it’s being terrible, for the other kind.',
      on: { tap: 1, pose: -1 },
      act: [
        ['do', 'roar', 2],
        ['fx', 'dust'],
      ],
      end: 'It’s much bigger than {k}. {k} says that’s how it felt on the day.',
      left: ['a statue of {k}, being terrible', 'The small thing under its foot is you.'],
    },
  },
  fly: {
    want: 'to fly',
    why: 'It has seen you do it to rocks.',
    open: [
      ['do', 'look', 1.4],
      ['hop', 2],
      ['tell', '{k} has tried it by itself. It went up, and then there was a problem.'],
    ],
    steps: [
      {
        hint: 'Flick {k}: press on it, and sweep quickly to one side as you let go.',
        on: { flick: 1 },
        flies: true,
        act: [['tell', '{n} steps, and most of that was falling. {k} would like to go again.']],
      },
    ],
    flies: true,
    kind: {
      hint: 'Call {big} over, and flick {k} toward it. {big} will catch it.',
      on: { flick: 1, to: 'big' },
      act: [
        ['fx', 'hearts'],
        ['do', 'pat', 2],
      ],
      end: '{big} caught it. {k} says it was flying, and {big} was in the way.',
      left: ['somewhere to land', 'ARRIVALS, says the sign. There’s been one.'],
    },
    wicked: {
      hint: 'Or flick it the other way, as hard as you like, and see what kind of hole it makes.',
      on: { flick: 1, to: 'away' },
      act: [
        ['fx', 'crash'],
        ['do', 'sit', 1.6],
        ['do', 'dance', 2],
      ],
      end: 'It made a hole exactly the shape of itself, ears and all. It wants to keep it.',
      left: ['a hole', 'Exactly the shape of {k}, ears and all. It had it moved here, so it could visit.'],
    },
  },
  king: {
    want: 'to be king of something',
    why: 'It isn’t fussy what.',
    fits: (w) => w.s.things.some((o) => o.kind === 'woollop' && o.mode === 'rest' && !o.pen && !o.stray),
    open: [
      ['do', 'sit', 2.2],
      ['do', 'strut', 1.6],
      ['tell', '{k} has been practicing sitting up straight.'],
    ],
    steps: [],
    kind: {
      hint: 'Put a woollop down beside it, gently, and it can be king of that.',
      on: { land: ['woollop'], soft: true },
      act: [
        ['go', 'thing'],
        ['do', 'inspect', 2.4],
        ['do', 'give', 1.2],
        ['fx', 'hearts'],
      ],
      end: '{k} looked at the woollop for a long time, and then gave it the crown. It says the woollop has the face for it.',
      left: ['the throne', 'It’s the woollop’s. {k} is the king’s friend, which is less paperwork.'],
    },
    wicked: {
      hint: 'Or bring it a rock to stand on, and it can be king of as far as it can see.',
      on: { land: ['rock', 'boulder'] },
      act: [
        ['go', 'thing'],
        ['hop', 0.8],
        ['do', 'roar', 1.6],
        ['do', 'strut', 2],
      ],
      end: '{k} can see as far as that bush. Everything up to the bush has been told.',
      left: ['the edge of the kingdom', 'YOU ARE NOW LEAVING. There isn’t much of it, so you nearly always are.'],
    },
  },
  scary: {
    want: 'to be frightening',
    why: 'It only needs to work once.',
    open: [
      ['do', 'roar', 1.4],
      ['do', 'cower', 1.2],
      ['tell', '{k} has frightened itself. It’s a start.'],
    ],
    steps: [],
    roars: true,
    kind: {
      hint: 'Hold your hand near it, and when it roars, snatch the hand away. You don’t have to mean it.',
      on: { snatch: 1 },
      n: 3,
      say: [
        '{k} roared, and you jumped! It’s checking that you’re all right.',
        'You jumped again. It’s beginning to think it has a gift.',
        'That’s three.',
      ],
      each: [['hop', 1]],
      act: [
        ['hop', 1.6],
        ['do', 'dance', 2],
      ],
      end: 'Three times! {k} has promised only to use it for good.',
      left: ['a certificate', '{k} IS FRIGHTENING, it says, and it’s signed by a hand.'],
    },
    wicked: {
      hint: 'Or call {big} over, and it’ll try it on somebody bigger.',
      on: { big: true },
      act: [
        ['face', 'big'],
        ['do', 'roar', 1.8],
        ['fx', 'dust'],
        ['do', 'strut', 1.8],
      ],
      end: '{big} says it didn’t jump. It was going to stand over there anyway.',
      left: ['a warning', 'SOMETHING LIVES HERE. It has drawn the something. It’s nearly all teeth.'],
    },
  },
  dig: {
    want: 'to dig to the bottom',
    why: 'There must be one.',
    open: [
      ['dig', 5],
      ['tell', '{k} has stopped for a rest. So far the bottom is further down.'],
    ],
    steps: [
      {
        hint: 'Stroke {k} when it stops for a rest, and it’ll dig some more.',
        on: { stroke: 1.2 },
        n: 3,
        say: [
          '{k} has found a boot.',
          '{k} has found another boot. They’re both the left one.',
          '{k} has found another hole, coming up.',
        ],
        each: [['dig', 5]],
        act: [
          ['do', 'look', 1.5],
          ['do', 'cower', 1.4],
          ['tell', 'Something knocked, from underneath.'],
        ],
      },
    ],
    kind: {
      hint: 'Click {k} three times, and it’ll knock back.',
      on: { tap: 1 },
      n: 3,
      say: ['Knock.', 'Knock, knock. Something giggled.', 'It has been asked in.'],
      each: [['do', 'smash', 0.9]],
      act: [
        ['do', 'look', 2],
        ['hop', 1.4],
      ],
      end: 'It didn’t find the bottom. It found next door, and they seem nice.',
      left: ['a ladder going down', '{k} is asked to dinner every Thursday. It takes its own boot.'],
    },
    wicked: {
      hint: 'Or drop a rock down the hole.',
      on: { land: ['rock', 'boulder'] },
      act: [
        ['do', 'look', 1.6],
        ['do', 'roar', 1.4],
        ['do', 'sit', 2],
      ],
      end: 'Whatever it was has stopped knocking. {k} has put a lid on, in case it starts again.',
      left: ['a lid, with a rock on it', 'Whatever’s down there started it, says {k}.'],
    },
  },
  nap: {
    want: 'to have the longest nap there has ever been',
    why: 'It has been in training.',
    steps: [],
    sleeps: true,
    kind: {
      hint: 'Shh. Keep your hand well away for a while, and let it sleep.',
      on: { gone: 45 },
      act: [
        ['do', 'look', 1.6],
        ['hop', 1.2],
      ],
      end: 'That’s the longest nap there has ever been. It was asleep for most of it, so it’ll have to take your word.',
      left: ['a dent', 'The longest nap in the world was here. It’s still warm.'],
    },
    wicked: {
      hint: 'Or flick it, and wake it up in the middle.',
      on: { flick: 1 },
      act: [
        ['do', 'roar', 1.5],
        ['do', 'strut', 1.6],
      ],
      end: '{k} says it had already won by then. It has put up a bell, so that nobody can beat it.',
      left: ['a bell', 'It rings it whenever anybody lies down.'],
    },
  },
  sea: {
    want: 'to win an argument with the sea',
    why: 'The sea started it.',
    open: [
      ['go', 'sea'],
      ['do', 'roar', 1.6],
      ['fx', 'splash'],
      ['do', 'look', 1.6],
      ['tell', '{k} told the sea to stop it. The sea came up, and went back, and came up again.'],
    ],
    at: 'sea',
    steps: [],
    kind: {
      hint: 'Throw the sea something nice, like a tree or some food, and see if it calms down.',
      on: { land: ['tree', 'food', 'wood'], by: 'sea' },
      act: [
        ['do', 'look', 2.4],
        ['do', 'pat', 1.6],
        ['go', 'yard'],
      ],
      end: 'The sea went quiet for a moment. {k} says that was it saying sorry.',
      left: ['an apology', 'A very good shell. It was on the step in the morning, and it was wet.'],
    },
    wicked: {
      hint: 'Or throw three rocks at it.',
      on: { land: ['rock', 'boulder'], by: 'sea' },
      n: 3,
      say: ['One. The sea pretended not to notice.', 'Two. It noticed that.', 'Three!'],
      each: [['do', 'roar', 1.2]],
      act: [
        ['do', 'strut', 2],
        ['go', 'yard'],
      ],
      end: 'The sea hasn’t mentioned any of the three rocks. {k} takes that as a yes.',
      left: ['the last word', 'It’s a sign, and it faces the sea. AND ANOTHER THING, it says.'],
    },
  },
  hand: {
    want: 'a picture of your hand',
    why: 'There’s only one of it. Somebody should write it down.',
    steps: [],
    kind: {
      hint: 'It’s drawing around your hand. Hold the hand still beside {k} until it’s finished.',
      on: { still: 9 },
      act: [
        ['do', 'inspect', 1.8],
        ['hop', 1.2],
      ],
      end: 'It’s very like. {k} says you may have the hand back now.',
      left: ['the Hand Museum', 'It has one picture in it, and it’s shut for lunch.'],
    },
    wicked: {
      hint: 'Or pull the hand away in the middle. It tickles.',
      on: { snatch: 1, after: 2.5 },
      act: [
        ['do', 'reel', 1.2],
        ['do', 'roar', 1.4],
      ],
      end: 'The picture came out with far too many fingers. {k} has added the teeth itself.',
      left: ['a warning about you', 'If you see this hand, it says, run. You’d be seeing it now.'],
    },
  },
  stare: {
    want: 'to beat {big} at something',
    why: 'Anything. It has a list.',
    steps: [
      {
        hint: 'Call {big} over, and they’ll stare at each other until somebody blinks.',
        on: { big: true },
        act: [
          ['face', 'big'],
          ['do', 'look', 3],
          ['tell', 'Nobody has blinked. It has been some time.'],
        ],
      },
    ],
    faces: true,
    kind: {
      hint: 'Stroke {big} until it has to shut its eyes.',
      on: { rub: 1.6 },
      act: [
        ['hop', 1.6],
        ['do', 'dance', 2],
      ],
      end: '{big} blinked! {k} has told everybody. Some of them twice.',
      left: ['a cup', 'FIRST AT STARING. {big} asked to hold it, and was allowed to.'],
    },
    wicked: {
      hint: 'Or throw a rock down near them, so that {big} looks around.',
      on: { land: ['rock', 'boulder'], far: 22 },
      act: [
        ['do', 'strut', 2],
        ['do', 'roar', 1.2],
      ],
      end: '{big} looked around to see what the noise was. {k} says it has no idea what the noise was.',
      left: ['a very large cup', 'FIRST AT EVERYTHING. It was made before the contest, to save time.'],
    },
  },
  door: {
    want: 'a front door',
    why: 'It doesn’t need the house. Just the door.',
    steps: [
      {
        hint: 'Bring {k} a tree to make it out of.',
        on: { land: ['tree', 'wood'] },
        uses: true,
        act: [
          ['do', 'smash', 1.2],
          ['fx', 'dust'],
          ['do', 'smash', 1.2],
          ['tell', 'It’s a door. {k} has gone around behind it, and is waiting to see who it is.'],
        ],
      },
    ],
    kind: {
      hint: 'Click {k} to knock, and see if anybody’s in.',
      on: { tap: 1 },
      n: 3,
      say: ['“Who is it?” It’s you.', 'It’s having a think.', 'It’s looking for the handle.'],
      each: [['do', 'look', 1.3]],
      act: [
        ['do', 'give', 1.4],
        ['hop', 1],
      ],
      end: 'Come in! You were in already. {k} says that’s the beauty of it.',
      left: ['a front door', 'It’s open. There’s nothing behind it, and you’re welcome to it.'],
    },
    wicked: {
      hint: 'Or throw a rock at the door, and see if it opens then.',
      on: { land: ['rock', 'boulder'], hard: true, far: 14 },
      act: [
        ['do', 'roar', 1.6],
        ['do', 'brace', 1.6],
      ],
      end: 'Nobody gets in without an appointment. {k} has looked, and there aren’t any.',
      left: ['a locked door', 'You could walk around it. Nobody has dared.'],
    },
  },
  soup: {
    want: 'to invent a soup',
    why: 'It has a pot, and it isn’t afraid.',
    fits: knows('rain'),
    steps: [
      {
        hint: 'Drop three things beside {k}, all different. It isn’t fussy. They’ll all get out again.',
        on: { land: ['rock', 'tree', 'woollop', 'folk', 'food', 'wood', 'boulder', 'ball'] },
        n: 3,
        differ: true,
        tastes: {
          rock: 'Rock. {k} says it gives it a bit of bite.',
          boulder: 'A boulder. That’s most of the soup.',
          tree: 'Tree. It’s a green soup now.',
          woollop: 'The woollop got in, sat for a bit, and got out again. It tastes of woollop.',
          folk: 'Somebody from the village. They asked for a towel, and said it needs salt.',
          food: 'Actual food. {k} isn’t sure about that.',
          wood: 'Firewood, on the inside. That’s clever.',
          ball: 'The ball. {k} took it out again, and licked it.',
        },
        each: [['do', 'eat', 1.4]],
        act: [
          ['do', 'inspect', 1.6],
          ['tell', 'It’s soup. It wasn’t, and now it is.'],
        ],
      },
    ],
    kind: {
      hint: 'Call {big} over to try it.',
      on: { big: true },
      act: [
        ['face', 'big'],
        ['do', 'give', 1.6],
        ['fx', 'hearts'],
      ],
      end: '{big} had three bowls, and then the pot had to be taken away.',
      left: ['the soup', 'It has been on since you left. It’s starting to have opinions.'],
    },
    wicked: {
      hint: 'Or make it rain in the pot, so there’s enough for everybody, whether they’re hungry or not.',
      on: { cast: ['rain'] },
      act: [
        ['do', 'strut', 1.6],
        ['do', 'roar', 1.4],
      ],
      end: 'Everybody has had some. Nobody has asked what was in it, and nobody has stood near anybody since.',
      left: ['the rest of the soup', 'SECOND HELPINGS ARE COMPULSORY, it says.'],
    },
  },
  sun: {
    want: 'to find out where the sun goes',
    why: 'It has a good idea, but it wants to be sure.',
    fits: (w) => w.s.isle !== 'gloam' && !!w.s.god.skills.lantern,
    steps: [
      {
        hint: 'Wait until the sun goes down. {k} is keeping an eye on it.',
        on: { night: true },
        act: [
          ['go', 'sea'],
          ['do', 'look', 3],
          ['tell', '{k} watched it all the way, and blinked at the end. It’s gone.'],
          ['go', 'yard'],
        ],
      },
    ],
    kind: {
      hint: 'Put up a Lantern near {k}, so that the sun can find its way back.',
      on: { cast: ['lantern'] },
      act: [
        ['do', 'look', 2],
        ['do', 'pat', 1.6],
      ],
      end: '{k} is leaving a light on for it. In the morning the sun was back, so it works.',
      left: ['a light left on', 'For the sun, in case it’s late.'],
    },
    wicked: {
      hint: 'Or throw a rock into the sea after it.',
      on: { land: ['rock', 'boulder'], by: 'sea' },
      act: [
        ['do', 'roar', 1.6],
        ['do', 'strut', 1.8],
      ],
      end: '{k} has told the sun not to come back. It’s keeping score.',
      left: ['the score', 'SUN 412, {k} 0. It’s a long season.'],
    },
  },
};
export const WANT_IDS = Object.keys(WANTS);
