// Letters from islands you've finished. Each one picks up a story that was settled there (tales.js, or the first
// few in wishes.js) and carries on from how it ended.
//
// To add a letter, copy one below and change everything. What goes in it:
//   isle    the island it comes from, and   vid   the village that wants you
//   after   the story it follows. Nobody gets this letter until that one is settled
//   from    who signed it, and   hand   their handwriting: round, child, tidy, slant, shaky, block or fancy
//   kind    the version for a story that ended well, and   wicked   the one for a story that didn't:
//     title, letter   what's on the paper. ~~Like this~~ is crossed out, and each new line is a new line
//     text            what to do, for the card in the corner. {n} is the creature, {isle} the island
//     ways            how it can go, as in tales.js: `do` is a kind of task, `good` is 1 or -1, `end` is what's said
//     steps           in place of text and ways, when there's more than one thing to do
//     keeps           on a way that ends it: what stays on the island afterward (a name from KEEPSAKES). It goes at the
//                     letter's own `at`, or the way's `where`, or else on the near side of the village
//     prop            something to look at while it's going on: { look, at, size }
//     named           somebody in the village turns out to be called this
// Every version needs a kind way and a wicked way, and the two versions should ask for different things.
// A place is [x, z], or one of the words in tales.js: edge, wild, level, shore, crater, a village. Or sea, just off the shore.
import { dist2 } from '../util.js';
import { KINDS, TALES, place, dry, open, checkTale, taleAt, taleText, stepOf, doable } from './tales.js';
import { ISLES, VILLAGE } from './isles.js';
import { DEEDS } from './miracles.js';
import { villageOf } from './village.js';
import { progress } from './voyage.js';
import { beside } from './small.js';
import { nearDoor, theBall } from './play.js';
import { startTussle, whyNoTussle } from './tussle.js';
import { addWhelk } from './whelks.js';
import { TOWN } from './town.js';
import { bulk } from './creature.js';

export const FIRST = 60,
  AFTER = 240; // seconds of play before the first letter, and between one and the next

export const LETTERS = {
  // ---- Hearthshell
  shop: {
    isle: 'home',
    vid: 'cocklebay',
    after: 'pie',
    from: 'The Baker',
    hand: 'round',
    kind: {
      title: 'The shop with your hand on it',
      letter:
        'Dear Hand,\nI have opened a shop. It has a sign and it has a line out front. What it doesn’t have is small pies. I made ONE, for everybody, and now it won’t fit through the door.\n~~It isn’t my fault.~~ It’s my fault.\nYou’d better come.\nPS The line has started singing.',
      text: 'The baker has made one pie for everybody in line, and nobody is strong enough to cut it. Crack the crust: call {n} right up to it, or drop something loud on it.',
      ways: [
        {
          do: 'heavy',
          look: 'hugepie',
          at: 'edge',
          good: 1,
          end: 'Everyone got a slice. Then everyone got ten more. They’ve all gone home to lie down.',
          keeps: 'shopsign',
        },
        {
          do: 'deed',
          act: ['scare', 'throw_folk', 'smash_house'],
          at: 'cocklebay',
          good: -1,
          end: 'Nobody’s in line now. The baker has one enormous pie and the whole afternoon.',
          keeps: 'lastpie',
        },
      ],
    },
    wicked: {
      title: 'A pie with a lock on it',
      letter:
        'Dear {n},\nNot the Hand. You.\nI have built a pie with a lock on it. It’s the best lock on the island, and the second-best pie.\nCome and try it. You won’t manage it. ~~I haven’t slept.~~ I’m very well, thank you.\nPS Bring the Hand if you must.',
      text: 'The baker’s new pie has a lock on it, and it needs testing. Call {n} over to it and wait. If the pie’s still there after twenty seconds, the lock works. Or {n} has learned something.',
      ways: [
        {
          do: 'tempt',
          what: 'lockpie',
          at: 'edge',
          size: 1.5,
          wait: 20,
          good: 1,
          end: 'Twenty whole seconds. The baker cried again, and gave {n} the key to keep.',
          keeps: 'shopsign',
        },
        {
          do: 'ate',
          look: 'lockpie',
          good: -1,
          end: '{n} ate the pie, the lock, and most of the key. The baker is drawing a bigger lock.',
          keeps: 'biglock',
        },
      ],
    },
  },
  sculptor: {
    isle: 'home',
    vid: 'highcairn',
    after: 'statue',
    from: 'The Sculptor',
    hand: 'block',
    kind: {
      title: 'The likeness is out of date',
      letter:
        'To the Hand,\nThe statue of your animal is now wrong. I carved it small, and it didn’t stay small.\nI’ll have to do another, and this time I want it DRESSED. A hat would do. With a hat, you don’t have to carve ears.\nCome soon. I’ve sharpened everything.',
      text: 'The sculptor wants {n} again, dressed up this time. Put something on it, or paint it (press M), then call it to the marker and keep it there.',
      ways: [
        {
          do: 'wears',
          at: [50, -20],
          wait: 12,
          good: 1,
          end: 'They’ve started at the feet and run out of mountain. Everyone agrees they’re very good feet.',
          keeps: 'stonefeet',
        },
        {
          do: 'deed',
          act: ['scare', 'throw_rock', 'smash_house', 'throw_folk'],
          at: 'highcairn',
          good: -1,
          end: 'The new one is called “Fleeing, Again”. You can see how much the sculptor has improved.',
          keeps: 'fleeing',
        },
      ],
    },
    wicked: {
      title: 'Something that stays put',
      letter:
        'To the Hand,\nI have now carved ELEVEN statues of people running away. They’re very good. Nobody wants one in the garden.\nI’d like to carve something smaller than me that’s standing still. I’m told you can do small.\nDon’t bring anybody large.',
      text: 'The sculptor wants to carve you, your small self, standing still. Go small (X), walk to the marked block by Highcairn and hold the pose.',
      ways: [
        {
          do: 'small',
          at: [50, -20],
          prop: 'block',
          size: 1.2,
          wait: 10,
          good: 1,
          end: 'It’s you exactly, with a better nose. It’s the first one in years that isn’t going anywhere.',
          keeps: 'smallyou',
        },
        {
          do: 'deed',
          act: ['scare', 'throw_rock', 'smash_house', 'throw_folk'],
          at: 'highcairn',
          good: -1,
          end: 'Number twelve is called “Even Faster”.',
          keeps: 'fleeing',
        },
      ],
    },
  },
  patrol: {
    isle: 'home',
    vid: 'reedmere',
    after: 'nightlight',
    from: 'Odile (Captain)',
    hand: 'child',
    kind: {
      title: 'Odile’s patrol',
      named: 'Odile',
      letter:
        'Dear Biggest Shape,\nI’m nine now. I have a patrol. We go around at night and look for shapes. There are six of us and one lantern.\nWe haven’t found ANY shapes. I think you sat on them.\nIt’s boring being the ones who look. Could we be the ones who hide?\nPS You have to count out loud.',
      text: 'Odile’s patrol is tired of looking for shapes. They’d like to be the shapes. Go small (X) in Reedmere, talk to somebody, and win a game of hide and seek. Or bring {n} there after dark, and let them find something.',
      ways: [
        {
          do: 'hide',
          good: 1,
          end: 'You found every one of them. Odile says it was dark, and you’re tall, and it doesn’t count, and again tomorrow?',
          keeps: 'hut',
        },
        {
          do: 'go',
          at: 'reedmere',
          r: 20,
          night: true,
          wait: 12,
          good: 1,
          end: 'They found a shape! They found it at once. It was the biggest one there is, and it let them climb on.',
          keeps: 'hut',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'throw_folk'],
          at: 'reedmere',
          good: -1,
          end: 'The patrol did find a shape, in the end. It found them first.',
          keeps: 'shuthut',
        },
      ],
    },
    wicked: {
      title: 'The spot by the gate',
      named: 'Odile',
      letter:
        'Dear Biggest Shape,\nI said there were shapes, and there were. So now I’m in charge.\nNobody here has slept since. They think you’ll come back. I’ve thought about it, and there’s only one thing big enough to keep you away, and it’s you.\nSo you’d better be on our side. You can have the spot by the gate.\nPS It’s a paid job. It’s one turnip.',
      text: 'Nobody in Reedmere sleeps, in case {n} comes back. Odile has hired {n} to keep {n} away. Bring it to Reedmere after dark, and have it stand guard.',
      ways: [
        {
          do: 'go',
          at: 'reedmere',
          r: 20,
          night: true,
          wait: 14,
          good: 1,
          end: 'It sat there half the night, facing outward. In the morning there was a turnip on its foot.',
          keeps: 'turnip',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'throw_folk'],
          at: 'reedmere',
          good: -1,
          end: 'Still nobody’s asleep. They’ve started painting the fence at night, to keep busy. It’s mostly eyes.',
          keeps: 'eyefence',
        },
      ],
    },
  },
  committee: {
    isle: 'home',
    vid: 'reedmere',
    after: 'festival',
    from: 'The Festival Committee',
    hand: 'tidy',
    at: [-54, 12],
    kind: {
      title: 'A dance with no tune',
      letter:
        'To whom it may concern (you),\nIt’s festival time. We’re all still doing the dance from last year, and we’ve gotten pretty good.\nWhat we don’t have is music. Uncle Dov claps, but he claps a different dance.\nWe hear there’s something in your Spire that plinks.\nPS There are two people on the Committee, and they’re both me.',
      text: 'Reedmere has a dance and no tune to go with it. Go home to the Spire (H) and make one up on the thumb piano. They’ll hear it.',
      ways: [
        {
          do: 'tune',
          n: 4,
          good: 1,
          end: 'They know it by heart already. You can hear it from the hill. You can hear it from most places.',
          keeps: 'bandstand',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'quake', 'skyfall'],
          at: 'reedmere',
          good: -1,
          end: 'The festival has been moved to another time. They wouldn’t say which.',
          keeps: 'poster',
        },
      ],
    },
    wicked: {
      title: 'About our money',
      letter:
        'To whom it may concern (you),\nAt our last festival there was one roar, and then there was no festival. At the time, nobody asked for their money back.\nWe’ve talked it over since. We’d like our money back.\n~~We didn’t pay anything.~~\nWe’d take firewood.',
      text: 'Reedmere’s festival committee would like a refund, in firewood. Bring 24 wood to the Reedmere storehouse.',
      ways: [
        {
          do: 'give',
          k: 'wood',
          n: 24,
          good: 1,
          end: 'Paid in full. They’ve spent it all on a stage, in case you know anybody who dances.',
          keeps: 'bandstand',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'quake', 'skyfall'],
          at: 'reedmere',
          good: -1,
          end: 'That’s two festivals you owe them for.',
          keeps: 'poster',
        },
      ],
    },
  },

  // ---- Cinderwick
  teacup: {
    isle: 'ember',
    vid: 'kettlerock',
    after: 'kettle',
    from: 'Everybody in Kettlerock',
    hand: 'tidy',
    at: 'edge',
    kind: {
      title: 'Somebody’s in your cup',
      letter:
        'Dear Hand,\nWe’ve kept the big cup out for you, like we said. We wash it on Sundays.\nLast Sunday it had a door in it.\nSomebody has moved in. We can hear them puttering around. We don’t like to knock, because then we’d have to think of what to say.\nYou’re good with small things, when you’re small.',
      text: 'Somebody has moved into the big teacup Kettlerock was keeping for you. Go small (X), walk up to its front door, and wait to be let in.',
      ways: [
        {
          do: 'small',
          at: 'edge',
          prop: 'teacup',
          size: 1.7,
          wait: 6,
          good: 1,
          end: 'It’s a beetle called Mrs. Loam. She’s terribly sorry, she thought it was empty, and would you like some tea?',
          keeps: 'teacup',
        },
        {
          do: 'cast',
          m: ['fireball', 'lightning', 'skyfall', 'quake'],
          at: 'edge',
          r: 9,
          good: -1,
          end: 'Whoever it was has left by the back door. There wasn’t a back door before.',
          keeps: 'brokencup',
        },
      ],
    },
    wicked: {
      title: 'The iced tea place',
      letter:
        'Dear Hand,\nAbout the iced tea. We were only being polite.\nThen the weather got hot, and now everybody wants it. There’s a line from here to Sootholm. We’ve put out chairs.\nThe trouble is, we don’t know how you did it.\nCould you do it again, only harder?',
      text: 'Your iced tea has caught on, and Kettlerock has run out of cold. Cast Frost on the kettle twice. Nobody wants it hot now.',
      ways: [
        {
          do: 'cast',
          m: ['frost'],
          at: 'edge',
          r: 9,
          n: 2,
          prop: 'kettle',
          size: 2,
          good: 1,
          end: 'Ice in every cup. You’re on the menu now, next to a drawing of somebody shivering.',
          keeps: 'menu',
        },
        {
          do: 'cast',
          m: ['fireball', 'lightning', 'skyfall'],
          at: 'edge',
          r: 9,
          good: -1,
          end: 'Hot tea. Everybody in line looked into their cups, sighed, and went home.',
          keeps: 'chairs',
        },
      ],
    },
  },
  sticks: {
    isle: 'ember',
    vid: 'kettlerock',
    after: 'cinderbaby',
    from: 'Nettie, who feeds it',
    hand: 'child',
    at: [44, 18],
    kind: {
      title: 'It wants to play',
      letter:
        'Dear Hand,\nI look after the one with six legs. It eats gravel and says thank you.\nIt wants to play. I threw it a stick and it brought the stick back. Then it brought another stick. Now we can’t open the door.\nWe think it needs a ball. A big one. YOU’VE got one.',
      text: 'The one with six legs has run out of sticks to fetch. Pick up your ball from beside the Spire and throw it to the marker by Kettlerock, three times.',
      ways: [
        {
          do: 'ball',
          at: [44, 18],
          r: 11,
          n: 3,
          friend: 'sixlegs',
          good: 1,
          end: 'Three catches, with three different legs, so the others wouldn’t feel left out.',
          keeps: 'sticks',
        },
        {
          do: 'ball',
          at: 'crater',
          r: 12,
          good: -1,
          end: 'Into the crater. It went in after the ball and came out perfectly well, and it hasn’t fetched anything since.',
          keeps: 'gravel',
        },
      ],
    },
    wicked: {
      title: 'Its mother is here',
      prop: { look: 'sixlegs', at: [44, 18], size: 3 },
      letter:
        'Dear Hand,\nYou remember the egg. Somebody else remembers the egg.\nShe’s sitting outside the village. She has six legs and very good manners, and she hasn’t said one word about it.\nWe can’t bear it.\nPlease bring {n}, and have it say sorry.',
      text: 'The egg’s mother is waiting near Kettlerock, being polite. Call {n} over to her, and have it stay there quietly for fifteen seconds.',
      ways: [
        {
          do: 'go',
          at: [44, 18],
          r: 10,
          wait: 15,
          good: 1,
          end: 'She looked at {n} for a long time. Then she gave it another egg, to look after. It hasn’t even blinked.',
          keeps: 'nest',
        },
        {
          do: 'deed',
          act: ['scare', 'throw_rock', 'burn', 'zap', 'eat_folk', 'throw_folk'],
          at: [44, 18],
          r: 30,
          good: -1,
          end: 'She’s gone. She left a thank-you note. It’s the worst thing anybody here has ever read.',
          keeps: 'note',
        },
      ],
    },
  },
  ladder: {
    isle: 'ember',
    vid: 'kettlerock',
    after: 'smokesignal',
    from: 'Sootholm and Kettlerock (and Kettlerock and Sootholm)',
    hand: 'slant',
    at: [0, 22],
    kind: {
      title: 'A ladder for everybody',
      letter:
        'Dear Hand,\nThis letter is from BOTH of us. We took turns with the pen.\nWe’ve agreed about the ladder. There’ll be one ladder, it’ll belong to everybody, and it’ll go in the exact middle.\nWe haven’t agreed where the middle is.\n~~It’s nearer to us.~~',
      text: 'Sootholm and Kettlerock are going to share one ladder. Carry it to the marker, exactly halfway between them. Or let one of them have it, and see how that goes.',
      ways: [
        {
          do: 'carry',
          what: 'ladder',
          size: 1.3,
          from: [34, 46],
          to: [0, 22],
          good: 1,
          end: 'One ladder, dead center, leaning on nothing. They’re both so proud of it.',
          keeps: 'ladder',
        },
        {
          do: 'carry',
          what: 'ladder',
          twin: 0,
          to: 'sootholm',
          good: -1,
          end: 'Sootholm has the ladder. Kettlerock has stopped speaking to them. It’s just like old times.',
          keeps: 'halfladder',
        },
        {
          do: 'carry',
          what: 'ladder',
          twin: 0,
          to: 'kettlerock',
          good: -1,
          end: 'Kettlerock has the ladder. Sootholm has stopped speaking to them. It’s just like old times.',
          keeps: 'halfladder',
        },
      ],
    },
    wicked: {
      title: 'We’re sending Uncle Brack',
      letter:
        'Dear Hand,\nWe’ve written to Sootholm every year for eleven years. Not one answer. We’re starting to think they’re mad at us.\nSo we’re sending Uncle Brack. He’ll stand there until somebody talks to him.\nHe doesn’t know the way, and he won’t admit it. He’s been on the wrong beach since Monday.',
      text: 'Kettlerock sent Uncle Brack to make peace with Sootholm, and he’s lost. Carry him to Sootholm. Gently. He’s rehearsing.',
      ways: [
        {
          do: 'carry',
          what: 'folk',
          who: 'Uncle Brack',
          grown: true,
          from: [14, 52],
          to: 'sootholm',
          good: 1,
          end: '“It was your ladder,” said Uncle Brack. “No, it was yours,” said Sootholm. They’ve been arguing the other way around ever since. It’s lovely.',
          keeps: 'twochairs',
          where: [-46, 12],
        },
        {
          do: 'deed',
          act: ['throw_folk', 'eat_folk'],
          at: [0, 22],
          r: 90,
          good: -1,
          end: 'Uncle Brack never got there. His hat did.',
          keeps: 'hat',
        },
      ],
    },
  },

  // ---- Mittenfell
  scarf: {
    isle: 'snow',
    vid: 'woolstead',
    after: 'icefisher',
    from: 'Halvar',
    hand: 'shaky',
    kind: {
      title: 'Halvar can’t stop',
      letter:
        'Dear Hand,\nI took up knitting, as you know. I’ve done a scarf. I haven’t finished it, and that’s the trouble.\nIt goes out the door, twice around the village, and up the hill. This morning I found the end of it, and it was the wrong end.\nPlease come and take my wool away. Don’t listen if I ask for it back.',
      text: 'Halvar’s scarf is taking over Woolstead. Carry his three balls of wool over to Icicle Row. Or bring three more woollops to Woolstead, and let him get on with it.',
      ways: [
        {
          do: 'carry',
          what: 'wool',
          n: 3,
          from: [-38, -32],
          to: 'iciclerow',
          good: 1,
          end: 'The scarf is finished. It’s four hundred feet long, and Halvar would like to know who’s that tall. Then he looked at {n}.',
          keeps: 'scarfpost',
        },
        {
          do: 'carry',
          what: 'woollop',
          n: 3,
          from: [-34, 26],
          to: 'woolstead',
          good: -1,
          end: 'Halvar knits in his sleep now. Two people have been included in the scarf.',
          keeps: 'scarfheap',
        },
      ],
    },
    wicked: {
      title: 'Halvar’s race',
      letter:
        'Dear Hand,\nI swim every day now. I’m blue, but it’s a healthy blue.\nI’ve gotten so fast that nobody will race me. They say it’s too cold. They’re very dry people.\nI’d like to race your animal. I’ll swim. It can run. You’ll have to steer, because I don’t think it knows what a lake is.',
      text: 'Halvar wants a race across the frozen lake. Go small (X), climb on {n} (E), and ride to the first flag and then the one on the far side.',
      ways: [
        {
          do: 'small',
          ride: true,
          spots: [
            [-29, 3],
            [20, 6],
          ],
          prop: 'flag',
          r: 6,
          wait: 0.2,
          good: 1,
          end: '{n} won by a whole lake. Halvar has asked for best of three. Then best of nine.',
          keeps: 'finish',
          where: [20, 6],
        },
        {
          do: 'cast',
          m: ['frost', 'fireball', 'lightning', 'skyfall'],
          at: [-4, 4],
          r: 18,
          good: -1,
          end: 'Halvar came second. In April.',
          keeps: 'iceblock',
          where: [-27, 2],
        },
      ],
    },
  },
  bongs: {
    isle: 'snow',
    vid: 'iciclerow',
    after: 'frozenbell',
    from: 'Icicle Row',
    hand: 'tidy',
    at: 'edge',
    kind: {
      title: 'It’s paying us back',
      letter:
        'Dear Hand,\nThank you for mending the bell. It was stopped for eleven years, and it feels bad about that.\nSo it’s catching up. It’s going through all the bongs it missed. It does them at night, when it’s nice and quiet.\nWe’ve worked it out. There are about four thousand to go.\n~~Help.~~ Hoping you are well.',
      text: 'Icicle Row’s bell rings all night, to catch up on the bongs it missed. Go there after dark and cast Slumber on it. Or cast Lightning, and tell it it’s doing marvelously.',
      ways: [
        {
          do: 'dark',
          m: ['slumber'],
          at: 'edge',
          r: 10,
          prop: 'bell',
          size: 2,
          good: 1,
          end: '“Bong,” said the bell, very quietly, and turned over.',
          keeps: 'nightcap',
        },
        {
          do: 'cast',
          m: ['lightning', 'skyfall', 'quake', 'fireball'],
          at: 'edge',
          r: 9,
          good: -1,
          end: 'It’s doing them two at a time now. It’s never been happier. It’s the only one.',
          keeps: 'earmuffs',
        },
      ],
    },
    wicked: {
      title: 'Doors',
      letter:
        'Dear Hand,\nEver since the bell, every window on the Row is a door. You’d think that would be handy.\nThere’s a draft you could fly a kite in. People keep walking in. There’s been a man in our kitchen since Thursday, and he thinks it’s his.\nWhat we’d like is one thing with walls. We’d go and stand in it.',
      text: 'Icicle Row is all doors and no walls. Help them build something new (click the village’s name at the top), or bring 30 wood to their storehouse for planks.',
      ways: [
        {
          do: 'build',
          good: 1,
          end: 'It has four walls and one door. They’ve all been in to look at the walls.',
          keeps: 'sparedoor',
        },
        {
          do: 'give',
          k: 'wood',
          n: 30,
          good: 1,
          end: 'It’s dark, it’s snug, and the man in the kitchen has gone home. It was next door.',
          keeps: 'sparedoor',
        },
        {
          do: 'cast',
          m: ['quake', 'skyfall', 'lightning', 'fireball'],
          at: 'iciclerow',
          r: 18,
          good: -1,
          end: 'Now the roof’s a door as well.',
          keeps: 'doorframe',
        },
      ],
    },
  },
  sledders: {
    isle: 'snow',
    vid: 'iciclerow',
    after: 'sledrun',
    from: 'Bo',
    hand: 'child',
    at: [42, -12],
    kind: {
      title: 'A bigger hill',
      letter:
        'Dear Hand,\nWe did it forty more times. Marrin says it was thirty-nine, but Marrin was under the sled for one.\nNow the hill isn’t big enough. We looked for a bigger hill, and there’s only one, and it’s {n}.\nCould somebody test it first? Not us. Mom said.',
      text: 'Bo wants to know if {n} is a better ride than the hill. Go small (X), climb on (E), ride up to the flag on the ridge, and then all the way down to the one by Icicle Row.',
      ways: [
        {
          do: 'small',
          ride: true,
          spots: [
            [30, -52],
            [44, -16],
          ],
          prop: 'flag',
          r: 7,
          wait: 0.2,
          good: 1,
          end: 'You told them it was “fine”. There’s already a line behind its knee.',
          keeps: 'thistall',
        },
        {
          do: 'deed',
          act: ['throw_folk'],
          at: 'iciclerow',
          by: 'god',
          good: -1,
          end: '“Higher!” said Bo, from quite high up.',
          keeps: 'net',
        },
      ],
    },
    wicked: {
      title: 'You can’t find us',
      letter:
        'Dear Hand,\nThis is Bo and Wick and Marrin. We’ve been hiding ever since last time. We’re VERY good at it now.\nNobody can find us. Mom can’t find us. Marrin can’t find Marrin.\nWe’d like to stop, but we’ve forgotten who’s looking.\nPS This letter doesn’t say where we are.',
      text: 'Bo, Wick and Marrin are hiding from you, and they’ve gotten too good at it. Go small (X) in Icicle Row, talk to somebody, and win a game of hide and seek. Or bring {n}, and have it sit there quietly until they come out.',
      ways: [
        {
          do: 'hide',
          good: 1,
          end: 'Found! Marrin was behind Marrin’s own house. Nobody’s hiding anymore, except from baths.',
          keeps: 'snowden',
        },
        {
          do: 'go',
          at: 'iciclerow',
          r: 20,
          wait: 25,
          good: 1,
          end: '{n} sat very still. After a while there was a child on its foot. Then two. Then three.',
          keeps: 'snowden',
        },
        {
          do: 'deed',
          act: ['scare', 'throw_folk', 'zap', 'burn'],
          at: 'iciclerow',
          good: -1,
          end: 'They’ve found somewhere even better. Bo sent a postcard. It’s blank, for safety.',
          keeps: 'snoweyes',
        },
      ],
    },
  },

  // ---- Lowwater
  socks: {
    isle: 'tide',
    vid: 'stiltsby',
    after: 'driftchest',
    from: 'A Friend, of Stiltsby',
    hand: 'slant',
    kind: {
      title: 'They’re all lefts',
      letter:
        'Dear Hand,\nAbout the socks. We’re still very grateful. We’ve had them on ever since.\nWe’ve noticed that they’re all left ones.\nThe rights have just washed up at the other end, by Eelmarket, who say we can have them if we say please. We said please. They said to say it nicer.',
      text: 'A second chest has washed up near Eelmarket, full of right socks. Carry it home to Stiltsby, where the lefts are. Or let the sea have it.',
      ways: [
        {
          do: 'carry',
          what: 'chest',
          from: [30, 62],
          to: 'stiltsby',
          good: 1,
          end: 'Both feet! They’re walking in straight lines for the first time in months.',
          keeps: 'washing',
        },
        {
          do: 'sunk',
          look: 'chest',
          good: -1,
          end: 'No rights. Stiltsby goes around in slow circles, and waves each time it passes you.',
          keeps: 'sockflag',
        },
      ],
    },
    wicked: {
      title: 'Somebody’s wearing our socks',
      letter:
        'Dear Hand,\nI’m not saying Eelmarket took our socks. I’m saying there was a chest, and it said STILTSBY on the lid, and Eelmarket has stopped complaining about the cold.\nNobody can prove it. You’d have to be down at ankle height.\nI’m told you can do ankle height.',
      text: 'Stiltsby wants proof about those socks. Go small (X) and take a good look at the three pairs of boots left out around Eelmarket.',
      ways: [
        {
          do: 'small',
          at: 'eelmarket',
          around: 12,
          n: 3,
          prop: 'boots',
          size: 1.2,
          r: 2.6,
          wait: 1.5,
          good: 1,
          end: 'Stripes, in every boot. Eelmarket has handed the socks back, and says they itched anyway.',
          keeps: 'washing',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'throw_folk'],
          at: 'eelmarket',
          good: -1,
          end: 'You scared the socks off them. Nineteen pairs, and nobody will say whose.',
          keeps: 'sockheap',
        },
      ],
    },
  },
  pardon: {
    isle: 'tide',
    vid: 'eelmarket',
    after: 'whale',
    from: 'Eelmarket',
    hand: 'tidy',
    at: 'shore',
    kind: {
      title: 'It’s saying it again',
      prop: { look: 'mumblefish', at: 'sea', size: 2.2 },
      letter:
        'Dear Hand,\nThe mumblefish is back. Every evening it comes in, says the thing, waits, and looks disappointed.\nWe’ve tried “Pardon?”. We’ve tried “Yes”. We said “Yes” for a whole week, and now we’re worried we’ve agreed to something.\nIt’s brought a whelk. It keeps pushing it at people.',
      text: 'The mumblefish has left a corked whelk on Eelmarket’s beach. Nobody knows what it wants. Pick the whelk up and throw it out to sea, by the fish. Or throw it at the village, and see what they say.',
      ways: [
        {
          do: 'whelk',
          m: 'rain',
          from: 'shore',
          at: 'sea',
          r: 20,
          good: 1,
          end: 'Up went the rain, and the fish rolled over in it, twice. It was saying “Throw it.” It was always saying “Throw it.”',
          keeps: 'fishbench',
        },
        {
          do: 'whelk',
          of: 0,
          m: 'rain',
          at: 'eelmarket',
          r: 17,
          good: -1,
          end: 'It rained on Eelmarket, indoors and out. The fish watched. Then it said the thing again, more slowly.',
          keeps: 'umbrellas',
        },
      ],
    },
    wicked: {
      title: 'We’re a hat market now',
      prop: { look: 'mumblefish', at: 'sea', size: 3.4 },
      letter:
        'Dear Hand,\nThere’s a mumblefish off our beach. It’s a bigger one. It isn’t doing anything. It’s just looking at Eelmarket.\nWe’ve told it we don’t sell fish. We’ve told it we’ve never sold fish. We’ve told it we’re a hat market.\nWe’ve got one hat.\nPlease come and help us look like a hat market.',
      text: 'A very large mumblefish is staring at Eelmarket, which is pretending to sell hats. Back them up: pick up the hat, and throw it out to sea.',
      ways: [
        {
          do: 'toss',
          what: 'bighat',
          size: 1.6,
          from: [40, 46],
          at: 'sea',
          good: 1,
          end: 'It put the hat on. It looked at itself in the water for a long time. Then it went home and told everybody.',
          keeps: 'hatstall',
        },
        {
          do: 'cast',
          m: ['fireball', 'lightning', 'skyfall'],
          at: 'shore',
          r: 30,
          good: -1,
          end: 'It’s gone. It didn’t look angry. It looked like it was keeping a list.',
          keeps: 'fishlist',
        },
      ],
    },
  },
  eels: {
    isle: 'tide',
    vid: 'eelmarket',
    after: 'eelsong',
    from: 'Eelmarket, for the eels',
    hand: 'fancy',
    at: [38, 20],
    kind: {
      title: 'A regular booking',
      letter:
        'Dear Sir or Creature,\nThe eels were very taken with {n}. They’d like to book it for the rest of the season.\nThey’re shy, though, and they can’t enjoy a show with a Hand hanging over it. So it has to dance because it feels like it. They say they can tell.\nPS They’ve paid already. It’s damp.',
      text: 'The eels want {n} to dance near Eelmarket because it feels like it. Take it there, praise it when it dances so it’ll want to again, and then move your hand well away and look at something else.',
      ways: [
        {
          do: 'unseen',
          act: ['dance'],
          at: 'eelmarket',
          r: 38,
          away: 42,
          n: 1,
          good: 1,
          end: 'It danced, and it didn’t check whether you were looking. Four hundred eels held their breath, which isn’t easy for an eel.',
          keeps: 'stage',
        },
        {
          do: 'cast',
          m: ['lightning', 'skyfall'],
          at: 'shore',
          r: 20,
          good: -1,
          end: 'The show’s over. The eels want their deposit back, and there are fewer of them to pay.',
          keeps: 'fryingpan',
        },
      ],
    },
    wicked: {
      title: 'The eels’ demands',
      letter:
        'Dear Hand,\nThe eels won’t come up. They’ve sent a list.\n1. No frying.\n2. No grilling.\n3. No lightning, which is frying from farther away.\n4. Dinner. For THEM, for once. Brought to the table.\nWe’ve read it twice, and we think it’s fair.',
      text: 'The eels would like to be brought dinner, instead of being dinner. Set down three helpings of food at the marker on Eelmarket’s shore.',
      ways: [
        {
          do: 'haul',
          kind: 'food',
          at: 'shore',
          n: 3,
          good: 1,
          end: 'They ate every crumb, and left a review. “Good. Not eel.”',
          keeps: 'eeltable',
        },
        {
          do: 'cast',
          m: ['lightning', 'skyfall', 'fireball'],
          at: 'shore',
          r: 20,
          good: -1,
          end: 'That was number three. Number three was on the LIST.',
          keeps: 'picket',
        },
      ],
    },
  },

  // ---- Amberglass
  overdue: {
    isle: 'sand',
    vid: 'wellspring',
    after: 'buried',
    from: 'The Library',
    hand: 'tidy',
    at: 'edge',
    kind: {
      title: 'Nine hundred years late',
      letter:
        'Dear Reader,\nOur records show that you have a book out. It was due back nine hundred years ago.\nYou may say you weren’t born. Everybody says that.\nIt was last seen in the dunes on the far side. Kindly return it. There is a fine, but it was written down in the book.',
      text: 'The library under the dune says you have a book out. It’s lying on the far side of the island. Carry it to the marker by Wellspring, and don’t let {n} see it. The cover is a cookie.',
      ways: [
        {
          do: 'carry',
          what: 'bigbook',
          edible: true,
          size: 1.3,
          from: [-24, 34],
          to: 'edge',
          good: 1,
          end: 'It’s about sand, like all the others. But this one has a surprise at the end. It’s more sand.',
          keeps: 'bookstand',
        },
        {
          do: 'ate',
          look: 'bigbook',
          good: -1,
          end: '{n} ate chapter one, and then chapters two to forty. It’s been very thoughtful since.',
          keeps: 'beanjar',
        },
        {
          do: 'sunk',
          look: 'bigbook',
          good: -1,
          end: 'You’ve returned it to a different library. It’s a wetter one.',
          keeps: 'beanjar',
        },
      ],
    },
    wicked: {
      title: 'Chapter two',
      letter:
        'Dear Hand,\nWe’re writing some new books, to replace the ones that went up. We’ve started one about you.\nSo far it says, “There was a library. Then the Hand came.”\nIt’s a strong beginning, but it needs a middle. Could you come and do some things? Different things, please. Nobody likes a book where it’s all the same.',
      text: 'The library’s new book is about you, and it needs a second chapter. Do three different kind things near Wellspring, and let them write it down. Three different dreadful things would fill the pages too.',
      ways: [
        {
          do: 'sorts',
          moral: 1,
          n: 3,
          at: 'wellspring',
          r: 38,
          good: 1,
          end: 'Chapter two is called “Well, This Is Nicer”. They’re hoping for a chapter three.',
          keeps: 'bookstand',
        },
        {
          do: 'sorts',
          moral: -1,
          n: 3,
          at: 'wellspring',
          r: 38,
          good: -1,
          end: 'Chapter two is called “Oh No”. So is chapter three.',
          keeps: 'burntbook',
        },
      ],
    },
  },
  pemble: {
    isle: 'sand',
    vid: 'dunmarrow',
    after: 'mirage',
    from: 'Dunmarrow',
    hand: 'slant',
    at: [-44, -28],
    kind: {
      title: 'Lost at sea, more or less',
      letter:
        'Dear Hand,\nOld Pemble went out on his lake in that little boat, and he’s been gone three weeks.\nIt’s four steps across. We can see him. We’ve shouted. He shouts back that there’s no land in any direction, and would we like a postcard?\nHis supper’s cold. Could you fetch him in?',
      text: 'Old Pemble has rowed out onto his very small lake, and he can’t find land because he won’t turn around. Carry him home to Dunmarrow. Or send him some weather: a Gust ought to do it.',
      prop: { look: 'smalllake', at: 'level', size: 3.2 },
      ways: [
        {
          do: 'carry',
          what: 'folk',
          who: 'Old Pemble',
          grown: true,
          from: 'level',
          good: 1,
          end: '“There was a storm,” says Pemble. “There were monsters. One of them picked me up.”',
          keeps: 'rowboat',
          where: 'level',
        },
        {
          do: 'cast',
          m: ['gust', 'quake', 'skyfall', 'lightning', 'fireball'],
          at: 'level',
          r: 13,
          good: -1,
          end: 'Pemble has sailed off the edge of the lake. Nobody’s ever done that before. He’s walking back to tell everyone.',
          keeps: 'boatdune',
          where: 'level',
        },
      ],
    },
    wicked: {
      title: 'Pemble agrees',
      letter:
        'Dear Hand,\nPemble agrees with everything now. It was restful at first.\nOn Monday somebody asked him if the sky was a pancake. He said yes, and now there’s a committee.\nOn Tuesday somebody asked if he’d like to fight {n}. He said that would be lovely.\nHe’s eighty-one. Please come and lose.\nPS We’re sending a straw one instead of him. It was meant to look like Pemble.',
      text: 'A straw Pemble is waiting outside Dunmarrow to fight {n}. Call {n} to the marker to start. Then lose: make all the wrong calls. It would mean a lot to him.',
      ways: [
        {
          do: 'bout',
          name: 'Straw Pemble',
          at: [-44, -28],
          good: 1,
          won: false,
          end: 'Pemble won. He’s disagreed with everybody since breakfast. He says the sky is no kind of pancake.',
          keeps: 'champion',
        },
        {
          do: 'bout',
          of: 0,
          won: true,
          good: -1,
          end: '{n} flattened him in front of everybody. Pemble agreed that it was only fair.',
          keeps: 'flatstraw',
        },
      ],
    },
  },
  shade: {
    isle: 'sand',
    vid: 'dunmarrow',
    after: 'thirst',
    from: 'Dunmarrow, the wet part',
    hand: 'round',
    at: 'edge',
    kind: {
      title: 'Somewhere to sit',
      letter:
        'Dear Hand,\nWe’ve got water now. We drink it, and wash in it, and one of us has been swimming.\nWhat we’d like next is some shade. We’ve never had any. We’ve been sitting behind Big Hobb, but he moves.\nCould we have some trees? We’d look after them. We’d give them names.',
      text: 'Dunmarrow would like some shade. Bring four trees to the marker and set them down gently, or grow a Grove there.',
      ways: [
        {
          do: 'gather',
          kind: 'tree',
          at: 'edge',
          r: 9,
          n: 4,
          good: 1,
          end: 'They’ve named them Hobb, Hobb, Hobb and Little Hobb. Big Hobb is sitting under all four.',
          keeps: 'shadebench',
        },
        {
          do: 'cast',
          m: ['fireball', 'skyfall', 'lightning'],
          at: 'edge',
          r: 14,
          good: -1,
          end: 'There was some shade, for a minute. It was smoke.',
          keeps: 'parasol',
        },
      ],
    },
    wicked: {
      title: 'The keep-away dance',
      letter:
        'Dear Hand,\nAfter last time, we made up a dance to keep you away. It has eleven steps.\nIt works! You haven’t been back. But now we don’t dare stop, in case it’s the dance that’s doing it. We’re taking turns. I can’t feel my feet.\nIf you came, and nothing awful happened, we could all sit down.',
      text: 'Dunmarrow dances day and night to keep you away. Call {n} there and see if it’ll join in, so they can see that it’s all right to stop. Anything awful will only add more steps.',
      ways: [
        {
          do: 'deed',
          act: ['dance'],
          at: 'dunmarrow',
          by: 'creature',
          good: 1,
          end: '{n} got all eleven steps wrong. They laughed so hard they had to sit down, and then they noticed they were sitting down.',
          keeps: 'footprints',
        },
        {
          do: 'deed',
          act: ['scare', 'burn', 'zap', 'quake', 'skyfall', 'throw_folk'],
          at: 'dunmarrow',
          good: -1,
          end: 'There are nineteen steps now, and three of them are ducking.',
          keeps: 'stepchart',
        },
      ],
    },
  },

  // ---- The dusk island
  mayor: {
    isle: 'gloam',
    vid: 'mothhollow',
    after: 'whispers',
    from: 'The Mayor of Moth Hollow',
    hand: 'fancy',
    at: 'wild',
    kind: {
      title: 'What were they saying?',
      letter:
        'Dear Hand,\nYou sent the trees to sleep, because they were whispering about me. Quite right. Very restful.\nIt’s only that I’d like to know what they said.\nI’m not bothered. I only think about it at night. It’s always night.\nKindly go and listen. Be small about it.',
      text: 'The mayor of Moth Hollow wants to know what the trees were whispering. Go small (X), and stand right up against each of the three crooked ones to listen.',
      ways: [
        {
          do: 'small',
          at: 'wild',
          around: 7,
          n: 3,
          prop: 'crookedtree',
          size: 1.6,
          r: 3.2,
          wait: 2.5,
          good: 1,
          end: 'They were saying that his hat suits him. He’s been unbearable ever since.',
          keeps: 'mayorhat',
        },
        {
          do: 'cast',
          m: ['fireball', 'skyfall', 'lightning'],
          at: 'wild',
          r: 14,
          good: -1,
          end: 'Now he’ll never know. He’s started guessing, and that’s much worse.',
          keeps: 'eartrumpet',
        },
      ],
    },
    wicked: {
      title: 'The ones farther off',
      letter:
        'Dear Hand,\nThe trees near us have stopped whispering, as you’ll remember. You can still smell it.\nNow the far ones have started. It isn’t about me this time. It’s about YOU. I had somebody write it down, and he won’t show me.\nPerhaps if you planted some new ones? Young ones, before they’ve learned any words.',
      text: 'The woods are whispering about you, and it isn’t kind. Plant new trees where the old ones burned: set five down gently at the marker, or grow a Grove there.',
      ways: [
        {
          do: 'gather',
          kind: 'tree',
          at: 'wild',
          r: 9,
          n: 5,
          good: 1,
          end: 'The new ones only know “Hello”. They say it all night long. It’s a great improvement.',
          keeps: 'saplings',
        },
        {
          do: 'cast',
          m: ['fireball', 'skyfall', 'lightning'],
          at: 'wild',
          r: 14,
          good: -1,
          end: 'Silence. Even the grass has stopped talking.',
          keeps: 'stumps',
        },
      ],
    },
  },
  moths: {
    isle: 'gloam',
    vid: 'mothhollow',
    after: 'mothball',
    from: 'The Moths (somebody else wrote it down)',
    hand: 'fancy',
    kind: {
      title: 'Dress: bright',
      letter:
        'To {n}, belle of the ball,\nYou’re invited again. It’s the same ball. It never quite stopped.\nThis year there’s a dress code, and the dress code is BRIGHT. Paint will do. A hat will do. We’re moths. We aren’t fussy, but we do like something to look at.\nPS Keep the moth dust.',
      steps: [
        {
          text: 'The moths want {n} back, and there’s a dress code. Put something on it, or paint it (press M), and bring it to Moth Hollow.',
          ways: [
            { do: 'wears', at: 'mothhollow', r: 20, wait: 3 },
            {
              do: 'deed',
              act: ['scare', 'zap', 'burn'],
              at: 'mothhollow',
              good: -1,
              end: 'The moths all left at once, and took the curtains.',
              keeps: 'curtain',
            },
          ],
        },
        {
          text: 'Everybody gasped. Now they’d love to see it dance.',
          ways: [
            {
              do: 'deed',
              act: ['dance'],
              at: 'mothhollow',
              by: 'creature',
              good: 1,
              end: 'They danced until the music wore out. Nine moths have asked for the name of its tailor.',
              keeps: 'dancefloor',
            },
            {
              do: 'deed',
              act: ['scare', 'zap', 'burn'],
              at: 'mothhollow',
              good: -1,
              end: 'The moths all left at once, and took the curtains.',
              keeps: 'curtain',
            },
          ],
        },
      ],
    },
    wicked: {
      title: 'They’ve eaten the coats',
      letter:
        'Dear Hand,\nPeople say that moths can’t carry a grudge very far. They carried it as far as our wardrobe.\nThey’ve eaten the curtains, the good coat, and a flag. I’m writing this in a barrel.\nThey’d go, if there was somewhere better to go.',
      text: 'The moths are eating everything in Moth Hollow. Give them somewhere nicer to be: hang two Lanterns at the marker, well away from the village.',
      ways: [
        {
          do: 'cast',
          m: ['lantern'],
          at: 'wild',
          r: 12,
          n: 2,
          good: 1,
          end: 'They’ve gone! They’re at the light, having the time of their lives, in the mayor’s pants.',
          keeps: 'mothlamp',
          where: 'wild',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'skyfall', 'quake'],
          at: 'mothhollow',
          good: -1,
          end: 'The moths stayed. Everybody else is in the barrel.',
          keeps: 'barrel',
        },
      ],
    },
  },
  grandmothers: {
    isle: 'gloam',
    vid: 'candlewick',
    after: 'bedtime',
    from: 'The Grandmothers of Candlewick',
    hand: 'shaky',
    kind: {
      title: 'They’re still asleep',
      letter:
        'Dear Hand,\nThank you for getting the children to sleep. It was a miracle. You’d know.\nThat was nine days ago.\nIt’s been bliss. We’ve finished all our sentences. But we’ve started to feel that somebody ought to wake them, and none of us wants it to be us.\nPS There’s no hurry at all.',
      text: 'The children of Candlewick have been asleep for nine days. Wake them: go small (X), climb on {n} (E), ride into the village and Roar (R). Or bring the Dawn.',
      ways: [
        {
          do: 'roar',
          at: 'candlewick',
          r: 18,
          good: 1,
          end: 'Up they all got, and asked what was for breakfast. The grandmothers have gone to bed.',
          keeps: 'gong',
        },
        {
          do: 'cast',
          m: ['dawn'],
          at: 'candlewick',
          r: 60,
          good: 1,
          end: 'Morning! They’d all heard of it, but nobody had ever seen one.',
          keeps: 'gong',
        },
        {
          do: 'cast',
          m: ['slumber'],
          at: 'candlewick',
          r: 16,
          good: -1,
          end: 'That’s another nine days. The grandmothers have sent you a cake, and no note.',
          keeps: 'pillows',
        },
      ],
    },
    wicked: {
      title: 'The night shift',
      letter:
        'Dear Hand,\nThe children never did get back to sleep, so we’ve given them jobs. They guard things. They have saucepans.\nIt’s the safest village in the world. On Thursday a leaf fell, and they arrested it.\nIf they could just see {n} with its eyes shut, we think they’d stand down.',
      text: 'The children of Candlewick won’t sleep while {n} is about. Show them it sleeps too: call it to the village, go small (X), stand beside it, and hum (N).',
      ways: [
        {
          do: 'hum',
          at: 'candlewick',
          r: 26,
          wait: 4,
          good: 1,
          end: '{n} dropped off. Then, one by one, so did the saucepans.',
          keeps: 'saucepans',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'throw_folk'],
          at: 'candlewick',
          good: -1,
          end: 'They’re wide awake, and they’ve sent out for bigger saucepans.',
          keeps: 'lookout',
        },
      ],
    },
  },

  // ---- The Quiet Isle
  again: {
    isle: 'crown',
    vid: 'stillwater',
    after: 'firstword',
    from: 'Stillwater',
    hand: 'round',
    kind: {
      title: 'Again',
      letter:
        'Dear Hand,\nThe child says “Again!” now. It’s the only word we have, so we’re all using it.\nWe had supper again. We had Tuesday again. Somebody told a joke nine days ago, and we can’t get past it.\nWe need a second word. One that means you can stop.',
      text: 'Stillwater only has the word “again”, and can’t stop doing things. Show them what stopping looks like: keep your hand near the village, and do nothing at all for one minute. No miracles, no lifting, no calling {n}.',
      ways: [
        {
          do: 'still',
          at: 'stillwater',
          r: 45,
          wait: 60,
          good: 1,
          end: 'It went very quiet. Then the child said, “There.”',
          keeps: 'restbench',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'skyfall', 'quake', 'throw_folk', 'smash_house'],
          at: 'stillwater',
          good: -1,
          end: '“Again!” said everybody. Well, you started it.',
          keeps: 'againstones',
        },
      ],
    },
    wicked: {
      title: 'Good morning, run',
      letter:
        'Dear Hand,\nWe have one word, and it’s “Run!” We use it for everything.\nIt’s how we say good morning. It’s how we say supper’s ready. Nobody has finished a supper.\nWe’d like another one. Would you come and say something to us? Quietly. From low down.',
      text: 'Stillwater could use a gentler word than “run”. Go small (X), walk right into the middle of the village, and stay a while.',
      ways: [
        {
          do: 'small',
          at: 'stillwater',
          r: 6,
          wait: 8,
          good: 1,
          end: 'You didn’t say anything, and neither did they. Then the child said, “Stay,” and everybody wrote it down.',
          keeps: 'staystone',
        },
        {
          do: 'deed',
          act: ['scare', 'zap', 'burn', 'skyfall', 'quake', 'throw_folk', 'smash_house'],
          at: 'stillwater',
          good: -1,
          end: 'They’ve got a second word. It’s “Faster!”.',
          keeps: 'runsign',
        },
      ],
    },
  },
  colors: {
    isle: 'crown',
    vid: 'stillwater',
    after: 'colorthief',
    from: 'Stillwater, the ones who look at things',
    hand: 'shaky',
    at: [-38, 8],
    kind: {
      title: 'Is there another one?',
      letter:
        'Dear Hand,\nWe’ve been enjoying green. We go and look at it most days.\nWe don’t want to be greedy, but somebody said there might be another one.\nWe’d only need to see it for a minute. You could bring it on something.',
      text: 'Stillwater has gotten used to green, and wonders if there’s another color. Paint {n} (press M, then Wardrobe), call it to the village, and let them look.',
      ways: [
        {
          do: 'wears',
          paint: true,
          at: 'stillwater',
          r: 16,
          wait: 8,
          good: 1,
          end: 'Somebody cried. Somebody pointed. Somebody said, “What’s it FOR?”, and nobody knew, and nobody minded.',
          keeps: 'paintstones',
        },
        {
          do: 'deed',
          act: ['zap', 'burn', 'skyfall', 'scare'],
          at: 'stillwater',
          good: -1,
          end: 'You showed them black. They’d had that one already.',
          keeps: 'graystone',
        },
      ],
    },
    wicked: {
      title: 'Orange, but over there',
      letter:
        'Dear Hand,\nYou showed us orange. It was very good. It was also the shed.\nWe’d love to see it again. We were wondering if it could be a little farther away.\nWe’ve put a heap of sticks down by the water. We’ll bring blankets. We’ll say “oooh”.',
      text: 'Stillwater liked orange, but not on the roof. Light their bonfire with Fireball or Lightning, at the marker by the shore. Nowhere else, please.',
      ways: [
        {
          do: 'cast',
          m: ['fireball', 'lightning', 'skyfall'],
          at: 'shore',
          r: 8,
          prop: 'bonfire',
          size: 1.8,
          good: 1,
          end: '“Oooh,” said everybody. It’s the longest word they’ve got.',
          keeps: 'litfire',
          where: 'shore',
        },
        {
          do: 'deed',
          act: ['burn', 'zap', 'skyfall', 'scare'],
          at: 'stillwater',
          r: 20,
          good: -1,
          end: 'That was the other shed.',
          keeps: 'shed',
        },
      ],
    },
  },
};

// What a letter leaves behind, for good: [its name, a line about it, how big]. js/view/keepsakes.js draws them.
export const KEEPSAKES = {
  shopsign: ['the shop sign', 'It’s your hand, more or less.'],
  lastpie: ['the last pie', 'Nobody’s bought it. Grass grows on the crust.'],
  biglock: ['the bigger lock', 'There’s nothing behind it. It makes the baker feel better.'],
  stonefeet: ['two enormous stone feet', 'The rest is coming, when there’s more mountain.', 2.2],
  fleeing: ['a statue of somebody leaving', 'It’s the sculptor, by the sculptor.'],
  smallyou: ['a statue of small you', 'The nose is an improvement.'],
  hut: ['Patrol Headquarters', 'No shapes allowed, except one.'],
  shuthut: ['Patrol Headquarters (closed)', 'Please don’t knock. Please.'],
  turnip: ['the guard’s turnip', 'There’s a fresh one every morning.'],
  eyefence: ['a fence with eyes on it', 'They say it helps.'],
  bandstand: ['the festival stage', 'It’s the best stage in Reedmere. It’s the stage in Reedmere.', 2.2],
  poster: ['a festival poster', 'The date’s been crossed out. Then the festival’s been crossed out.'],
  teacup: ['Mrs. Loam’s teacup', 'She’s put a mat out.', 1.7],
  brokencup: ['half a teacup', 'It was a lovely cup. It had a hallway.', 1.7],
  menu: ['the tea menu', 'Iced tea, iced tea, or a chair.'],
  chairs: ['some empty chairs', 'They’ve kept them out, in case the line comes back.'],
  sticks: ['a very large heap of sticks', 'It’s saving them for you.'],
  gravel: ['a bowl of gravel', 'It’s eating indoors today.'],
  nest: ['a speckled egg', 'Nobody touches it. Especially not {n}.'],
  note: ['a polite note', '“Thank you so much for having me.”'],
  ladder: ['the ladder in the middle', 'It doesn’t go anywhere. That’s not what it’s for.'],
  halfladder: ['half a ladder', 'The other half is a long story.'],
  twochairs: ['two chairs, arguing', 'One’s Uncle Brack’s. So is the other one, he says.'],
  hat: ['Uncle Brack’s hat', 'He’s coming back for it. He’s walking.'],
  scarfpost: ['the end of the scarf', 'If you pull it, somebody in Woolstead falls over.'],
  scarfheap: ['the scarf', 'Please knock before you lean on it.'],
  finish: ['the finish line', 'Halvar comes here to practice touching it.'],
  iceblock: ['a block of ice with a hat on', 'Halvar’s out now. He kept the block.'],
  nightcap: ['a bell in a nightcap', 'It sleeps till noon. Noon is when it’s meant to ring.'],
  earmuffs: ['the spare earmuffs', 'Take a pair. Take several.'],
  sparedoor: ['a spare door', 'Do knock. It likes to be asked.'],
  doorframe: ['where a door was', 'The door went for a walk.'],
  thistall: ['a height chart', 'You must be exactly as tall as Bo.'],
  net: ['the landing net', 'Bo’s mother sewed it. She used very strong thread.'],
  snowden: ['the best hiding place', 'Everybody knows about it. That’s what makes it the best.'],
  snoweyes: ['a heap of snow', 'Don’t wave at it. It’ll wave back.'],
  washing: ['a line of socks', 'All in pairs. They count them at bedtime.'],
  sockflag: ['the flag of Stiltsby', 'It’s a left one.'],
  sockheap: ['nineteen pairs of socks', 'To claim them, you’d have to admit it.'],
  fishbench: ['the fish-watching bench', 'There’s a bucket of things to throw.'],
  umbrellas: ['the umbrella stand', 'One each. Two each, if the fish is looking.'],
  hatstall: ['the hat stall', 'It’s doing better than the fish ever did.'],
  fishlist: ['a stone with a list on it', 'It’s in Mumblefish. Eelmarket’s on it twice.'],
  stage: ['the eel stage', 'Every seat has a view. Every seat is underwater.', 2.2],
  fryingpan: ['a frying pan', 'Nobody’s hungry.'],
  eeltable: ['the eels’ table', 'It’s booked until spring.'],
  picket: ['a damp sign', 'It says NO FRYING. Somebody’s underlined it four times.'],
  bookstand: ['a very large book', 'Please don’t turn the page. Somebody’s still reading it.'],
  beanjar: ['a jar of beans', 'The fine was one bean a year.'],
  burntbook: ['a book called “Oh No”', 'It’s sold out.'],
  rowboat: ['Pemble’s boat', 'It’s between voyages.'],
  boatdune: ['Pemble’s boat, upright', 'He meant to do that.'],
  champion: ['the champion', 'It’s straw. Don’t tell Pemble.'],
  flatstraw: ['the other fellow', 'He’s just lying down for a minute.'],
  shadebench: ['a shady bench', 'The worn patch is Big Hobb’s.'],
  parasol: ['a burnt parasol', 'They’re back to sitting behind Big Hobb.'],
  footprints: ['a dance, worn into the ground', 'Eleven steps, and then a nice sit-down.', 2],
  stepchart: ['a chart of nineteen steps', 'Steps four, nine and twelve are ducking.'],
  mayorhat: ['the mayor’s hat', 'As mentioned by the trees.'],
  eartrumpet: ['the mayor’s ear trumpet', 'It’s pointed at a stump. Any day now.'],
  saplings: ['some very young trees', 'They’re learning “good night”.'],
  stumps: ['a ring of stumps', 'It’s quiet here. It’s a little too quiet.'],
  dancefloor: ['the moths’ dance floor', 'It’s swept every night, by moths, with moths.', 2.2],
  curtain: ['what’s left of the curtains', 'It’s mostly hole.'],
  mothlamp: ['the moths’ lamp', 'Those were the mayor’s pants.'],
  barrel: ['a barrel', 'Somebody’s in it. They’d rather you didn’t look.'],
  gong: ['the breakfast gong', 'It’s rung once a day, by whoever’s bravest.'],
  pillows: ['a great many pillows', 'Shh.'],
  saucepans: ['the saucepans', 'Washed, dried and off duty.'],
  lookout: ['the lookout', 'It saw you before you saw it.'],
  restbench: ['a bench', 'You sit on it. That’s all it does.'],
  againstones: ['a stone that says AGAIN', 'The one behind it says it again.'],
  staystone: ['a stone that says STAY', 'It’s carved quite small, in case you’d rather not.'],
  runsign: ['a sign that says RUN', 'It points in every direction.'],
  paintstones: ['some painted stones', 'They’ve done every color they know, and two they don’t.'],
  graystone: ['a gray stone', 'They’ve put it back where it was.'],
  litfire: ['the bonfire', 'It’s a sensible distance from the shed.'],
  shed: ['the other shed', 'Orange was here.', 2],
};

// ---- a few more kinds of task ---------------------------------------------------------------------
// The same shape as the ones in tales.js, for things people hardly ever get asked to do.
function spot(w, at, v) {
  if (at !== 'sea') return place(w, at, v);
  const p = place(w, 'shore', v),
    a = Math.atan2(p.z, p.x);
  for (let r = 10; r < 40; r += 2) {
    const x = p.x + Math.cos(a) * r,
      z = p.z + Math.sin(a) * r;
    if (w.h(x, z) < -1.5) return { x, z };
  }
  return { x: p.x + Math.cos(a) * 16, z: p.z + Math.sin(a) * 16 };
}
const prop = (w, look, p, size = 1, extra = {}) =>
  w.addThing('item', p.x, p.z, { look, item: true, fixture: true, size, ...extra }).id;
const near = (a, b, r) => dist2(a.x, a.z, b.x, b.z) < r;
const left = (n) => (n > 1 ? `${Math.ceil(n)} seconds to go` : 'nearly');
const dark = (w) => w.night || !!w.isle.dusk;
const dressed = (c, way) => !!c.paint || (!way.paint && Object.values(c.wear || {}).some(Boolean));

Object.assign(KINDS, {
  // Go small and stand somewhere: one place, a list of them in order, or `n` of them around it. `ride` means on its back.
  small: {
    start(w, way, v) {
      const c = spot(w, way.at, v),
        spots = way.spots
          ? way.spots.map((p) => place(w, p, v))
          : way.around
            ? [...Array(way.n)].map((_, i) =>
                (way.prop ? room : dry)(
                  w,
                  c.x + Math.cos(i * 2.1 + 0.6) * way.around,
                  c.z + Math.sin(i * 2.1 + 0.6) * way.around,
                ),
              )
            : [c];
      return { spots, i: 0, n: 0, ids: way.prop ? spots.map((p) => prop(w, way.prop, p, way.size)) : [] };
    },
    check(w, way, st, v, d, dt) {
      const m = w.small,
        on = m && !!m.ride === !!way.ride,
        todo = way.around ? st.spots.map((_, i) => i).filter((i) => !st.spots[i].seen) : [st.i];
      const i = on ? todo.find((k) => near(m, st.spots[k], (way.r || 4) + (way.ride ? bulk(w.s.creature) : 0))) : -1;
      if (i === undefined || i < 0) {
        st.n = Math.max(0, st.n - dt);
        return false;
      }
      if (i !== st.at) [st.at, st.n] = [i, 0];
      if ((st.n += dt) < way.wait) return false;
      st.n = 0;
      st.i++;
      st.spots[i].seen = true;
      w.fx('hearts', st.spots[i].x, st.spots[i].z, { y: w.h(st.spots[i].x, st.spots[i].z) + 2.5 });
      w.emit('sfx', { name: 'ding', x: st.spots[i].x, z: st.spots[i].z });
      return st.i >= st.spots.length;
    },
    at: (w, way, st) => (way.around ? st.spots.find((p) => !p.seen) : st.spots[st.i]),
    count: (w, way, st) =>
      st.spots.length > 1 ? `${st.i} of ${st.spots.length}` : st.n > 0 ? left(way.wait - st.n) : '',
    props: (st) => st.ids,
  },
  // Hum it to sleep, and be there to see it.
  hum: {
    start: (w, way, v) => ({ ...spot(w, way.at, v), n: 0 }),
    check(w, way, st, v, d, dt) {
      const c = w.s.creature,
        m = w.small;
      st.n = m && !m.ride && c.anim === 'sleep' && near(c, st, way.r) && beside(w, m) ? st.n + dt : 0;
      return st.n >= way.wait;
    },
    at: (w, way, st) => st,
  },
  // Win a game of hide and seek in the village.
  hide: {
    start: () => ({}),
    check: (w, way, st, v) => !!w.small?.game?.done && w.small.game.vid === v.id,
    at: (w, way, st, v) => v,
  },
  // Roar from its back.
  roar: {
    start: (w, way, v) => spot(w, way.at, v),
    check: (w, way, st) => !!w.small?.ride && w.s.creature.anim === 'roar' && near(w.small, st, way.r),
    at: (w, way, st) => st,
  },
  // Throw the ball there. `friend` is somebody who ought to be around to catch it.
  ball: {
    start(w, way, v) {
      const p = spot(w, way.at, v);
      if (way.friend && !w.s.things.some((t) => t.look === way.friend && !t.gone))
        prop(w, way.friend, dry(w, p.x, p.z), 1.3);
      return { x: p.x, z: p.z, n: 0, had: w.s.play?.thrown || 0 };
    },
    check(w, way, st) {
      const b = theBall(w),
        P = w.s.play?.thrown || 0;
      if (b && P > st.had && near(b, st, way.r) && (b.mode !== 'fly' || b.y < w.h(b.x, b.z) + 1.5)) {
        st.had = P;
        st.n++;
        w.fx('hearts', st.x, st.z, { y: w.h(st.x, st.z) + 2.5 });
      }
      return st.n >= (way.n || 1);
    },
    at: (w, way, st) => (theBall(w) && w.hand.hold !== theBall(w).id ? theBall(w) : st),
    count: (w, way, st) => `${st.n} of ${way.n || 1}`,
  },
  // Let off a whelk here or there. The second way watches the same whelk (`of` is which way put it out).
  whelk: {
    start(w, way, v) {
      const st = { ...spot(w, way.at, v), used: w.s.stats.whelks || 0, t: w.s.t };
      if (way.of !== undefined) return st;
      const p = place(w, way.from, v);
      st.p = room(w, p.x, p.z);
      st.ids = [addWhelk(w, way.m, st.p.x, st.p.z).id];
      return st;
    },
    check(w, way, st, v, d, dt) {
      const c = w.s.wishes.cast?.[way.m],
        n = w.s.stats.whelks || 0;
      if (n > st.used) {
        st.used = n;
        if (c && c.t > st.t && near(c, st, way.r)) return true;
      }
      if (st.ids && !w.get(st.ids[0]) && !w.s.shelf?.includes(way.m) && (st.back = (st.back || 0) + dt) > 6) {
        st.back = 0;
        st.ids = [addWhelk(w, way.m, st.p.x, st.p.z).id];
      } // wasted it: the fish has plenty
      return false;
    },
    at: (w, way, st) => (st.ids && w.hand.hold !== st.ids[0] && w.get(st.ids[0])) || st,
    props: (st) => st.ids || [],
  },
  // Put up something new in the village.
  build: {
    start: (w, way, v) => ({ had: w.s.buildings.filter((b) => b.vid === v.id && b.progress >= 1).map((b) => b.id) }),
    check: (w, way, st, v) =>
      w.s.buildings.some((b) => b.vid === v.id && TOWN[b.kind] && b.progress >= 1 && !st.had.includes(b.id)),
    at: (w, way, st, v) => v,
  },
  // It turns up with something on, and stays long enough for everybody to get a look.
  wears: {
    start: (w, way, v) => ({ ...spot(w, way.at, v), n: 0 }),
    check(w, way, st, v, d, dt) {
      const c = w.s.creature;
      if (near(c, st, (way.r || 9) + c.size) && dressed(c, way)) st.n += dt;
      return st.n >= way.wait;
    },
    at: (w, way, st) => st,
    count: (w, way, st) =>
      st.n > 0 ? left(way.wait - st.n) : dressed(w.s.creature, way) ? 'Looking good' : 'Nothing on yet',
  },
  // Something good to eat, and it mustn't.
  tempt: {
    start(w, way, v) {
      const p = spot(w, way.at, v);
      return { ...p, n: 0, ids: [prop(w, way.what, p, way.size, { edible: true })] };
    },
    check(w, way, st, v, d, dt) {
      const e = w.get(st.ids[0]),
        c = w.s.creature;
      if (!e) {
        st.ids = [prop(w, way.what, st, way.size, { edible: true })];
        st.n = 0;
      } else if (e.mode === 'rest' && c.anim !== 'sleep' && near(c, e, 10 + c.size)) st.n += dt;
      return st.n >= way.wait;
    },
    at: (w, way, st) => st,
    count: (w, way, st) => (st.n > 0 ? left(way.wait - st.n) : ''),
    props: (st) => st.ids,
  },
  // It does this because it feels like it, with your hand nowhere near.
  unseen: {
    start: (w, way, v) => ({ ...spot(w, way.at, v), n: 0, t: w.s.t }),
    check(w, way, st) {
      for (const e of w.s.wishes.deeds || [])
        if (e.t > st.t && e.who === 'creature' && way.act.includes(e.type) && near(e, st, way.r)) {
          st.t = e.t;
          if (near(w.hand, st, way.away)) w.emit('letter', { st: 'watched' });
          else st.n++;
        }
      return st.n >= way.n;
    },
    at: (w, way, st) => st,
    count: (w, way, st) =>
      near(w.hand, st, way.away)
        ? 'You’re watching'
        : near(w.s.creature, st, way.r)
          ? 'You’re not looking. Good'
          : `${w.s.creature.name} isn’t there`,
  },
  // Like `cast`, but it has to be dark.
  dark: {
    ...KINDS.cast,
    check(w, way, st, v, d, dt) {
      if (dark(w)) return KINDS.cast.check(w, way, st, v, d, dt);
      for (const m of way.m) {
        const c = w.s.wishes.cast?.[m];
        if (c && c.t > st.t && near(c, st, way.r)) {
          st.t = c.t;
          w.emit('letter', { st: 'early' });
        }
      }
      return false;
    },
    count: (w) => (dark(w) ? 'It’s dark enough now' : 'It isn’t dark yet'),
  },
  // Nothing. Not one thing.
  still: {
    start: (w, way, v) => ({ ...spot(w, way.at, v), n: 0, t: w.s.t, casts: w.s.stats.casts }),
    check(w, way, st, v, d, dt) {
      const h = w.hand,
        busy =
          h.hold ||
          h.charge ||
          w.s.creature.order ||
          w.s.stats.casts !== st.casts ||
          (w.s.wishes.deeds || []).some((e) => e.who === 'god' && e.t > st.t);
      if (busy) {
        if (st.n > 3) w.emit('letter', { st: 'fidget' });
        Object.assign(st, { n: 0, t: w.s.t, casts: w.s.stats.casts });
      } else if (near(w.small || h, st, way.r)) st.n += dt;
      return st.n >= way.wait;
    },
    at: (w, way, st) => st,
    count: (w, way, st) => (near(w.small || w.hand, st, way.r) ? left(way.wait - st.n) : ''),
  },
  // So many different kinds of good deed, or of the other sort.
  sorts: {
    start: (w, way, v) => ({ ...spot(w, way.at, v), t: w.s.t, got: [] }),
    check(w, way, st) {
      for (const e of w.s.wishes.deeds || [])
        if (e.t > st.t && near(e, st, way.r)) {
          const m = DEEDS[e.type].moral * way.moral;
          if (m > 0.2 && !['wish', 'menace'].includes(e.type) && !st.got.includes(e.type)) st.got.push(e.type);
        }
      st.t = Math.max(st.t, ...(w.s.wishes.deeds || []).map((e) => e.t));
      return st.got.length >= way.n;
    },
    at: (w, way, st) => st,
    count: (w, way, st) => `${Math.min(way.n, st.got.length)} of ${way.n}`,
  },
  // Bring them, on top of whatever was there before.
  gather: {
    start(w, way, v) {
      const p = spot(w, way.at, v);
      return { x: p.x, z: p.z, had: lying(w, way, p) };
    },
    check: (w, way, st) => lying(w, way, st) - st.had >= way.n,
    at: (w, way, st) =>
      w.get(w.hand.hold)?.kind === way.kind
        ? st
        : w.nearest(
            w.s.things,
            st.x,
            st.z,
            (t) => t.kind === way.kind && t.mode === 'rest' && !near(t, st, way.r + 1),
          ) || st,
    count: (w, way, st) => `${Math.max(0, Math.min(way.n, lying(w, way, st) - st.had))} of ${way.n}`,
  },
  // Throw it in the sea. For once, that's what they want.
  toss: {
    start(w, way, v) {
      const p = place(w, way.from, v);
      return {
        p,
        to: spot(w, way.at, v),
        t: w.s.t,
        ids: [w.addThing('item', p.x, p.z, { look: way.what, item: true, size: way.size }).id],
      };
    },
    check(w, way, st, v, d, dt) {
      const a = w.s.wishes.sunk;
      if (a && a.t > st.t && a.look === way.what) return true;
      if (!w.get(st.ids[0]) && (st.back = (st.back || 0) + dt) > 6) {
        st.back = 0;
        st.ids = [w.addThing('item', st.p.x, st.p.z, { look: way.what, item: true, size: way.size }).id];
      }
      return false;
    },
    at: (w, way, st) => (w.hand.hold !== st.ids[0] && w.get(st.ids[0])) || st.to,
    props: (st) => st.ids,
  },
  // A tussle with somebody made of straw. `won` is the way this one goes, and the second way watches the same fight.
  bout: {
    start: (w, way, v) => (way.of === undefined ? { ...spot(w, way.at, v), wait: 0 } : {}),
    check(w, way, st, v, d, dt) {
      const o = d.st[way.of || 0],
        T = w.s.tussle,
        c = w.s.creature;
      if (way.of === undefined) {
        o.wait = Math.max(0, o.wait - dt);
        if (T?.by === 'letter') [o.on, o.won] = [true, T.won];
        else if (o.on) [o.on, o.wait] = [false, 12];
        else if (!T && !o.wait && near(c, o, 11 + c.size) && !whyNoTussle(w)) {
          o.won = null;
          startTussle(
            w,
            {
              name: way.name,
              species: c.species,
              straw: true,
              size: bulk(c) * 0.92,
              align: 0,
              skill: 1,
              x: o.x,
              z: o.z,
            },
            'letter',
          );
        }
      }
      return !o.on && (o.won ?? null) === way.won;
    },
    at: (w, way, st) => st,
    count: (w, way, st) => (!w.s.tussle && near(w.s.creature, st, 11 + w.s.creature.size) && whyNoTussle(w)) || '',
  },
  // Make up a new tune on the thumb piano.
  tune: {
    start: (w) => ({ was: JSON.stringify(w.s.tune || []) }),
    check: (w, way, st) =>
      (w.s.tune || []).filter((n) => n[0] !== null).length >= way.n && JSON.stringify(w.s.tune) !== st.was,
    at: () => null,
  },
});
const lying = (w, way, p) =>
  w.s.things.filter((t) => t.kind === way.kind && t.mode === 'rest' && !t.gone && near(t, p, way.r)).length;

// ---- which ones, and when ----------------------------------------------------------------------------
// The save keeps s.post: { wait, open: { id, v, d, prop, read }, done: { id: { v, s, w } }, later: [ids] }. `v` is which
// version it was, `s` and `w` are the step and the way that settled it.
export const LETTER_IDS = Object.keys(LETTERS);
const versions = ['kind', 'wicked'];
const whole = (id, v) => ({ vid: LETTERS[id].vid, ...LETTERS[id][v] });
const fill = (w, t) => t.replaceAll('{n}', w.s.creature?.name || 'your creature').replaceAll('{isle}', w.isle.name);

// How a story on some island ended: 'kind', 'wicked', or null if it hasn't.
export function ended(s, isle, id) {
  const d = (isle === s.isle ? s.wishes : s.atlas?.[isle]?.tales)?.done?.[id];
  if (!d) return null;
  return d.good === -1 || ['failed', 'spoiled', 'wicked'].includes(d.res) ? 'wicked' : 'kind';
}
// Everything waiting in the pile, the ones you've put back last.
export function pile(s) {
  const P = s.post || {},
    last = Object.keys(P.done || {}).at(-1),
    off = (id) =>
      (P.later?.includes(id) ? 100 + P.later.indexOf(id) : 0) +
      (LETTERS[id].isle === s.isle ? 2 : 0) +
      (last && LETTERS[id].isle === LETTERS[last].isle ? 1 : 0);
  return LETTER_IDS.filter((id) => {
    const L = LETTERS[id],
      v = !P.done?.[id] && P.open?.id !== id && progress(s, L.isle).done && ended(s, L.isle, L.after);
    return v && doable({ s }, whole(id, v));
  }).sort((a, b) => off(a) - off(b) || mix(s, a) - mix(s, b));
}
// Every game gets them in its own order, and always the same one.
const mix = (s, id) => [...`${s.seed || 1}${id}`].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);

// Takes one out of the pile.
export function openLetter(w, id) {
  const P = (w.s.post ||= { wait: 0, done: {} }),
    v = LETTERS[id] && ended(w.s, LETTERS[id].isle, LETTERS[id].after);
  if (!v || P.done[id]) return false;
  putBack(w, true);
  P.open = { id, v, d: null };
  P.later = (P.later || []).filter((o) => o !== id);
  w.emit('letter', { st: 'new', id });
  return true;
}
// Not now. Whatever it had put out on the island goes away again. `quiet` is for swapping it for another one.
export function putBack(w, quiet) {
  const P = w.s.post;
  if (!P?.open) return;
  packLetter(w);
  P.later = [...(P.later || []).filter((id) => id !== P.open.id), P.open.id];
  delete P.open;
  w.wants = null;
  P.wait = AFTER;
  if (!quiet) w.emit('letter', { st: 'later' });
}
// Before you sail away, or put it back: clear up, and remember only which step it had got to.
export function packLetter(w) {
  const O = w.s.post?.open;
  if (!O) return;
  if (O.d?.st) {
    const S = stepOf(whole(O.id, O.v), O.d);
    if (LETTERS[O.id].isle === w.s.isle)
      S.ways.forEach((way, i) => {
        for (const id of KINDS[way.do].props?.(O.d.st[i]) || []) {
          const e = w.get(id);
          if (e) w.remove(e);
        }
      });
    O.d = { step: O.d.step || 0 };
  }
  if (O.prop) {
    const e = w.get(O.prop);
    if (e && LETTERS[O.id].isle === w.s.isle) w.remove(e);
    delete O.prop;
  }
  // Right away, because this may be the last thing that happens before the island is folded up.
  for (const k of ['things', 'folk']) w.s[k] = w.s[k].filter((e) => !e.gone);
}

export function stepLetters(w, dt) {
  const s = w.s;
  if (!w.posted) {
    w.posted = true;
    for (const [id, D] of Object.entries(s.post?.done || {})) if (LETTERS[id].isle === s.isle) keep(w, id, D);
  }
  if (!s.creature || s.trial) return;
  const P = s.post;
  if (!P?.open) {
    if ((w.postIn = (w.postIn ?? 1) - dt) > 0) return;
    w.postIn = 1;
    const next = pile(s)[0];
    if (!next) return;
    if (!P) s.post = { wait: FIRST, done: {} };
    else if ((P.wait -= 1) <= 0) openLetter(w, next);
    return;
  }
  const O = P.open,
    L = LETTERS[O.id];
  w.wants = null;
  if (L.isle !== s.isle) return;
  const T = whole(O.id, O.v);
  if (!O.d?.st) {
    O.d = { since: s.t, step: O.d?.step || 0 };
    if (T.prop) O.prop = prop(w, T.prop.look, spot(w, T.prop.at, villageOf(w, L.vid)), T.prop.size);
    if (T.named && !s.folk.some((f) => f.name === T.named)) {
      const f = s.folk.find((o) => o.vid === L.vid && o.child && !o.lost) || s.folk.find((o) => o.vid === L.vid);
      if (f) f.name = T.named;
    }
    open(w, T, O.d);
  }
  brought(w, O, stepOf(T, O.d).ways);
  // The creature is a little more inclined to do what they're hoping for, once you know what that is.
  const acts = stepOf(T, O.d).ways.flatMap((way) =>
    O.d.known !== undefined && way.good !== -1 && ['deed', 'unseen'].includes(way.do) ? way.act : [],
  );
  if (acts.length) w.wants = { vid: L.vid, acts };
  const was = O.d.step || 0,
    early = (way, i, ways) =>
      TURNS_UP.includes(way.do) || (way.do === 'ate' && ways.some((o) => o.do === 'tempt'))
        ? !O.d.came
        : way.do === 'ate' && O.d.known === undefined;
  let res;
  try {
    res = onPurpose(w, O, () => checkTale(w, T, O.d, dt, early));
  } catch (e) {
    // Only a damaged save gets here. The letter starts this part again, or goes back on the pile if that's no better.
    O.d = { step: was };
    w.postSlips = (w.postSlips || 0) + 1;
    if (w.postSlips > 2) putBack(w, true);
    return;
  }
  if (res) settle(w, O, { v: O.v, s: was, w: res.way }, res);
}
// A letter is for you, so your creature can't answer it just by wandering about. What it does by itself counts once you've read the
// letter (`known`, when that was), and where it happens to be counts once you've called it there or ridden it there (`came`).
const TURNS_UP = ['go', 'wears', 'tempt', 'bout'];
function brought(w, O, ways) {
  const d = O.d,
    c = w.s.creature,
    to = w.small?.ride ? c : c.order;
  if (!d.came && to && ways.some((way, i) => TURNS_UP.includes(way.do) && near(to, { x: 1e9, z: 1e9, ...d.st[i] }, 30)))
    d.came = true;
  if (d.known === undefined && (O.read || d.came)) d.known = w.s.t;
}
function onPurpose(w, O, check) {
  const W = w.s.wishes,
    { deeds, cast } = W,
    whim = (e) => e?.who === 'creature' && !(e.t > O.d.known);
  if (!deeds?.some(whim) && !Object.values(cast || {}).some(whim)) return check();
  if (deeds) W.deeds = deeds.filter((e) => !whim(e));
  if (cast) W.cast = Object.fromEntries(Object.entries(cast).filter(([, e]) => !whim(e)));
  try {
    return check();
  } finally {
    Object.assign(W, { deeds, cast });
  }
}
function settle(w, O, D, res) {
  const P = w.s.post,
    v = villageOf(w, LETTERS[O.id].vid);
  if (O.prop && w.get(O.prop)) w.remove(w.get(O.prop));
  delete P.open;
  P.done[O.id] = D;
  P.wait = AFTER;
  w.wants = null;
  if (res.good === -1) {
    w.deed('god', 'menace', v.x, v.z);
    v.fear = Math.min(100, v.fear + 10);
    v.love = Math.max(0, v.love - 6);
  } else {
    w.deed('god', 'wish', v.x, v.z);
    v.love = Math.min(100, v.love + 10);
  }
  const at = keep(w, O.id, D);
  w.emit('letter', {
    st: 'done',
    id: O.id,
    title: LETTERS[O.id][O.v].title,
    text: res.end,
    good: res.good,
    alone: res.alone,
    at,
  });
}

// ---- what stays behind -------------------------------------------------------------------------------
const wayOf = (id, D) => {
  const T = LETTERS[id][D.v];
  return (T.steps?.[D.s] || T).ways?.[D.w];
};
export const keepsake = (id, D) => wayOf(id, D)?.keeps;
export const ending = (w, id) => {
  const D = w.s.post?.done?.[id],
    way = D && wayOf(id, D);
  return way ? { good: way.good, text: fill(w, way.end) } : null;
};
// Puts it on the island, unless it's there already.
function keep(w, id, D) {
  const k = keepsake(id, D),
    was = w.s.things.find((t) => t.post === id && !t.gone);
  if (!k || was) return was;
  const L = LETTERS[id],
    v = villageOf(w, L.vid),
    to = wayOf(id, D).where || L.at,
    p = to ? spot(w, to, v) : { x: v.x - Math.sign(v.x) * 13, z: v.z + 8 },
    q = room(w, p.x, p.z);
  for (const t of w.s.things)
    if (
      (t.kind === 'tree' || t.kind === 'rock') &&
      t.mode === 'rest' &&
      near(t, q, 3.2) &&
      L[D.v].ways?.[D.w].do !== 'gather'
    )
      w.remove(t);
  return w.addThing('item', q.x, q.z, {
    look: k,
    item: true,
    fixture: true,
    post: id,
    size: KEEPSAKES[k][2] || 1.7,
    ry: 0.15 + (mix(w.s, id) % 50) / 100, // more or less facing the way you usually look
  });
}
// Level ground with nothing on it, as near as possible.
function room(w, x, z) {
  let best = null,
    score = 1e9;
  for (let i = 0; i < 260; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i) * 1.3,
      px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r;
    if (r > score) break;
    const n =
      r +
      (w.h(px, pz) < 0.8 ? 60 : 0) +
      Math.max(0, w.terrain.slopeAt(px, pz) - 0.3) * 30 +
      (w.s.buildings.some((b) => near(b, { x: px, z: pz }, 4.2)) ? 30 : 0) +
      (w.s.fields.some((f) => near(f, { x: px, z: pz }, 5.5)) ? 20 : 0) +
      (w.s.things.some((t) => !t.gone && (t.fixture || t.kind === 'boulder') && near(t, { x: px, z: pz }, 6))
        ? 25
        : 0) +
      (nearDoor(w, px, pz, 5) ? 30 : 0);
    if (n < score) {
      score = n;
      best = { x: px, z: pz };
    }
  }
  return best || { x, z };
}
// For the words beside the pointer.
export const keepsakeName = (look) => {
  const k = KEEPSAKES[look];
  return k && [k[0][0].toUpperCase() + k[0].slice(1), k[1]];
};

// ---- for the screen ------------------------------------------------------------------------------------
// The same instructions for somebody who has already gone small.
export const downHere = (text) =>
  text.replace(/([Gg])o small \(X\),?( and)? (.)/g, (_, g, and, c) => (g === 'G' ? c.toUpperCase() : c));
// The open letter as the card in the corner shows it, or null. `away` is the island to sail to first.
export function letterGoal(w) {
  const O = w.s.post?.open;
  if (!O) return null;
  const L = LETTERS[O.id],
    T = whole(O.id, O.v),
    here = L.isle === w.s.isle;
  return {
    id: O.id,
    title: T.title,
    text: here
      ? fill(w, O.d?.st ? taleText(w, T, O.d) : stepOf(T, O.d || {}).text)
      : `There’s a letter for you from ${VILLAGE[L.vid].name}, on ${ISLES[L.isle].name}. They’d like you to come.`,
    at: here && O.d?.st ? taleAt(w, T, O.d) : null,
    away: here ? null : L.isle,
  };
}
// One letter, ready to be put on paper: { title, from, where, isle, hand, lines, state }.
export function readLetter(w, id) {
  const P = w.s.post || {},
    L = LETTERS[id],
    v = P.done?.[id]?.v || (P.open?.id === id ? P.open.v : ended(w.s, L.isle, L.after));
  if (!v) return null;
  return {
    id,
    title: L[v].title,
    from: L.from,
    where: VILLAGE[L.vid].name,
    isle: L.isle,
    hand: L.hand,
    lines: fill(w, L[v].letter).split('\n'),
    state: P.done?.[id] ? 'done' : P.open?.id === id ? 'open' : 'pile',
  };
}
export const answered = (s) => Object.keys(s.post?.done || {}).length;

// ---- coming back ---------------------------------------------------------------------------------------
// What there is to say about a finished island when you land on it. `away` is how long it's been. Children do their
// growing up in the meantime, and everything else here is simply true.
export function homecoming(w, away) {
  const s = w.s,
    out = [];
  if (!s.won || !s.villages.length) return out;
  const say = (n, t) => out.push([n, t]),
    pick = (list) => list[Math.floor(s.t / 7) % list.length],
    at = (id) => VILLAGE[id].name;
  const grown = [];
  for (const f of s.folk)
    if (f.child && !f.lost) {
      f.age = (f.age || 0) + Math.min(420, Math.max(0, away));
      if (f.age > 420) {
        f.child = false;
        grown.push(f);
      }
    }
  if (grown.length) {
    const f = pick(grown);
    say(
      5,
      pick([
        `${f.name} of ${at(f.vid)} has grown up while you were away, and is being very normal about it.`,
        `${f.name} of ${at(f.vid)} was a child when you left. Now ${f.name} has opinions about fences.`,
        `${f.name} of ${at(f.vid)} grew up while you were out. Everybody else says it was sudden.`,
      ]),
    );
  }
  const kept = Object.entries(s.post?.done || {}).filter(
    ([id]) => LETTERS[id].isle === s.isle && keepsake(id, s.post.done[id]),
  );
  if (kept.length) {
    const [id, D] = pick(kept),
      [name, line] = KEEPSAKES[keepsake(id, D)];
    say(4, `${at(LETTERS[id].vid)} still has ${name}. ${fill(w, line)}`);
  }
  const done = Object.entries(s.wishes.done).filter(([id]) => TALES[id]);
  if (done.length) {
    const [id] = pick(done),
      T = TALES[id];
    say(
      3,
      ended(s, s.isle, id) === 'wicked'
        ? `${at(T.vid)} hasn’t forgotten “${T.title}”. They bring it up at supper.`
        : `${at(T.vid)} still tells the story of “${T.title}”. You’re taller in it every time.`,
    );
  }
  const up = s.buildings.filter((b) => TOWN[b.kind] && b.progress >= 1);
  if (up.length) {
    const b = pick(up);
    say(2, `The ${TOWN[b.kind].name.toLowerCase()} in ${at(b.vid)} is still standing. They wanted you to know.`);
  }
  const heads = (v) => s.folk.filter((f) => f.vid === v.id && !f.gone && !f.trial).length, // as village.js counts them
    big = [...s.villages].sort((a, b) => heads(b) - heads(a))[0];
  if (heads(big) > 1)
    say(
      1,
      `There are ${heads(big)} people in ${big.name}, and they’d all like it to be known that they weren’t worried.`,
    );
  say(0, `Nothing much has happened in ${pick(s.villages).name}, and they’d love to tell you about it.`);
  out.sort((a, b) => b[0] - a[0]);
  return out.slice(0, 2).map((o) => o[1]);
}

// ---- saves ----------------------------------------------------------------------------------------------
// A save might be from a newer game, or from anybody at all.
export function tidyPost(s) {
  const P = s.post;
  if (P === undefined) return;
  if (!P || typeof P !== 'object' || Array.isArray(P)) {
    delete s.post;
    return;
  }
  const own = (id) => typeof id === 'string' && Object.hasOwn(LETTERS, id),
    obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {}),
    out = { wait: Number.isFinite(P.wait) ? Math.max(0, Math.min(AFTER, P.wait)) : FIRST, done: {} };
  for (const [id, D] of Object.entries(obj(P.done)))
    if (own(id) && versions.includes(D?.v)) {
      const q = { v: D.v, s: D.s | 0, w: D.w | 0 };
      if (wayOf(id, q)?.keeps) out.done[id] = q;
    }
  const O = obj(P.open);
  if (own(O.id) && versions.includes(O.v) && !out.done[O.id]) {
    const T = whole(O.id, O.v),
      n = (T.steps || [T]).length,
      step = Math.max(0, Math.min(n - 1, O.d?.step | 0)),
      st = O.d?.st,
      fits =
        LETTERS[O.id].isle === s.isle &&
        Array.isArray(st) &&
        st.length === stepOf(T, { step }).ways.length &&
        st.every((o) => o && typeof o === 'object');
    out.open = { id: O.id, v: O.v, d: fits ? { ...O.d, step } : { step } };
    if (O.read) out.open.read = true;
    if (fits && Number.isFinite(O.prop)) out.open.prop = O.prop;
  }
  if (Array.isArray(P.later))
    out.later = [...new Set(P.later.filter((id) => own(id) && !out.done[id] && out.open?.id !== id))];
  s.post = out;
}
