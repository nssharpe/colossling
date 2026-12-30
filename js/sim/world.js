// The rules of the island. No DOM and no three.js, so `npm test` can play whole games in node.
// World.s is plain data (that's what gets saved). Everything else is rebuilt on load.
import { clamp, makeRng, dist2, smoothstep, fbm } from '../util.js';
import { makeTerrain } from './terrain.js';
import { ISLES, VILLAGE } from './isles.js';
import { newCreature, stepCreature, creatureSees, feedCreature, dropHeld } from './creature.js';
import { makeVillage, stepVillages, newFolk, villageOf, assignJob } from './village.js';
import { shiftAlign, opinion, SPECIES } from './brain.js';
import { newWishes, stepWishes } from './wishes.js';
import { noticeChanges } from './changes.js';

export const SAVE_VERSION = 2;
export const DAY = 360; // seconds
export const FAITH = 60; // belief needed for a village to be yours

export const MIRACLES = {
  bounty:    { name: 'Bounty', cost: 25, shape: 'circle', text: 'Food rains from the sky' },
  rain:      { name: 'Rain', cost: 30, shape: 'wave', text: 'Grows crops and puts out fires' },
  mend:      { name: 'Mend', cost: 20, shape: 'heart', text: 'Heals people, houses and your creature' },
  grove:     { name: 'Grove', cost: 25, shape: 'triangle', text: 'A stand of trees springs up' },
  fireball:  { name: 'Fireball', cost: 20, shape: 'spiral', text: 'A ball of fire to throw' },
  lightning: { name: 'Lightning', cost: 35, shape: 'zigzag', text: 'A bolt from above' },
};

// moral: how good or bad. awe: how impressive.
export const DEEDS = {
  give_food:    { moral: 0.35, awe: 5, sees: 'give_food' },
  give_wood:    { moral: 0.3, awe: 5, sees: 'give_wood' },
  bounty:       { moral: 0.3, awe: 9, sees: 'cast_bounty' },
  rain:         { moral: 0.35, awe: 9, sees: 'cast_rain' },
  mend:         { moral: 0.5, awe: 9, sees: 'cast_mend' },
  grove:        { moral: 0.25, awe: 7, sees: 'cast_grove' },
  rescue:       { moral: 0.6, awe: 12, sees: 'pat_folk' },
  wish:         { moral: 0.5, awe: 22 },
  dance:        { moral: 0.3, awe: 8 },
  pat_folk:     { moral: 0.35, awe: 5 },
  throw_rock:   { moral: 0, awe: 4, sees: 'throw_rock' },
  light_show:   { moral: 0, awe: 7 },
  eat_woollop:  { moral: -0.2, awe: 3 },
  raid_store:   { moral: -0.35, awe: 5 },
  scare:        { moral: -0.4, awe: 8 },
  throw_folk:   { moral: -0.55, awe: 9, sees: 'throw_folk' },
  smash_house:  { moral: -0.9, awe: 14, sees: 'smash_house' },
  burn:         { moral: -0.7, awe: 15, sees: 'cast_fire' },
  zap:          { moral: -0.7, awe: 16, sees: 'cast_bolt' },
  eat_folk:     { moral: -1, awe: 15 },
  poop_field:   { moral: 0.15, awe: 2 },
  poop_village: { moral: -0.15, awe: 2 },
};

// What counts as an answer when a village is asking for something.
const ANSWERS = { food: ['give_food', 'bounty'], wood: ['give_wood', 'grove'], rain: ['rain'] };

export class World {
  constructor(state) {
    this.s = state;
    this.rand = makeRng(1);
    this.rand.setState(state.rng);
    this.isle = ISLES[state.isle];
    this.terrain = makeTerrain(this.isle, state.seed);
    this.listeners = {};
    this.hand = { x: 0, y: 6, z: 20, vx: 0, vy: 0, vz: 0, hold: null, charge: null };
    this.byId = new Map();
    this.dangers = [];
    this.reindex();
  }

  static create({ seed = 7, species = 'brambuck', name = '' } = {}) {
    const rand = makeRng(seed), isle = ISLES.home;
    const s = {
      v: SAVE_VERSION, seed, rng: rand.getState(), t: 0, nextId: 1,
      god: { align: 0, wonder: 60, skills: { bounty: true, rain: true } },
      villages: [], folk: [], things: [], buildings: [], fields: [], clouds: [],
      isle: 'home', atlas: {}, glyphs: isle.glyphs.map((g) => ({ ...g, found: false })),
      egg: { species, name: name || SPECIES[species].name, warmth: 0, x: isle.spire.x + 9, z: isle.spire.z + 8 },
      creature: null, wishes: newWishes(), won: null,
      stats: { given: 0, saved: 0, thrown: 0, eaten: 0, burned: 0, casts: 0, born: 0, lost: 0, praise: 0, scold: 0 },
    };
    const w = new World(s);
    w.settle();
    return w;
  }

  static load(json) {
    const s = typeof json === 'string' ? JSON.parse(json) : json;
    return s && upgrade(s) ? new World(s) : null;
  }
  // People, houses, trees and rocks for an island nobody has visited yet.
  settle() { for (const v of this.isle.villages) makeVillage(this, v.id, v.pop, v); this.scatter(); }

  save() {
    const c = this.s.creature;
    // Half-finished errands aren't worth saving; it simply picks a new one.
    const held = new Set([this.hand.hold, c && c.hold].filter(Boolean));
    const copy = JSON.parse(JSON.stringify({ ...this.s, rng: this.rand.getState() }));
    if (copy.creature) Object.assign(copy.creature, { plan: null, hold: null, order: null, anim: 'idle' });
    for (const e of [...copy.things, ...copy.folk]) {
      if (held.has(e.id)) { e.mode = e.kind === 'folk' ? 'walk' : 'rest'; e.y = Math.max(0, this.h(e.x, e.z)); }
    }
    copy.things = copy.things.filter((t) => t.kind !== 'fireball');
    return copy;
  }

  // ---- small helpers -------------------------------------------------------------------------
  on(type, fn) { (this.listeners[type] ||= []).push(fn); }
  emit(type, data) { for (const fn of this.listeners[type] || []) fn(data); }
  fx(kind, x, z, extra = {}) { this.emit('fx', { kind, x, z, y: extra.y ?? Math.max(0, this.h(x, z)), ...extra }); }
  toast(text, tone = 'plain') { this.emit('toast', { text, tone }); }
  h(x, z) { return this.terrain.heightAt(x, z); }
  newId() { return this.s.nextId++; }
  get dayTime() { return (this.s.t / DAY + 0.32) % 1; }
  get night() { const d = this.dayTime; return d > 0.8 || d < 0.2; }
  reindex() {
    this.byId.clear();
    for (const list of [this.s.things, this.s.folk, this.s.buildings, this.s.fields]) for (const e of list) this.byId.set(e.id, e);
  }
  get(id) { return this.byId.get(id); }
  add(list, e) { e.id = this.newId(); list.push(e); this.byId.set(e.id, e); return e; }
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
      kind, x, z, y: Math.max(0, this.h(x, z)), vx: 0, vy: 0, vz: 0, mode: 'rest', size: 1, ry: this.rand() * 6.28, burn: 0, ...extra,
    });
  }
  storeOf(vid) { return this.s.buildings.find((b) => b.kind === 'store' && b.vid === vid); }
  nearBuildings(f) {
    // Looked up a few times a second per person, not every step.
    if (!f.near || f.nearT < this.s.t) {
      const list = this.s.buildings.filter((b) => dist2(b.x, b.z, f.x, f.z) < 6);
      Object.defineProperty(f, 'near', { value: list, writable: true, enumerable: false, configurable: true });
      Object.defineProperty(f, 'nearT', { value: this.s.t + 0.4, writable: true, enumerable: false, configurable: true });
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
    if (c && (c.anim === 'roar' || c.anim === 'smash' || (c.plan && c.plan.started && (c.plan.id === 'eat_folk' || c.plan.id === 'throw_folk')))) this.dangers.push({ x: c.x, z: c.z, r: 6 + c.size * 1.6 });
  }
  // The nearest dry beach to a spot.
  shore(x, z) {
    let best = { x, z }, score = 1e9;
    for (let i = 0; i < 400; i++) {
      const a = i * 2.4, r = Math.sqrt(i) * 2.2, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      const s = Math.abs(this.h(px, pz) - 1.1) * 14 + r;
      if (s < score) { score = s; best = { x: px, z: pz }; }
    }
    return best;
  }
  // The way out of the sea: the closest beach, or failing that, straight toward the Spire.
  ashore(x, z) {
    const p = this.shore(x, z);
    if (this.h(p.x, p.z) > 0.4) return p;
    for (let i = 1; i < 60; i++) { const k = i / 60, q = { x: x + (this.isle.spire.x - x) * k, z: z + (this.isle.spire.z - z) * k }; if (this.h(q.x, q.z) > 0.8) return q; }
    return { x: this.isle.spire.x + 8, z: this.isle.spire.z + 8 };
  }
  nearest(list, x, z, ok = () => true, max = 1e9) {
    let best = null, bd = max;
    for (const e of list) {
      if (e.gone || !ok(e)) continue;
      const d = dist2(e.x, e.z, x, z);
      if (d < bd) { bd = d; best = e; }
    }
    return best;
  }

  scatter() {
    const r = this.rand, { scatter } = this.isle;
    const free = (x, z, pad) => {
      for (const v of this.s.villages) if (dist2(x, z, v.x, v.z) < 19 + pad) return false;
      if (dist2(x, z, this.isle.spire.x, this.isle.spire.z) < 13) return false;
      return this.s.glyphs.every((g) => dist2(x, z, g.x, g.z) > 4);
    };
    let trees = 0;
    for (let i = 0; i < 6000 && trees < scatter.trees; i++) {
      const x = r.range(-105, 105), z = r.range(-105, 105), h = this.h(x, z);
      if (h < 1.1 || h > 17 || this.terrain.slopeAt(x, z) > 0.75 || !free(x, z, 0)) continue;
      if (fbm(x * 0.035, z * 0.035, this.s.seed + 200, 3) < 0.5) continue;
      this.addThing('tree', x, z, { size: r.range(0.55, 1.1), type: Math.floor(r() * 3), hp: 1 });
      trees++;
    }
    for (let i = 0, n = 0; i < 2000 && n < scatter.rocks; i++) {
      const x = r.range(-105, 105), z = r.range(-105, 105), h = this.h(x, z);
      if (h < 0.4 || !free(x, z, -4)) continue;
      this.addThing('rock', x, z, { size: r.range(0.5, 1.15) }); n++;
    }
    for (let i = 0, n = 0; i < 2000 && n < scatter.woollops; i++) {
      const x = r.range(-80, 80), z = r.range(-70, 80), h = this.h(x, z);
      if (h < 1.5 || h > 12 || this.terrain.slopeAt(x, z) > 0.4) continue;
      this.addThing('woollop', x, z, { hop: r() * 6, size: r.range(0.85, 1.1) }); n++;
    }
  }

  // ---- belief, reach and alignment -------------------------------------------------------------
  // Places where the hand has power: around the Spire, around villages that believe, and around
  // the creature, who carries your light with it.
  reach() {
    const out = [];
    const home = this.s.villages[0];
    out.push({ x: this.isle.spire.x, z: this.isle.spire.z, r: 40 + belief(home) * 0.12 });
    for (const v of this.s.villages) if (v.faithful) out.push({ x: v.x, z: v.z, r: 27 + belief(v) * 0.14 });
    const c = this.s.creature;
    if (c) out.push({ x: c.x, z: c.z, r: 15 + c.size * 2.5, moving: true });
    return out;
  }
  canTouch(x, z) { return this.reach().some((c) => dist2(x, z, c.x, c.z) <= c.r); }

  // Everything noteworthy that you or the creature do goes through here.
  deed(who, type, x, z, scale = 1) {
    const d = DEEDS[type];
    const byCreature = who === 'creature';
    if (d.moral) {
      const holder = byCreature ? this.s.creature : this.s.god;
      // Habits it has been taught shape a creature more than passing whims do.
      const habit = byCreature && holder.last ? clamp(Math.abs(opinion(holder.mind, holder.last.id)) / 0.3) : 1;
      holder.align = shiftAlign(holder.align, d.moral * Math.min(1.5, scale), byCreature ? 0.03 + 0.035 * habit : 0.05);
    }
    // A creature is more of a sight the bigger it is, and the further it leans either way.
    const c = this.s.creature, sight = byCreature ? 1.1 * (1 + 0.8 * Math.abs(c.align) + 0.35 * (c.size - 1)) : 1;
    for (const v of this.s.villages) {
      const near = smoothstep(48, 18, dist2(x, z, v.x, v.z));
      if (near <= 0) continue;
      const seen = v.seen[type] || 0;
      const asked = near > 0.5 && ANSWERS[v.want]?.includes(type);
      const gain = (d.awe * near * Math.min(1.5, scale) * sight * VILLAGE[v.id].wonder * (asked ? 1.4 : 1)) / (1 + 0.5 * seen);
      if (asked && this.s.t >= (v.thanked || 0)) { v.thanked = this.s.t + 60; this.emit('answered', { v, want: v.want }); }
      if (d.awe >= 7) v.wowed = this.s.t;
      if (byCreature) v.gossip = { type, t: this.s.t };
      v.seen[type] = seen + 1;
      if (d.moral < 0) { v.fear += gain; v.love = Math.max(0, v.love - gain * 0.35); }
      else { v.love += gain; v.fear = Math.max(0, v.fear - gain * 0.2); }
      const over = v.love + v.fear - 100;
      if (over > 0) { if (d.moral < 0) v.love = Math.max(0, v.love - over); else v.fear = Math.max(0, v.fear - over); }
      v.love = Math.min(100, v.love); v.fear = Math.min(100, v.fear);
      v.stir = { t: 3.5, x, z, scared: d.moral < 0 };
    }
    if (byCreature && (type === 'dance' || type === 'scare')) this.s.wishes.show = { type, x, z, t: this.s.t };
    if (!byCreature) creatureSees(this, d.sees, x, z);
    this.emit('deed', { who, type, x, z, moral: d.moral });
  }

  // ---- the hand -------------------------------------------------------------------------------
  moveHand(x, y, z, dt) {
    const h = this.hand;
    if (dt > 0) {
      const k = 1 - Math.exp(-14 * dt);
      h.vx += ((x - h.x) / dt - h.vx) * k; h.vy += ((y - h.y) / dt - h.vy) * k; h.vz += ((z - h.z) / dt - h.vz) * k;
    }
    h.x = x; h.y = y; h.z = z;
    const e = h.hold && this.get(h.hold);
    if (e) { h.far = Math.max(h.far || 0, dist2(x, z, h.fromX ?? x, h.fromZ ?? z)); e.x = x; e.y = y - 0.9; e.z = z; } else h.hold = null;
  }

  // What is under a ray? Small things get a slightly bigger target the farther away they are.
  pick(ox, oy, oz, dx, dy, dz) {
    const ground = this.terrain.raycast(ox, oy, oz, dx, dy, dz);
    const limit = ground ? ground.t + 2.5 : 500;
    let best = null, bt = 1e9;
    const test = (type, e, cx, cy, cz, r, bias = 0) => {
      const t = (cx - ox) * dx + (cy - oy) * dy + (cz - oz) * dz;
      if (t < 1 || t - r > limit) return;
      const px = ox + dx * t - cx, py = oy + dy * t - cy, pz = oz + dz * t - cz;
      const rr = r + t * 0.007;
      if (px * px + py * py + pz * pz < rr * rr && t - bias < bt) { bt = t - bias; best = { type, e, id: e.id }; }
    };
    for (const f of this.s.folk) if (f.mode === 'walk') test('folk', f, f.x, f.y + 0.7, f.z, 0.75, 2);
    for (const t of this.s.things) {
      if (t.mode !== 'rest' && t.mode !== 'fly') continue;
      if (t.kind === 'tree') test('thing', t, t.x, t.y + 1.9 * t.size, t.z, 1.35 * t.size);
      else if (t.kind === 'boulder') test('thing', t, t.x, t.y + 1.4, t.z, 2.4);
      else test('thing', t, t.x, t.y + 0.5, t.z, 0.9, 1);
    }
    // While you're learning to feed the creature, the storehouse wins over anybody standing in front of it.
    const learning = this.s.wishes.lesson === 2 ? 6 : 0;
    for (const b of this.s.buildings) test(b.kind, b, b.x, b.y + 1.6, b.z, b.kind === 'store' ? 2.4 : 2, b.kind === 'store' ? learning : 0);
    for (const g of this.s.glyphs) test('glyph', g, g.x, this.h(g.x, g.z) + 1.6, g.z, 1.7);
    const c = this.s.creature;
    if (c) {
      test('creature', c, c.x, c.y + 0.9 * c.size, c.z, 0.8 * c.size, 1);
      test('creature', c, c.x, c.y + 2.0 * c.size, c.z, 0.75 * c.size, 1);
    }
    if (this.s.egg) test('egg', this.s.egg, this.s.egg.x, this.h(this.s.egg.x, this.s.egg.z) + 1.4, this.s.egg.z, 1.7, 1);
    return { ground, hit: best };
  }

  grab(hit) {
    if (!hit || this.hand.hold) return false;
    const { type, e } = hit;
    if (!this.canTouch(e.x, e.z)) { this.emit('outOfReach', e); return false; }
    let take = null;
    if (type === 'folk') { take = e; e.job = null; }
    else if (type === 'thing') {
      if (e.kind === 'boulder') { this.toast('Far too heavy for you to lift. A creature might manage it, or a big enough bang.'); return false; }
      take = e;
    } else if (type === 'store') {
      const v = villageOf(this, e.vid);
      const amount = Math.min(12, Math.floor(v.food));
      if (amount < 1) { this.toast(`${v.name}'s storehouse has no food left.`, 'bad'); return false; }
      v.food -= amount;
      take = this.addThing('food', e.x, e.z, { amount, fromStore: true });
    }
    if (!take) return false;
    take.mode = 'held'; take.vx = take.vy = take.vz = 0;
    Object.assign(this.hand, { hold: take.id, far: 0, fromX: take.x, fromZ: take.z });
    this.emit('grab', take);
    return true;
  }

  // Let go. A quick flick throws it; anything slower sets it down, perhaps at the creature's feet.
  release(offer = true) {
    const h = this.hand, e = h.hold && this.get(h.hold);
    h.hold = null;
    if (!e) return;
    const speed = Math.hypot(h.vx, h.vz);
    const thrown = speed > (h.flick || 16), k = thrown ? Math.min(1, 42 / speed) * 0.8 : 0;
    e.mode = 'fly'; e.by = 'god';
    e.vx = h.vx * k; e.vz = h.vz * k; e.vy = k ? Math.min(14, 4 + speed * 0.22) : 0;
    e.thrown = thrown;
    if (thrown) {
      if (e.kind === 'folk') { this.s.stats.thrown++; this.deed('god', 'throw_folk', e.x, e.z); this.emit('sfx', { name: 'yelp', x: e.x, z: e.z }); }
      else if (e.kind === 'rock') this.deed('god', 'throw_rock', e.x, e.z);
      this.emit('sfx', { name: 'whoosh' });
    } else {
      // Clicking on somebody isn't offering them up: they have to be carried over.
      if (offer && (e.kind !== 'folk' || (!e.lost && h.far > 4))) feedCreature(this, e);
    }
  }

  // ---- miracles ---------------------------------------------------------------------------------
  charge(m) {
    const g = this.s.god;
    if (!g.skills[m]) { this.toast(`You haven't learned ${MIRACLES[m].name} yet. Look for a carved stone.`); return false; }
    if (g.wonder < MIRACLES[m].cost) { this.toast('Not enough Wonder yet. It refills as people believe in you.', 'bad'); return false; }
    this.hand.charge = m;
    this.emit('sfx', { name: 'charge' });
    return true;
  }
  castCharged(x, z) {
    const m = this.hand.charge;
    if (!m) return false;
    if (m !== 'fireball' && !this.canTouch(x, z)) { this.emit('outOfReach', { x, z }); return false; }
    this.hand.charge = null;
    this.s.god.wonder -= MIRACLES[m].cost;
    this.s.stats.casts++;
    const h = this.hand, speed = Math.hypot(h.vx, h.vz);
    this.cast('god', m, x, z, speed > 6 ? { vx: h.vx, vz: h.vz } : null);
    return true;
  }
  cast(who, m, x, z, vel = null) {
    this.emit('cast', { who, m, x, z });
    if (who === 'god') creatureSees(this, null, x, z, m);
    const y = Math.max(0, this.h(x, z));
    if (m === 'bounty') {
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + this.rand();
        this.addThing('food', x + Math.cos(a) * 1.8, z + Math.sin(a) * 1.8, { amount: 7, mode: 'fly', y: y + 13 + i * 2, by: 'miracle' });
      }
      this.deed(who, 'bounty', x, z);
    } else if (m === 'rain') {
      this.s.clouds.push({ x, z, t: 13, who, helped: false });
      this.fx('cloud', x, z);
    } else if (m === 'mend') {
      let helped = 0;
      for (const f of this.s.folk) if (dist2(f.x, f.z, x, z) < 10) { if (f.hp < 0.95) helped++; f.hp = 1; f.hunger = Math.min(f.hunger, 0.4); }
      for (const b of this.s.buildings) if (dist2(b.x, b.z, x, z) < 10 && b.hp < 1) { b.hp = 1; b.burn = 0; helped++; }
      const c = this.s.creature;
      if (c && who === 'god' && dist2(c.x, c.z, x, z) < 10) { c.energy = Math.min(1, c.energy + 0.35); c.anger *= 0.4; }
      this.fx('mend', x, z);
      this.deed(who, 'mend', x, z, helped ? 1.2 : 0.5);
    } else if (m === 'grove') {
      for (let i = 0; i < 8; i++) {
        const a = this.rand() * 6.28, r = 1.5 + this.rand() * 6, tx = x + Math.cos(a) * r, tz = z + Math.sin(a) * r;
        if (this.h(tx, tz) < 0.6 || this.nearest(this.s.buildings, tx, tz, undefined, 3)) continue;
        this.addThing('tree', tx, tz, { size: 0.06, grow: 0.7 + this.rand() * 0.35, type: Math.floor(this.rand() * 3), hp: 1 });
      }
      this.fx('grove', x, z);
      this.deed(who, 'grove', x, z);
    } else if (m === 'fireball') {
      const from = who === 'creature' ? this.s.creature : this.hand;
      const fy = who === 'creature' ? from.y + 2.2 * from.size : from.y;
      const e = this.addThing('fireball', from.x, from.z, { y: fy, mode: 'fly', by: who, size: 1 });
      if (vel) { const sp = Math.hypot(vel.vx, vel.vz), k = Math.min(1, 40 / sp); e.vx = vel.vx * k; e.vz = vel.vz * k; e.vy = 5; }
      else { const d = Math.max(1, dist2(from.x, from.z, x, z)), T = clamp(d / 24, 0.35, 1.5); e.vx = (x - from.x) / T; e.vz = (z - from.z) / T; e.vy = (y - fy) / T + 11 * T; }
      this.emit('sfx', { name: 'whoosh' });
    } else if (m === 'lightning') {
      this.fx('bolt', x, z);
      const hits = this.blast(x, z, 3.4, 0.75, who);
      if (hits) this.deed(who, 'zap', x, z); else this.deed(who, 'light_show', x, z);
    }
  }

  // Hurts and scorches whatever is close. Returns how many people or houses were hit.
  blast(x, z, r, power, who) {
    let hits = 0;
    for (const f of this.s.folk) {
      const d = dist2(f.x, f.z, x, z);
      if (f.mode === 'hidden' || f.mode === 'held' || d > r) continue;
      hits++;
      f.mode = 'fly'; const k = 9 / Math.max(0.6, d); f.vx = (f.x - x) * k; f.vz = (f.z - z) * k; f.vy = 9;
      this.hurt(f, power * (1 - (d / r) * 0.5));
    }
    for (const b of this.s.buildings) {
      if (dist2(b.x, b.z, x, z) < r + 1.2) { hits++; this.damage(b, power * 0.6, true); }
    }
    for (const t of this.s.things) {
      if (t.gone || dist2(t.x, t.z, x, z) > r + 0.8) continue;
      if (t.kind === 'tree') t.burn = Math.max(t.burn, 0.01);
      else if (t.kind === 'boulder') { this.fx('dust', t.x, t.z, { big: true }); this.emit('sfx', { name: 'crack', x: t.x, z: t.z }); this.remove(t); this.s.wishes.boulderBy = who; }
      else if (t.kind === 'woollop' && t.mode === 'rest') { t.mode = 'fly'; t.vy = 9; t.vx = (t.x - x) * 3; t.vz = (t.z - z) * 3; }
    }
    this.s.wishes.lastFire = { x, z, t: this.s.t, who };
    return hits;
  }
  hurt(f, amount) {
    f.hp -= amount;
    if (f.hp <= 0) { this.fx('ghost', f.x, f.z, { y: f.y }); this.s.stats.lost++; this.remove(f); }
  }
  damage(b, amount, fire = false) {
    if (b.kind === 'store') amount *= 0.35;
    b.hp -= amount;
    if (fire && b.burn <= 0 && b.kind === 'house') b.burn = 0.01;
    this.fx('dust', b.x, b.z);
    if (b.hp <= 0) {
      if (b.kind === 'store') { b.hp = 0.15; return; } // the storehouse sags but never disappears
      this.emit('sfx', { name: 'crash', x: b.x, z: b.z });
      this.fx('dust', b.x, b.z, { big: true });
      this.remove(b);
    }
  }

  findGlyph(g) {
    if (g.found) return false;
    if (!this.canTouch(g.x, g.z)) { this.emit('outOfReach', g); return false; }
    g.found = true; this.s.god.skills[g.m] = true;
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

  // ---- time ---------------------------------------------------------------------------------------
  step(dt) {
    const s = this.s;
    s.t += dt;
    this.stepWonder(dt);
    this.findDangers();
    this.stepThings(dt);
    this.stepClouds(dt);
    stepVillages(this, dt);
    if (s.creature) { stepCreature(this, dt); if (s.t % 0.5 < dt) noticeChanges(this); }
    stepWishes(this, dt);
    if (this.dirty) { this.dirty = false; for (const key of ['things', 'folk', 'buildings']) s[key] = s[key].filter((e) => !e.gone); }
  }

  stepWonder(dt) {
    const g = this.s.god;
    let rate = 0.55;
    for (const v of this.s.villages) if (v.faithful) rate += (belief(v) / 100) * 0.055 * v.pop;
    g.max = 100 + 25 * (this.s.villages.filter((v) => v.faithful).length - 1);
    g.wonder = Math.min(g.max, g.wonder + rate * dt);
  }

  stepClouds(dt) {
    for (const c of this.s.clouds) {
      c.t -= dt;
      let helped = false;
      for (const f of this.s.fields) if (dist2(f.x, f.z, c.x, c.z) < 11) { f.wet = Math.min(1, f.wet + dt * 0.2); f.growth = Math.min(1, f.growth + dt * 0.045); helped = true; }
      for (const t of this.s.things) if (t.kind === 'tree' && dist2(t.x, t.z, c.x, c.z) < 10) { if (t.burn > 0) { t.burn = 0; helped = true; } if (t.size < 1.15) t.size += dt * 0.01; }
      for (const b of this.s.buildings) if (b.burn > 0 && dist2(b.x, b.z, c.x, c.z) < 11) { b.burn = 0; helped = true; }
      c.any ||= helped;
      if (c.any && !c.helped && c.t < 10) { c.helped = true; this.deed(c.who, 'rain', c.x, c.z); }
    }
    if (this.s.clouds.some((c) => c.t <= 0)) this.s.clouds = this.s.clouds.filter((c) => c.t > 0);
  }

  stepThings(dt) {
    for (const t of this.s.things) {
      if (t.gone) continue;
      if (t.mode === 'fly') this.flyThing(t, dt);
      else if (t.kind === 'woollop' && t.mode === 'rest') this.stepWoollop(t, dt);
      if (t.kind === 'tree') {
        if (t.grow && t.size < t.grow) { t.size = Math.min(t.grow, t.size + dt * 0.25); if (t.size >= t.grow) t.grow = 0; }
        else if (t.size < 0.9 && t.mode === 'rest') t.size += dt * 0.0012;
        if (t.burn > 0) this.burnTree(t, dt);
      }
      if (t.kind === 'poop') { t.age = (t.age || 0) + dt; if (t.age > 90) this.remove(t); }
    }
    for (const b of this.s.buildings) {
      if (b.burn > 0) { b.burn += dt; this.damage2(b, dt); }
    }
    for (const f of this.s.folk) if (f.mode === 'fly') this.flyThing(f, dt);
  }
  damage2(b, dt) {
    b.hp -= dt * 0.045;
    if (b.burn > 14) b.burn = 0;
    if (b.hp <= 0) { this.s.stats.burned++; b.hp = 0; this.damage(b, 1); }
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
    if (t.burn > 11 && t.mode === 'rest') { this.fx('dust', t.x, t.z); this.remove(t); }
  }
  stepWoollop(t, dt) {
    t.hop += dt;
    t.think = (t.think || 0) - dt;
    if (t.think <= 0) { t.think = 2 + this.rand() * 6; t.ry = this.rand() * 6.28; t.go = this.rand() < 0.5; }
    const c = this.s.creature;
    if (c && c.plan && c.plan.id === 'eat_woollop' && dist2(c.x, c.z, t.x, t.z) < 9) { t.go = true; t.ry = Math.atan2(t.x - c.x, t.z - c.z); }
    if (t.pen && dist2(t.x, t.z, t.pen.x, t.pen.z) > 7) t.ry = Math.atan2(t.pen.x - t.x, t.pen.z - t.z); // brought home, and happy to stay
    if (t.go) {
      const nx = t.x + Math.sin(t.ry) * dt * 1.3, nz = t.z + Math.cos(t.ry) * dt * 1.3;
      if (this.h(nx, nz) > 0.8 && this.terrain.slopeAt(nx, nz) < 0.8) { t.x = nx; t.z = nz; } else t.ry += 2;
    }
    t.y = this.h(t.x, t.z);
  }

  flyThing(e, dt) {
    e.vy -= 22 * dt;
    e.x = clamp(e.x + e.vx * dt, -128, 128); e.y += e.vy * dt; e.z = clamp(e.z + e.vz * dt, -128, 128);
    const g = this.h(e.x, e.z), floor = Math.max(0, g);
    const speed = Math.hypot(e.vx, e.vy, e.vz);
    if (e.kind === 'fireball') { if (e.y <= floor + 0.4 || this.hitsHouse(e)) this.explode(e); return; }
    if (speed > 11 && (e.kind === 'rock' || e.kind === 'tree') && e.by && (e.by !== 'god' || e.thrown)) {
      const b = this.hitsHouse(e);
      if (b) { this.damage(b, e.kind === 'rock' ? 0.55 : 0.3); this.deed(e.by, 'smash_house', b.x, b.z, 0.7); e.vx *= -0.3; e.vz *= -0.3; e.by = null; this.emit('sfx', { name: 'crash', x: e.x, z: e.z }); }
      const f = this.nearest(this.s.folk, e.x, e.z, (o) => o.mode === 'walk' && Math.abs(o.y - e.y) < 2, 1.3);
      if (f) { f.mode = 'fly'; f.vx = e.vx * 0.5; f.vz = e.vz * 0.5; f.vy = 6; this.hurt(f, 0.4); if (e.by) this.deed(e.by, 'throw_folk', f.x, f.z); }
    }
    if (e.y > floor) return;
    e.y = floor;
    if (g < -0.4) { this.fx('splash', e.x, e.z, { y: 0 }); this.emit('sfx', { name: 'splash', x: e.x, z: e.z }); return this.land(e, true, speed); }
    if (speed > 7) {
      this.fx('dust', e.x, e.z);
      if (e.kind !== 'food') this.emit('sfx', { name: 'thud', x: e.x, z: e.z });
      if (e.kind === 'folk' && speed > 17) this.hurt(e, (speed - 14) * 0.022);
      e.vy = Math.abs(e.vy) * 0.32; e.vx *= 0.55; e.vz *= 0.55;
      if (speed > 9) return;
    }
    this.land(e, false, speed);
  }
  hitsHouse(e) { return this.nearest(this.s.buildings, e.x, e.z, (b) => e.y < b.y + 3.6, 2.1); }
  explode(e) {
    this.fx('explode', e.x, e.z, { y: e.y });
    this.emit('sfx', { name: 'boom', x: e.x, z: e.z });
    const hits = this.blast(e.x, e.z, 4, 0.6, e.by);
    if (hits) this.deed(e.by, 'burn', e.x, e.z); else this.deed(e.by, 'light_show', e.x, e.z, 0.6);
    this.remove(e);
  }
  land(e, sea, speed) {
    e.vx = e.vy = e.vz = 0;
    if (e.kind === 'folk') {
      e.mode = 'walk'; e.st = null; e.dizzy = speed > 9 ? 2.5 : 0;
      if (sea) e.swim = true;
      if (e.by === 'god' && !e.thrown && !sea && !e.lost) { const job = assignJob(this, e); if (job) this.emit('job', { e, job }); }
      this.emit('folkLanded', e);
      return;
    }
    if (sea && e.kind !== 'woollop') { this.remove(e); return; }
    if (sea) { const v = this.s.villages[0]; e.x = v.x + 10; e.z = v.z + 8; e.y = this.h(e.x, e.z); }
    e.mode = 'rest';
    const store = this.nearest(this.s.buildings, e.x, e.z, (b) => b.kind === 'store', 8.5);
    if (store && (e.kind === 'food' || e.kind === 'tree' || e.kind === 'wood')) {
      const v = villageOf(this, store.vid);
      const n = e.kind === 'food' ? e.amount : e.kind === 'wood' ? e.amount : Math.max(2, Math.round(11 * e.size));
      if (e.kind === 'food') v.food += n; else v.wood += n;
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
  if (s.v === 1) Object.assign(s, { v: 2, isle: 'home', atlas: {} });
  return s.v === SAVE_VERSION;
}

export const belief = (v) => Math.min(100, v.love + v.fear);
export { newFolk, dropHeld };
