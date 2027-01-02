// Small drawings on a 24 by 24 grid, used in thought bubbles, on the old doors' stones and in the paint box.
// Each is a list of [path, 'f' to fill or 's' to outline].
const P = {
  tree: [
    ['M12 2.5c4 0 6.6 2.8 6.4 6 2 1 2.6 5.6-2.2 6H7.8c-4.8-.4-4.2-5-2.2-6-.2-3.2 2.4-6 6.4-6z', 'f'],
    ['M12 13v8.5', 's'],
  ],
  rock: [['M3 19l2.4-8.4L11 5.5l6.4 2.2L21 14l-1.2 5z', 'f']],
  woollop: [
    [
      'M9.6 7a3 3 0 0 1 4.6-1.200 3 3 0 0 1 4.400 1.800 2.900 2.900 0 0 1 2 4.800 2.900 2.900 0 0 1-2.600 4.400H10.600',
      's',
    ],
    [
      'M1.8 8.600c1.200.500 1.800.200 2.600-.200 2.200-1 4.800.200 5.200 2.800.4 2.800-1 5.300-3.200 5.300-2 0-3-1.700-3.300-4.200C3 11 2 10.200 1.800 8.600z',
      'f',
    ],
    ['M11 17v4M17.5 17v4', 's'],
  ],
  food: [
    [
      'M2.8 13.400h18.400L19 21.200H5zM4 9.400a2.900 2.900 0 1 1 5.800 0 2.900 2.900 0 0 1-5.800 0zM14.200 9.400a2.900 2.900 0 1 1 5.800 0 2.900 2.900 0 0 1-5.800 0zM9 5.800a3 3 0 1 1 6 0 3 3 0 0 1-6 0z',
      'f',
    ],
  ],
  person: [['M12 3a3.4 3.4 0 1 1 0 6.8A3.4 3.4 0 0 1 12 3zM6.4 20.5c0-6 1.6-9.3 5.6-9.3s5.6 3.3 5.6 9.3z', 'f']],
  house: [['M3 11.5L12 4l9 7.5h-2.4V20h-4.8v-5h-3.6v5H5.4v-8.5z', 'f']],
  moon: [['M15.500 3.200A9.200 9.200 0 1 0 21 16.800 7.600 7.600 0 0 1 15.500 3.200z', 'f']],
  sun: [
    ['M12 7.200a4.800 4.800 0 1 1 0 9.600 4.800 4.800 0 0 1 0-9.600z', 'f'],
    ['M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.400 1.400M17.600 17.600L19 19M19 5l-1.400 1.400M6.400 17.600L5 19', 's'],
  ],
  child: [
    [
      'M12 7a3.600 3.600 0 1 1 0 7.200A3.600 3.600 0 0 1 12 7zM7.400 21.500c0-4 1.400-6.300 4.600-6.300s4.600 2.300 4.600 6.300z',
      'f',
    ],
    ['M12 6.500c-.400-2 .800-3.400 2.600-3.600', 's'],
  ],
  ball: [
    ['M12 3.4a8.6 8.6 0 1 1 0 17.2 8.6 8.6 0 0 1 0-17.2z', 's'],
    ['M4.6 8.4c4.6 2.6 10.2 2.6 14.8 0M4.6 15.8c4.6-2.6 10.2-2.6 14.8 0', 's'],
  ],
  foot: [
    [
      'M12 10.6c3.8 0 6.2 2.6 6.2 5.6S15.6 21 12 21s-6.2-1.8-6.2-4.8 2.4-5.6 6.2-5.6zM5.4 4.8c1.4 0 2.2 1.4 2.2 3s-.8 2.6-2 2.6-2.4-1.2-2.4-2.8.8-2.8 2.2-2.8zM12 2.8c1.5 0 2.4 1.4 2.4 3.2S13.4 9 12 9s-2.4-1.2-2.4-3S10.5 2.8 12 2.800zM18.6 4.800c1.4 0 2.2 1.2 2.2 2.800s-1.2 2.8-2.4 2.8-2-1-2-2.6.8-3 2.2-3z',
      'f',
    ],
  ],
  hand: [
    ['M7 12V6.500M10.3 11V4M13.7 11V4M17 12V6.500M4 14.500l3 3', 's'],
    ['M7 11h10v5.500c0 2.8-2 4.7-5 4.700s-5-1.9-5-4.700z', 'f'],
  ],
  thump: [
    ['M8.5 17.500L10 12l4-2.5 4.5 2 1 5-1.5 3.500h-7z', 'f'],
    ['M3 4l5.5 5.500M9 3l2 4M3 10l4 1.5', 's'],
  ],
  fire: [
    [
      'M12 2.500c1 4 6 6 6 11.200A6 6 0 0 1 12 21a6 6 0 0 1-6-7.300c.3-2.4 1.8-3.5 2.4-5.7 1 .7 1.6 1.6 1.8 2.800C11.4 8.7 12.4 6 12 2.500z',
      'f',
    ],
  ],
  rain: [
    ['M6.5 5.500a4 4 0 0 1 7.4-1A3.6 3.6 0 0 1 18.5 12h-12a3.3 3.3 0 0 1 0-6.500z', 'f'],
    ['M7.5 15l-1.5 4M12.5 15L11 19M17.5 15L16 19', 's'],
  ],
  ward: [
    ['M3.5 19a8.5 13 0 0 1 17 0z', 's'],
    ['M12 9.500l1.4 3 3.1.4-2.3 2.1.6 3.100L12 16.600l-2.8 1.5.6-3.1-2.3-2.1 3.1-.4z', 'f'],
  ],
  gust: [['M3 9h11a3 3 0 1 0-3-3M3 13.500h15a3 3 0 1 1-3 3M3 18h7', 's']],
  lantern: [
    ['M8 9h8l1.5 9h-11z', 'f'],
    ['M9 6.500a3 3 0 0 1 6 0M12 3V1.500M6.5 20.800h11', 's'],
  ],
  frost: [
    ['M12 2.500v19M3.8 7.200l16.4 9.600M20.2 7.200L3.8 16.800M9.5 4.500L12 7l2.5-2.500M9.5 19.500L12 17l2.5 2.5', 's'],
  ],
  bubble: [['M12 3.400a8.6 8.6 0 1 1 0 17.2 8.6 8.6 0 0 1 0-17.200zM7.5 11A4.8 4.8 0 0 1 11 7.2', 's']],
  bounty: [
    ['M7 13h10v4c0 2.5-2 4-5 4s-5-1.5-5-4z', 'f'],
    ['M12 10V3.500M7.5 10L4.5 5.500M16.5 10l3-4.5', 's'],
  ],
  flock: [['M2.5 9.500C5 6.5 7 7 8.5 9.5 10 7 12 6.5 14.5 9.500M10 17c2.5-3 4.5-2.5 6 0 1.5-2.5 3.5-3 6 0', 's']],
  dawn: [
    ['M5.5 17a6.5 6.5 0 0 1 13 0z', 'f'],
    ['M2.5 20.500h19M12 7V3.500M5.5 10L3 7.500M18.5 10L21 7.5', 's'],
  ],
  bolt: [['M13.5 2L5 13.500h5.500L9 22l9.5-12.500H13z', 'f']],
  quake: [['M2.5 14h4l2-6 3.5 12 3-15 2.5 9h4', 's']],
  star: [['M12 2.800l2.7 6 6.5.7-4.9 4.4 1.4 6.500L12 17l-5.7 3.4 1.4-6.500L2.8 9.500l6.5-.700z', 'f']],
  sleep: [['M4 5h6l-6 7h6M13 11h7l-7 8.500h7', 's']],
  heart: [
    [
      'M12 20.500C5 15.5 2.8 12 2.8 8.700A4.7 4.7 0 0 1 12 7.200a4.7 4.7 0 0 1 9.2 1.500c0 3.3-2.2 6.8-9.2 11.800z',
      'f',
    ],
  ],
  note: [
    ['M9 18V5l10-2v12.5', 's'],
    ['M6.5 15.500a2.8 2.5 0 1 1 0 5 2.8 2.5 0 0 1 0-5zM16.5 13a2.8 2.5 0 1 1 0 5 2.8 2.5 0 0 1 0-5z', 'f'],
  ],
  roar: [
    ['M3 7l5 3v4l-5 3z', 'f'],
    ['M11.5 8.500a5 5 0 0 1 0 7M15 5.500a9 9 0 0 1 0 13M18.5 3a13 13 0 0 1 0 18', 's'],
  ],
  giant: [
    ['M9 2.500h6v5H9zM6.600 8.700h10.800v8h-1.200v5h-3.400v-4h-1.600v4H7.800v-5H6.600z', 'f'],
    ['M5.400 10.500L2.600 15M18.600 10.500l2.800 4.500', 's'],
    ['M.6 15.200h4.200v3.600H.6zM19.200 15.200h4.200v3.600h-4.200z', 'f'],
  ],
  murk: [
    ['M4 19c-1-7 2-13 8-13s9 6 8 13c-2-1.5-3-1.5-4 0-1.3-1.5-2.7-1.5-4 0-1.3-1.5-2.7-1.5-4 0-1-1.5-2-1.5-4 0z', 'f'],
  ],
  eye: [
    ['M2.5 12C5.5 7.5 8.5 5.5 12 5.500s6.5 2 9.5 6.500c-3 4.5-6 6.5-9.5 6.500S5.5 16.5 2.5 12z', 's'],
    ['M12 8.800a3.2 3.2 0 1 1 0 6.4 3.2 3.2 0 0 1 0-6.400z', 'f'],
  ],
  flag: [
    ['M6 21.500V3', 's'],
    ['M7 3.500l11.5 4L7 12z', 'f'],
  ],
  swirl: [['M12 12.500c1.5-1.5 3.5.5 2.5 2.5-1.5 3-7 2-7-2.5 0-5 6-7.5 10-4.5 4.5 3.5 3 11-2.5 13', 's']],
  // Little signs in the corner of a thought.
  bite: [['M1.500 3.500h21v4l-3.500 8-3.500-6-3.500 6-3.500-6-3.500 6-3.500-8z', 'f']],
  give: [['M12 21V7M6 12.500L12 6.500l6 6M5 3h14', 's']],
  toss: [['M3 19C6 8 13 5 19 10M19 4v6.500h-6.5', 's']],
  smash: [['M12 1.500l2.2 6 6-2.5-2.7 6 5 2.5-5.5 1.5 1.5 6-5-3.5-4.5 4 .5-6.5-7-1 5.5-3.5-3-5.5 5.5 2.500z', 'f']],
};
const SHOW = {
  eat_food: ['food'],
  eat_tree: ['tree', 'bite'],
  eat_woollop: ['woollop', 'bite'],
  eat_folk: ['person', 'bite'],
  raid_store: ['house', 'bite'],
  give_food: ['food', 'give'],
  give_wood: ['tree', 'give'],
  pat_folk: ['person', 'heart'],
  dance: ['note'],
  scare: ['roar'],
  throw_rock: ['rock', 'toss'],
  throw_folk: ['person', 'toss'],
  smash_house: ['house', 'smash'],
  cast_bounty: ['bounty', 'star'],
  cast_rain: ['rain', 'star'],
  cast_mend: ['heart', 'star'],
  cast_grove: ['tree', 'star'],
  cast_fire: ['fire', 'star'],
  cast_bolt: ['bolt', 'star'],
  cast_ward: ['ward'],
  cast_gust: ['gust', 'star'],
  cast_lantern: ['lantern', 'star'],
  cast_frost: ['frost', 'star'],
  cast_bubble: ['bubble', 'star'],
  cast_slumber: ['sleep', 'star'],
  cast_quake: ['quake', 'star'],
  cast_flock: ['flock', 'star'],
  cast_skyfall: ['star'],
  hug_woollop: ['woollop', 'heart'],
  chase_murk: ['murk'],
  soothe: ['giant', 'heart'],
  wrestle: ['giant', 'smash'],
  poop_field: ['swirl'],
  poop_village: ['swirl'],
  poop_wild: ['swirl'],
  play_ball: ['ball'],
  visit_wild: ['heart'],
  watch: ['eye'],
  explore: ['flag'],
  sleep: ['sleep'],
};
const draw = (list) =>
  list
    .map(([d, k]) =>
      k === 'f'
        ? `<path d="${d}" fill="currentColor"/>`
        : `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`,
    )
    .join('');
export const picture = (name, size = 26) =>
  P[name] ? `<svg viewBox="0 0 24 24" width="${size}" height="${size}" aria-hidden="true">${draw(P[name])}</svg>` : '';
// What a deed looks like as a thought: the thing, and what will be done with it.
export function thought(id) {
  const [a, b] = SHOW[id] || [];
  return a ? `<span class="pic">${picture(a, 30)}</span>${b ? `<span class="how">${picture(b, 23)}</span>` : ''}` : '';
}
export const drawn = (id) => !!SHOW[id];
export const pictured = (id) => SHOW[id] || ['swirl'];
// The same drawing on a canvas, for things in the world.
export function paintPicture(x, name, size, color) {
  x.save();
  x.scale(size / 24, size / 24);
  x.fillStyle = x.strokeStyle = color;
  x.lineWidth = 2.2;
  x.lineCap = x.lineJoin = 'round';
  for (const [d, k] of P[name] || []) {
    const p = new Path2D(d);
    if (k === 'f') x.fill(p);
    else x.stroke(p);
  }
  x.restore();
}
