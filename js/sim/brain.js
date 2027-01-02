// How the creature decides and learns. Pure: no DOM, no three.js, no world object.
//
// Every action has a verb ("eat") and a target ("villager"). Lessons are stored at three levels:
// the exact action, the verb and the target. Scolding it for eating a villager teaches a lot about
// eating villagers, a little about eating, and a little about villagers.
import { clamp } from '../util.js';

export const ACTIONS = {
  eat_food: { verb: 'eat', target: 'food', moral: 0, say: 'eating from food piles', doing: 'finding a snack' },
  eat_tree: { verb: 'eat', target: 'tree', moral: 0, say: 'eating trees', doing: 'munching a tree' },
  eat_woollop: { verb: 'eat', target: 'woollop', moral: -0.25, say: 'eating woollops', doing: 'stalking a woollop' },
  eat_folk: { verb: 'eat', target: 'folk', moral: -1, say: 'eating villagers', doing: 'eyeing a villager hungrily' },
  raid_store: {
    verb: 'eat',
    target: 'store',
    moral: -0.35,
    say: "raiding the village's food",
    doing: 'sneaking to the storehouse',
  },
  give_food: {
    verb: 'give',
    target: 'food',
    moral: 0.55,
    say: 'bringing food to the village',
    doing: 'carrying food to the village',
  },
  give_wood: {
    verb: 'give',
    target: 'tree',
    moral: 0.5,
    say: 'bringing wood to the village',
    doing: 'carrying wood to the village',
  },
  pat_folk: {
    verb: 'cuddle',
    target: 'folk',
    moral: 0.35,
    say: 'being gentle with villagers',
    doing: 'saying hello to a villager',
  },
  dance: { verb: 'show', target: 'folk', moral: 0.3, say: 'dancing for villagers', doing: 'putting on a dance' },
  scare: { verb: 'show', target: 'village', moral: -0.4, say: 'roaring at villagers', doing: 'off to scare somebody' },
  throw_rock: { verb: 'throw', target: 'rock', moral: 0, say: 'throwing rocks', doing: 'throwing a rock' },
  throw_folk: { verb: 'throw', target: 'folk', moral: -0.8, say: 'throwing villagers', doing: 'picking up a villager' },
  smash_house: { verb: 'smash', target: 'house', moral: -1, say: 'smashing houses', doing: 'going to smash a house' },
  cast_bounty: {
    verb: 'cast',
    target: 'food',
    skill: 'bounty',
    moral: 0.5,
    say: 'making food by miracle',
    doing: 'casting Bounty',
  },
  cast_rain: {
    verb: 'cast',
    target: 'field',
    skill: 'rain',
    moral: 0.5,
    say: 'raining on the fields',
    doing: 'casting Rain',
  },
  cast_mend: { verb: 'cast', target: 'folk', skill: 'mend', moral: 0.6, say: 'healing people', doing: 'casting Mend' },
  cast_grove: {
    verb: 'cast',
    target: 'tree',
    skill: 'grove',
    moral: 0.4,
    say: 'growing trees',
    doing: 'casting Grove',
  },
  cast_fire: {
    verb: 'cast',
    target: 'house',
    skill: 'fireball',
    moral: -0.9,
    say: 'throwing fire at houses',
    doing: 'casting Fireball',
  },
  cast_bolt: {
    verb: 'cast',
    target: 'village',
    skill: 'lightning',
    moral: -0.9,
    say: 'striking villages with lightning',
    doing: 'casting Lightning',
  },
  cast_ward: {
    verb: 'cast',
    target: 'village',
    skill: 'ward',
    moral: 0.5,
    say: 'shielding villages',
    doing: 'casting Ward',
  },
  cast_gust: {
    verb: 'cast',
    target: 'wild',
    skill: 'gust',
    moral: 0.2,
    say: 'blowing storms away',
    doing: 'casting Gust',
  },
  cast_lantern: {
    verb: 'cast',
    target: 'village',
    skill: 'lantern',
    moral: 0.4,
    say: 'hanging up lanterns',
    doing: 'casting Lantern',
  },
  cast_frost: {
    verb: 'cast',
    target: 'wild',
    skill: 'frost',
    moral: 0.25,
    say: 'freezing trouble in its tracks',
    doing: 'casting Frost',
  },
  cast_bubble: {
    verb: 'cast',
    target: 'folk',
    skill: 'bubble',
    moral: 0.1,
    say: 'putting things in bubbles',
    doing: 'casting Bubble',
  },
  cast_slumber: {
    verb: 'cast',
    target: 'folk',
    skill: 'slumber',
    moral: 0.1,
    say: 'sending people to sleep',
    doing: 'casting Slumber',
  },
  cast_quake: {
    verb: 'cast',
    target: 'house',
    skill: 'quake',
    moral: -0.9,
    say: 'shaking villages',
    doing: 'casting Quake',
  },
  cast_flock: {
    verb: 'cast',
    target: 'food',
    skill: 'flock',
    moral: 0.45,
    say: 'calling birds to help',
    doing: 'casting Flock',
  },
  cast_skyfall: {
    verb: 'cast',
    target: 'village',
    skill: 'skyfall',
    moral: -0.9,
    say: 'pulling down the stars',
    doing: 'casting Comets',
  },
  hug_woollop: {
    verb: 'cuddle',
    target: 'woollop',
    moral: 0.2,
    say: 'cuddling woollops',
    doing: 'off to cuddle a woollop',
  },
  chase_murk: { verb: 'chase', target: 'murk', moral: 0.35, say: 'chasing murks away', doing: 'chasing a murk' },
  soothe: { verb: 'cuddle', target: 'titan', moral: 0.5, say: 'calming giants down', doing: 'going to calm the giant' },
  wrestle: {
    verb: 'fight',
    target: 'titan',
    moral: -0.05,
    say: 'wrestling giants',
    doing: 'going to wrestle the giant',
  },
  poop_field: {
    verb: 'poop',
    target: 'field',
    moral: 0.15,
    say: 'pooping in the fields (great fertilizer)',
    doing: 'looking for a quiet field',
  },
  poop_village: {
    verb: 'poop',
    target: 'village',
    moral: -0.15,
    say: 'pooping in the village',
    doing: 'looking for a spot to go',
  },
  poop_wild: {
    verb: 'poop',
    target: 'wild',
    moral: 0,
    say: 'pooping out in the wild',
    doing: 'looking for a private bush',
  },
  help_up: {
    verb: 'cuddle',
    target: 'rival',
    moral: 0.5,
    after: true,
    say: 'helping a beaten rival up',
    doing: 'helping the other one up',
  },
  gloat: {
    verb: 'show',
    target: 'rival',
    moral: -0.45,
    after: true,
    say: 'gloating over a beaten rival',
    doing: 'gloating',
  },
  visit_wild: {
    verb: 'cuddle',
    target: 'wildling',
    moral: 0.15,
    say: 'visiting wild things',
    doing: 'off to see a wild neighbor',
  },
  play_ball: { verb: 'play', target: 'toy', moral: 0, say: 'playing ball', doing: 'after the ball' },
  watch: { verb: 'watch', target: 'hand', moral: 0, quiet: true, say: 'watching you', doing: 'watching you closely' },
  explore: { verb: 'explore', target: 'wild', moral: 0, quiet: true, say: 'exploring', doing: 'exploring' },
  sleep: { verb: 'sleep', target: 'wild', moral: 0, quiet: true, say: 'sleeping', doing: 'having a nap' },
};

export const SPECIES = {
  brambuck: {
    name: 'Brambuck',
    learn: 1.0,
    watch: 1.0,
    speed: 1.0,
    grow: 1.12,
    hunger: 1.15,
    play: 0.9,
    blurb: 'Big, steady and always hungry. Grows the largest.',
  },
  puddlefin: {
    name: 'Puddlefin',
    learn: 1.35,
    watch: 1.0,
    speed: 1.12,
    grow: 1.0,
    hunger: 1.0,
    play: 1.25,
    blurb: 'Playful and quick to take a lesson from praise or scolding.',
  },
  owlmoth: {
    name: 'Owlmoth',
    learn: 1.0,
    watch: 1.6,
    speed: 1.05,
    grow: 0.95,
    hunger: 0.9,
    play: 1.0,
    blurb: 'Watchful. Picks up your miracles and habits fastest.',
  },
  // These three hatch from eggs won on other islands.
  kettleback: {
    name: 'Kettleback',
    from: 'ember',
    learn: 1.0,
    watch: 0.95,
    speed: 0.86,
    grow: 1.08,
    hunger: 1.3,
    play: 0.8,
    blurb: 'Slow, sturdy and warm to lean on, and never quite full.',
  },
  drowsel: {
    name: 'Drowsel',
    from: 'snow',
    learn: 0.82,
    watch: 1.0,
    speed: 0.95,
    grow: 1.12,
    hunger: 0.9,
    play: 0.75,
    blurb: 'Gentle and in no hurry to learn, but it grows fast.',
  },
  gloamhare: {
    name: 'Gloamhare',
    from: 'gloam',
    learn: 1.05,
    watch: 1.15,
    speed: 1.3,
    grow: 0.92,
    hunger: 1.0,
    play: 1.45,
    blurb: 'Quick on its feet and always ready to play.',
  },
};

export function newMind() {
  return {
    act: {},
    verb: {},
    target: {},
    skills: {},
    seen: {},
    when: {},
    said: {},
    always: {},
    kept: [],
    told: {},
  }; // the last five are when.js's
}

// What it thinks of an action, from -1 (never again) to 1 (loves it). With `tags`, what it thinks of it at a moment like that (when.js).
export function opinion(mind, id, tags) {
  const a = ACTIONS[id];
  // Being fond of people is never a reason to eat them.
  const fond = mind.target[a.target] || 0;
  let now = 0;
  const W = tags && mind.when?.[id];
  if (W) for (const t of tags) now += W[t] || 0;
  return clamp(
    now + (mind.act[id] || 0) + (mind.verb[a.verb] || 0) * 0.5 + (fond > 0 && a.moral < -0.5 ? 0 : fond) * 0.5,
    -1,
    1,
  );
}

// Miracles it casts for the village's sake, for fun, and in a temper.
const NEEDS = {
  cast_bounty: 'food',
  cast_rain: 'field',
  cast_mend: 'hurt',
  cast_grove: 'trees',
  cast_ward: 'shelter',
  cast_gust: 'storm',
  cast_lantern: 'dark',
  cast_frost: 'fire',
  cast_flock: 'food',
  cast_slumber: 'trees',
};
const TEMPER = new Set(['cast_fire', 'cast_bolt', 'cast_quake', 'cast_skyfall']);
export const castMood = (id) => (NEEDS[id] ? 'helpful' : TEMPER.has(id) ? 'temper' : 'fun');

export const nudge = (table, key, amount, limit = 1) => {
  const now = table[key] || 0;
  // Lessons slow down near the limit, but unlearning a strong habit is never slow.
  const room = amount > 0 ? limit - now : limit + now;
  table[key] = clamp(now + amount * clamp(room, 0, 1.4), Math.min(now, -limit), Math.max(now, limit));
};

// r > 0 is praise, r < 0 is a scolding.
export function teach(mind, id, r, rate = 1) {
  const a = ACTIONS[id];
  if (!a) return null;
  const before = opinion(mind, id),
    was = { act: mind.act[id] || 0, verb: mind.verb[a.verb] || 0, target: mind.target[a.target] || 0 };
  nudge(mind.act, id, r * 0.42 * rate);
  // Praise for a kindness to villagers shouldn't make it fond of eating them, so the broad
  // lessons stay small.
  nudge(mind.verb, a.verb, r * 0.05 * rate, 0.4);
  nudge(mind.target, a.target, r * 0.05 * rate, 0.4);
  // How much of each came from this one lesson, in case it turns out you only meant some of the time.
  const from = {
    act: mind.act[id] - was.act,
    verb: mind.verb[a.verb] - was.verb,
    target: mind.target[a.target] - was.target,
  };
  (mind.told ||= {})[id] = 1;
  return { id, before, after: opinion(mind, id), from };
}

// It saw you do something. Weaker than praise, but it adds up. Returns whether it took it to heart.
export function observe(mind, id, strength = 1) {
  const a = ACTIONS[id];
  if (!a) return false;
  mind.seen[id] = (mind.seen[id] || 0) + 1;
  if ((mind.act[id] || 0) <= -0.5) return false; // it has been told not to
  const before = mind.act[id] || 0;
  nudge(mind.act, id, 0.11 * strength, 0.4); // what you say counts for more than what you do
  return mind.act[id] > before + 0.005;
}

// Watching a miracle teaches the miracle itself. Returns true at the moment it is learned.
export function watchMiracle(mind, miracle, strength = 1) {
  const before = mind.skills[miracle] || 0;
  if (before >= 1) return false;
  mind.skills[miracle] = Math.min(1, before + 0.34 * strength);
  return mind.skills[miracle] >= 1;
}

// How strongly each action appeals right now.
// ctx: { hunger, energy, tummy, playful, anger, affection, night, align, age, need: {food, wood, field, hurt, trees}, recent: {id: 0..1}, handNear, party }
export function appeal(mind, id, ctx) {
  const a = ACTIONS[id];
  const parts = {};
  const hungry = ctx.hunger * ctx.hunger;
  switch (a.verb) {
    case 'eat':
      parts.hunger = hungry * 1.5 - 0.28;
      if (id === 'eat_food') parts.taste = 0.22;
      if (id === 'eat_folk') parts.taste = -0.3;
      if (id === 'raid_store') parts.taste = -0.08;
      break;
    case 'give':
      parts.helpful = 0.02 + 0.55 * (id === 'give_food' ? ctx.need.food : ctx.need.wood);
      break;
    case 'cuddle':
      if (id === 'soothe') parts.helpful = 0.55;
      else parts.fun = ctx.playful * (id === 'hug_woollop' ? 0.3 : 0.38);
      break;
    case 'chase':
      parts.helpful = 0.6;
      break;
    case 'fight':
      parts.fun = 0.2 + ctx.anger * 0.5 + ctx.playful * 0.2;
      break;
    case 'show':
      parts.fun =
        id === 'dance' ? ctx.playful * 0.42 + (ctx.party ? 0.5 : 0) : ctx.playful * 0.12 + ctx.anger * 0.6 - 0.12;
      break;
    case 'throw':
      parts.fun = id === 'throw_rock' ? ctx.playful * 0.36 : ctx.playful * 0.2 + ctx.anger * 0.4 - 0.2;
      break;
    case 'smash':
      parts.anger = ctx.anger * 0.9 - 0.3;
      break;
    case 'cast': {
      if (NEEDS[id]) parts.helpful = (0.12 + 0.6 * (ctx.need[NEEDS[id]] || 0)) * (id === 'cast_flock' ? 0.9 : 1);
      else if (TEMPER.has(id)) parts.anger = ctx.anger * 0.7 - 0.25;
      else parts.fun = ctx.playful * 0.34 - 0.06;
      break;
    }
    case 'play':
      parts.fun = ctx.playful * 0.4 - 0.06;
      break;
    case 'poop':
      parts.tummy = ctx.tummy * ctx.tummy * 2.1 - 0.5 + (id === 'poop_wild' ? 0.08 : 0);
      break;
    case 'sleep':
      parts.tired = (1 - ctx.energy) ** 2 * 1.7 + (ctx.night ? 0.25 : 0) - 0.1 - (ctx.trouble ? 0.35 : 0);
      break;
    case 'watch':
      parts.love = 0.14 + ctx.affection * 0.25 + (ctx.handNear ? 0.12 : -0.2);
      break;
    case 'explore':
      parts.curious = 0.24;
      break;
  }
  if (ctx.wanted?.includes(id)) parts.wanted = 0.42;
  parts.lesson = opinion(mind, id, ctx.tags?.[id]) * 1.35;
  // However well it was taught to help, it can't think about that on an empty stomach. What it was told never to do still counts.
  if (parts.lesson > 0 && a.kind !== 'eat' && ctx.hunger > 0.8)
    parts.lesson *= 1 - 0.75 * clamp((ctx.hunger - 0.8) / 0.15);
  parts.nature = a.moral * ctx.align * 0.3;
  parts.recent = -0.55 * (ctx.recent[id] || 0);
  let total = 0;
  for (const k in parts) total += parts[k];
  return { total, parts };
}

export function decide(mind, ctx, options, rand) {
  // Youngsters try things. Grown creatures are steadier.
  const wobble = 0.2 + 0.62 * (1 - clamp(ctx.age));
  let best = null;
  for (const id of options) {
    const a = ACTIONS[id];
    if (a.after || (a.skill && !((mind.skills[a.skill] || 0) >= 1))) continue; // `after`: only at the end of a tussle
    const { total, parts } = appeal(mind, id, ctx);
    const op = opinion(mind, id, ctx.tags?.[id]);
    // A firmly learned "no" also stops idle experiments.
    const score = total + (rand() - 0.35) * wobble * (op < -0.45 ? 0.25 : 1);
    if (!best || score > best.score) best = { id, score, parts };
  }
  if (best) best.why = reason(best);
  return best;
}

export const TAUGHT = 'you taught it this';
function reason({ id, parts }) {
  let key = null,
    top = 0.12;
  for (const k of [
    'hunger',
    'tummy',
    'tired',
    'helpful',
    'wanted',
    'fun',
    'anger',
    'lesson',
    'nature',
    'love',
    'curious',
  ]) {
    if ((parts[k] || 0) > top) {
      top = parts[k];
      key = k;
    }
  }
  return (
    {
      hunger: 'so hungry',
      tummy: 'really needs to go',
      tired: 'sleepy',
      helpful: 'the village needs it',
      wanted: 'somebody asked for it',
      fun: 'feeling playful',
      anger: 'in a bad temper',
      lesson: TAUGHT,
      nature: ACTIONS[id].moral < 0 ? 'feeling wicked' : 'feeling kind',
      love: 'likes being near you',
      curious: 'curious',
    }[key] || 'just trying it out'
  );
}

// Alignment moves with each deed, and slows near the ends so the extremes are earned.
export function shiftAlign(align, moral, rate) {
  const toward = Math.sign(moral);
  return clamp(align + moral * rate * (1 - 0.7 * Math.max(0, align * toward)), -1, 1);
}

export function alignWord(a) {
  if (a > 0.7) return 'Radiant';
  if (a > 0.35) return 'Kind';
  if (a > 0.1) return 'Gentle';
  if (a >= -0.1) return 'Undecided';
  if (a >= -0.35) return 'Naughty';
  if (a >= -0.7) return 'Wicked';
  return 'Monstrous';
}
