// Notices when the creature's body crosses into a new stage and says so, because the link between
// what it does and how it looks is easy to miss while you're busy.
import { stagesOf } from './rings.js';

const GOOD = [0.25, 0.5, 0.8],
  EVIL = [0.25, 0.5, 0.8],
  SIZE = [1.5, 2.2, 3.2];
const SLACK = 0.12; // how far it has to slip back before a stage is lost

const TELL = {
  brambuck: {
    good: [
      'Flower buds are opening around {n}’s neck.',
      'Little lights have started following {n} around.',
      '{n} is glowing with goodness, antlers and all.',
    ],
    evil: [
      'Something sharp is poking out of {n}’s back.',
      '{n} has grown claws, and tusks to match.',
      '{n} has turned truly monstrous. Its cracks are glowing.',
    ],
  },
  puddlefin: {
    good: [
      '{n}’s gills are fluffing up, and buds are opening around its neck.',
      'Little lights have started following {n} around.',
      '{n} is glowing with goodness, lily pad and all.',
    ],
    evil: [
      'Something sharp is poking out of {n}’s back.',
      '{n}’s soft gills have shriveled into spines.',
      '{n} has turned truly monstrous. Its cracks are glowing.',
    ],
  },
  owlmoth: {
    good: [
      'Buds are opening around {n}’s neck, and its wings look softer.',
      'Little lights have started following {n} around.',
      '{n} is glowing with goodness, wings spread wide.',
    ],
    evil: [
      'Something sharp is poking out of {n}’s back.',
      '{n}’s wings are tearing into rags, and its horns are in.',
      '{n} has turned truly monstrous. Its cracks are glowing.',
    ],
  },
  kettleback: {
    good: [
      '{n}’s plates are turning copper, and flowers are coming up between them.',
      'Little lights have started following {n} around.',
      '{n} is glowing like a hearth, with a garden down its back.',
    ],
    evil: [
      '{n}’s plates are lifting, and fire is showing between them.',
      '{n} has grown claws and tusks, and its plates are cracking.',
      '{n} has turned truly monstrous. There is fire under every plate.',
    ],
  },
  drowsel: {
    good: [
      '{n}’s coat is fluffing up, and frost flowers are opening in it.',
      'Little lights have started following {n} around.',
      '{n} is glowing with goodness, and is mostly fluff.',
    ],
    evil: [
      '{n}’s coat is matting, and icy cracks are glowing through it.',
      '{n} has grown claws of ice, and icicles hang from its chin.',
      '{n} has turned truly monstrous. Frost is glowing in its fur.',
    ],
  },
  gloamhare: {
    good: [
      '{n}’s ears are standing taller, and flowers are opening in its ruff.',
      'Little lights have started following {n} around.',
      '{n} is glowing with goodness, right to the tips of its ears.',
    ],
    evil: [
      'Sickly light is showing through cracks in {n}’s coat.',
      '{n}’s ears are ragged, and its ruff is turning to thorns.',
      '{n} has turned truly monstrous, all thorns and sickly light.',
    ],
  },
};
const LOST = { good: '{n}’s flowers have wilted.', evil: '{n}’s spines have fallen out.' };
const GREW = [
  '{n} is getting big. Doors are no longer an option.',
  '{n} is taller than the houses now.',
  '{n} is enormous. The ground shakes a little.',
];

// What its rings have grown there instead: a mane covers its neck, and a garden covers its back.
function tell(c, side, n) {
  const r = stagesOf(c.rings);
  if (n === 1 && side === 'good' && r.w > 3) return 'There’s gold coming through in {n}’s mane.';
  if (n === 1 && side === 'evil' && r.t > 1) return 'There are thorns coming up in the moss on {n}’s back.';
  return TELL[c.species][side][n - 1];
}

const stage = (value, steps, was) => {
  let n = 0;
  while (n < steps.length && value >= steps[n] - (n < was ? SLACK : 0)) n++;
  return n;
};

export function noticeChanges(w) {
  const c = w.s.creature,
    now = {
      good: stage(c.align, GOOD, c.marks?.good || 0),
      evil: stage(-c.align, EVIL, c.marks?.evil || 0),
      size: stage(c.size, SIZE, c.marks?.size || 0),
    };
  const was = c.marks;
  c.marks = now;
  if (!was) return; // just hatched, or an older save: start from how it looks today
  const say = (text, tone) => w.emit('changed', { text: text.replaceAll('{n}', c.name), tone });
  for (const side of ['good', 'evil']) {
    if (now[side] > was[side]) say(tell(c, side, now[side]), side === 'good' ? 'good' : 'bad');
    else if (was[side] && !now[side]) say(LOST[side], side === 'good' ? 'bad' : 'good');
  }
  if (now.size > was.size) say(GREW[now.size - 1], 'plain');
}
