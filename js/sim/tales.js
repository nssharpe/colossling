// The stories villages ask you to settle. Each has one or more steps, and each step has several ways
// through it. Whichever way you take first is the ending you get.
import { dist2 } from '../util.js';
import { newFolk, villageOf } from './village.js';
import { VILLAGE } from './isles.js';
import { nearDoor } from './play.js';

// ---- places ------------------------------------------------------------------------------------
// The nearest dry, level, empty spot to where a story wants something to be.
export function dry(w, x, z) {
  let best = null,
    score = 1e9;
  for (let i = 0; i < 500; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i) * 1.5,
      px = x + Math.cos(a) * r,
      pz = z + Math.sin(a) * r,
      h = w.h(px, pz);
    if (Math.abs(px) > 104 || Math.abs(pz) > 104) continue;
    const s =
      r +
      (h < 0.9 ? 40 + (0.9 - h) * 10 : 0) +
      Math.max(0, w.terrain.slopeAt(px, pz) - 0.35) * 30 +
      (w.s.buildings.some((b) => dist2(b.x, b.z, px, pz) < 3.4) ? 15 : 0);
    if (s < score) {
      score = s;
      best = { x: px, z: pz };
    }
    if (score < r) break;
  }
  return best || { x, z };
}
export function place(w, at, v) {
  if (Array.isArray(at)) return dry(w, at[0], at[1]);
  if (at && at.x !== undefined) return at;
  if (at === 'crater') return { x: w.isle.crater.x, z: w.isle.crater.z };
  if (at === 'titan') return { x: w.s.titan.x, z: w.s.titan.z };
  if (at === 'shore') {
    const a = Math.atan2(v.z, v.x);
    return w.shore(v.x + Math.cos(a) * 26, v.z + Math.sin(a) * 26);
  }
  if (at === 'edge') {
    const a = Math.atan2(v.z, v.x) + 2.4;
    return dry(w, v.x + Math.cos(a) * 20, v.z + Math.sin(a) * 20);
  }
  if (at === 'wild') {
    const a = Math.atan2(v.z, v.x) + 3.3;
    return dry(w, v.x + Math.cos(a) * 32, v.z + Math.sin(a) * 32);
  }
  if (at === 'level') return level(w, place(w, 'wild', v));
  const o = VILLAGE[at] || v;
  return { x: o.x, z: o.z };
}
// The most level patch about, for something wide. The top of a ridge is level at one point only, so this looks all the way around.
// It goes by the ground and the villages alone, so the answer is the same before and after something's been put there. Stories ask
// again in every picture, so it's worked out once for each island.
const LEVEL = new WeakMap();
function level(w, p, wide = 6) {
  const was = LEVEL.get(w)?.[p.x];
  if (was) return was;
  let best = p,
    score = 1e9;
  for (let i = 0; i < 400; i++) {
    const a = i * 2.4,
      r = Math.sqrt(i) * 1.8,
      x = p.x + Math.cos(a) * r,
      z = p.z + Math.sin(a) * r,
      h = w.h(x, z);
    if (h < 1.2 || w.s.villages.some((v) => dist2(v.x, v.z, x, z) < 22) || nearDoor(w, x, z, 9)) continue;
    let most = 0;
    for (let k = 0; k < 16; k++) {
      const b = k * 0.785,
        far = k < 8 ? wide : wide / 2;
      most = Math.max(most, Math.abs(w.h(x + Math.cos(b) * far, z + Math.sin(b) * far) - h));
    }
    const n = most * 12 + r * 0.25;
    if (n < score) {
      score = n;
      best = { x, z };
    }
  }
  LEVEL.set(w, { ...LEVEL.get(w), [p.x]: best });
  return best;
}
const all = (w, st) => st.ids.map((id) => w.get(id)).filter((e) => e && !e.gone);
const spawn = (w, way, p, i, v) => {
  const x = p.x + Math.cos(i * 1.9) * (i ? 2.4 : 0),
    z = p.z + Math.sin(i * 1.9) * (i ? 2.4 : 0);
  if (way.what === 'folk') {
    const f = newFolk(w, v, !way.grown);
    Object.assign(f, {
      x,
      z,
      y: Math.max(0, w.h(x, z)),
      lost: true,
      st: 'lost',
      age: 0,
      name: (Array.isArray(way.who) ? way.who[i] : way.who) || f.name,
    });
    return f;
  }
  if (way.what === 'woollop') return w.addThing('woollop', x, z, { hop: i, size: 1, stray: true });
  return w.addThing('item', x, z, {
    look: way.what,
    item: true,
    label: way.label,
    edible: way.edible,
    size: way.size || 1,
  });
};

// ---- the kinds of thing a story can ask for ------------------------------------------------------
// Each: start(w, way, v) makes its state, check(w, way, st, v, d) says when it's done, `at` is where to point.
export const KINDS = {
  // Carry something somewhere.
  carry: {
    start(w, way, v) {
      const p = place(w, way.from, v),
        n = way.n || 1;
      return {
        ids: [...Array(n)].map((_, i) => spawn(w, way, p, i, v).id),
        p,
        to: place(w, way.to || v.id, v),
        home: 0,
      };
    },
    check(w, way, st, v, d, dt) {
      const left = all(w, st),
        brought = (e) => e.brought || (e.kind !== 'folk' && e.home === true), // (older saves said `home`)
        r = way.r || (way.to && way.to !== v.id && !VILLAGE[way.to] ? 7 : 17),
        n = way.n || 1;
      for (const e of left)
        if (!brought(e) && (e.mode === 'rest' || e.mode === 'walk') && dist2(e.x, e.z, st.to.x, st.to.z) < r) {
          e.brought = true;
          st.home++;
          w.fx('hearts', e.x, e.z, { y: e.y + 1.4 });
          w.emit('sfx', { name: 'store', x: e.x, z: e.z });
          if (e.kind === 'folk') {
            e.lost = false;
            e.st = null;
          } else if (e.kind === 'woollop')
            e.pen = { x: st.to.x + (e.x - st.to.x) * 0.7, z: st.to.z + (e.z - st.to.z) * 0.7 };
        }
      if (st.home >= n) {
        if (way.what !== 'folk' && way.what !== 'woollop' && !way.keep) for (const e of left) w.remove(e);
        return true;
      }
      // Lost at sea, or eaten: before long another turns up, so nobody gets stuck.
      if (!st.twin && left.filter((e) => !brought(e)).length < n - st.home && (st.back = (st.back || 0) + dt) > 8) {
        st.back = 0;
        st.ids = st.ids.filter((id) => w.get(id));
        st.ids.push(spawn(w, way, st.p, st.ids.length, v).id);
      }
      return false;
    },
    at(w, way, st) {
      const held = w.get(w.hand.hold);
      if (held && st.ids.includes(held.id)) return st.to;
      return all(w, st).find((e) => !e.brought && e.home !== true) || st.to;
    },
    count: (w, way, st) => (way.n > 1 ? `${st.home} of ${way.n}` : ''),
    props: (st) => st.ids,
  },
  // Find small things lying about by clicking them.
  find: {
    start(w, way, v) {
      const n = way.n || 1;
      return {
        n: 0,
        ids: [...Array(n)].map((_, i) => {
          const p = way.spots
            ? place(w, way.spots[i], v)
            : dry(
                w,
                v.x + Math.cos(i * 2.2 + 1) * (22 + (i % 3) * 7),
                v.z + Math.sin(i * 2.2 + 1) * (22 + (i % 3) * 7),
              );
          return w.addThing('item', p.x, p.z, {
            look: way.what,
            item: true,
            find: true,
            fixture: !!way.keep,
            size: way.size || 1,
          }).id;
        }),
      };
    },
    check: (w, way, st) => st.ids.every((id) => !w.get(id) || w.get(id).rung),
    at: (w, way, st) => st.ids.map((id) => w.get(id)).find((e) => e && !e.rung),
    count: (w, way, st) => `${st.ids.filter((id) => !w.get(id) || w.get(id).rung).length} of ${st.ids.length}`,
    props: (st) => st.ids,
  },
  // Cast one of these miracles at a place, `n` times.
  cast: {
    start(w, way, v) {
      const p = place(w, way.at, v);
      return {
        ...p,
        n: 0,
        t: w.s.t,
        id: way.prop
          ? w.addThing('item', p.x, p.z, { look: way.prop, item: true, fixture: true, size: way.size || 1 }).id
          : 0,
      };
    },
    check(w, way, st) {
      for (const m of way.m) {
        const c = w.s.wishes.cast?.[m];
        if (c && c.t > st.t && (!way.by || c.who === way.by) && dist2(c.x, c.z, st.x, st.z) < (way.r || 14)) {
          st.t = c.t;
          st.n++;
          st.who = c.who;
          w.fx('hearts', st.x, st.z, { y: w.h(st.x, st.z) + 3 });
        }
      }
      return st.n >= (way.n || 1);
    },
    at: (w, way, st) => st,
    count: (w, way, st) => (way.n > 1 ? `${st.n} of ${way.n}` : ''),
    props: (st) => (st.id ? [st.id] : []),
  },
  // You or your creature does something people will talk about.
  deed: {
    start: (w, way, v) => ({ ...place(w, way.at, v), n: 0, t: w.s.t }),
    check(w, way, st) {
      for (const e of w.s.wishes.deeds || [])
        if (
          e.t > st.t &&
          way.act.includes(e.type) &&
          (!way.by || e.who === way.by) &&
          dist2(e.x, e.z, st.x, st.z) < (way.r || 34)
        ) {
          st.t = e.t;
          st.n++;
          st.who = e.who;
        }
      return st.n >= (way.n || 1);
    },
    at: (w, way, st) => st,
    count: (w, way, st) => (way.n > 1 ? `${st.n} of ${way.n}` : ''),
  },
  // The creature goes there and stays a while.
  go: {
    start: (w, way, v) => ({ ...place(w, way.at, v), n: 0 }),
    check(w, way, st, v, d, dt) {
      const c = w.s.creature;
      if (c && dist2(c.x, c.z, st.x, st.z) < (way.r || 9) + c.size && (!way.night || w.night || w.isle.dusk))
        st.n += dt;
      return st.n >= (way.wait || 6);
    },
    at: (w, way, st) => st,
    count: (w, way, st) => (st.n > 0 ? `${Math.max(0, Math.ceil((way.wait || 6) - st.n))} seconds to go` : ''),
  },
  // Fill the storehouse.
  give: {
    start: (w, way, v) => ({ x: v.x, z: v.z, from: w.s.wishes.tally?.[v.id + way.k] || 0 }),
    check: (w, way, st, v) => (w.s.wishes.tally?.[v.id + way.k] || 0) - st.from >= way.n,
    at: (w, way, st) => st,
    count: (w, way, st, v) =>
      `${Math.min(way.n, Math.floor((w.s.wishes.tally?.[v.id + way.k] || 0) - st.from))} of ${way.n}`,
  },
  // The creature does this of its own accord.
  did: {
    start: (w, way) => ({ did: way.id, from: way.id.reduce((n, id) => n + (w.s.creature.did?.[id] || 0), 0) }),
    check(w, way, st, v, d) {
      if (!way.own) return way.id.reduce((n, id) => n + (w.s.creature.did?.[id] || 0), 0) - st.from >= (way.n || 1);
      // Only the ones this story is about, not somebody it met on the other side of the island.
      const got = w.s.wishes.victim;
      if (got && st.last !== got.id && d.st.some((o) => o?.ids?.includes(got.id))) {
        st.last = got.id;
        st.hits = (st.hits || 0) + 1;
      }
      return (st.hits || 0) >= (way.n || 1);
    },
    at: (w) => w.s.creature,
  },
  // Something far too heavy for you.
  heavy: {
    start(w, way, v) {
      const p = place(w, way.at, v);
      return { id: w.addThing('boulder', p.x, p.z, { size: 2.2, look: way.look }).id };
    },
    check: (w, way, st) => w.get(st.id)?.kind !== 'boulder',
    at: (w, way, st) => w.get(st.id),
    props: (st) => [st.id],
  },
  haul: {
    start: (w, way, v) => place(w, way.at, v),
    check: (w, way, st) =>
      w.s.things.filter((t) => t.kind === way.kind && t.mode === 'rest' && !t.gone && dist2(t.x, t.z, st.x, st.z) < 7)
        .length >= way.n,
    at: (w, way, st) =>
      w.get(w.hand.hold)?.kind === way.kind
        ? st
        : w.nearest(
            w.s.things,
            st.x,
            st.z,
            (t) => t.kind === way.kind && t.mode === 'rest' && dist2(t.x, t.z, st.x, st.z) > 7,
          ) || st,
    count: (w, way, st) =>
      `${Math.min(way.n, w.s.things.filter((t) => t.kind === way.kind && t.mode === 'rest' && !t.gone && dist2(t.x, t.z, st.x, st.z) < 7).length)} of ${way.n}`,
  },
  ate: {
    start: (w) => ({ t: w.s.t }),
    check: (w, way, st) => {
      const a = w.s.wishes.ate;
      return !!a && a.t > st.t && a.look === way.look;
    },
  },
  sunk: {
    start: (w) => ({ t: w.s.t }),
    check: (w, way, st) => {
      const a = w.s.wishes.sunk;
      return !!a && a.t > st.t && a.look === way.look;
    },
  },
  weather: {
    start: (w) => ({ n: w.s.peril ? w.s.peril.passed : 0, s: w.s.peril?.stopped || 0 }),
    check: (w, way, st) =>
      !!w.s.peril && (way.stopped ? w.s.peril.stopped > st.s : w.s.peril.passed - w.s.peril.stopped > st.n - st.s),
    at: (w, way, st, v) => v,
  },
  shells: {
    start: () => ({}),
    check: (w, way) => w.s.shells.filter((g) => g.found).length >= way.n,
    count: (w, way) => `${Math.min(way.n, w.s.shells.filter((g) => g.found).length)} of ${way.n}`,
    at: () => null,
  },
  tally: {
    start: (w, way) => ({ stat: way.k, from: w.s.stats[way.k] || 0 }),
    check: (w, way, st) => (w.s.stats[way.k] || 0) - st.from >= way.n,
    count: (w, way, st) => `${Math.min(way.n, (w.s.stats[way.k] || 0) - st.from)} of ${way.n}`,
    at: (w, way, st, v) => v,
  },
  titan: { start: () => ({}), check: (w, way) => w.s.titan?.done === way.how, at: (w) => w.s.titan },
};

// ---- the stories -----------------------------------------------------------------------------------
// good: 1 kind, -1 wicked, 0 neither. `{n}` is the creature. `gift` hands the village something at the start.
export const TALES = {
  // Hearthshell
  pie: {
    vid: 'cocklebay',
    title: 'The unguarded pie',
    text: 'The baker left a turnip pie cooling on the hill and is too nervous to leave the oven. Carry it back to Cocklebay. Try not to let your creature see it.',
    ways: [
      {
        do: 'carry',
        what: 'pie',
        label: 'a turnip pie',
        edible: true,
        from: [30, 14],
        good: 1,
        end: 'The baker cries a little, then cuts you a slice the size of a door.',
      },
      { do: 'ate', look: 'pie', good: -1, end: '{n} ate the pie, the dish, and some of the hill.' },
    ],
  },
  nightlight: {
    vid: 'reedmere',
    title: 'Shapes outside the window',
    text: 'Little Odile can’t sleep, because of the shapes outside. Call your creature to Reedmere at night and have it keep watch.',
    ways: [
      {
        do: 'go',
        at: 'reedmere',
        r: 20,
        night: true,
        wait: 14,
        good: 1,
        end: 'Odile slept like a log. She says the biggest shape is on her side now.',
      },
      {
        do: 'deed',
        act: ['scare', 'zap', 'burn'],
        at: 'reedmere',
        good: -1,
        end: 'Nobody in Reedmere is sleeping now. Odile feels rather vindicated.',
      },
    ],
  },
  statue: {
    vid: 'highcairn',
    title: 'A good likeness',
    ready: (w) => w.s.creature.size > 1.3,
    steps: [
      {
        text: 'Highcairn’s sculptor wants to carve your creature. First, bring two good rocks to the marker.',
        ways: [{ do: 'haul', kind: 'rock', at: [50, -20], n: 2 }],
      },
      {
        text: 'Now the hard part: your creature has to stand still by the rocks. Call it over and keep it there.',
        ways: [
          {
            do: 'go',
            at: [50, -20],
            wait: 14,
            good: 1,
            end: 'It’s a very good likeness. They’ve been polite about the ears.',
          },
          {
            do: 'deed',
            act: ['smash_house', 'throw_rock', 'scare'],
            at: 'highcairn',
            by: 'creature',
            good: -1,
            end: 'The sculptor has titled it “Fleeing”. It’s mostly of the sculptor.',
          },
        ],
      },
    ],
  },
  postbag: {
    vid: 'cocklebay',
    title: 'Undelivered',
    text: 'There’s a postbag in Cocklebay for Highcairn, and it’s getting heavier. Carry it there, or drop it in the sea and say nothing.',
    ways: [
      {
        do: 'carry',
        what: 'postbag',
        label: 'the Highcairn post',
        from: [16, 26],
        to: 'highcairn',
        good: 1,
        end: 'Forty-one letters, most of them saying “Why don’t you write?”',
      },
      { do: 'sunk', look: 'postbag', good: -1, end: 'The fish now know everything about Aunt Pell.' },
    ],
  },
  heights: {
    vid: 'highcairn',
    title: 'The view from up there',
    text: 'A boy called Tobin wants to see the whole island from the very top. Carry him up the mountain. Gently.',
    ways: [
      {
        do: 'carry',
        what: 'folk',
        who: 'Tobin',
        from: [52, -48],
        to: { x: 8, z: -56 },
        r: 9,
        good: 1,
        end: 'Tobin can see his house. He says it needs sweeping.',
      },
      {
        do: 'deed',
        act: ['throw_folk'],
        at: 'highcairn',
        by: 'god',
        good: -1,
        end: 'Well, somebody got the view. Briefly.',
      },
    ],
  },
  // Cinderwick
  kettle: {
    vid: 'kettlerock',
    title: 'The great kettle',
    text: 'Kettlerock’s kettle serves the whole village, and it’s stone cold. A Fireball or Lightning would boil it. (Rain would only water it down.)',
    ways: [
      {
        do: 'cast',
        m: ['fireball', 'lightning'],
        at: 'edge',
        r: 7,
        prop: 'kettle',
        size: 2,
        good: 1,
        end: 'Tea for forty. They’ve saved you the big cup.',
      },
      {
        do: 'cast',
        m: ['frost', 'rain'],
        at: 'edge',
        r: 9,
        good: -1,
        end: 'Iced tea. Everyone’s being very polite about it.',
      },
    ],
  },
  hotstones: {
    vid: 'sootholm',
    title: 'Hop, hop, hop',
    text: 'Sootholm’s woollops have wandered onto warm rock and can’t stop hopping. Carry three back to the village.',
    ways: [
      {
        do: 'carry',
        what: 'woollop',
        n: 3,
        from: [-26, 2],
        good: 1,
        end: 'The woollops are home. They still hop now and then, out of habit.',
      },
      { do: 'did', id: ['eat_woollop'], own: true, n: 2, good: -1, end: 'They came pre-toasted. {n} regrets nothing.' },
    ],
  },
  ashfall: {
    vid: 'sootholm',
    title: 'Ash on everything',
    text: 'Ash on the washing. Ash in the porridge. A good Gust or a proper Rain over Sootholm would shift it.',
    ways: [
      {
        do: 'cast',
        m: ['gust', 'rain'],
        at: 'sootholm',
        n: 2,
        good: 1,
        end: 'Sootholm turns out to be painted yellow. Nobody knew.',
      },
      {
        do: 'deed',
        act: ['burn', 'zap', 'quake', 'skyfall'],
        at: 'sootholm',
        good: -1,
        end: 'More ash. That’s more ash.',
      },
    ],
  },
  cinderbaby: {
    vid: 'kettlerock',
    title: 'Somebody’s egg',
    text: 'There’s a warm speckled egg on the crater slope, and it’s rolling a little more each day. Carry it to Kettlerock’s hearth before it goes over the edge.',
    ways: [
      {
        do: 'carry',
        what: 'warmegg',
        label: 'a warm egg',
        edible: true,
        from: [16, 8],
        good: 1,
        leaves: 'sixlegs',
        end: 'It hatched into something with six legs and excellent manners. They’ve named it after you.',
      },
      { do: 'ate', look: 'warmegg', good: -1, end: '{n} has hiccups. Warm ones. Nobody wants to talk about it.' },
    ],
  },
  glassblower: {
    vid: 'kettlerock',
    title: 'Glass from the sky',
    text: 'Kettlerock’s glassblower says the best glass is made when Lightning hits wet sand. The spot’s marked, down on the shore.',
    ways: [
      {
        do: 'cast',
        m: ['lightning', 'skyfall'],
        at: 'shore',
        r: 8,
        good: 1,
        end: 'One perfect glass branch, still ticking. It’s a lamp now.',
      },
    ],
  },
  smokesignal: {
    vid: 'sootholm',
    title: 'Not speaking',
    steps: [
      {
        text: 'Sootholm and Kettlerock had a row about a ladder, and haven’t spoken in nine years. Carry Sootholm’s letter across to Kettlerock.',
        ways: [
          { do: 'carry', what: 'letter', label: 'a very stiff letter', from: [-48, 34], to: 'kettlerock' },
          { do: 'sunk', look: 'letter', good: -1, end: 'No letter ever came. Ten years, now.' },
        ],
      },
      {
        text: 'Kettlerock has written back. It’s a short letter, but there’s a cake with it. Take it to Sootholm.',
        ways: [
          {
            do: 'carry',
            what: 'cake',
            label: 'an apology cake',
            edible: true,
            from: [46, 40],
            to: 'sootholm',
            good: 1,
            end: 'They’re speaking again. Mostly about the ladder.',
          },
          { do: 'ate', look: 'cake', good: -1, end: '{n} ate the peace treaty. It had icing.' },
        ],
      },
    ],
  },
  warmbaths: {
    vid: 'kettlerock',
    title: 'The bath is blocked',
    steps: [
      {
        text: 'A boulder has rolled into the hot spring, and Kettlerock hasn’t had a bath in weeks. Shift it: call your creature right next to it, or try a big bang or a Bubble.',
        ways: [{ do: 'heavy', at: 'edge' }],
      },
      {
        text: 'The spring’s clear, but nearly dry. Let Rain fall on it.',
        ways: [
          {
            do: 'cast',
            m: ['rain'],
            at: 'edge',
            prop: 'spring',
            size: 2.2,
            keep: true,
            after: 'springfull',
            good: 1,
            end: 'Ahhhhh.',
          },
          { do: 'cast', m: ['frost'], at: 'edge', good: -1, end: 'You could hear the shriek from the sea.' },
        ],
      },
    ],
  },
  // Mittenfell
  soup: {
    vid: 'woolstead',
    title: 'Soup emergency',
    text: 'Woolstead is down to one onion. Bring food to the storehouse. Bounty counts too, if it lands close enough.',
    ways: [
      {
        do: 'give',
        k: 'food',
        n: 28,
        good: 1,
        end: 'The soup is back on. You’ve been told eight of the eleven steps.',
      },
      {
        do: 'did',
        id: ['raid_store'],
        n: 2,
        good: -1,
        end: 'There’s no longer a soup emergency. There’s no longer any soup.',
      },
    ],
  },
  mittens: {
    vid: 'iciclerow',
    title: 'Four lost mittens',
    text: 'The whole of Icicle Row knits, and nobody can hang on to a mitten. Four of them are out in the snow near the village. Click each one.',
    ways: [
      {
        do: 'find',
        what: 'mitten',
        n: 4,
        size: 1.2,
        good: 1,
        end: 'Four mittens, no two alike. They’ve decided that’s the fashion.',
      },
    ],
  },
  frozenbell: {
    vid: 'iciclerow',
    title: 'The bell that stopped mid-ring',
    text: 'Icicle Row’s bell froze solid halfway through a “bong”. Thaw it with a Fireball or a Lantern. Lightning would work too, in a way.',
    ways: [
      {
        do: 'cast',
        m: ['fireball', 'lantern', 'dawn'],
        at: 'edge',
        r: 9,
        prop: 'bell',
        size: 2,
        good: 1,
        end: '“—ONG,” says the bell, eleven years late.',
      },
      {
        do: 'cast',
        m: ['lightning', 'skyfall', 'quake'],
        at: 'edge',
        r: 9,
        good: -1,
        end: 'It rang so hard that every window on the Row is now a door.',
      },
    ],
  },
  snowbound: {
    vid: 'woolstead',
    title: 'Old Berrit’s path',
    steps: [
      {
        text: 'Old Berrit’s door is snowed shut. A big pair of feet could tramp a path. Call your creature to the marker.',
        ways: [
          { do: 'go', at: 'wild', wait: 5 },
          { do: 'cast', m: ['fireball', 'lantern'], at: 'wild' },
        ],
      },
      {
        text: 'Halfway there. Now walk it back to Woolstead and flatten the last of the snow.',
        ways: [
          {
            do: 'go',
            at: 'woolstead',
            r: 12,
            wait: 4,
            good: 1,
            end: 'Berrit has come out, looked around, said “Hm”, and gone back in. High praise.',
          },
          {
            do: 'deed',
            act: ['scare', 'smash_house'],
            at: 'woolstead',
            by: 'creature',
            good: -1,
            end: 'Berrit has asked for the snow back.',
          },
        ],
      },
    ],
  },
  sledrun: {
    vid: 'iciclerow',
    title: 'The top of the sled run',
    text: 'Three children, one sled, and a very long way up. Carry them to the top of the ridge.',
    ways: [
      {
        do: 'carry',
        what: 'folk',
        who: ['Wick', 'Marrin', 'Bo'],
        n: 3,
        from: [44, -34],
        to: { x: 30, z: -52 },
        r: 9,
        good: 1,
        end: 'It took six seconds to get down. They’d like to go again. They’d like to go forty more times.',
      },
      {
        do: 'deed',
        act: ['throw_folk'],
        at: 'iciclerow',
        by: 'god',
        good: -1,
        end: 'They got there without the sled. “Again,” said Bo, in a small voice.',
      },
    ],
  },
  longnight: {
    vid: 'woolstead',
    title: 'The longest night',
    text: 'It’s the longest night of the year and Woolstead is out of candles. Hang two Lanterns over the village, or simply bring the Dawn.',
    ways: [
      {
        do: 'cast',
        m: ['lantern'],
        at: 'woolstead',
        n: 2,
        good: 1,
        end: 'They stayed up all night telling stories. You’re in most of them.',
      },
      { do: 'cast', m: ['dawn'], at: 'woolstead', r: 60, good: 1, end: 'The shortest longest night on record.' },
      {
        do: 'cast',
        m: ['slumber'],
        at: 'woolstead',
        good: 0,
        end: 'They slept straight through it. Nobody’s complaining.',
      },
    ],
  },
  icefisher: {
    vid: 'woolstead',
    title: 'A slippery situation',
    text: 'Halvar went ice fishing in the middle of the frozen lake and has discovered he’s afraid of ice. Carry him home to Woolstead.',
    ways: [
      {
        do: 'carry',
        what: 'folk',
        who: 'Halvar',
        grown: true,
        from: [-4, 4],
        good: 1,
        end: 'Halvar is taking up knitting.',
      },
      { do: 'cast', m: ['fireball', 'skyfall'], at: [-4, 4], r: 12, good: -1, end: 'Halvar is taking up swimming.' },
    ],
  },
  // Lowwater
  ferry: {
    vid: 'stiltsby',
    title: 'The ferry has wandered off',
    text: 'Stiltsby’s ferry slipped its rope and floated around the ring without a crew. Carry it home. It’s very light, for a boat. That’s why it drifts.',
    ways: [
      {
        do: 'carry',
        what: 'ferry',
        label: 'the ferry',
        from: [-20, 62],
        good: 1,
        end: 'The ferry is back. Next stop: exactly where it was.',
      },
      {
        do: 'cast',
        m: ['fireball', 'lightning'],
        at: [-20, 62],
        r: 8,
        good: -1,
        end: 'Stiltsby has a great deal of kindling, and no ferry.',
      },
    ],
  },
  driftchest: {
    vid: 'eelmarket',
    title: 'Finders keepers',
    text: 'A chest has washed up, and it says STILTSBY on the lid. Eelmarket would quite like to keep it. Where you put it down is up to you.',
    ways: [
      {
        do: 'carry',
        what: 'chest',
        label: 'a sea chest',
        from: [30, 62],
        to: 'stiltsby',
        good: 1,
        end: 'It was full of spare socks. Stiltsby wept with joy.',
      },
      {
        do: 'carry',
        what: 'chest',
        twin: 0,
        to: 'eelmarket',
        r: 15,
        good: -1,
        end: 'It was full of spare socks. Eelmarket will never be able to wear them in public.',
      },
    ],
  },
  eelsong: {
    vid: 'eelmarket',
    title: 'Music for eels',
    text: 'The eels won’t come up without music. Get your creature to dance down by Eelmarket’s shore. (Lightning would also bring them up.)',
    ways: [
      {
        do: 'deed',
        act: ['dance'],
        at: 'eelmarket',
        r: 36,
        by: 'creature',
        good: 1,
        end: 'The eels came up, swayed, and left a tip.',
      },
      { do: 'cast', m: ['lightning'], at: 'shore', r: 18, good: -1, end: 'All the eels came up. They’re also cooked.' },
    ],
  },
  lowtide: {
    vid: 'stiltsby',
    title: 'What the sea left',
    text: 'Low tide left five big pearls lying around near Stiltsby. Click each one before the sea remembers.',
    ways: [
      { do: 'find', what: 'pearl', n: 5, size: 1.3, good: 1, end: 'Five pearls. The oysters have sent a stern note.' },
    ],
  },
  whale: {
    vid: 'eelmarket',
    title: 'A very large visitor',
    steps: [
      {
        text: 'A mumblefish the size of three barns has fallen asleep on the beach by Eelmarket. Keep it wet: cast Rain on it.',
        ways: [
          { do: 'cast', m: ['rain', 'bubble'], at: 'shore', prop: 'mumblefish', size: 2.2 },
          {
            do: 'cast',
            m: ['fireball'],
            at: 'shore',
            r: 8,
            good: -1,
            end: 'Eelmarket smells delicious, and nobody will say why.',
          },
        ],
      },
      {
        text: 'It’s awake, and mumbling. Now get it back in the water: a strong creature could heave it, or a Bubble could float it.',
        ways: [
          {
            do: 'heavy',
            look: 'mumblefish',
            at: 'shore',
            good: 1,
            end: 'It went out past the ring, turned around, and said something. Nobody caught it.',
          },
        ],
      },
    ],
  },
  floodwatch: {
    vid: 'stiltsby',
    title: 'Before the next wave',
    text: 'Stiltsby has had enough of being wet. The next time the sea draws back, stop the wave with Frost, or the village will have to swim for it.',
    ready: (w) => w.s.god.skills.frost,
    ways: [
      { do: 'weather', stopped: true, good: 1, end: 'Stiltsby is bone dry. They’ve had to look up the word.' },
      { do: 'weather', good: 0, end: 'Everything is wet. Everything was always going to be wet.' },
    ],
  },
  outoftune: {
    vid: 'stiltsby',
    title: 'The sea is out of tune',
    text: 'Grandmother Osk says the whole sea has been flat since she was a girl. Find three singing shells on this island so she can hum it the right note. Listen for them, or send a Flock.',
    ways: [{ do: 'shells', n: 3, good: 1, end: 'She hummed. The tide came in on the beat.' }],
  },
  // Amberglass
  thirst: {
    vid: 'dunmarrow',
    title: 'Dust soup',
    text: 'Dunmarrow’s cisterns are full of dust. Give the village two good Rains.',
    ways: [
      { do: 'cast', m: ['rain'], at: 'dunmarrow', n: 2, good: 1, end: 'They’re drinking it straight off the roofs.' },
      { do: 'cast', m: ['fireball', 'skyfall'], at: 'dunmarrow', good: -1, end: 'Drier. You’ve made it drier.' },
    ],
  },
  songdune: {
    vid: 'wellspring',
    title: 'The dune that hums flat',
    text: 'There’s a dune near Wellspring that hums all day, slightly wrong. Shake it into tune with a Quake, or see if a dancing creature can stamp it out.',
    ways: [
      { do: 'cast', m: ['quake'], at: 'wild', good: 1, end: 'Perfectly in tune. Now it knows songs.' },
      { do: 'deed', act: ['dance'], at: 'wild', r: 40, by: 'creature', good: 1, end: 'It’s a duet now.' },
      { do: 'cast', m: ['slumber'], at: 'wild', good: 0, end: 'It snores. In tune, though.' },
    ],
  },
  glassheart: {
    vid: 'dunmarrow',
    title: 'The broken window',
    text: 'Dunmarrow’s great glass window blew out in a storm. Three big pieces are lying in the sand around the village. Click each one.',
    ways: [
      {
        do: 'find',
        what: 'shard',
        n: 3,
        size: 1.4,
        good: 1,
        end: 'It’s back up, with cracks in it. Everyone agrees the cracks are the best bit.',
      },
    ],
  },
  caravan: {
    vid: 'dunmarrow',
    title: 'The short cut',
    text: 'Two traders took a short cut across the dunes, on Tuesday. Carry them both to Wellspring.',
    ways: [
      {
        do: 'carry',
        what: 'folk',
        who: ['Serafin', 'Mo'],
        grown: true,
        n: 2,
        from: [-14, 30],
        to: 'wellspring',
        good: 1,
        end: 'They’ve arrived, and they’re both claiming it was the other one’s idea.',
      },
      { do: 'did', id: ['eat_folk', 'throw_folk'], own: true, good: -1, end: 'The short cut got shorter.' },
    ],
  },
  buried: {
    vid: 'wellspring',
    title: 'Something under the sand',
    text: 'There’s a tower under this dune. You can see its hat. Blow the sand off it with three Gusts.',
    ways: [
      {
        do: 'cast',
        m: ['gust'],
        at: 'edge',
        n: 3,
        r: 12,
        prop: 'spirehat',
        size: 1.6,
        good: 1,
        end: 'It’s a library. The books are all about sand.',
      },
      { do: 'cast', m: ['quake', 'skyfall'], at: 'edge', r: 12, good: -1, end: 'It WAS a library.' },
    ],
  },
  mirage: {
    vid: 'dunmarrow',
    title: 'He insists there’s a lake',
    text: 'Old Pemble swears there’s a lake out in the dunes. There isn’t. It’d be easy enough to make him right: cast Rain at the marker.',
    ways: [
      {
        do: 'cast',
        m: ['rain'],
        at: 'wild',
        n: 2,
        good: 1,
        end: '“Told you,” says Pemble, and pushes off in a very small boat.',
      },
      {
        do: 'deed',
        act: ['scare', 'zap', 'burn'],
        at: 'dunmarrow',
        good: -1,
        end: 'Pemble agrees there’s no lake. Pemble agrees with everything now.',
      },
    ],
  },
  kitefolk: {
    vid: 'wellspring',
    title: 'Not a breath of wind',
    text: 'It’s kite day in Wellspring and there’s no wind at all. Send a Gust over the marker, just outside the village.',
    ways: [
      {
        do: 'cast',
        m: ['gust'],
        at: 'edge',
        r: 10,
        prop: 'kitestand',
        size: 1.4,
        good: 1,
        end: 'Sixty kites and one uncle. They got the uncle down by supper.',
      },
    ],
  },
  // Dusktangle
  firstlamp: {
    vid: 'candlewick',
    title: 'The first lamp',
    text: 'Candlewick’s first lamp has been out so long that moths live in it. Light it with a Fireball, or hang a Lantern by it.',
    ways: [
      {
        do: 'cast',
        m: ['fireball', 'lantern', 'lightning'],
        at: 'edge',
        r: 8,
        prop: 'lamp',
        size: 1.6,
        good: 1,
        end: 'It’s lit. The moths have moved in properly, with furniture.',
      },
    ],
  },
  whispers: {
    vid: 'mothhollow',
    title: 'The gossiping trees',
    text: 'The trees outside Moth Hollow whisper about the mayor all night. Put them to sleep with Slumber. A Fireball would also end the conversation.',
    ways: [
      {
        do: 'cast',
        m: ['slumber'],
        at: 'wild',
        good: 1,
        end: 'Silence. The mayor would now quite like to know what they were saying.',
      },
      {
        do: 'cast',
        m: ['fireball', 'skyfall'],
        at: 'wild',
        good: -1,
        end: 'They’ve stopped whispering. The ones further off have started.',
      },
    ],
  },
  mushroomking: {
    vid: 'mothhollow',
    title: 'The mushroom in the road',
    text: 'An enormous mushroom has grown up in the middle of the road, and it won’t move, on principle. Heave it, blast it or float it away.',
    ways: [
      {
        do: 'heavy',
        look: 'bigshroom',
        at: 'edge',
        good: 1,
        end: 'It went with dignity. There’s a small one where it stood, looking determined.',
      },
    ],
  },
  glimparade: {
    vid: 'candlewick',
    title: 'The parade of glims',
    text: 'Candlewick’s parade needs lights. Catch murks in Lantern light to turn five of them into glims.',
    ready: (w) => w.s.god.skills.lantern || w.s.god.skills.dawn,
    ways: [{ do: 'tally', k: 'glims', n: 5, good: 1, end: 'The best parade in years, and the only one that giggled.' }],
  },
  lostshadow: {
    vid: 'candlewick',
    title: 'Bettan’s shadow',
    text: 'Bettan’s shadow has slipped off and is sulking in the woods. Carry it home to her, or hang a Lantern over Candlewick and give her a new one.',
    ways: [
      {
        do: 'carry',
        what: 'shadow',
        label: 'somebody’s shadow',
        from: [-24, 34],
        good: 1,
        end: 'They’ve talked it over. It gets Thursdays off.',
      },
      {
        do: 'cast',
        m: ['lantern'],
        at: 'candlewick',
        good: 1,
        end: 'A fine new shadow, very sharp. The old one came home by itself, out of jealousy.',
      },
    ],
  },
  bedtime: {
    vid: 'candlewick',
    title: 'Nobody is tired',
    text: 'It’s always evening here, so it’s never quite bedtime, and the children of Candlewick have worked that out. Cast Slumber, or wear them out with a dance.',
    ways: [
      { do: 'cast', m: ['slumber'], at: 'candlewick', good: 1, end: 'Thump, thump, thump. Asleep where they stood.' },
      {
        do: 'deed',
        act: ['dance'],
        at: 'candlewick',
        by: 'creature',
        good: 1,
        end: 'Four encores, and then the quiet of heaven.',
      },
      {
        do: 'deed',
        act: ['scare'],
        at: 'candlewick',
        by: 'creature',
        good: -1,
        end: 'They’re in bed. They’re not asleep. They may never sleep.',
      },
    ],
  },
  mothball: {
    vid: 'mothhollow',
    title: 'The Moth Ball',
    steps: [
      {
        text: 'Tonight is the Moth Ball, and there’s nothing to flutter around. Hang a Lantern over Moth Hollow.',
        ways: [{ do: 'cast', m: ['lantern', 'dawn'], at: 'mothhollow', r: 18 }],
      },
      {
        text: 'The moths are here, and looking for a partner. Get your creature to dance.',
        ways: [
          {
            do: 'deed',
            act: ['dance'],
            at: 'mothhollow',
            by: 'creature',
            good: 1,
            end: '{n} was the belle of the ball, and has moth dust in places it can’t reach.',
          },
          {
            do: 'deed',
            act: ['scare', 'zap', 'burn'],
            at: 'mothhollow',
            good: -1,
            end: 'The ball ended early. Moths carry grudges, but not very far.',
          },
        ],
      },
    ],
  },
  // The Quiet Isle
  firstword: {
    vid: 'stillwater',
    title: 'The first word',
    text: 'Nobody in Stillwater has said a word in years, but a child there keeps nearly doing it. Let your creature be gentle with somebody, or give them something to shout about.',
    ways: [
      { do: 'did', id: ['pat_folk', 'dance'], good: 1, end: 'The first word was “Again!”' },
      { do: 'did', id: ['scare', 'throw_folk', 'smash_house'], n: 2, good: -1, end: 'The first word was “Run!”' },
    ],
  },
  stonechoir: {
    vid: 'lastlight',
    title: 'The stone choir',
    text: 'Three stone bells stand around Lastlight, and nobody dares touch them. Click each one, and let them ring.',
    ways: [
      {
        do: 'find',
        what: 'bellstone',
        keep: true,
        n: 3,
        size: 1,
        good: 1,
        end: 'Three notes. Somewhere under the sea, something hummed along.',
      },
    ],
  },
  namesake: {
    vid: 'stillwater',
    title: 'What was it called?',
    text: 'Stillwater has forgotten its own first name. The singing shells remember. Find three on this island.',
    ways: [
      { do: 'shells', n: 3, good: 1, end: 'It was called Splash. They’re keeping Stillwater for formal occasions.' },
    ],
  },
  lullaby: {
    vid: 'lastlight',
    title: 'Half a lullaby',
    text: 'Lastlight knows only the first line of its lullaby. Cast an Echo over the village and give them the rest, or have your creature dance it for them.',
    ways: [
      {
        do: 'cast',
        m: ['echo'],
        at: 'lastlight',
        r: 18,
        good: 1,
        end: 'It turns out the second line is the first line again. Lullabies are like that.',
      },
      {
        do: 'deed',
        act: ['dance'],
        at: 'lastlight',
        by: 'creature',
        good: 1,
        end: 'It has steps now. No one will ever fall asleep to it again.',
      },
    ],
  },
  colorthief: {
    vid: 'stillwater',
    title: 'Everything’s gone gray',
    text: 'Stillwater can’t remember what green looks like. Cast three Groves around the village.',
    ways: [
      { do: 'cast', m: ['grove'], at: 'stillwater', r: 22, n: 3, good: 1, end: '“Oh,” they said. “THAT one.”' },
      { do: 'deed', act: ['burn', 'skyfall'], at: 'stillwater', good: -1, end: 'They’ve been introduced to orange.' },
    ],
  },
  lastlamp: {
    vid: 'lastlight',
    title: 'Why it’s called that',
    text: 'There’s one lamp left in Lastlight, and it’s guttering. Hang two Lanterns, or bring the Dawn and make it unemployed.',
    ways: [
      {
        do: 'cast',
        m: ['lantern'],
        at: 'lastlight',
        n: 2,
        good: 1,
        end: 'They’re going to have to rename the village.',
      },
      {
        do: 'cast',
        m: ['dawn'],
        at: 'lastlight',
        r: 60,
        good: 1,
        end: 'The lamp has been given a medal, and the day off.',
      },
    ],
  },
  friends: {
    vid: 'stillwater',
    title: 'Six low notes',
    text: 'Far across the water, six giants are listening. The Unsung is the last of them. Fill it with noise until it remembers the tune, or break the bell and keep the quiet for yourself.',
    ways: [
      { do: 'titan', how: 'happy', good: 1, end: 'Seven notes. That’s all of them. That was always all of them.' },
      {
        do: 'titan',
        how: 'beaten',
        good: -1,
        end: 'The sea is very flat this morning. It’s waiting to see what you’ll do.',
      },
    ],
  },
};

// ---- running them ------------------------------------------------------------------------------------
const stepsOf = (T) => T.steps || [{ text: T.text, ways: T.ways }];
export const stepOf = (T, d) => stepsOf(T)[d.step || 0];
const knows = (w, way) => !Array.isArray(way.m) || way.m.some((m) => w.s.god.skills[m]);
// Offered only once there's a way to do it that isn't wicked.
export const doable = (w, T) =>
  (!T.ready || T.ready(w)) && stepsOf(T).every((s) => s.ways.some((way) => way.good !== -1 && knows(w, way)));

export function open(w, T, d) {
  const v = villageOf(w, T.vid);
  d.st = [];
  for (const way of stepOf(T, d).ways) d.st.push(way.twin === undefined ? KINDS[way.do].start(w, way, v) : null);
  // Two ways to put down the same thing.
  stepOf(T, d).ways.forEach((way, i) => {
    if (way.twin !== undefined) {
      const o = d.st[way.twin];
      d.st[i] = { ids: o.ids, p: o.p, to: place(w, way.to, v), home: 0, twin: true };
    }
  });
}
// A story goes by its name here; a letter (letters.js) hands itself over whole.
const tale = (id) => (typeof id === 'string' ? TALES[id] : id);
export function startTale(w, id) {
  const d = { since: w.s.t, step: 0 };
  open(w, tale(id), d);
  return d;
}

// Returns null while it's going, or { good, end } when it's settled.
export function checkTale(w, id, d, dt, skip) {
  const T = tale(id),
    v = villageOf(w, T.vid),
    S = stepOf(T, d);
  for (let i = 0; i < S.ways.length; i++) {
    const way = S.ways[i];
    if (way.twin !== undefined) d.st[i].ids = d.st[way.twin].ids; // the same thing, even if it was lost and replaced
    if (skip?.(way, i, S.ways)) {
      if (d.st[i].t !== undefined) d.st[i].t = w.s.t; // and it won't be held against anybody later
      continue;
    }
    if (!KINDS[way.do].check(w, way, d.st[i], v, d, dt)) continue;
    // Tidy away whatever this step put out, apart from people and animals.
    S.ways.forEach((o, k) => {
      for (const pid of KINDS[o.do].props?.(d.st[k]) || []) {
        const e = w.get(pid);
        if (!e) continue;
        if (e.kind === 'folk') {
          e.lost = false;
          e.st = null;
        } else if (e.kind === 'item' && !o.keep) w.remove(e);
        else if (e.kind === 'boulder' && o !== way) w.remove(e);
      }
    });
    if (way.after && w.get(d.st[i].id)) w.get(d.st[i].id).look = way.after;
    if (way.leaves) {
      const p = dry(w, v.x + 5, v.z + 6);
      w.addThing('item', p.x, p.z, { look: way.leaves, item: true, fixture: true, size: 1.3 });
    }
    if (way.end !== undefined)
      return {
        good: way.good,
        end: way.end.replaceAll('{n}', w.s.creature.name),
        alone: (way.do === 'deed' || way.do === 'cast') && d.st[i].who === 'creature',
        way: i,
      };
    d.step++;
    open(w, T, d);
    if (typeof id === 'string') w.emit('wish', { id, more: true });
    else w.emit('letter', { st: 'more' });
    return null;
  }
  return null;
}
export function taleAt(w, id, d) {
  const T = tale(id),
    S = stepOf(T, d),
    v = villageOf(w, T.vid);
  for (let i = 0; i < S.ways.length; i++) {
    const way = S.ways[i];
    if (way.good === -1 || !knows(w, way)) continue;
    const p = KINDS[way.do].at?.(w, way, d.st[i], v);
    if (p) return p;
  }
  return null;
}
export function taleText(w, id, d) {
  const T = tale(id),
    S = stepOf(T, d),
    v = villageOf(w, T.vid);
  let count = '';
  S.ways.forEach((way, i) => {
    if (!count && way.good !== -1) count = KINDS[way.do].count?.(w, way, d.st[i], v) || '';
  });
  return S.text + (count ? ` (${count})` : '');
}
export const TALE_KINDS = Object.keys(KINDS);
