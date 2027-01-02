// The Unmade Isle: a bare sandbank that's yours to shape. You raise and dig the ground, choose what it's made of, plant it and
// put things on it, and small wild animals move in wherever a place suits them. Nobody tells you what suits them: the field
// guide has a rhyme's worth of clue for each, and counts how much you've got right. Undoing Knots gives back more to build with.
import { clamp, dist2, smoothstep, fbm } from '../util.js';
import { HALF, N, CELL } from './terrain.js';
import { dayOf, remember, okLook } from './play.js';
import { SPECIES } from './brain.js';
import { KNOTS } from './knots.js';
import { prizeDeco, prizeFloor } from './ravel.js';

// What the ground can be. `look` is the island it takes its colors and trees from.
export const GROUNDS = {
  meadow: { name: 'Meadow', look: 'home', trees: 'Hearthshell trees' },
  beach: { name: 'Sand', look: 'home' },
  ash: { name: 'Ash', look: 'ember', trees: 'Cinderwick trees' },
  snow: { name: 'Snow', look: 'snow', trees: 'Mittenfell trees' },
  shell: { name: 'Shell sand', look: 'tide', trees: 'Lowwater trees' },
  amber: { name: 'Amber dunes', look: 'sand', trees: 'Amberglass trees' },
  moss: { name: 'Night moss', look: 'gloam', trees: 'Dusktangle trees' },
  gold: { name: 'Gold grass', look: 'crown', trees: 'Quiet Isle trees' },
};
export const GROUND_IDS = Object.keys(GROUNDS),
  TREE_LOOKS = ['home', 'ember', 'snow', 'tide', 'sand', 'gloam', 'crown'];
// Things to put down. r: how much room it needs. wet: where it may stand ('shore' is at the water's edge, 'pool' on water).
export const DECO = {
  hut: { name: 'Gourd cottage', r: 2.6 },
  bench: { name: 'Bench', r: 1 },
  flowerbed: { name: 'Flower bed', r: 1.3 },
  fence: { name: 'Fence', r: 0.9 },
  fountain: { name: 'Fountain', r: 1.9 },
  lamp: { name: 'Lantern post', r: 0.8 },
  chimes: { name: 'Wind chimes', r: 1 },
  campfire: { name: 'Campfire', r: 1.3 },
  hotspring: { name: 'Hot spring', r: 2.2 },
  snowfriend: { name: 'Snow friend', r: 1 },
  mittenhouse: { name: 'Mitten house', r: 2.6 },
  jetty: { name: 'Jetty', r: 2, wet: 'shore' },
  rowboat: { name: 'Rowing boat', r: 1.6, wet: 'pool' },
  windmill: { name: 'Windmill', r: 2.4 },
  awning: { name: 'Market awning', r: 1.9 },
  toadstool: { name: 'Tall toadstool', r: 1.5 },
  moonpool: { name: 'Moon pool', r: 2.1 },
  archway: { name: 'Archway', r: 1.9 },
  likeness: { name: 'Statue of your creature', r: 1.9 },
  nestbox: { name: 'Nest box', r: 0.8 },
  lilies: { name: 'Lily pads', r: 1.3, wet: 'pool' },
  swing: { name: 'Swing', r: 1.5 },
  telescope: { name: 'Spyglass', r: 1 },
  beehive: { name: 'Basket hive', r: 1 },
  drum: { name: 'Big drum', r: 1.2 },
  steps: { name: 'Stepping stones', r: 1.2, wet: 'any' },
  weathercock: { name: 'Wind fish', r: 0.8 },
  knotgarden: { name: 'Knot garden', r: 2.3 },
  well: { name: 'Bottomless well', r: 1.5 },
  merrygoround: { name: 'Merry-go-round', r: 2.6 },
  skyrope: { name: 'Sky rope', r: 1.3 },
};
const STARTERS = ['hut', 'bench', 'flowerbed', 'fence'];

// Wild things. `wants` is checked where it would live. `like` says each want plainly, for when somebody asks Posset.
// Kinds of want: ground [kind, share], sea, pond [squares], high, steep, trees [look, n], open, rocks n, deco [kind, n], wild id,
// night, islet, quiet (no houses near), rain, dance, crowd n.
const g = (k, n = 0.6) => ['ground', k, n],
  d = (k, n = 1) => ['deco', k, n],
  t = (k, n) => ['trees', k, n];
export const WILD = {
  mump: {
    name: 'Tufted mump',
    clue: 'Grass, please, and nothing in the way. It likes to see who’s coming.',
    wants: [g('meadow', 0.75), ['open']],
    like: ['a meadow', 'no trees close by'],
    gift: 'nestbox',
  },
  saltpip: {
    name: 'Saltpip',
    clue: 'Sand between its toes, all ten of them, and a short sideways run to the sea.',
    wants: [g('beach'), ['sea']],
    like: ['sand', 'the sea close by'],
  },
  pebblehop: {
    name: 'Pebblehop',
    clue: 'It collects stones. It won’t start a collection from nothing, though.',
    wants: [['rocks', 5]],
    like: ['five or more rocks together'],
    gift: 'steps',
  },
  reedwink: {
    name: 'Reedwink',
    clue: 'Stands on one leg in water that isn’t going anywhere.',
    wants: [['pond', 5], ['quiet']],
    like: ['a pond the sea can’t get into', 'no houses close by'],
    gift: 'lilies',
  },
  bunderling: {
    name: 'Bunderling',
    clue: 'Upstairs, with a roof of leaves.',
    wants: [['high', 6], t(null, 8)],
    like: ['a hill', 'eight or more trees'],
    gift: 'swing',
  },
  doorling: {
    name: 'Doorling',
    clue: 'Lives behind other people’s front doors, two or three at least, and likes a seat outside while it chooses.',
    wants: [d('hut', 3), d('bench')],
    like: ['three gourd cottages together', 'a bench'],
  },
  umph: {
    name: 'Umph',
    clue: 'Would like an island. No, not this one. Its own.',
    wants: [['islet'], t(null, 3), ['quiet']],
    like: ['a small separate island', 'three trees on it', 'no houses close by'],
    gift: 'drum',
  },
  cloudgoat: {
    name: 'Cloudgoat',
    clue: 'The higher the better, and the worse the path, the better still.',
    wants: [['high', 17], ['steep']],
    like: ['a mountain', 'somewhere steep'],
    gift: 'telescope',
  },
  honeyhum: {
    name: 'Honeyhum',
    clue: 'Three courses of flowers, and somewhere to be busy afterward.',
    wants: [d('flowerbed', 3), d('swing')],
    like: ['three flower beds', 'a swing'],
    gift: 'beehive',
  },
  glimmoth: {
    name: 'Glimmoth',
    clue: 'Comes to the second lamp. The first one was only a rumor.',
    wants: [d('lamp', 2), t(null, 4), ['night']],
    like: ['two lantern posts', 'four trees', 'the night'],
  },
  chimefinch: {
    name: 'Chimefinch',
    clue: 'Needs a box, an instrument, and an audience that hums.',
    wants: [d('nestbox'), d('chimes'), ['wild', 'honeyhum']],
    like: ['a nest box', 'wind chimes', 'a honeyhum living close by'],
  },
  cinderpup: {
    name: 'Cinderpup',
    clue: 'Curls up in what’s left, close to what’s still going.',
    wants: [g('ash'), d('campfire')],
    like: ['ash', 'a campfire'],
  },
  steamtoad: {
    name: 'Steamtoad',
    clue: 'A warm bath, a good rock, and a neighbor who doesn’t mind smoke.',
    wants: [d('hotspring'), ['rocks', 3], ['wild', 'cinderpup']],
    like: ['a hot spring', 'three rocks', 'a cinderpup living close by'],
  },
  snuffle: {
    name: 'Snowsnuffle',
    clue: 'Mostly nose. Follows it under white trees.',
    wants: [g('snow'), t('snow', 5)],
    like: ['snow', 'five Mittenfell trees'],
  },
  hoarhoo: {
    name: 'Hoarhoo',
    clue: 'Asks its one question from a cold high place, after dark.',
    wants: [g('snow'), ['high', 12], ['night']],
    like: ['snow', 'a high place', 'the night'],
  },
  flumper: {
    name: 'Flumper',
    clue: 'Wants a friend who can’t run away, and a house shaped like a hug.',
    wants: [d('snowfriend'), d('mittenhouse')],
    like: ['a snow friend', 'a mitten house'],
    gift: 'weathercock',
  },
  porterback: {
    name: 'Porterback',
    clue: 'Carries its house up the beach each evening. A few planks would help.',
    wants: [g('shell'), ['sea'], d('jetty')],
    like: ['shell sand', 'the sea close by', 'a jetty'],
  },
  blottle: {
    name: 'Blottle',
    clue: 'Very deep thoughts, in quite a big pond, with somewhere to hide under.',
    wants: [['pond', 22], d('lilies', 2), d('rowboat')],
    like: ['a big pond', 'two patches of lily pads', 'a rowing boat'],
  },
  fanfox: {
    name: 'Fanfox',
    clue: 'All that sun, and only its own ears for shade. Until you came along.',
    wants: [g('amber'), d('awning'), t('sand', 3)],
    like: ['amber dunes', 'a market awning', 'three Amberglass trees'],
  },
  breezel: {
    name: 'Breezel',
    clue: 'Goes round and round, then points the way it’s going.',
    wants: [d('windmill'), d('weathercock'), ['high', 8]],
    like: ['a windmill', 'a wind fish', 'a hill'],
  },
  mosslump: {
    name: 'Mosslump',
    clue: 'You’ve probably sat on one. Soft, dark, and under two umbrellas.',
    wants: [g('moss'), d('toadstool', 2)],
    like: ['night moss', 'two tall toadstools'],
  },
  paleloper: {
    name: 'Paleloper',
    clue: 'Comes to look at the moon, and prefers the one that’s closer.',
    wants: [g('moss', 0.4), d('moonpool'), ['night'], ['open']],
    like: ['some night moss', 'a moon pool', 'the night', 'no trees close by'],
  },
  dawnhorn: {
    name: 'Dawnhorn',
    clue: 'Walks through the front door of the morning, on a hill of the right color.',
    wants: [g('gold'), d('archway'), ['high', 7]],
    like: ['gold grass', 'an archway', 'a hill'],
  },
  overmorrow: {
    name: 'The Overmorrow',
    clue: 'Very large and very late. It’s waiting until everybody else is here.',
    wants: [['crowd', 16], ['sea'], d('drum')],
    like: ['sixteen kinds of wild things living here', 'the sea close by', 'a big drum to call it'],
  },
};
export const WILD_IDS = Object.keys(WILD);

// ---- what you have to build with ------------------------------------------------------------------------------------
const gifts = (s) =>
  new Set([
    ...STARTERS,
    ...Object.keys(s.knots || {}).map((id) => KNOTS[id]?.gift),
    ...Object.keys(s.own?.met || {}).map((id) => WILD[id]?.gift),
    ...prizeDeco(s),
  ]);
export const hasDeco = (s, k) => gifts(s).has(k);
export const hasGround = (s, k) => k === 'meadow' || k === 'beach' || gifts(s).has(k);
export const giftName = (k) => (GROUNDS[k] ? `${GROUNDS[k].name}, and ${GROUNDS[k].trees}` : DECO[k]?.name || k);
export const giftFrom = (k) => {
  const id = Object.keys(KNOTS).find((i) => KNOTS[i].gift === k);
  return id
    ? { knot: id, isle: KNOTS[id].isle }
    : prizeFloor(k)
      ? { floor: prizeFloor(k) }
      : { wild: WILD_IDS.find((i) => WILD[i].gift === k) };
};
// A Knot has come undone, in n moves (0 when nobody was counting). The first one of all brings the sandbank up.
export function undoKnot(w, id, n) {
  const s = w.s,
    was = s.knots[id],
    opened = !ownOpen(s);
  if (was) {
    was.n = Math.min(was.n || n, n);
    return { fresh: false, opened: false };
  }
  s.knots[id] = { n };
  w.emit('knot', { id, gift: KNOTS[id].gift, opened });
  const all = Object.keys(s.knots).length;
  if (opened) remember(w, 'knot1', 'The first Knot came undone');
  else if (all === Object.keys(KNOTS).length) remember(w, 'knots', 'The last Knot came undone');
  return { fresh: true, opened };
}
// The way there opens with the first Knot you undo, wherever you are in the game.
export const ownOpen = (s) => Object.keys(s.knots || {}).length > 0;

// ---- the land -------------------------------------------------------------------------------------------------------
export const SIDE = 105,
  STEP = (HALF * 2) / (SIDE - 1),
  LOW = -9,
  TOP = 32,
  MOST = { trees: 420, rocks: 110, deco: 140 };
const SPIRE = { x: 0, z: 0, h: 3.4, r: 7 };
const b64 = (bytes) => {
  let s = '';
  for (const v of bytes) s += String.fromCharCode(v);
  return btoa(s);
};
const pack = (a) => {
  const out = [];
  for (let i = 0; i < a.length;) {
    let n = 1;
    while (n < 255 && a[i + n] === a[i]) n++;
    out.push(n, a[i]);
    i += n;
  }
  return b64(out);
};
const unpack = (str) => {
  const a = new Uint8Array(SIDE * SIDE);
  if (typeof str !== 'string') return null;
  let s;
  try {
    s = atob(str);
  } catch {
    return null;
  }
  let k = 0;
  for (let i = 0; i + 1 < s.length; i += 2) {
    const n = s.charCodeAt(i),
      v = s.charCodeAt(i + 1);
    if (k + n > a.length) return null;
    a.fill(v, k, k + n);
    k += n;
  }
  return k === a.length ? a : null;
};
const toByte = (h) => clamp(Math.round((h - LOW) / 0.17), 0, 255),
  toHeight = (b) => LOW + b * 0.17;
// A low sandbank, with one bit of green on top, under the Spire.
function bare(seed) {
  const H = new Float32Array(SIDE * SIDE),
    G = new Uint8Array(SIDE * SIDE);
  for (let j = 0; j < SIDE; j++)
    for (let i = 0; i < SIDE; i++) {
      const x = -HALF + i * STEP,
        z = -HALF + j * STEP,
        r = Math.hypot(x, z),
        coast = 30 + 12 * (fbm(x * 0.03 + 3, z * 0.03 + 7, seed, 3) - 0.4);
      H[j * SIDE + i] = -7 + smoothstep(coast + 9, coast - 12, r) * (9.6 + 1.4 * fbm(x * 0.05, z * 0.05, seed + 4, 2));
      G[j * SIDE + i] = r < 9.5 ? 0 : 1;
    }
  return { H, G };
}
export function ownLand(own, seed) {
  const h = unpack(own?.h),
    k = unpack(own?.g);
  if (!h || !k) return bare(seed);
  const H = new Float32Array(h.length);
  for (let i = 0; i < h.length; i++) H[i] = toHeight(h[i]);
  for (let i = 0; i < k.length; i++) if (k[i] >= GROUND_IDS.length) k[i] = 0;
  return { H, G: k };
}
// Smooth between the coarse points, so a hill made with a finger still looks like a hill.
function soft(H, x, z) {
  const u = clamp((x + HALF) / STEP, 0, SIDE - 1.001),
    v = clamp((z + HALF) / STEP, 0, SIDE - 1.001),
    i = Math.floor(u),
    j = Math.floor(v),
    f = u - i,
    q = v - j,
    B = (p) => [
      (1 - p) ** 3 / 6,
      (3 * p ** 3 - 6 * p * p + 4) / 6,
      (-3 * p ** 3 + 3 * p * p + 3 * p + 1) / 6,
      p ** 3 / 6,
    ],
    bx = B(f),
    bz = B(q);
  let h = 0;
  for (let b = 0; b < 4; b++) {
    const jj = clamp(j + b - 1, 0, SIDE - 1) * SIDE;
    for (let a = 0; a < 4; a++) h += H[jj + clamp(i + a - 1, 0, SIDE - 1)] * bx[a] * bz[b];
  }
  return h;
}
// Hills get crags of their own as they rise, the same ones every time. Low ground stays as smooth as it was made.
let crags = null;
const rough = (k, x, z) => {
  if (!crags) {
    crags = new Float32Array((N + 1) * (N + 1));
    for (let j = 0; j <= N; j++)
      for (let i = 0; i <= N; i++) {
        const u = -HALF + i * CELL,
          v = -HALF + j * CELL;
        crags[j * (N + 1) + i] =
          (Math.abs(fbm(u * 0.075, v * 0.075, 61, 3) - 0.5) * 2 - 0.28) * 4.6 +
          (fbm(u * 0.2, v * 0.2, 17, 2) - 0.5) * 1.5;
      }
  }
  return crags[k];
};
// Fills in the fine grid everybody walks on, all of it or only the part that changed.
export function layLand(grid, land, x0 = -HALF, z0 = -HALF, x1 = HALF, z1 = HALF) {
  const W = N + 1,
    lo = (v) => clamp(Math.floor((v + HALF) / CELL), 0, N),
    hi = (v) => clamp(Math.ceil((v + HALF) / CELL), 0, N),
    box = [lo(x0), lo(z0), hi(x1), hi(z1)];
  for (let j = box[1]; j <= box[3]; j++)
    for (let i = box[0]; i <= box[2]; i++) {
      const x = -HALF + i * CELL,
        z = -HALF + j * CELL,
        r = Math.hypot(x - SPIRE.x, z - SPIRE.z);
      let h = soft(land.H, x, z);
      if (h > 4.5) h += rough(j * W + i) * smoothstep(4.5, 15, h);
      if (r < SPIRE.r + 5) {
        const k = smoothstep(SPIRE.r + 5, SPIRE.r - 2, r);
        h += (SPIRE.h - h) * k;
      }
      grid[j * W + i] = h;
    }
  return box;
}
export const groundAt = (w, x, z) => {
  const L = w.terrain.land;
  if (!L) return 'meadow';
  const i = clamp(Math.round((x + HALF) / STEP), 0, SIDE - 1),
    j = clamp(Math.round((z + HALF) / STEP), 0, SIDE - 1);
  return GROUND_IDS[L.G[j * SIDE + i]];
};
export const packLand = (w) => {
  const { H, G } = w.terrain.land;
  return { h: pack(Uint8Array.from(H, toByte)), g: pack(G) };
};

// ---- working on it ----------------------------------------------------------------------------------------------------
export const TOOLS = ['raise', 'dig', 'smooth', 'level', 'paint', 'plant', 'rocks', 'put', 'clear'];
// A stroke is everything between pressing and letting go, and it's what Undo takes back.
export function beginStroke(w, tool, x, z) {
  const L = w.terrain.land,
    list = (w.undo ||= []);
  list.push({
    H: L.H.slice(),
    G: L.G.slice(),
    things: w.s.things.filter((e) => e.kind === 'tree' || e.kind === 'rock').map((e) => e.id),
    lost: [],
    deco: w.s.own.deco.map((o) => ({ ...o })),
  });
  if (list.length > 24) list.shift();
  w.stroke = { tool, at: soft(L.H, x, z), x, z, gap: 0 };
}
function settleThings(w, x0, z0, x1, z1) {
  const s = w.s,
    inBox = (e) => e.x > x0 - 2 && e.x < x1 + 2 && e.z > z0 - 2 && e.z < z1 + 2;
  for (const e of s.things)
    if (e.mode === 'rest' && inBox(e)) {
      const h = w.h(e.x, e.z);
      if ((e.kind === 'tree' || e.kind === 'rock') && h < (e.kind === 'tree' ? 0.25 : -1.6)) {
        w.undo?.at(-1)?.lost.push({ ...e });
        w.fx('poof', e.x, e.z, { y: 0.3 });
        w.remove(e);
      } else e.y = Math.max(0, h);
    }
  s.own.deco = s.own.deco.filter((o) => {
    if (!inBox(o) || stands(w, o.k, o.x, o.z)) return true;
    w.fx('poof', o.x, o.z, { y: 0.4 });
    return false;
  });
  for (const e of s.live || []) if (inBox(e)) e.y = w.h(e.x, e.z);
}
function changed(w, x, z, r) {
  const m = r + STEP * 2;
  w.maps = null;
  const box = layLand(w.terrain.grid, w.terrain.land, x - m, z - m, x + m, z + m);
  settleThings(w, x - m, z - m, x + m, z + m);
  w.emit('land', { box, x, z, r });
}
// One moment of a tool being held down at a place. `what` is the ground, tree or thing that's chosen.
export function work(w, tool, x, z, r, dt, what) {
  const L = w.terrain.land,
    S = w.stroke;
  if (!L || !S || Math.hypot(x, z) > 112) return false;
  w.busy = { x, z, r, t: w.s.t };
  const i0 = clamp(Math.floor((x - r + HALF) / STEP), 0, SIDE - 1),
    i1 = clamp(Math.ceil((x + r + HALF) / STEP), 0, SIDE - 1),
    j0 = clamp(Math.floor((z - r + HALF) / STEP), 0, SIDE - 1),
    j1 = clamp(Math.ceil((z + r + HALF) / STEP), 0, SIDE - 1);
  if (tool === 'raise' || tool === 'dig' || tool === 'smooth' || tool === 'level') {
    const was = tool === 'smooth' ? L.H.slice() : null;
    S.t = (S.t || 0) + dt;
    const pull = Math.min(1, 0.3 + S.t * 0.4) * (5 + r * 0.3); // it starts gently, so a tap is a small hill
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const px = -HALF + i * STEP,
          pz = -HALF + j * STEP,
          d0 = Math.hypot(px - x, pz - z),
          k = smoothstep(r, r * 0.15, d0);
        if (k <= 0) continue;
        const n = j * SIDE + i;
        let h = L.H[n];
        if (tool === 'raise') h += k * dt * pull;
        else if (tool === 'dig') h -= k * dt * pull;
        else if (tool === 'level') h += (S.at - h) * Math.min(1, k * dt * 6);
        else {
          let m = 0,
            c = 0;
          for (let b = -1; b <= 1; b++)
            for (let a = -1; a <= 1; a++) {
              const u = i + a,
                v = j + b;
              if (u >= 0 && v >= 0 && u < SIDE && v < SIDE) {
                m += was[v * SIDE + u];
                c++;
              }
            }
          const dry = h;
          h += (m / c - h) * Math.min(1, k * dt * 9);
          if (dry > 0) h = Math.max(h, Math.min(dry, 0.9));
        } // rubbing out bumps never sinks dry land
        // The sea keeps its edge: nothing can be built out past the chart.
        L.H[n] = clamp(h, -8, lerpTop(Math.hypot(px, pz)));
      }
    changed(w, x, z, r);
    return true;
  }
  if (tool === 'paint') {
    if (!hasGround(w.s, what)) return false;
    const v = GROUND_IDS.indexOf(what);
    let any = false;
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const n = j * SIDE + i;
        if (Math.hypot(-HALF + i * STEP - x, -HALF + j * STEP - z) < r * 0.92 && L.G[n] !== v) {
          L.G[n] = v;
          any = true;
        }
      }
    if (any) {
      w.maps = null;
      w.emit('land', {
        box: layLand(w.terrain.grid, L, x - r - 3, z - r - 3, x + r + 3, z + r + 3),
        x,
        z,
        r,
        paint: true,
      });
    }
    return any;
  }
  if (tool === 'plant' || tool === 'rocks') {
    S.gap -= dt;
    if (S.gap > 0) return false;
    S.gap = 0.07;
    const kind = tool === 'plant' ? 'tree' : 'rock',
      all = w.s.things.filter((e) => e.kind === kind);
    if (all.length >= MOST[kind + 's']) {
      w.emit('full', { kind });
      S.gap = 2;
      return false;
    }
    const look = TREE_LOOKS.indexOf(what);
    if (
      kind === 'tree' &&
      (look < 0 ||
        (look > 0 &&
          !hasGround(
            w.s,
            GROUND_IDS.find((k) => GROUNDS[k].trees && GROUNDS[k].look === what),
          )))
    )
      return false;
    for (let k = 0; k < 6; k++) {
      const a = w.rand() * 6.283,
        q = Math.sqrt(w.rand()) * r * 0.9,
        px = x + Math.cos(a) * q,
        pz = z + Math.sin(a) * q;
      if (
        w.h(px, pz) < (kind === 'tree' ? 0.7 : -0.6) ||
        Math.hypot(px, pz) < SPIRE.r ||
        w.terrain.slopeAt(px, pz) > 1.3 ||
        w.s.things.some((e) => (e.kind === 'tree' || e.kind === 'rock') && dist2(e.x, e.z, px, pz) < 2) ||
        w.s.own.deco.some((o) => dist2(o.x, o.z, px, pz) < DECO[o.k].r + 0.8)
      )
        continue;
      w.addThing(
        kind,
        px,
        pz,
        kind === 'tree'
          ? { size: 0.75 + w.rand() * 0.5, type: look * 3 + Math.floor(w.rand() * 3), grow: 1, hp: 1 }
          : { size: 0.6 + w.rand() * 0.9 },
      );
      w.fx('sprout', px, pz);
      if (kind === 'tree') root(w, px, pz, look);
      return true;
    }
    return false;
  }
  if (tool === 'clear') {
    let any = false;
    for (const e of w.s.things)
      if (!e.gone && (e.kind === 'tree' || e.kind === 'rock') && e.mode === 'rest' && dist2(e.x, e.z, x, z) < r) {
        w.undo?.at(-1)?.lost.push({ ...e });
        w.fx('poof', e.x, e.z);
        w.remove(e);
        any = true;
      }
    const n = w.s.own.deco.length;
    w.s.own.deco = w.s.own.deco.filter((o) => dist2(o.x, o.z, x, z) > Math.max(1.2, r));
    if (w.s.own.deco.length < n) {
      any = true;
      w.emit('deco', {});
    }
    return any;
  }
  return false;
}
// Trees bring their own ground with them when they're planted on bare sand.
function root(w, x, z, look) {
  const L = w.terrain.land,
    v = GROUND_IDS.findIndex((k) => GROUNDS[k].trees && GROUNDS[k].look === TREE_LOOKS[look]);
  let any = false;
  around(x, z, 4.6, (n) => {
    if (L.G[n] === 1) {
      L.G[n] = v;
      any = true;
    }
  });
  if (any) {
    w.maps = null;
    w.emit('land', { box: layLand(w.terrain.grid, L, x - 8, z - 8, x + 8, z + 8), x, z, r: 5, paint: true });
  }
}
const lerpTop = (r) => (r < 96 ? TOP : TOP + (-3 - TOP) * smoothstep(96, 112, r));
export function undo(w) {
  const u = w.undo?.pop();
  if (!u) return false;
  const L = w.terrain.land;
  L.H.set(u.H);
  L.G.set(u.G);
  w.maps = null;
  const box = layLand(w.terrain.grid, L),
    had = new Set(u.things);
  for (const e of [...w.s.things]) if ((e.kind === 'tree' || e.kind === 'rock') && !had.has(e.id)) w.remove(e);
  w.s.things = w.s.things.filter((e) => !e.gone);
  for (const e of u.lost)
    if (!w.get(e.id)) {
      delete e.gone;
      w.s.things.push(e);
      w.byId.set(e.id, e);
    }
  for (const e of w.s.things) if (e.mode === 'rest') e.y = Math.max(0, w.h(e.x, e.z));
  w.s.own.deco = u.deco;
  w.emit('land', { box, all: true, x: 0, z: 0, r: HALF });
  w.emit('deco', {});
  return true;
}
// May this stand here? Water things need water under them, a jetty needs the edge of it, and the rest want dry ground.
export function stands(w, k, x, z) {
  const D = DECO[k],
    h = w.h(x, z);
  if (!D || Math.hypot(x, z) > 112) return false;
  if (D.wet === 'pool') return h < -0.35;
  if (D.wet === 'any') return h > -2.5;
  if (D.wet === 'shore') {
    let lo = 9,
      hi = -9;
    for (let a = 0; a < 8; a++) {
      const q = w.h(x + Math.cos(a * 0.785) * 4, z + Math.sin(a * 0.785) * 4);
      lo = Math.min(lo, q);
      hi = Math.max(hi, q);
    }
    return lo < -0.3 && hi > 0.3;
  }
  return h > 0.35 && Math.hypot(x, z) > SPIRE.r - 1;
}
// A cottage's color comes from where it was first put, and it keeps it when it's moved.
export const hutHue = (o) => o.hue ?? Math.abs(Math.round(o.x * 7 + o.z * 3)) % 60;
// How high the foot of a piece sits. Floating things ride the water, and the rest settle into a slope a little.
export function footOf(w, o) {
  const h = w.h(o.x, o.z);
  if (o.k === 'lilies' || o.k === 'rowboat') return 0;
  if (o.k === 'jetty') return Math.max(0, h - 0.45);
  if (o.k === 'steps') return Math.max(0, h);
  let low = h;
  const r = DECO[o.k].r * 0.6;
  for (let a = 0; a < 4; a++) low = Math.min(low, w.h(o.x + Math.cos(a * 1.571) * r, o.z + Math.sin(a * 1.571) * r));
  return (h + low) / 2 - 0.05;
}
export function put(w, k, x, z, ry = 0) {
  const s = w.s;
  if (!hasDeco(s, k)) return 'locked';
  if (s.own.deco.length >= MOST.deco) return 'full';
  if (!stands(w, k, x, z))
    return DECO[k].wet === 'pool' ? 'needs water' : DECO[k].wet === 'shore' ? 'needs a shore' : 'needs dry ground';
  if (s.own.deco.some((o) => dist2(o.x, o.z, x, z) < (DECO[o.k].r + DECO[k].r) * 0.72)) return 'no room';
  for (const e of s.things)
    if ((e.kind === 'tree' || e.kind === 'rock') && !e.gone && dist2(e.x, e.z, x, z) < DECO[k].r + 0.3) {
      w.undo?.at(-1)?.lost.push({ ...e });
      w.remove(e);
    }
  const o = { k, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100, ry: Math.round(ry * 100) / 100 };
  if (k === 'likeness') {
    const c = s.creature;
    o.look = {
      species: c.species,
      align: Math.round(c.align * 100) / 100,
      size: 1,
      fat: Math.round((c.fat || 0) * 100) / 100,
      wear: { ...(c.wear || {}) },
      paint: c.paint ? { ...c.paint } : null,
    };
  }
  s.own.deco.push(o);
  w.fx('ring', x, z, { y: Math.max(0, w.h(x, z)) + 0.5 });
  w.emit('deco', { k });
  return true;
}

// ---- who lives here ----------------------------------------------------------------------------------------------------
// Which water is the sea and which is a pond, and which pieces of land stand by themselves.
function maps(w) {
  if (w.maps) return w.maps;
  const H = w.terrain.land.H,
    n = SIDE * SIDE,
    wet = new Int32Array(n),
    land = new Int32Array(n),
    size = [0],
    big = [0],
    fill = (from, map, ok, id) => {
      const go = [from];
      map[from] = id;
      let c = 0;
      while (go.length) {
        const i = go.pop(),
          x = i % SIDE,
          y = Math.floor(i / SIDE);
        c++;
        for (const [a, b] of [
          [1, 0],
          [-1, 0],
          [0, 1],
          [0, -1],
        ]) {
          const u = x + a,
            v = y + b,
            j = v * SIDE + u;
          if (u >= 0 && v >= 0 && u < SIDE && v < SIDE && !map[j] && ok(j)) {
            map[j] = id;
            go.push(j);
          }
        }
      }
      return c;
    };
  const isWet = (i) => H[i] < -0.1;
  size.push(fill(0, wet, isWet, 1));
  for (let i = 0; i < n; i++) {
    if (isWet(i) && !wet[i]) size.push(fill(i, wet, isWet, size.length));
    if (!isWet(i) && !land[i]) big.push(fill(i, land, (j) => !isWet(j), big.length));
  }
  return (w.maps = { wet, land, size, big });
}
const around = (x, z, r, fn) => {
  for (let b = -Math.ceil(r / STEP); b <= r / STEP; b++)
    for (let a = -Math.ceil(r / STEP); a <= r / STEP; a++) {
      const i = Math.round((x + HALF) / STEP) + a,
        j = Math.round((z + HALF) / STEP) + b;
      if (i >= 0 && j >= 0 && i < SIDE && j < SIDE && Math.hypot(a, b) * STEP <= r) fn(j * SIDE + i);
    }
};
const TEST = {
  ground: (w, x, z, k, share) => {
    const want = GROUND_IDS.indexOf(k),
      L = w.terrain.land;
    let n = 0,
      of = 0;
    around(x, z, 8, (i) => {
      if (L.H[i] > 0) {
        of++;
        if (L.G[i] === want) n++;
      }
    });
    return of > 8 && n / of >= share;
  },
  sea: (w, x, z) => {
    const M = maps(w);
    let hit = false;
    around(x, z, 12, (i) => {
      if (M.wet[i] === 1) hit = true;
    });
    return hit;
  },
  pond: (w, x, z, least) => {
    const M = maps(w);
    let best = 0;
    around(x, z, 11, (i) => {
      if (M.wet[i] > 1) best = Math.max(best, M.size[M.wet[i]]);
    });
    return best >= least;
  },
  islet: (w, x, z) => {
    const M = maps(w),
      i = clamp(Math.round((z + HALF) / STEP), 0, SIDE - 1) * SIDE + clamp(Math.round((x + HALF) / STEP), 0, SIDE - 1),
      id = M.land[i];
    return id > 0 && M.big[id] < 90 && M.big[id] >= 6 && Math.hypot(x, z) > 20;
  },
  high: (w, x, z, h) => w.h(x, z) >= h,
  steep: (w, x, z) => {
    let k = 0;
    for (let a = 0; a < 8; a++)
      k = Math.max(k, w.terrain.slopeAt(x + Math.cos(a * 0.785) * 5, z + Math.sin(a * 0.785) * 5));
    return k > 0.85;
  },
  trees: (w, x, z, look, n) => {
    const L = look ? TREE_LOOKS.indexOf(look) : -1;
    let c = 0;
    for (const e of w.s.things)
      if (
        e.kind === 'tree' &&
        !e.gone &&
        (L < 0 || Math.floor((e.type || 0) / 3) === L) &&
        dist2(e.x, e.z, x, z) < 13 &&
        ++c >= n
      )
        return true;
    return false;
  },
  open: (w, x, z) => !w.s.things.some((e) => e.kind === 'tree' && !e.gone && dist2(e.x, e.z, x, z) < 8),
  rocks: (w, x, z, n) => {
    let c = 0;
    for (const e of w.s.things) if (e.kind === 'rock' && !e.gone && e.mode === 'rest' && dist2(e.x, e.z, x, z) < 9) c++;
    return c >= n;
  },
  deco: (w, x, z, k, n) => {
    let c = 0;
    for (const o of w.s.own.deco) if (o.k === k && dist2(o.x, o.z, x, z) < 15) c++;
    return c >= n;
  },
  quiet: (w, x, z) => !w.s.own.deco.some((o) => (o.k === 'hut' || o.k === 'mittenhouse') && dist2(o.x, o.z, x, z) < 17),
  wild: (w, x, z, id) => w.s.own.live.some((e) => e.id === id && dist2(e.x, e.z, x, z) < 26),
  night: (w) => w.night,
  crowd: (w, x, z, n) => w.s.own.live.length >= n,
};
// How many of its wants are met here.
export const suits = (w, id, x, z) => WILD[id].wants.map(([k, ...a]) => TEST[k](w, x, z, ...a));
// A few places worth trying: near things that have been put down or planted, and anywhere at all.
function tries(w, n) {
  const s = w.s,
    out = [],
    rough = (p, r) => {
      const a = w.rand() * 6.283,
        q = w.rand() * r;
      out.push([p.x + Math.cos(a) * q, p.z + Math.sin(a) * q]);
    };
  for (let i = 0; i < n; i++) {
    const k = i % 4,
      pool = k === 0 ? s.own.deco : k === 1 ? s.things.filter((e) => e.kind === 'tree' || e.kind === 'rock') : null;
    if (pool?.length) rough(pool[Math.floor(w.rand() * pool.length)], 9);
    else {
      const a = w.rand() * 6.283,
        q = Math.sqrt(w.rand()) * 104;
      out.push([Math.cos(a) * q, Math.sin(a) * q]);
    }
  }
  return out.filter(([x, z]) => w.h(x, z) > 0.3 && Math.hypot(x, z) > SPIRE.r);
}
export function stepOwn(w, dt) {
  const s = w.s,
    O = s.own;
  if (s.isle !== 'own' || !O) return;
  // There are no storehouses here, so when your creature is peckish the sea brings it something.
  const c = s.creature;
  w.snackT = (w.snackT ?? 20) - dt;
  if (w.snackT <= 0) {
    w.snackT = 25;
    if (c && c.hunger > 0.5 && !s.things.some((t) => t.kind === 'food')) {
      const a = w.rand() * 6.283,
        p = w.ashore(c.x + Math.cos(a) * 12, c.z + Math.sin(a) * 12);
      w.addThing('food', p.x, p.z, { amount: 6 });
      w.fx('splash', p.x, p.z);
    }
  }
  w.wildT = (w.wildT ?? 2) - dt;
  if (w.wildT > 0) return;
  w.wildT = 0.5;
  w.best ||= {};
  const here = new Set(O.live.map((e) => e.id)),
    out = WILD_IDS.filter((id) => !here.has(id));
  w.wildN = (w.wildN || 0) + 1;
  // Everyone who isn't here yet has a look round, a few at a time, and remembers the best place they saw.
  for (let k = 0; k < 4 && out.length; k++) {
    const id = out[(w.wildN * 4 + k) % out.length],
      B = (w.best[id] ||= { n: 0, ok: [], t: 0 }),
      spots = tries(w, 26);
    if (B.x !== undefined) {
      spots.push([B.x, B.z]);
      for (let i = 0; i < 8; i++) spots.push([B.x + (w.rand() - 0.5) * 12, B.z + (w.rand() - 0.5) * 12]);
      B.ok = suits(w, id, B.x, B.z);
      B.n = B.ok.filter(Boolean).length;
    }
    for (const [x, z] of spots) {
      if (w.h(x, z) < 0.3 || Math.hypot(x, z) < SPIRE.r) continue;
      const ok = suits(w, id, x, z),
        n = ok.filter(Boolean).length;
      if (n > B.n || (n === B.n && B.x === undefined)) Object.assign(B, { n, ok, x, z });
    }
    if (B.n === WILD[id].wants.length && B.x !== undefined) {
      const taken = O.live.some((e) => dist2(e.x, e.z, B.x, B.z) < 3.2);
      if (taken) {
        B.x += (w.rand() - 0.5) * 7;
        B.z += (w.rand() - 0.5) * 7;
        continue;
      }
      moveIn(w, id, B.x, B.z);
      delete w.best[id];
      break;
    }
  }
  // Anyone whose place has been spoiled for a while packs up. They'll be back if it's put right.
  if (w.wildN % 8 === 0)
    for (const e of [...O.live]) {
      const need = WILD[e.id].wants.map(([k]) => k),
        ok =
          suits(w, e.id, e.x, e.z).every(
            (v, i) => v || need[i] === 'night' || need[i] === 'crowd' || need[i] === 'wild',
          ) && w.h(e.x, e.z) > 0.2;
      e.sad = ok ? 0 : (e.sad || 0) + 4;
      if (e.sad > 24) {
        O.live.splice(O.live.indexOf(e), 1);
        w.fx('poof', e.x, e.z);
        w.emit('wild', { id: e.id, st: 'left' });
      }
    }
}
export function moveIn(w, id, x, z) {
  const O = w.s.own,
    first = !O.met[id];
  O.live.push({ id, x: Math.round(x * 100) / 100, z: Math.round(z * 100) / 100 });
  w.fx('hearts', x, z, { y: Math.max(0, w.h(x, z)) + 1 });
  w.fx('ring', x, z, { y: Math.max(0, w.h(x, z)) + 0.6 });
  if (first) {
    O.met[id] = dayOf(w.s);
    if (w.s.creature && (id === 'overmorrow' || Object.keys(O.met).length % 6 === 1))
      remember(w, `wild_${id}`, id === 'overmorrow' ? 'The Overmorrow came' : `${WILD[id].name} moved in on ${O.name}`);
  }
  w.emit('wild', { id, st: first ? 'new' : 'back', gift: first ? WILD[id].gift : null, x, z });
}
// The pieces it would take that haven't been found yet. Empty when somebody could start on it now.
export const lacks = (w, id) =>
  WILD[id].wants.flatMap(([k, a]) =>
    k === 'deco' && !hasDeco(w.s, a)
      ? [a]
      : k === 'ground' && !hasGround(w.s, a)
        ? [a]
        : k === 'trees' &&
            a &&
            a !== 'home' &&
            !hasGround(
              w.s,
              GROUND_IDS.find((i) => GROUNDS[i].look === a && GROUNDS[i].trees),
            )
          ? [a]
          : k === 'wild' && !w.s.own.live.some((e) => e.id === a)
            ? [a]
            : k === 'crowd' && w.s.own.live.length < a
              ? ['friends']
              : [],
  );
// Asking Posset turns one want at a time into plain words.
// `asked` keeps which ones have been told, and whatever is already right is left for last.
export const told = (O, id) => (Array.isArray(O.asked[id]) ? O.asked[id] : []);
export function askAbout(w, id) {
  const O = w.s.own,
    had = told(O, id),
    ok = w.best?.[id]?.ok || [],
    left = WILD[id].wants.map((_, i) => i).filter((i) => !had.includes(i));
  if (!left.length) return null;
  const i = left.find((n) => !ok[n]) ?? left[0];
  O.asked[id] = [...had, i];
  return WILD[id].like[i];
}

// ---- setting up and looking after the save --------------------------------------------------------------------------------
// A name somebody has typed. Island names are put straight into the page, so nothing that could be HTML gets through.
export const cleanName = (v) =>
  (typeof v === 'string'
    ? v
        .replace(/'/g, '’')
        .replace(/[<>&"`\\]/g, '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 24)
    : '') || 'The Unmade Isle';
export const newOwn = () => ({ name: 'The Unmade Isle', h: null, g: null, deco: [], met: {}, live: [], asked: {} });
export function tidyOwn(s) {
  const num = Number.isFinite,
    obj = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
  s.knots = Object.fromEntries(
    Object.entries(obj(s.knots))
      .filter(([id]) => Object.hasOwn(KNOTS, id))
      .map(([id, v]) => [
        id,
        { n: clamp(Math.round(num(v?.n) ? v.n : 0), 0, 9999), ...(v?.gold === true ? { gold: true } : {}) },
      ]),
  );
  s.tangle = clamp(Math.round(num(s.tangle) ? s.tangle : 0), 0, 99999);
  if (!s.own) {
    s.own = null;
    return;
  }
  const o = s.own,
    list = (v) => (Array.isArray(v) ? v : []),
    spot = (p) => p && num(p.x) && num(p.z) && Math.hypot(p.x, p.z) < 125;
  s.own = {
    name: cleanName(o.name),
    h: unpack(o.h) ? o.h : null,
    g: unpack(o.g) ? o.g : null,
    deco: list(o.deco)
      .filter((p) => spot(p) && Object.hasOwn(DECO, p.k))
      .slice(0, MOST.deco)
      .map((p) => ({
        k: p.k,
        x: p.x,
        z: p.z,
        ry: num(p.ry) ? p.ry : 0,
        ...(p.k === 'hut' && Number.isInteger(p.hue) ? { hue: clamp(p.hue, 0, 59) } : {}),
        ...(p.k === 'likeness'
          ? {
              look: okLook(
                p.look && Object.hasOwn(SPECIES, p.look.species) ? p.look : { species: (s.creature || s.egg).species },
              ),
            }
          : {}),
      })),
    met: Object.fromEntries(
      Object.entries(obj(o.met))
        .filter(([id]) => Object.hasOwn(WILD, id))
        .map(([id, v]) => [id, num(v) ? v : 1]),
    ),
    live: list(o.live)
      .filter((p) => spot(p) && Object.hasOwn(WILD, p.id))
      .filter((p, i, a) => a.findIndex((q) => q.id === p.id) === i)
      .map((p) => ({ id: p.id, x: p.x, z: p.z })),
    asked: Object.fromEntries(
      Object.entries(obj(o.asked))
        .filter(([id, v]) => Object.hasOwn(WILD, id) && Array.isArray(v))
        .map(([id, v]) => [
          id,
          [...new Set(v)].filter((i) => Number.isInteger(i) && i >= 0 && i < WILD[id].wants.length),
        ]),
    ),
  };
}
