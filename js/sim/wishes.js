// First lessons (one at a time), then wishes: small stories the villages ask you to settle, any
// way you like.
import { dist2 } from '../util.js';
import { newFolk, villageOf } from './village.js';
import { ACTIONS } from './brain.js';
import { ISLES } from './isles.js';
import { TITANS } from './titans.js';
import { TALES, startTale, checkTale, taleAt, taleText, doable } from './tales.js';

const tried = (w, k) => (w.s.wishes.tried?.[k] || 0) >= 0.4;
export const LESSONS = [
  // Each part gets its own tick. Someone who can't manage them all moves on after a while anyway.
  {
    id: 'look',
    text: (w) =>
      [
        ['move', 'Move: drag the ground, or W A S D'],
        ['turn', 'Turn: Q and E, or right-button drag'],
        ['zoom', 'Zoom: scroll, or R and F'],
      ]
        .map(([k, t]) => `${tried(w, k) ? '✓' : '○'} ${t}`)
        .join('\n'),
    done: (w) => {
      const n = ['move', 'turn', 'zoom'].filter((k) => tried(w, k)).length;
      return n === 3 || (n && w.s.wishes.wait > 50);
    },
  },
  {
    id: 'egg',
    text: 'Something is stirring by the Spire. Hold the button down on the egg and rub back and forth to warm it.',
    done: (w) => !!w.s.creature,
    at: (w) => w.s.egg,
  },
  {
    id: 'feed',
    text: 'Your creature is hungry. Press and hold on Cocklebay’s storehouse to pick up food. Keep holding, move with W A S D or push against the edge of the screen, and let go at the creature’s feet.',
    done: (w) => w.s.wishes.fed,
    at: (w) => w.storeOf('cocklebay'),
  },
  {
    id: 'wood',
    text: 'Cocklebay needs wood. Pull up a tree the same way, carry it over, and set it down by the storehouse.',
    done: (w) => w.s.stats.given > 0,
    at: (w) => w.storeOf('cocklebay'),
  },
  {
    id: 'cast',
    text: 'Press Space, hold the mouse button and draw a circle in the air. Then click where you want food to fall.',
    done: (w) => w.s.stats.casts > 0,
  },
  {
    id: 'teach',
    text: 'When your creature does something, stroke it slowly to say “good”, or swat it with a quick swipe to say “bad”. The G and B keys work too.',
    done: (w) => w.s.stats.praise + w.s.stats.scold > 0,
    at: (w) => w.s.creature,
  },
  {
    id: 'call',
    text: 'Point somewhere and press C. Your creature comes, and your power goes with it.',
    done: (w) => w.s.wishes.called,
  },
];

const home = (w, d) => d.ids.map((id) => w.get(id)).filter((t) => t && t.pen);
export const WISHES = {
  child: {
    vid: 'cocklebay',
    title: 'The lost child',
    text: (w, d) => {
      const f = w.get(d.fid);
      return f && w.hand.hold === f.id
        ? 'You have Pim! Keep holding, and carry Pim home to Cocklebay with W A S D, or by pushing against the edge of the screen.'
        : f && d.x !== undefined && dist2(f.x, f.z, d.x, d.z) > 14
          ? 'Pim is still lost, and waiting where you left them. Call your creature there if you can’t reach, then carry Pim home to Cocklebay.'
          : 'Little Pim wandered off and is crying on the north shore. Call your creature there so you can reach, then carry Pim home to Cocklebay. Keep holding and use W A S D, or push against the edge of the screen.';
    },
    won: 'Pim is home, and has a new favorite creature.',
    start(w) {
      const f = newFolk(w, villageOf(w, 'cocklebay'), true);
      const p = w.shore(-28, -58);
      Object.assign(f, { name: 'Pim', x: p.x, z: p.z, y: w.h(p.x, p.z), lost: true, st: 'lost', age: 0 });
      return { fid: f.id, x: p.x, z: p.z };
    },
    at: (w, d) => (w.hand.hold === d.fid ? villageOf(w, 'cocklebay') : w.get(d.fid)),
    check(w, d) {
      const f = w.get(d.fid),
        v = villageOf(w, 'cocklebay');
      if (!f) return 'failed';
      if (f.mode === 'walk' && dist2(f.x, f.z, v.x, v.z) < 20) {
        f.lost = false;
        f.st = null;
        f.fan = true;
        return 'won';
      }
    },
    failed: 'Pim is gone. Cocklebay will not forget it.',
  },
  strays: {
    vid: 'cocklebay',
    title: 'The great woollop escape',
    won: 'The woollops are home. They seem to have enjoyed the trip.',
    text: (w, d) =>
      `Cocklebay’s woollops have bolted. Carry three of them back to the village. ${home(w, d).length} of 3 home.`,
    start(w) {
      const v = villageOf(w, 'cocklebay');
      let spot = null;
      for (let i = 0; i < 200 && !spot; i++) {
        const a = i * 2.4,
          r = 27 + (i % 40) * 0.4,
          x = v.x + Math.cos(a) * r,
          z = v.z + Math.sin(a) * r,
          h = w.h(x, z);
        if (h > 1.5 && h < 12 && w.terrain.slopeAt(x, z) < 0.4 && w.canTouch(x, z)) spot = { x, z };
      }
      spot ||= { x: v.x + 20, z: v.z };
      return {
        ids: [0, 1, 2, 3].map(
          (i) =>
            w.addThing('woollop', spot.x + Math.cos(i * 1.6) * 2.5, spot.z + Math.sin(i * 1.6) * 2.5, {
              hop: i,
              size: 1,
              stray: true,
            }).id,
        ),
      };
    },
    at: (w, d) =>
      (d.ids.includes(w.hand.hold) ? null : d.ids.map((id) => w.get(id)).find((t) => t && !t.pen)) ||
      villageOf(w, 'cocklebay'),
    check(w, d) {
      const v = villageOf(w, 'cocklebay'),
        left = d.ids.map((id) => w.get(id)).filter(Boolean);
      for (const t of left)
        if (!t.pen && t.mode === 'rest' && dist2(t.x, t.z, v.x, v.z) < 17) {
          t.pen = { x: v.x + (t.x - v.x) * 0.7, z: v.z + (t.z - v.z) * 0.7 };
          w.fx('hearts', t.x, t.z, { y: t.y + 1.4 });
          w.emit('sfx', { name: 'store', x: t.x, z: t.z });
        }
      return home(w, d).length >= 3 ? 'won' : left.length < 3 ? 'failed' : null;
    },
    failed: 'Too few woollops are left to bring home. Somebody looks rather full.',
  },
  boulder: {
    vid: 'reedmere',
    title: 'The stubborn boulder',
    text: (w) =>
      `A boulder has blocked Reedmere’s spring and the fields are dying. ${(w.s.creature?.size || 0) >= 1.7 ? `${w.s.creature.name} is big enough to lift it now. Call it over.` : 'It’s too heavy for you, but a bigger creature could lift it. So could a big bang.'}`,
    ready: (w) => w.s.creature?.size > 1.5 || w.s.god.skills.fireball || w.s.god.skills.lightning,
    won: 'The spring runs again and Reedmere’s fields are green.',
    start(w) {
      const v = villageOf(w, 'reedmere');
      const b = w.addThing('boulder', v.x + 3, v.z - 19, { size: 2.2 });
      for (const f of w.s.fields)
        if (f.vid === 'reedmere') {
          f.wet = 0;
          f.growth *= 0.3;
        }
      return { bid: b.id };
    },
    at: (w, d) => w.get(d.bid),
    check(w, d) {
      const b = w.get(d.bid);
      if (!b || b.kind !== 'boulder') {
        for (const f of w.s.fields) if (f.vid === 'reedmere') f.wet = 1;
        return 'won';
      }
    },
  },
  festival: {
    vid: 'reedmere',
    title: 'The festival with no act',
    text: 'Reedmere is throwing a festival and has nobody to entertain them. Call your creature there and see if it will dance.',
    won: 'Best festival in years. They’re still doing the dance.',
    start: () => ({}),
    at: (w) => villageOf(w, 'reedmere'),
    check(w, d) {
      const s = w.s.wishes.show,
        v = villageOf(w, 'reedmere');
      if (s && s.t > d.since && dist2(s.x, s.z, v.x, v.z) < 34) return s.type === 'dance' ? 'won' : 'spoiled';
    },
    spoiled: 'One roar, and the festival was over. Nobody asked for the money back.',
  },
  beacon: {
    vid: 'highcairn',
    title: 'The cold beacon',
    text: (w) =>
      `Highcairn’s great beacon has gone out, and only heavenly fire will light it. ${w.s.god.skills.fireball ? 'Pick Fireball, then click right on the beacon.' : 'First find the carved stone that teaches Fireball.'}`,
    won: 'The beacon blazes. Boats can see it for miles.',
    start(w) {
      const v = villageOf(w, 'highcairn');
      return { x: v.x - 12, z: v.z - 13, lit: false };
    },
    at: (w, d) => (w.s.god.skills.fireball ? d : w.s.glyphs.find((g) => g.m === 'fireball')),
    check(w, d) {
      const f = w.s.wishes.lastFire;
      if (f && f.t > (d.since ?? 0) && dist2(f.x, f.z, d.x, d.z) < 6.5) {
        d.lit = true;
        return 'won';
      }
    },
  },
};
// Everything the screen needs to know about an open story, old kind or new.
export function wishInfo(w, id) {
  const d = w.s.wishes.open[id],
    T = TALES[id] || WISHES[id];
  return {
    id,
    vid: T.vid,
    title: T.title,
    text: !d ? '' : TALES[id] ? taleText(w, id, d) : typeof T.text === 'function' ? T.text(w, d) : T.text,
    at: !d ? null : TALES[id] ? taleAt(w, id, d) : T.at?.(w, d),
  };
}

export const newWishes = () => ({ lesson: 0, tried: {}, fed: false, called: false, open: {}, done: {}, gap: 4 });

export function stepWishes(w, dt) {
  const q = w.s.wishes,
    s = w.s;
  if (q.lesson < LESSONS.length) {
    q.wait = (q.wait || 0) + dt;
    if (q.quick && LESSONS[q.lesson].id !== 'egg' ? q.wait > 0.1 : LESSONS[q.lesson].done(w) && q.wait > 1.2) {
      q.lesson++;
      q.wait = 0;
      w.emit('lesson', { finished: q.lesson >= LESSONS.length });
    }
  } else if (!s.trial) {
    q.gap -= dt;
    const busy = Object.keys(q.open).length;
    if (q.gap <= 0 && busy < 3) {
      const next = w.isle.tales.find(
        (id) =>
          !q.open[id] && !q.done[id] && (TALES[id] ? doable(w, TALES[id]) : !WISHES[id].ready || WISHES[id].ready(w)),
      );
      if (next) {
        q.open[next] = TALES[next] ? startTale(w, next) : { since: s.t, ...WISHES[next].start(w) };
        q.gap = busy ? 75 : 40;
        w.emit('wish', { id: next });
      } else q.gap = 5;
    }
  }
  for (const id of Object.keys(q.open)) {
    const d = q.open[id];
    if (TALES[id]) {
      const res = checkTale(w, id, d, dt);
      if (res) settleTale(w, id, res);
      continue;
    }
    const res = WISHES[id].check(w, d);
    if (!res) continue;
    const v = villageOf(w, WISHES[id].vid);
    q.done[id] = { ...d, res };
    delete q.open[id];
    q.gap = Math.min(q.gap, 25);
    if (res === 'won') {
      s.stats.saved++;
      w.deed('god', id === 'child' ? 'rescue' : 'wish', v.x, v.z);
      v.love = Math.min(100, v.love + 10);
    } else {
      v.fear = Math.min(100, v.fear + (res === 'spoiled' ? 10 : 6));
      v.love = Math.max(0, v.love - 10);
    }
    w.emit('wishDone', {
      id,
      res,
      title: WISHES[id].title,
      text: WISHES[id][res],
      good: res === 'won' ? 1 : -1,
      alone: id === 'festival',
    });
  }
  if (!s.won && s.creature && s.villages.length && s.villages.every((v) => v.faithful) && (!s.titan || s.titan.done)) {
    s.won = { t: s.t, god: s.god.align, creature: s.creature.align };
    w.emit('won', { isle: s.isle, ...s.won });
  }
}
// Where somebody who is lost belongs, if a wish says so.
export function homeOf(w, e) {
  const o = w.s.wishes.open;
  if (o.child?.fid === e.id) return villageOf(w, 'cocklebay');
  for (const d of [...Object.values(o), w.s.post?.open?.d || {}])
    for (const st of d.st || [])
      if (st?.to && st.ids?.includes(e.id))
        return w.s.villages.find((v) => dist2(v.x, v.z, st.to.x, st.to.z) < 8) || null;
  return null;
}
function settleTale(w, id, { good, end, alone }) {
  const q = w.s.wishes,
    T = TALES[id],
    v = villageOf(w, T.vid);
  delete q.open[id];
  q.done[id] = { good, t: Math.round(w.s.t) };
  q.gap = Math.min(q.gap, 25);
  w.s.stats.saved++;
  if (good === -1) {
    w.deed('god', 'menace', v.x, v.z);
    v.fear = Math.min(100, v.fear + 10);
    v.love = Math.max(0, v.love - 6);
  } else {
    w.deed('god', 'wish', v.x, v.z, good ? 1 : 0.6);
    v.love = Math.min(100, v.love + (good ? 10 : 5));
  }
  w.emit('wishDone', { id, res: good === -1 ? 'wicked' : 'won', title: T.title, text: end, good, alone });
}
export const talesTold = (s) =>
  Object.keys(ISLES).reduce(
    (n, id) => n + Object.keys((id === s.isle ? s.wishes : s.atlas[id]?.tales)?.done || {}).length,
    0,
  );
export const talesIn = (id) => ISLES[id].tales.length;

// What the ending card says about each island. The last one closes the whole story.
export function isleEnding(w) {
  const s = w.s,
    id = s.isle,
    T = s.titan && TITANS[s.titan.id],
    D = s.titan?.done,
    all = Object.values(s.atlas)
      .map((a) => a.titan?.done)
      .concat(D)
      .filter(Boolean),
    kind = all.filter((d) => d === 'happy').length;
  if (id === 'home')
    return {
      title: 'The island is yours',
      lines: epilogue(w),
      next: 'But far out at sea, something is humming. Two more islands have turned up on the sea chart.',
    };
  if (id !== 'crown')
    return {
      title: `${w.isle.name} is yours`,
      lines: [T[D], `A line of an old song comes back to you: “${T.verse}.”`, ...epilogue(w).slice(0, 2)],
      next: null,
    };
  const song =
    kind === 6
      ? 'Six giants sing, every one of them glad to. You can hear it on all seven islands, and probably from space.'
      : kind === 0
        ? 'Six giants sing because you told them to. It’s a hard, bright, frightening song, and nobody will ever forget it.'
        : `Six giants sing: ${kind} because they want to, and ${6 - kind} because they daren’t not. It’s a strange song. It suits you.`;
  return {
    title: 'The song is whole again',
    lines: [T[D], song, ...epilogue(w)],
    next: 'Every island is still out there, with whatever you left undone.',
    end: true,
  };
}

// A few sentences for the ending, from what actually happened.
export function epilogue(w) {
  const s = w.s,
    c = s.creature,
    g = s.god.align;
  const god =
    g > 0.45
      ? 'You ruled with an open hand. Mothers tell their children you are the reason it rains.'
      : g > 0.1
        ? 'You were a kindly god, on most days.'
        : g > -0.1
          ? 'Nobody on the island can quite agree what sort of god you are. You may be the same way.'
          : g > -0.45
            ? 'People were careful to look busy whenever your shadow passed.'
            : 'They believe in you the way sailors believe in storms.';
  const beast =
    c.align > 0.45
      ? `${c.name} grew gentle and bright, and flowers come up where it sleeps.`
      : c.align > 0.1
        ? `${c.name} grew up good-hearted, with a few funny habits.`
        : c.align > -0.1
          ? `${c.name} never did make up its mind whether to be good.`
          : c.align > -0.45
            ? `${c.name} turned out a rascal, and rather proud of it.`
            : `${c.name} became the thing people check for under the bed.`;
  const twist =
    g > 0.3 && c.align < -0.3
      ? 'How such a kind god raised such a beast is still argued about.'
      : g < -0.3 && c.align > 0.3
        ? 'Somehow, the cruelest hand on the sea raised the sweetest creature.'
        : '';
  const [hobby, times] =
    Object.entries(c.did || {})
      .filter(([id]) => id !== 'eat_food' && id !== 'eat_tree')
      .sort((a, b) => b[1] - a[1])[0] || [];
  const habit = times > 2 ? `Its favorite pastime was ${ACTIONS[hobby].say}. It did that ${times} times.` : '';
  return [god, beast, twist, habit].filter(Boolean);
}
