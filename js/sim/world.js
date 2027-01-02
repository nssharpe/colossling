// The rules of the island. No DOM and no three.js, so `npm test` can play whole games in node.
// World.s is plain data (that's what gets saved). Everything else is rebuilt on load.
import { clamp, makeRng, dist2, smoothstep, fbm } from '../util.js';
import { makeTerrain } from './terrain.js';
import { ISLES, VILLAGE } from './isles.js';
import { newCreature, stepCreature, creatureSees, feedCreature, dropHeld, playBall } from './creature.js';
import { stepPlay, placeDoor, doorHit, skip, skipped, ballThrown, MOMENTS, tidyPlay } from './play.js';
import { makeVillage, stepVillages, newFolk, villageOf, assignJob } from './village.js';
import { shiftAlign, SPECIES } from './brain.js';
import { tidyWhen } from './when.js';
import { newWishes, stepWishes } from './wishes.js';
import { noticeChanges } from './changes.js';
import { stepRings, tidyRings } from './rings.js';
import { MIRACLES, DEEDS, castMiracle, arrived, stepCharms } from './miracles.js';
import { stepLetters, packLetter, tidyPost, homecoming } from './letters.js';
import { fresh, sail, squeeze, unsqueeze, flock, progress } from './voyage.js';
import { makeTitan, stepTitan, titanGets, hitTitan, awake } from './titans.js';
import { stepPeril, stepMurk, perilHears } from './perils.js';
import { stepGrowth, hideShells, findShell, offerKnack, giveFinery, has } from './growth.js';
import { TRIALS, placeTrials, stepTrial, trialTake, trialFree } from './trials.js';
import { townOf } from './town.js';
import { stepTussle, tidyBouts } from './tussle.js';
import { makeRival, stepRival, rivalGets, rivalHears, tidyRivals } from './rivals.js';
import { stepEver, tidyEver } from './tally.js';
import { ownLand, layLand, packLand, newOwn, stepOwn, tidyOwn } from './unmade.js';
import { stepWhelks, whelkLands, letGo, usingWhelk, spendWhelk, tidyWhelks } from './whelks.js';
import { stepSmall, newTiny, tidyTiny, tidyTune } from './small.js';
import { newRavel, tidyRavel, roomFor } from './ravel.js';
import { stepLittle, tidyLittle, littlePicks, woodToNest, woodToCoat } from './little.js';
import { forKin, kinLand, wantedByKin } from './kin.js';

export const SAVE_VERSION = 8;
export const DAY = 360; // seconds
export const FAITH = 60; // belief needed for a village to be yours

export { MIRACLES, DEEDS };

// What counts as an answer when a village is asking for something.
const ANSWERS = {
  food: ['give_food', 'bounty', 'flock'],
  wood: ['give_wood', 'grove', 'flock'],
  rain: ['rain', 'frost', 'gust'],
};

export class World {
  constructor(state) {
    this.s = state;
    this.rand = makeRng(1);
    this.rand.setState(state.rng);
    this.isle = ISLES[state.isle];
    this.terrain = makeTerrain(this.isle, state.seed);
    if (state.isle === 'own') {
      state.own ||= newOwn();
      this.isle = { ...this.isle, name: state.own.name };
      this.terrain.land = ownLand(state.own, state.seed);
      layLand(this.terrain.grid, this.terrain.land);
    }
    this.listeners = {};
    this.hand = { x: 0, y: 6, z: 20, vx: 0, vy: 0, vz: 0, hold: null, charge: null };
    this.byId = new Map();
    this.dangers = [];
    unsqueeze(state, (x, z) => this.h(x, z));
    // Nobody is holding anything yet, whatever an old save says.
    for (const e of [...state.things, ...state.folk])
      if (e.mode === 'held') {
        e.mode = e.kind === 'folk' ? 'walk' : 'rest';
        e.y = Math.max(0, this.h(e.x, e.z));
      }
    this.reindex();
    if (state.villages.length) this.furnish();
  }

  static create({ seed = 7, species = 'brambuck', name = '' } = {}) {
    const rand = makeRng(seed),
      isle = ISLES.home;
    const s = {
      v: SAVE_VERSION,
      seed,
      rng: rand.getState(),
      t: 0,
      nextId: 1,
      god: { align: 0, wonder: 60, skills: { bounty: true, rain: true } },
      isle: 'home',
      atlas: {},
      ...fresh('home'),
      bag: [],
      medals: {},
      verses: [],
      knots: {},
      tangle: 0,
      ravel: newRavel(),
      own: null,
      ever: { v: [], b: [] },
      tiny: newTiny(),
      tune: [],
      egg: { species, name: name || SPECIES[species].name, warmth: 0, x: isle.spire.x + 9, z: isle.spire.z + 8 },
      creature: null,
      wishes: newWishes(),
      stats: { given: 0, saved: 0, thrown: 0, eaten: 0, burned: 0, casts: 0, born: 0, lost: 0, praise: 0, scold: 0 },
    };
    const w = new World(s);
    w.settle();
    return w;
  }

  static load(json) {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    if (!s || !upgrade(s)) return null;
    const w = new World(s);
    w.thaw();
    tidyWhen(s.creature);
    // Prizes added to a challenge since it was won.
    for (const [id, M] of Object.entries(s.medals || {}))
      if (M?.medal >= 1 && TRIALS[id]?.prize) giveFinery(w, TRIALS[id].prize, true);
    return w;
  }
  // People, houses, trees and rocks for an island nobody has visited yet.
  settle() {
    if (this.s.isle === 'own') return;
    for (const v of this.isle.villages) makeVillage(this, v.id, v.pop, v);
    this.scatter();
    this.furnish();
  }
  // Shells, standing stones and the giant. Older saves get theirs the first time they're opened.
  furnish() {
    const s = this.s;
    if (s.isle === 'own') return;
    if (!s.shells.length) hideShells(this);
    if (!s.spots.trials) placeTrials(this);
    if (!s.titan && this.isle.titan) s.titan = makeTitan(this);
    if (!s.spots.door) placeDoor(this);
    if (!s.rival) s.rival = makeRival(this);
    // Stones added to the game since this island was first visited.
    for (const g of this.isle.glyphs)
      if (!s.glyphs.some((o) => o.m === g.m)) s.glyphs.push({ ...g, found: !!s.god.skills[g.m] });
  }
  // Older saves have trees standing on the frozen lake. They move to its shore.
  thaw() {
    const L = this.isle.lake;
    if (!L) return;
    for (const e of this.s.things)
      if (e.kind === 'tree' && e.mode === 'rest' && dist2(e.x, e.z, L.x, L.z) < L.r + 1) {
        const a = Math.atan2(e.z - L.z, e.x - L.x),
          d = L.r + 2 + (e.id % 9);
        e.x = L.x + Math.cos(a) * d;
        e.z = L.z + Math.sin(a) * d;
        e.y = this.h(e.x, e.z);
      }
  }
  // Off to another island. Returns the new World; this one is finished with.
  sail(id) {
    packLetter(this);
    const left = this.s.atlas[id]?.left,
      [s, isNew] = sail(this.save(), id),
      w = new World(s);
    w.thaw();
    if (isNew) {
      w.settle();
      s.sun = (DAY - (s.t % DAY)) % DAY;
    } // nobody should meet a new island in the dark
    w.arrived = isNew;
    w.news = isNew ? [] : homecoming(w, s.t - (left ?? s.t));
    return w;
  }

  save() {
    const c = this.s.creature;
    // Half-finished errands aren't worth saving; it simply picks a new one.
    const held = new Set([this.hand.hold, c && c.hold].filter(Boolean));
    const copy = JSON.parse(JSON.stringify({ ...this.s, rng: this.rand.getState() }));
    if (this.terrain.land) Object.assign(copy.own, packLand(this));
    if (copy.creature) Object.assign(copy.creature, { plan: null, hold: null, order: null, anim: 'idle' });
    for (const e of [...copy.things, ...copy.folk]) {
      if (held.has(e.id) || e.mode === 'held') {
        e.mode = e.kind === 'folk' ? 'walk' : 'rest';
        e.y = Math.max(0, this.h(e.x, e.z));
        if (e.kind === 'folk' && this.h(e.x, e.z) < 0) e.swim = true;
        if (e.item && this.h(e.x, e.z) < 0.2) {
          const p = this.ashore(e.x, e.z); // or it would be lying on the sea bed when you come back
          e.x = p.x;
          e.z = p.z;
          e.y = Math.max(0, this.h(p.x, p.z));
        }
      }
    }
    // Challenges start over, and half a snowball isn't worth keeping.
    const loose = (t) => t.kind === 'fireball' || t.kind === 'cinder' || t.trial;
    copy.things = copy.things.filter((t) => !loose(t));
    copy.folk = copy.folk.filter((f) => !f.trial);
    copy.trial = null;
    copy.tussle = null;
    return squeeze(copy);
  }

  // ---- small helpers -------------------------------------------------------------------------
  on(type, fn) {
    (this.listeners[type] ||= []).push(fn);
  }
  emit(type, data) {
    MOMENTS[type]?.(this, data);
    for (const fn of this.listeners[type] || []) fn(data);
  }
  fx(kind, x, z, extra = {}) {
    this.emit('fx', { kind, x, z, y: extra.y ?? Math.max(0, this.h(x, z)), ...extra });
  }
  toast(text, tone = 'plain') {
    this.emit('toast', { text, tone });
  }
  h(x, z) {
    return this.terrain.heightAt(x, z);
  }
  newId() {
    return this.s.nextId++;
  }
  get dayTime() {
    return ((this.s.t + (this.s.sun || 0)) / DAY + 0.32) % 1;
  }
  get night() {
    const d = this.dayTime;
    return d > 0.8 || d < 0.2;
  }
  warded(x, z) {
    return this.s.charms.some((c) => c.m === 'ward' && dist2(c.x, c.z, x, z) < c.r);
  }
  warm(x, z) {
    return (
      this.warded(x, z) ||
      this.s.charms.some((c) => c.m === 'lantern' && dist2(c.x, c.z, x, z) < c.r) ||
      this.s.buildings.some((b) => b.kind === 'lamp' && b.progress >= 1 && dist2(b.x, b.z, x, z) < 20)
    );
  }
  town(v, kind) {
    const b = townOf(this, v, kind);
    return !!b && b.progress >= 1;
  }
  toGlim(t) {
    if (t.kind !== 'murk') return;
    t.kind = 'glim';
    t.mode = 'rest';
    t.age = 0;
    t.loot = 0;
    this.s.stats.glims = (this.s.stats.glims || 0) + 1;
    this.s.god.wonder = Math.min(this.s.god.max || 100, this.s.god.wonder + 3);
    this.fx('hearts', t.x, t.z, { y: t.y + 1 });
    this.emit('sfx', { name: 'giggle', x: t.x, z: t.z });
  }
  crack(t, who) {
    // Somebody very large and half asleep doesn't go to pieces. It minds, though.
    if (t.look === 'mumblefish') {
      this.fx('dust', t.x, t.z);
      if (!(t.cross > this.s.t)) this.toast('It opened one eye. That was all.');
      t.cross = this.s.t + 20;
      return;
    }
    this.fx('dust', t.x, t.z, { big: true });
    this.emit('sfx', { name: 'crack', x: t.x, z: t.z });
    this.remove(t);
    this.s.wishes.boulderBy = who;
  }
  reindex() {
    this.byId.clear();
    for (const list of [this.s.things, this.s.folk, this.s.buildings, this.s.fields])
      for (const e of list) this.byId.set(e.id, e);
  }
  get(id) {
    return this.byId.get(id);
  }
  add(list, e) {
    e.id = this.newId();
    list.push(e);
    this.byId.set(e.id, e);
    return e;
  }
  remove(e) {
    if (!e || e.gone) return;
    e.gone = true; // swept at the end of the step, so loops stay safe
    this.dirty = true;
    this.byId.delete(e.id);
    if (this.hand.hold === e.id) this.hand.hold = null;
    if (this.s.creature && this.s.creature.hold === e.id) this.s.creature.hold = null;
  }
  addThing(kind, x, z, extra = {}) {
    return this.add(this.s.things, {
      kind,
      x,
      z,
      y: Math.max(0, this.h(x, z)),
      vx: 0,
      vy: 0,
      vz: 0,
      mode: 'rest',
      size: 1,
      ry: this.rand() * 6.28,
      burn: 0,
      ...extra,
    });
  }
  storeOf(vid) {
    return this.s.buildings.find((b) => b.kind === 'store' && b.vid === vid);
  }
  nearBuildings(f) {
    // Looked up a few times a second per person, not every step.
    if (!f.near || f.nearT < this.s.t) {
      const list = this.s.buildings.filter((b) => dist2(b.x, b.z, f.x, f.z) < 6);
      Object.defineProperty(f, 'near', { value: list, writable: true, enumerable: false, configurable: true });
      Object.defineProperty(f, 'nearT', {
        value: this.s.t + 0.4,
        writable: true,
        enumerable: false,
        configurable: true,
      });
    }
    return f.near;
  }
  // Something close enough to run from: fire, or a creature up to no good.
  dangerNear(x, z) {
    for (const d of this.dangers) if (dist2(d.x, d.z, x, z) < d.r) return d;
    return null;
  }
  findDangers() {
    this.dangers = [];
    for (const t of this.s.things) if (t.kind === 'fireball') this.dangers.push({ x: t.x, z: t.z, r: 11 });
    const c = this.s.creature;
    const T = this.s.titan;
    if (this.dangerZone && this.dangerZone.t > this.s.t) this.dangers.push(this.dangerZone);
    if (awake(T) && T.st === 'walk') this.dangers.push({ x: T.x, z: T.z, r: 9 });
    if (
      c &&
      (c.anim === 'roar' ||
        c.anim === 'smash' ||
        (c.plan && c.plan.started && (c.plan.id === 'eat_folk' || c.plan.id === 'throw_folk')))
    )
      this.dangers.push({ x: c.x, z: c.z, r: 6 + c.size * 1.6 });
  }
  // The nearest dry beach to a spot.
  shore(x, z) {
    let best = { x, z },
      score = 1e9;
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4,
        r = Math.sqrt(i) * 2.2,
        px = x + Math.cos(a) * r,
        pz = z + Math.sin(a) * r;
      const s = Math.abs(this.h(px, pz) - 1.1) * 14 + r;
      if (s < score) {
        score = s;
        best = { x: px, z: pz };
      }
    }
    return best;
  }
  // The way out of the sea: the closest beach, or failing that, straight toward the Spire.
  ashore(x, z) {
    const p = this.shore(x, z);
    if (this.h(p.x, p.z) > 0.4) return p;
    for (let i = 1; i < 60; i++) {
      const k = i / 60,
        q = { x: x + (this.isle.spire.x - x) * k, z: z + (this.isle.spire.z - z) * k };
      if (this.h(q.x, q.z) > 0.8) return q;
    }
    return { x: this.isle.spire.x + 8, z: this.isle.spire.z + 8 };
  }
  nearest(list, x, z, ok = () => true, max = 1e9) {
    let best = null,
      bd = max;
    for (const e of list) {
      if (e.gone || !ok(e)) continue;
      const d = dist2(e.x, e.z, x, z);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  scatter() {
    const r = this.rand,
      { scatter } = this.isle;
    const free = (x, z, pad) => {
      for (const v of this.s.villages) if (dist2(x, z, v.x, v.z) < 19 + pad) return false;
      if (dist2(x, z, this.isle.spire.x, this.isle.spire.z) < 13) return false;
      if (this.isle.lake && dist2(x, z, this.isle.lake.x, this.isle.lake.z) < this.isle.lake.r + 1) return false; // nothing roots in ice
      return this.s.glyphs.every((g) => dist2(x, z, g.x, g.z) > 4);
    };
    let trees = 0;
    for (let i = 0; i < 6000 && trees < scatter.trees; i++) {
      const x = r.range(-105, 105),
        z = r.range(-105, 105),
        h = this.h(x, z);
      if (h < 1.1 || h > 17 || this.terrain.slopeAt(x, z) > 0.75 || !free(x, z, 0)) continue;
      if (fbm(x * 0.035, z * 0.035, this.s.seed + 200, 3) < 0.5) continue;
      this.addThing('tree', x, z, { size: r.range(0.55, 1.1), type: Math.floor(r() * 3), hp: 1 });
      trees++;
    }
    for (let i = 0, n = 0; i < 2000 && n < scatter.rocks; i++) {
      const x = r.range(-105, 105),
        z = r.range(-105, 105),
        h = this.h(x, z);
      if (h < 0.4 || !free(x, z, -4)) continue;
      this.addThing('rock', x, z, { size: r.range(0.5, 1.15) });
      n++;
    }
    for (let i = 0, n = 0; i < 2000 && n < scatter.woollops; i++) {
      const x = r.range(-80, 80),
        z = r.range(-70, 80),
        h = this.h(x, z);
      if (h < 1.5 || h > 12 || this.terrain.slopeAt(x, z) > 0.4) continue;
      this.addThing('woollop', x, z, { hop: r() * 6, size: r.range(0.85, 1.1) });
      n++;
    }
  }

  // ---- belief, reach and alignment -------------------------------------------------------------
  // Places where the hand has power: around the Spire, around villages that believe, and around
  // the creature, who carries your light with it.
  reach() {
    const out = [];
    if (this.s.isle === 'own') return [{ x: 0, z: 0, r: 150 }]; // all of it is yours
    const home = this.s.villages[0];
    out.push({ x: this.isle.spire.x, z: this.isle.spire.z, r: 40 + belief(home) * 0.12 });
    for (const v of this.s.villages) if (v.faithful) out.push({ x: v.x, z: v.z, r: 27 + belief(v) * 0.14 });
    const c = this.s.creature;
    if (c) out.push({ x: c.x, z: c.z, r: 15 + c.size * 2.5, moving: true });
    const T = this.s.trial;
    if (T && !T.gates) out.push({ x: T.x, z: T.z, r: 36 }); // a challenge is always within reach
    return out;
  }
  canTouch(x, z) {
    return this.reach().some((c) => dist2(x, z, c.x, c.z) <= c.r);
  }

  // Everything noteworthy that you or the creature do goes through here.
  deed(who, type, x, z, scale = 1) {
    const d = DEEDS[type];
    const byCreature = who === 'creature',
      log = (this.s.wishes.deeds ||= []);
    log.push({ who, type, x, z, t: this.s.t });
    if (log.length > 14) log.shift();
    perilHears(this, who, type);
    rivalHears(this, who, type, x, z);
    if (d.moral) {
      const holder = byCreature ? this.s.creature : this.s.god;
      // What you've told it about, either way, shapes a creature three times as much as its own whims.
      const habit = byCreature && !(holder.last && holder.mind.told?.[holder.last.id]) ? 0 : 1;
      holder.align = shiftAlign(holder.align, d.moral * Math.min(1.5, scale), byCreature ? 0.02 + 0.045 * habit : 0.05);
    }
    // A creature is more of a sight the bigger it is, and the further it leans either way.
    const c = this.s.creature,
      loud = byCreature && has(c, 'bigvoice') && (type === 'dance' || type === 'scare') ? 1.5 : 1,
      sight = byCreature ? 1.1 * loud * (1 + 0.8 * Math.abs(c.align) + 0.35 * (Math.min(c.size, 4) - 1)) : 1;
    for (const v of this.s.villages) {
      const near = smoothstep(48, 18, dist2(x, z, v.x, v.z));
      if (near <= 0) continue;
      const seen = v.seen[type] || 0;
      const asked = near > 0.5 && ANSWERS[v.want]?.includes(type);
      const gain =
        (d.awe * near * Math.min(1.5, scale) * sight * VILLAGE[v.id].wonder * (asked ? 1.4 : 1)) / (1 + 0.5 * seen);
      if (asked && this.s.t >= (v.thanked || 0)) {
        v.thanked = this.s.t + 60;
        this.emit('answered', { v, want: v.want });
      }
      if (d.awe >= 7) v.wowed = this.s.t;
      if (byCreature) v.gossip = { type, t: this.s.t };
      v.seen[type] = seen + 1;
      if (d.moral < 0) {
        v.fear += gain;
        v.love = Math.max(0, v.love - gain * 0.35);
      } else {
        v.love += gain;
        v.fear = Math.max(0, v.fear - gain * 0.2);
      }
      const over = v.love + v.fear - 100;
      if (over > 0) {
        if (d.moral < 0) v.love = Math.max(0, v.love - over);
        else v.fear = Math.max(0, v.fear - over);
      }
      v.love = Math.min(100, v.love);
      v.fear = Math.min(100, v.fear);
      if (v.rival > 0) v.rival = Math.max(0, v.rival - gain * 0.8); // whatever impresses them about you, somebody else has to live up to
      v.stir = { t: 3.5, x, z, scared: d.moral < 0 };
    }
    if (byCreature && (type === 'dance' || type === 'scare')) this.s.wishes.show = { type, x, z, t: this.s.t };
    if (!byCreature && d.sees) creatureSees(this, d.sees, x, z);
    this.emit('deed', { who, type, x, z, moral: d.moral });
  }

  // ---- the hand -------------------------------------------------------------------------------
  moveHand(x, y, z, dt) {
    const h = this.hand;
    if (dt > 0) {
      const k = 1 - Math.exp(-14 * dt);
      h.vx += ((x - h.x) / dt - h.vx) * k;
      h.vy += ((y - h.y) / dt - h.vy) * k;
      h.vz += ((z - h.z) / dt - h.vz) * k;
    }
    h.x = x;
    h.y = y;
    h.z = z;
    const e = h.hold && this.get(h.hold);
    if (e) {
      h.far = Math.max(h.far || 0, dist2(x, z, h.fromX ?? x, h.fromZ ?? z));
      e.x = x;
      e.y = y - 0.9;
      e.z = z;
    } else h.hold = null;
  }

  // What is under a ray? Small things get a slightly bigger target the farther away they are.
  pick(ox, oy, oz, dx, dy, dz) {
    const ground = this.terrain.raycast(ox, oy, oz, dx, dy, dz);
    const limit = ground ? ground.t + 2.5 : 500;
    let best = null,
      bt = 1e9;
    const test = (type, e, cx, cy, cz, r, bias = 0) => {
      const t = (cx - ox) * dx + (cy - oy) * dy + (cz - oz) * dz;
      if (t < 1 || t - r > limit) return;
      const px = ox + dx * t - cx,
        py = oy + dy * t - cy,
        pz = oz + dz * t - cz;
      const rr = r + t * 0.007;
      if (px * px + py * py + pz * pz < rr * rr && t - bias < bt) {
        bt = t - bias;
        best = { type, e, id: e.id };
      }
    };
    for (const f of this.s.folk) if (f.mode === 'walk') test('folk', f, f.x, f.y + 0.7, f.z, 0.75, 2);
    for (const t of this.s.things) {
      if (t.gone || (t.mode !== 'rest' && t.mode !== 'fly')) continue;
      if (t.kind === 'glim') continue;
      if (t.kind === 'tree') test('thing', t, t.x, t.y + 1.9 * t.size, t.z, 1.35 * t.size);
      else if (t.item)
        test('thing', t, t.x, t.y + 0.7 * t.size, t.z, 0.9 * t.size, t.fixture ? -2 : 3); // what stays put never hides what doesn’t
      else if (t.kind === 'boulder') test('thing', t, t.x, t.y + 1.4, t.z, 2.4);
      else test('thing', t, t.x, t.y + 0.5, t.z, t.kind === 'ball' ? 1.1 : 0.9, t.kind === 'ball' ? 5 : 1);
    }
    // While you're learning to feed the creature, the storehouse wins over anybody standing in front of it.
    const learning = this.s.wishes.lesson === 2 ? 6 : 0;
    for (const b of this.s.buildings)
      test(b.kind, b, b.x, b.y + 1.6, b.z, b.kind === 'store' ? 2.4 : 2, b.kind === 'store' ? learning : 0);
    for (const g of this.s.glyphs) test('glyph', g, g.x, this.h(g.x, g.z) + 1.6, g.z, 1.7);
    for (const g of this.s.shells) if (!g.found) test('shell', g, g.x, this.h(g.x, g.z) + 0.6, g.z, 1, 3);
    const T = this.s.titan;
    if (T)
      for (const [up, r] of [
        [2.4, 4],
        [6, 3.6],
      ])
        test('titan', T, T.x, T.y + up * T.size, T.z, r * T.size, -1);
    const c = this.s.creature;
    if (c) {
      const k = c.size * (c.big || 1);
      test('creature', c, c.x, c.y + 0.9 * k, c.z, 0.8 * k, 1);
      test('creature', c, c.x, c.y + 2.0 * k, c.z, 0.75 * k, 1);
    }
    // The little one, its nest and a grown one win over your creature, which is nearly always standing in the way. What's only
    // standing in a grown one's yard doesn't.
    for (const p of littlePicks(this)) {
      const was = best,
        at = bt;
      if (was?.type === 'creature' && p[0] !== 'left') {
        best = null;
        bt = 1e9;
      }
      test(...p);
      if (!best) {
        best = was;
        bt = at;
      }
    }
    const R = this.s.rival;
    if (R && R.st === 'here') {
      test('rival', R, R.x, this.h(R.x, R.z) + 5.4, R.z, 2.8, -2);
      if (!this.s.tussle)
        test('pet', R.c, R.c.x, this.h(R.c.x, R.c.z) + 1.5 * (c ? c.size : 1), R.c.z, 1.2 * (c ? c.size : 1), -1);
    }
    const Sp = this.isle.spire;
    test('spire', Sp, Sp.x, this.h(Sp.x, Sp.z) + 2.2, Sp.z, 2.3, -4);
    if (this.s.egg)
      test('egg', this.s.egg, this.s.egg.x, this.h(this.s.egg.x, this.s.egg.z) + 1.4, this.s.egg.z, 1.7, 1);
    for (const v of this.s.villages)
      if (v.statue) test('statue', v, v.statue.x, this.h(v.statue.x, v.statue.z) + 1.8, v.statue.z, 1.5, -2);
    // An open door can be clicked even when your creature is standing in front of it.
    const D = this.s.spots.door;
    if (D) {
      const was = best,
        at = bt;
      if (D.open && best?.type === 'creature') {
        best = null;
        bt = 1e9;
      }
      test('door', D, D.x, this.h(D.x, D.z) + 2.4, D.z, D.open && was?.type === 'creature' ? 1.9 : 2.6, -1);
      if (!best) {
        best = was;
        bt = at;
      }
      for (const p of D.spots) test('want', p, p.x, this.h(p.x, p.z) + 0.3, p.z, 1.4, -2);
    }
    // Standing stones come last. They win over scenery that has grown up among them, but never over anybody or anything
    // you might want to pick up.
    if (!this.s.trial)
      for (const g of this.s.spots.trials || []) {
        const was = best,
          at = bt,
          scenery =
            !was ||
            (was.type === 'thing' && ['tree', 'rock'].includes(was.e.kind) && dist2(was.e.x, was.e.z, g.x, g.z) < 6);
        if (scenery) {
          best = null;
          bt = 1e9;
        }
        test('trial', g, g.x, this.h(g.x, g.z) + 1.5, g.z, 2.6);
        if (best?.type !== 'trial' || (!scenery && dist2(was.e.x, was.e.z, g.x, g.z) < 6)) {
          best = was;
          bt = at;
        }
      }
    return { ground, hit: best };
  }

  grab(hit) {
    if (!hit || this.hand.hold) return false;
    const { type, e } = hit;
    if (type === 'shell') return findShell(this, e);
    if (type === 'titan' || type === 'trial' || type === 'door' || type === 'want' || type === 'statue') return false;
    if (type === 'nest' || type === 'little' || type === 'kin' || type === 'left') return false;
    if (e.kind !== 'ball' && e.kind !== 'whelk' && !this.canTouch(e.x, e.z)) {
      this.emit('outOfReach', e);
      return false;
    } // toys and whelks can be picked up anywhere
    let take = null;
    if (type === 'folk') {
      take = e;
      e.job = null;
    } else if (type === 'thing') {
      if (e.find) {
        this.foundItem(e);
        return false;
      }
      if (e.fixture) {
        this.toast('That stays where it is.');
        return false;
      }
      if (e.kind === 'boulder') {
        this.toast('Far too heavy for you to lift. A creature might manage it, or a big enough bang.');
        return false;
      }
      take = e;
    } else if (type === 'store') {
      const v = villageOf(this, e.vid);
      const amount = Math.min(12, Math.floor(v.food));
      if (amount < 1) {
        this.toast(`${v.name}'s storehouse has no food left.`, 'bad');
        return false;
      }
      v.food -= amount;
      take = this.addThing('food', e.x, e.z, { amount, fromStore: true });
    } else if (type === 'house') {
      return false;
    }
    if (!take) return false;
    take.mode = 'held';
    take.vx = take.vy = take.vz = 0;
    Object.assign(this.hand, { hold: take.id, far: 0, fromX: take.x, fromZ: take.z });
    this.emit('grab', take);
    return true;
  }

  // A small thing you were looking for. Bells stay and ring; everything else goes in your pocket.
  foundItem(e) {
    if (e.trial) {
      const T = this.s.trial;
      this.remove(e);
      if (T) (T.n++, this.emit('found', e));
      return;
    }
    if (e.rung) return;
    this.fx('ring', e.x, e.z, { y: e.y + 1.5 });
    this.emit('sfx', { name: e.fixture ? 'bell' : 'ding', x: e.x, z: e.z });
    if (e.fixture) e.rung = true;
    else this.remove(e);
    this.emit('found', e);
  }
  // Something from a challenge's endless heap.
  grabHeap(x, z) {
    const e = trialTake(this, x, z);
    if (!e) return false;
    e.mode = 'held';
    Object.assign(this.hand, { hold: e.id, far: 0, fromX: e.x, fromZ: e.z });
    this.emit('grab', e);
    return true;
  }

  // Let go. A quick flick throws it; anything slower sets it down, perhaps at the creature's feet.
  release(offer = true) {
    const h = this.hand,
      e = h.hold && this.get(h.hold);
    h.hold = null;
    if (!e) return;
    const speed = Math.hypot(h.vx, h.vz);
    const thrown = speed > (h.flick || 16),
      k = thrown ? Math.min(1, 42 / speed) * 0.8 : 0;
    e.mode = 'fly';
    e.by = 'god';
    e.vx = h.vx * k;
    e.vz = h.vz * k;
    e.vy = k ? Math.min(14, 4 + speed * 0.22) : 0;
    e.thrown = thrown;
    e.gift = !!offer && (thrown || (h.far || 0) > 2.5);
    if (e.kind === 'whelk') letGo(this, e, offer, h.far || 0);
    if (thrown) {
      if (e.kind === 'ball') {
        const f = Math.min(1, 17 / Math.hypot(e.vx, e.vz));
        e.vx *= f;
        e.vz *= f;
        e.vy = Math.min(e.vy, 11);
        // it's light: a game of catch, not a cannon
        if (!forKin(this, e)) {
          ballThrown(this, e);
          playBall(this, e, 'you threw it');
        }
      } else if (e.diver) this.emit('sfx', { name: 'cheer', x: e.x, z: e.z });
      else if (e.kind === 'folk') {
        this.s.stats.thrown++;
        this.deed('god', 'throw_folk', e.x, e.z);
        this.emit('sfx', { name: 'yelp', x: e.x, z: e.z });
      } else if (e.kind === 'rock' && !e.trial && !wantedByKin(this, e)) this.deed('god', 'throw_rock', e.x, e.z);
      this.emit('sfx', { name: 'whoosh' });
    } else {
      // Clicking on somebody isn't offering them up: they have to be carried over.
      if (e.kind === 'ball' && forKin(this, e)) return;
      if (offer && e.kind === 'ball' && !wantedByKin(this, e)) playBall(this, e, 'you brought it');
      else if (
        offer &&
        !e.trial &&
        !woodToCoat(this, e) &&
        !wantedByKin(this, e) &&
        (e.kind !== 'folk' || (!e.lost && h.far > 4))
      )
        feedCreature(this, e);
    }
  }

  // ---- miracles ---------------------------------------------------------------------------------
  costOf(m) {
    return trialFree(this, m) ? 0 : MIRACLES[m].cost;
  }
  charge(m) {
    const g = this.s.god;
    this.hand.whelk = null;
    if (!g.skills[m]) {
      this.toast(`You haven’t learned ${MIRACLES[m].name} yet. Look for a carved stone.`);
      return false;
    }
    if (g.wonder < this.costOf(m)) {
      this.toast('Not enough Wonder yet. It fills up by itself, and faster when more people believe in you.', 'bad');
      return false;
    }
    this.hand.charge = m;
    this.emit('sfx', { name: 'charge' });
    return true;
  }
  castCharged(x, z) {
    const m = this.hand.charge;
    if (!m) return false;
    const shell = usingWhelk(this); // off the shelf: free, and good anywhere
    if (!shell && m !== 'fireball' && m !== 'mighty' && !this.canTouch(x, z)) {
      this.emit('outOfReach', { x, z });
      return false;
    }
    if (shell) spendWhelk(this);
    else this.s.god.wonder -= this.costOf(m);
    this.hand.charge = null;
    this.s.stats.casts++;
    const h = this.hand,
      speed = Math.hypot(h.vx, h.vz);
    this.cast('god', m, x, z, speed > 6 ? { vx: h.vx, vz: h.vz } : null);
    return true;
  }
  cast(who, m, x, z, vel = null) {
    this.emit('cast', { who, m, x, z });
    if (who === 'god') creatureSees(this, null, x, z, m);
    castMiracle(this, who, m, x, z, vel);
  }

  // Hurts and scorches whatever is close. Returns how many people or houses were hit.
  blast(x, z, r, power, who) {
    let hits = 0;
    for (const f of this.s.folk) {
      const d = dist2(f.x, f.z, x, z);
      if (f.mode === 'hidden' || f.mode === 'held' || d > r || this.warded(f.x, f.z)) continue;
      hits++;
      f.mode = 'fly';
      const k = 9 / Math.max(0.6, d);
      f.vx = (f.x - x) * k;
      f.vz = (f.z - z) * k;
      f.vy = 9;
      this.hurt(f, power * (1 - (d / r) * 0.5));
    }
    for (const b of this.s.buildings) {
      if (dist2(b.x, b.z, x, z) < r + 1.2 && !this.warded(b.x, b.z)) {
        hits++;
        this.damage(b, power * 0.6, true);
      }
    }
    for (const t of this.s.things) {
      if (t.gone || dist2(t.x, t.z, x, z) > r + 0.8) continue;
      if (t.kind === 'tree') t.burn = Math.max(t.burn, 0.01);
      else if (t.kind === 'boulder') this.crack(t, who);
      else if (t.kind === 'murk') {
        this.fx('poof', t.x, t.z);
        this.remove(t);
      } else if (t.kind === 'woollop' && t.mode === 'rest') {
        t.mode = 'fly';
        t.vy = 9;
        t.vx = (t.x - x) * 3;
        t.vz = (t.z - z) * 3;
      }
    }
    this.s.wishes.lastFire = { x, z, t: this.s.t, who };
    return hits;
  }
  hurt(f, amount) {
    if (f.trial || this.warded(f.x, f.z)) return;
    f.hp -= amount;
    if (f.hp <= 0) {
      this.fx('ghost', f.x, f.z, { y: f.y });
      this.s.stats.lost++;
      this.remove(f);
    }
  }
  damage(b, amount, fire = false) {
    if (this.warded(b.x, b.z)) return this.fx('ward', b.x, b.z);
    if (b.kind === 'store') amount *= 0.35;
    const v = villageOf(this, b.vid);
    if (v && this.town(v, 'bell')) amount *= 0.5;
    b.hp -= amount;
    if (fire && b.burn <= 0 && b.kind === 'house') b.burn = 0.01;
    this.fx('dust', b.x, b.z);
    if (b.hp <= 0) {
      if (b.kind === 'store') {
        b.hp = 0.15;
        return;
      } // the storehouse sags but never disappears
      this.emit('sfx', { name: 'crash', x: b.x, z: b.z });
      this.fx('dust', b.x, b.z, { big: true });
      this.remove(b);
    }
  }

  findGlyph(g) {
    if (g.found) return false;
    if (!this.canTouch(g.x, g.z)) {
      this.emit('outOfReach', g);
      return false;
    }
    g.found = true;
    this.s.god.skills[g.m] = true;
    this.fx('mend', g.x, g.z);
    this.emit('learnedMiracle', { m: g.m });
    return true;
  }

  rubEgg(dt) {
    const e = this.s.egg;
    if (!e) return;
    e.warmth = Math.min(1, e.warmth + dt * 0.42);
    if (e.warmth >= 1) {
      this.s.creature = newCreature(e.species, e.name, e.x, e.z);
      this.s.creature.ry = Math.atan2(this.hand.x - e.x, this.hand.z - e.z);
      this.s.egg = null;
      this.fx('hatch', e.x, e.z);
      this.emit('hatched', this.s.creature);
    }
  }

  tally(vid, k, n) {
    const all = (this.s.wishes.tally ||= {});
    all[vid + k] = (all[vid + k] || 0) + n;
  }

  // ---- time ---------------------------------------------------------------------------------------
  step(dt) {
    const s = this.s;
    s.t += dt;
    this.stepWonder(dt);
    this.findDangers();
    this.stepThings(dt);
    this.stepClouds(dt);
    stepCharms(this, dt);
    stepPlay(this, dt);
    stepWhelks(this, dt);
    stepVillages(this, dt);
    if (!s.tussle) {
      stepTitan(this, dt);
      stepPeril(this, dt);
    }
    stepTrial(this, dt); // giants and storms wait for a tussle to finish
    if (s.creature) {
      stepCreature(this, dt);
      if (s.t % 0.5 < dt) {
        noticeChanges(this);
        stepGrowth(this);
      }
    }
    stepSmall(this, dt);
    stepTussle(this, dt);
    stepRival(this, dt);
    stepLittle(this, dt);
    stepWishes(this, dt);
    stepLetters(this, dt);
    stepOwn(this, dt);
    stepEver(this, dt);
    stepRings(this, dt);
    if (this.dirty) {
      this.dirty = false;
      for (const key of ['things', 'folk', 'buildings']) s[key] = s[key].filter((e) => !e.gone);
    }
  }

  stepWonder(dt) {
    const g = this.s.god;
    let rate = 0.55;
    let here = 0,
      shrines = 0;
    for (const v of this.s.villages)
      if (v.faithful) {
        rate += (belief(v) / 100) * 0.055 * v.pop;
        here++;
        if (this.town(v, 'shrine')) {
          rate += 0.6;
          shrines++;
        }
      }
    // Villages on other islands go on believing, more quietly.
    if (this.s.t > (this.flockT || 0)) {
      this.flockT = this.s.t + 5;
      this.flockN = flock(this.s);
    }
    const away = this.flockN - here;
    rate = (rate + away * 0.22) * (this.s.peril?.on && this.isle.hazard === 'silence' ? 0 : 1);
    g.max = 100 + 25 * Math.min(12, Math.max(0, this.flockN - 1)) + 25 * shrines + roomFor(this.s);
    g.wonder = Math.min(g.max, g.wonder + rate * dt);
  }

  stepClouds(dt) {
    for (const c of this.s.clouds) {
      c.t -= dt;
      let helped = false;
      for (const f of this.s.fields)
        if (dist2(f.x, f.z, c.x, c.z) < 11) {
          f.wet = Math.min(1, f.wet + dt * 0.2);
          f.growth = Math.min(1, f.growth + dt * 0.045);
          helped = true;
        }
      for (const t of this.s.things)
        if (t.kind === 'tree' && dist2(t.x, t.z, c.x, c.z) < 10) {
          if (t.burn > 0) {
            t.burn = 0;
            helped = true;
          }
          if (t.size < 1.15) t.size += dt * 0.01;
        } else if (t.kind === 'cinder' && t.mode === 'rest' && dist2(t.x, t.z, c.x, c.z) < 10) {
          this.fx('steam', t.x, t.z);
          this.remove(t);
          helped = true;
        }
      for (const b of this.s.buildings)
        if (b.burn > 0 && dist2(b.x, b.z, c.x, c.z) < 11) {
          b.burn = 0;
          helped = true;
        }
      c.any ||= helped;
      if (c.any && !c.helped && c.t < 10) {
        c.helped = true;
        this.deed(c.who, 'rain', c.x, c.z);
      }
    }
    if (this.s.clouds.some((c) => c.t <= 0)) this.s.clouds = this.s.clouds.filter((c) => c.t > 0);
  }

  stepThings(dt) {
    for (const t of this.s.things) {
      if (t.gone || (t.kind === 'ball' && t.mode !== 'float')) continue; // play.js moves the ball, except in a bubble
      if (t.mode === 'fly') this.flyThing(t, dt);
      else if (t.mode === 'float') this.floatThing(t, dt);
      else if (t.kind === 'murk' && t.mode === 'rest') stepMurk(this, t, dt);
      else if (t.kind === 'glim') {
        t.age += dt;
        t.hop = (t.hop || 0) + dt;
        t.y = this.h(t.x, t.z) + 1.5 + t.age * 0.35;
        t.x += Math.sin(t.hop * 1.3 + t.id) * dt;
        t.z += Math.cos(t.hop * 1.1 + t.id) * dt;
        if (t.age > 22) this.remove(t);
      } else if (t.kind === 'cinder' && t.mode === 'rest') {
        t.age = (t.age || 0) + dt;
        if (t.age > 45) this.remove(t);
      } else if (t.kind === 'woollop' && t.mode === 'rest') this.stepWoollop(t, dt);
      if (t.kind === 'tree') {
        if (t.grow && t.size < t.grow) {
          t.size = Math.min(t.grow, t.size + dt * 0.25);
          if (t.size >= t.grow) t.grow = 0;
        } else if (t.size < 0.9 && t.mode === 'rest') t.size += dt * 0.0012;
        if (t.burn > 0) this.burnTree(t, dt);
      }
      if (t.kind === 'poop') {
        t.age = (t.age || 0) + dt;
        if (t.age > 90) this.remove(t);
      }
    }
    for (const b of this.s.buildings) {
      if (b.burn > 0) {
        b.burn += dt;
        this.damage2(b, dt);
      }
    }
    for (const f of this.s.folk)
      if (f.mode === 'fly') this.flyThing(f, dt);
      else if (f.mode === 'float') this.floatThing(f, dt);
  }
  damage2(b, dt) {
    b.hp -= dt * 0.045;
    if (b.burn > 14) b.burn = 0;
    if (b.hp <= 0) {
      this.s.stats.burned++;
      b.hp = 0;
      this.damage(b, 1);
    }
  }
  burnTree(t, dt) {
    t.burn += dt;
    if (this.rand() < dt * 0.09) {
      const n = this.nearest(this.s.things, t.x, t.z, (o) => o.kind === 'tree' && o.burn <= 0 && o !== t, 3.4);
      if (n) n.burn = 0.01;
    }
    if (this.rand() < dt * 0.05) {
      const b = this.nearest(this.s.buildings, t.x, t.z, (o) => o.kind === 'house' && o.burn <= 0, 4);
      if (b) b.burn = 0.01;
    }
    if (t.burn > 11 && t.mode === 'rest') {
      this.fx('dust', t.x, t.z);
      this.remove(t);
    }
  }
  stepWoollop(t, dt) {
    t.hop += dt;
    t.think = (t.think || 0) - dt;
    if (t.think <= 0) {
      t.think = 2 + this.rand() * 6;
      t.ry = this.rand() * 6.28;
      t.go = this.rand() < 0.5;
    }
    const c = this.s.creature;
    if (c && c.plan && c.plan.id === 'eat_woollop' && dist2(c.x, c.z, t.x, t.z) < 9) {
      t.go = true;
      t.ry = Math.atan2(t.x - c.x, t.z - c.z);
    }
    if (!t.trial)
      for (const g of this.s.spots.trials || [])
        if (dist2(t.x, t.z, g.x, g.z) < 6) t.ry = Math.atan2(t.x - g.x, t.z - g.z); // no grazing among the standing stones
    if (t.pen && dist2(t.x, t.z, t.pen.x, t.pen.z) > (t.pen.r || 7)) t.ry = Math.atan2(t.pen.x - t.x, t.pen.z - t.z); // brought home, and happy to stay
    if (t.go) {
      const nx = t.x + Math.sin(t.ry) * dt * 1.3,
        nz = t.z + Math.cos(t.ry) * dt * 1.3;
      if (this.h(nx, nz) > 0.8 && this.terrain.slopeAt(nx, nz) < 0.8) {
        t.x = nx;
        t.z = nz;
      } else t.ry += 2;
    }
    t.y = this.h(t.x, t.z);
  }

  // Up it goes in a bubble, a slow drift, and a soft landing.
  floatThing(e, dt) {
    e.ft -= dt;
    e.y += (e.fy - e.y) * Math.min(1, dt * 1.1) + Math.sin(e.ft * 2.2) * dt * 0.5;
    e.x = clamp(e.x + e.vx * dt, -110, 110);
    e.z = clamp(e.z + e.vz * dt, -110, 110);
    if (e.ft > 0) return;
    this.fx('pop', e.x, e.z, { y: e.y });
    if (e.kind === 'boulder') {
      this.s.wishes.boulderBy = 'god';
      this.remove(e);
      return;
    }
    e.mode = 'fly';
    e.vx = e.vz = 0;
    e.vy = -1;
    e.y = Math.min(e.y, Math.max(0, this.h(e.x, e.z)) + 1.6);
    e.by = null;
  }
  flyThing(e, dt) {
    e.vy -= 22 * dt;
    const far = e.kind === 'rock' && e.thrown ? 230 : 128; // a stone can skip right out to sea
    e.x = clamp(e.x + e.vx * dt, -far, far);
    e.y += e.vy * dt;
    e.z = clamp(e.z + e.vz * dt, -far, far);
    const g = this.h(e.x, e.z),
      floor = Math.max(0, g);
    const speed = Math.hypot(e.vx, e.vy, e.vz);
    if (e.kind === 'fireball') {
      const T = this.s.titan;
      if (
        e.y <= floor + 0.4 ||
        this.hitsHouse(e) ||
        (T && !T.done && dist2(e.x, e.z, T.x, T.z) < 4.5 * T.size && e.y < T.y + 9 * T.size)
      )
        this.explode(e);
      return;
    }
    if (e.kind === 'cinder' && e.y <= floor + 0.3) return this.cinderLands(e, g);
    if (
      speed > 9 &&
      e.by &&
      (e.kind === 'rock' || e.kind === 'tree') &&
      awake(this.s.titan) &&
      dist2(e.x, e.z, this.s.titan.x, this.s.titan.z) < 4.5 &&
      e.y < this.s.titan.y + 9
    ) {
      titanGets(this, e, speed);
      e.vx *= -0.3;
      e.vz *= -0.3;
      e.by = null;
    }
    if (speed > 11 && (e.kind === 'rock' || e.kind === 'tree') && !e.trial && e.by && (e.by !== 'god' || e.thrown)) {
      const b = this.hitsHouse(e);
      if (b) {
        this.damage(b, e.kind === 'rock' ? 0.55 : 0.3);
        this.deed(e.by, 'smash_house', b.x, b.z, 0.7);
        e.vx *= -0.3;
        e.vz *= -0.3;
        e.by = null;
        this.emit('sfx', { name: 'crash', x: e.x, z: e.z });
      }
      const f = this.nearest(this.s.folk, e.x, e.z, (o) => o.mode === 'walk' && Math.abs(o.y - e.y) < 2, 1.3);
      if (f) {
        f.mode = 'fly';
        f.vx = e.vx * 0.5;
        f.vz = e.vz * 0.5;
        f.vy = 6;
        this.hurt(f, 0.4);
        if (e.by) this.deed(e.by, 'throw_folk', f.x, f.z);
      }
    }
    if (e.y > floor) return;
    e.y = floor;
    if (e.by === 'god' && rivalGets(this, e)) return;
    if (e.kind === 'whelk' && whelkLands(this, e, g < -0.4)) return;
    if (g < -0.4 && skip(this, e)) return;
    if (e.kind === 'rock') doorHit(this, e);
    if (g < -0.4) {
      this.fx('splash', e.x, e.z, { y: 0 });
      this.emit('sfx', { name: 'splash', x: e.x, z: e.z });
      return this.land(e, true, speed);
    }
    if (speed > 7) {
      // hit: how hard it came down, for the dust and the camera
      const heft = { rock: 1, boulder: 1.4, tree: 0.8 }[e.kind] || 0.4;
      this.fx('dust', e.x, e.z, { hit: speed * heft * (0.7 + 0.3 * (e.size || 1)) });
      if (e.kind !== 'food') this.emit('sfx', { name: 'thud', x: e.x, z: e.z });
      if (e.kind === 'folk' && speed > 17) this.hurt(e, (speed - 14) * 0.022);
      e.vy = Math.abs(e.vy) * 0.32;
      e.vx *= 0.55;
      e.vz *= 0.55;
      if (speed > 9) return;
    }
    if (e.skips) skipped(this, e); // it skipped all the way ashore
    this.land(e, false, speed);
  }
  cinderLands(e, g) {
    if (g < -0.2 || this.warded(e.x, e.z)) {
      this.fx('steam', e.x, e.z);
      this.remove(e);
      return;
    }
    e.mode = 'rest';
    e.y = g;
    e.vx = e.vy = e.vz = 0;
    this.fx('dust', e.x, e.z, { hit: 26 });
    this.emit('sfx', { name: 'thud', x: e.x, z: e.z });
    const b = this.nearest(this.s.buildings, e.x, e.z, undefined, 3),
      t = this.nearest(this.s.things, e.x, e.z, (o) => o.kind === 'tree' && o.mode === 'rest', 2.5);
    if ((b || t) && this.s.peril) this.s.peril.harm = (this.s.peril.harm || 0) + 1;
    if (b) this.damage(b, 0.22, true);
    if (t) t.burn = Math.max(t.burn, 0.01);
    for (const f of this.s.folk) if (f.mode === 'walk' && dist2(f.x, f.z, e.x, e.z) < 2) this.hurt(f, 0.2);
  }
  hitsHouse(e) {
    return this.nearest(this.s.buildings, e.x, e.z, (b) => e.y < b.y + 3.6, 2.1);
  }
  explode(e) {
    this.fx('explode', e.x, e.z, { y: e.y });
    if (this.h(e.x, e.z) < -0.2) this.fx('splash', e.x, e.z);
    this.emit('sfx', { name: 'boom', x: e.x, z: e.z });
    const hits = this.blast(e.x, e.z, 4, e.star ? 0.5 : 0.6, e.by);
    arrived(this, e.by || 'god', e.star ? 'skyfall' : 'fireball', e.x, e.z);
    if (hits) this.deed(e.by || 'god', e.star ? 'skyfall' : 'burn', e.x, e.z, e.star ? 0.35 : 1);
    else this.deed(e.by || 'god', 'light_show', e.x, e.z, e.star ? 0.35 : 0.6);
    this.remove(e);
  }
  land(e, sea, speed) {
    e.vx = e.vy = e.vz = 0;
    if (kinLand(this, e, sea)) return;
    if (e.kind === 'folk') {
      e.mode = 'walk';
      e.st = null;
      e.dizzy = speed > 9 ? 2.5 : 0;
      if (sea) e.swim = true;
      if (e.by === 'god' && !e.thrown && !sea && !e.lost) {
        const job = assignJob(this, e);
        if (job) this.emit('job', { e, job });
      }
      if (e.lost && !sea) this.emit('dropped', e);
      this.emit('folkLanded', e);
      return;
    }
    if (sea && e.item) this.s.wishes.sunk = { look: e.look, t: this.s.t };
    if (sea && e.kind !== 'woollop') {
      this.remove(e);
      return;
    }
    if (e.kind === 'murk') {
      this.fx('poof', e.x, e.z);
      this.remove(e);
      return;
    }
    if (sea) {
      const v = this.s.villages[0] || this.isle.spire;
      e.x = v.x + 10;
      e.z = v.z + 8;
      e.y = this.h(e.x, e.z);
    }
    e.mode = 'rest';
    if (e.kind === 'snowball') {
      this.fx('poof', e.x, e.z);
      this.remove(e);
      return;
    }
    if (!sea && !e.thrown && speed <= 7 && e.gift !== undefined) {
      // put down by hand
      const big = e.kind === 'tree' ? 1.5 : e.kind === 'rock' ? 1.2 * (e.size || 1) : 0.7;
      this.fx('dust', e.x, e.z, { hit: 2 * big });
      this.emit('sfx', { name: 'set', x: e.x, z: e.z, rate: 1.1 / (0.6 + 0.4 * big) });
    }
    if (e.trial || e.item) return;
    if (titanGets(this, e, speed)) return;
    if (woodToNest(this, e)) return;
    const store = this.nearest(this.s.buildings, e.x, e.z, (b) => b.kind === 'store', 8.5);
    if (store && (e.kind === 'food' || e.kind === 'tree' || e.kind === 'wood')) {
      const v = villageOf(this, store.vid);
      const n = e.kind === 'food' ? e.amount : e.kind === 'wood' ? e.amount : Math.max(2, Math.round(11 * e.size));
      if (e.kind === 'food') v.food += n;
      else v.wood += n;
      if (!e.fromStore) this.tally(v.id, e.kind === 'food' ? 'food' : 'wood', n);
      if ((e.by === 'god' || e.by === 'creature') && !e.fromStore) {
        if (e.by === 'god') this.s.stats.given++;
        this.deed(e.by, e.kind === 'food' ? 'give_food' : 'give_wood', v.x, v.z);
      }
      this.fx(e.kind === 'food' ? 'gotFood' : 'gotWood', store.x, store.z, { n });
      this.emit('sfx', { name: 'store', x: store.x, z: store.z });
      this.remove(e);
    }
  }
}

// Brings a save from an older version up to date, in place.
function upgrade(s) {
  if (s.v === 1)
    Object.assign(s, {
      v: 2,
      isle: 'home',
      atlas: {},
      charms: [],
      shells: [],
      spots: {},
      titan: null,
      peril: null,
      bag: [],
      medals: {},
      verses: [],
    });
  if (s.v === 2) s.v = 3; // rivals, tussles and whelks: the tidying below fills in what's missing
  if (s.v === 3) s.v = 4; // Knots and the Unmade Isle: tidyOwn fills those in
  if (s.v === 4) s.v = 5; // going small, and the thumb piano: tidyTiny and tidyTune
  if (s.v === 5) {
    s.v = 6;
    for (const k of Object.values(s.knots && typeof s.knots === 'object' ? s.knots : {}))
      if (k && typeof k === 'object') k.n = 0;
  } // the doors were tied again, harder: undone stays undone, but the old counts of moves are for other Knots
  if (s.v === 6) s.v = 7; // lessons for only some of the time, letters and the little one: all of it begins empty
  if (s.v === 7) s.v = 8; // rings, and what the grown ones do: tidyRings and tidyLittle. Rings already owed are handed over a few at a time
  if (
    s.v !== SAVE_VERSION ||
    !Object.hasOwn(ISLES, s.isle) ||
    !Object.keys(s.atlas).every((id) => Object.hasOwn(ISLES, id))
  )
    return false;
  const who = s.creature || s.egg;
  if (!who || !Object.hasOwn(SPECIES, who.species)) return false;
  tidyPlay(s);
  tidyRavel(s);
  tidyWhelks(s);
  tidyBouts(s);
  tidyRivals(s);
  tidyOwn(s);
  tidyEver(s);
  tidyPost(s);
  tidyTiny(s);
  tidyTune(s);
  tidyLittle(s);
  tidyRings(s);
  if (s.isle === 'own' && !s.own) s.own = newOwn();
  // Names of places come from the game, never from the file.
  for (const [id, part] of [[s.isle, s], ...Object.entries(s.atlas)])
    for (const v of part.villages) {
      const own = ISLES[id].villages.find((o) => o.id === v.id);
      if (!own) return false;
      v.name = own.name;
    }
  return true;
}

export const belief = (v) => Math.min(100, v.love + v.fear);
// How much belief a village needs: the usual, or more than it has in somebody else.
export const needed = (v) => Math.max(FAITH, Math.floor(v.rival || 0) + 1);
export { newFolk, dropHeld, progress, hitTitan, offerKnack };
