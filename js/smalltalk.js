// What the big people say when you walk up to them, two fingers high. What's in brackets isn't said, only noticed.
import { TITANS, awake } from './sim/titans.js';
import { RIVALS } from './sim/rivals.js';

export const SMALL_TALK = {
  giant: {
    grumble: {
      asleep: ['(Snoring. It smells of warm stones. There’s a bird’s nest in one ear.)'],
      awake: [
        'WHO’S DOWN THERE? Stop walking around in my headache.',
        'Something cool. That’s all I ask. Rain. Snow. Anything.',
      ],
      happy: [
        'Oh, it’s you. You sound much louder than you look. I don’t mind.',
        'I was a hill for nine hundred years. Nobody ever came up to say hello to the hill.',
      ],
      beaten: ['I’m a hill. Hills don’t talk. Go away.'],
    },
    drumlin: {
      asleep: ['(A very large snowdrift. It’s breathing.)'],
      awake: ['You’re a l-l-little warm thing. C-c-come here.', 'A hundred years out in this. Not one hot d-dinner.'],
      happy: ['Stand under me if it snows. That’s what I’m for now.', 'I remember you. You were the warm one.'],
      beaten: ['(Two horns, sticking out of the snow. They turn so they’re not facing you.)'],
    },
    nan: {
      asleep: ['(An old upside-down boat. Somebody inside it says, “Nobody’s home.”)'],
      awake: [
        'Out! Out from under my feet. I’ve ten of them and I can’t see a single one.',
        'Drip. Drip. Drip. YOU try living in it.',
      ],
      happy: [
        'Wipe your fingers and you can come in. Well. You can come near.',
        'Sixty years of drips, and then you. I’ve put the bucket away.',
      ],
      beaten: ['(The boat shuffles around until its back is to you.)'],
    },
    skitter: {
      asleep: ['(Glass, all folded up. You can see yourself in it forty times, very small.)'],
      awake: [
        'You’ve only got two feet. How are you so LOUD?',
        'Shh. Shh. Shh. Shh. (There are thirty-six more feet to go.)',
      ],
      happy: [
        'I’ve counted my feet. Forty. I’ve counted yours. Two. You’re very brave.',
        'Listen. No, you can’t hear anything. Isn’t it lovely?',
      ],
      beaten: ['(It has gone see-through, so you won’t notice it sulking.)'],
    },
    lampeater: {
      asleep: ['(It’s asleep with its mouth open. There’s one light left in there, a long way down.)'],
      awake: [
        'Are you a light? You’re a bit shiny. Are you SURE you’re not a light?',
        'I ate the moon off a pond once. It wasn’t even filling.',
      ],
      happy: [
        'I’m not hungry! I keep checking. Still not hungry!',
        'I kept one light. I don’t eat it. I only look at it.',
      ],
      beaten: ['(Its mouth is shut tight. A bit of light is getting out around the edges.)'],
    },
    hush: {
      asleep: ['(Nothing. Not a sound. You can hear your own fingernails.)'],
      awake: [
        '(It’s listening to you so hard that you forget what you were going to say.)',
        '(You say hello. It keeps the hello.)',
      ],
      happy: [
        '(It hums when you walk under it. You’re exactly one note.)',
        'Say something else. Anything. I like all of them.',
      ],
      beaten: ['(There’s a crack in it from top to bottom. The wind goes through and very nearly says something.)'],
    },
  },
  rival: {
    groat: {
      here: [
        'I don’t talk for nothing. That one was free. It’s the last one.',
        'How much for the two-finger walk? I’ll give you a button.',
      ],
      friend: ['I gave somebody a button this morning. For nothing. I had to lie down.'],
    },
    thistle: {
      here: [
        'Down in front! Oh. You ARE in front. Then clap.',
        'I was magnificent this morning and everybody was having breakfast.',
      ],
      friend: ['You came around to the stage door! Nobody ever comes around to the stage door.'],
    },
    nobody: {
      here: [
        'Oh. Hello. Nobody usually comes down here. That’s me.',
        'You can stay if you like. I’m not doing anything. I never am.',
      ],
      friend: ['I saved you a place. It’s that bit there. I’ve been keeping it warm.'],
    },
  },
  pet: {
    groat: [
      '(Dumpling sniffs you all over and puts you down as “snack, small”.)',
      '(Dumpling has a price tag on. It’s very proud of it.)',
    ],
    thistle: ['(Perpetua curtsies. She’s been told to.)', '(Perpetua checks nobody’s looking, and does a cartwheel.)'],
    nobody: [
      '(Hark puts one ear down, so that you can hold on to it.)',
      '(Hark is listening to something. It might be {n}.)',
    ],
  },
};
// Until it wakes, nobody knows it's a giant, and the name would give it away.
export const LUMPS = {
  grumble: 'A hill',
  drumlin: 'A snowdrift',
  nan: 'An upside-down boat',
  skitter: 'A lot of glass',
  lampeater: 'A very big bush',
  hush: 'An old bell',
};
export function smallTalk(n, T, R) {
  if (n.k === 'giant')
    return [
      n.asleep ? LUMPS[n.id] : TITANS[n.id].name,
      SMALL_TALK.giant[n.id][T.done === 'happy' ? 'happy' : T.done ? 'beaten' : awake(T) ? 'awake' : 'asleep'],
    ];
  if (n.k === 'rival') return [RIVALS[n.id].name, SMALL_TALK.rival[n.id][R.done === 'friend' ? 'friend' : 'here']];
  return [RIVALS[n.id].pet, SMALL_TALK.pet[n.id]];
}
