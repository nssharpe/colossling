// Starts everything and runs the clock.
import * as THREE from 'three';
import { World, MIRACLES } from './sim/world.js';
import { ACTIONS } from './sim/brain.js';
import { WISHES } from './sim/wishes.js';
import { IslandView } from './view/island.js';
import { HandView } from './view/handView.js';
import { Controls } from './controls.js';
import { UI, esc } from './ui.js';
import * as audio from './audio.js';
import { loadAll, sync, saveAll, writeSlot } from './store.js';
import { readShape, SHAPES } from './shapes.js';
import { portrait } from './view/portrait.js';

const STEP = 1 / 60;
const canvas = document.getElementById('scene');

class Game {
  constructor() {
    this.world = null; this.playing = false; this.paused = false; this.slot = 0; this.acc = 0; this.saveIn = 20; this.quality = 0; this.slow = 0;
    const r = this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.12; r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFShadowMap;
    this.view = new IslandView(r); this.hand = new HandView(); this.view.scene.add(this.hand.group);
    this.ui = new UI(this); this.controls = new Controls(canvas, this); audio.mood.on = loadAll().settings.sound; audio.mood.music = loadAll().settings.music;
    addEventListener('resize', () => this.resize()); this.resize();
    addEventListener('pagehide', () => this.save()); document.addEventListener('visibilitychange', () => { if (document.hidden) this.save(); audio.hush(document.hidden); });
    this.last = performance.now(); r.setAnimationLoop(() => this.frame());
    // A quiet island behind the title.
    this.attach(World.create({ seed: 7 })); this.ui.title();
  }
  resize() { this.renderer.setPixelRatio(Math.min(devicePixelRatio, [1.5, 1, 0.75, 0.75][this.quality])); this.renderer.setSize(innerWidth, innerHeight, false); this.view.camera.aspect = innerWidth / innerHeight; this.view.camera.updateProjectionMatrix(); }
  sound(n) { audio.play(n); }
  wake() { audio.wake(); }
  setSound(on) { sync().settings.sound = on; saveAll(); audio.wake(); audio.setSound(on); }

  setMusic(on) { sync().settings.music = on; saveAll(); audio.wake(); audio.setMusic(on); }
  fullScreen() { if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen?.().catch(() => {}); }
  picture(creature, opts) { return portrait(this.renderer, creature, opts); }

  attach(world) { this.world = world; this.view.setWorld(world); this.listen(world); }
  start(slot, species, name) { this.wake(); this.ui.loading(); setTimeout(() => { this.slot = slot; this.attach(World.create({ seed: 7, species, name })); this.begin(); }, 60); }
  load(slot) {
    this.wake(); this.ui.loading('Finding your island…');
    setTimeout(() => {
      try { const w = World.load(sync().slots[slot]?.state); if (!w) throw new Error('unknown save'); this.slot = slot; this.attach(w); this.begin(); }
      catch (e) { console.warn(e); this.playing = false; this.attach(World.create({ seed: 7 })); this.ui.title('That island could not be opened. Your other islands are fine.'); }
    }, 60);
  }
  begin() { const f = this.world.s.egg || this.world.s.creature; this.view.warmUp(f.species); readShape(SHAPES.circle.map(([x, y]) => [x * 200, y * 200]));
    this.playing = true; this.paused = false; this.controls.cancel(); this.controls.setCasting(false); this.controls.follow = false; Object.assign(this.controls.want, { x: f.x - 1, z: f.z + 1, dist: 26, yaw: 0.5, pitch: 0.55 }); this.ui.enter(); this.save();
    if (this.world.s.won && !this.world.s.won.seen) this.finale(this.world, 1500); // closed the game before the ending came up
  }
  // One last look at the creature before the story ends.
  finale(w, ms, fireworks) {
    const c = w.s.creature, C = this.controls; C.cancel(); C.setCasting(false); C.closeUp(c, 9 + 5 * c.size); C.follow = true;
    document.body.classList.add('finale'); fireworks?.(c, Math.floor(ms / 400));
    setTimeout(() => { if (this.world === w && this.playing && !w.s.won.seen) this.ui.ending(w); }, ms);
  }
  quit() { this.save(); this.playing = false; this.paused = false; this.ui.title(); }
  save() { if (this.playing && this.world && !writeSlot(this.slot, this.world.save()) && !this.warned) { this.warned = true; this.ui.toast("This browser isn't letting the game save.", 'bad'); } }
  pickMiracle(m) { if (!this.playing || this.paused) return; this.controls.setCasting(false); if (this.world.charge(m)) this.world.hand.charge = m; else this.sound('no'); }

  listen(w) {
    const fireworks = (at, n) => { for (let i = 0; i < n; i++) setTimeout(() => { if (this.world === w && !this.paused) w.fx('party', at.x + Math.cos(i * 2.4) * 8, at.z + Math.sin(i * 2.4) * 8, { y: w.h(at.x, at.z) + 6 + (i % 3) * 2, dark: at.fear === undefined ? w.s.god.align < -0.1 : at.fear > at.love }); }, i * 350); };
    const ui = this.ui, say = (t, k) => { if (this.playing) ui.toast(t, k); }, rich = (t, k) => { if (this.playing) ui.toast(t, k, true); }, me = () => w.s.creature?.name || 'Your creature', told = {};
    w.on('sfx', (e) => { if (e.x === undefined || Math.hypot(e.x - this.controls.cam.focus.x, e.z - this.controls.cam.focus.z) < 30 + this.controls.cam.dist) this.sound(e.name); });
    w.on('toast', (e) => say(e.text, e.tone));
    w.on('grab', (e) => { this.sound('grab'); if (e.kind === 'folk') this.sound('yelp'); });
    w.on('outOfReach', () => { this.sound('no'); say(w.s.creature ? 'Your power doesn’t reach that far. Call your creature there (C) and it will.' : 'Your power doesn’t reach that far yet.'); });
    w.on('cast', (e) => this.sound({ rain: 'rain', lightning: 'thunder', fireball: 'whoosh' }[e.m] || 'miracle'));
    w.on('hatched', (c) => { const C = this.controls; c.ry = C.cam.yaw; C.closeUp(c, 10, 4); this.sound('learned'); setTimeout(() => this.sound('hello'), 700); say(`${c.name} has hatched!`, 'good'); });
    w.on('did', ({ id }) => { if (id === 'scare') this.sound('roar'); 
      // Bad behavior is always news. A good habit is only worth mentioning now and then.
      const m = ACTIONS[id].moral; if (m < 0 || (m > 0 && w.s.t - (told[id] ?? -999) > 150)) { told[id] = w.s.t; say(`${me()} was ${ACTIONS[id].say}.`, m > 0 ? 'good' : 'bad'); }
    });
    w.on('learn', (e) => {
      if (!e.id) return say(e.good ? `${me()} enjoyed that.` : `${me()} doesn’t know what it did wrong.`);
      ui.unsay(`${me()} was ${ACTIONS[e.id].say}.`);
      if (e.same) return rich(`${esc(me())} already knows how you feel about <b>${ACTIONS[e.id].say}</b>.`);
      const bar = (v) => `<span class="op"><i class="${v > 0 ? 'yes' : 'no'}" style="${v > 0 ? `left:50%;width:${v * 50}%` : `right:50%;width:${-v * 50}%`}"></i></span>`;
      rich(`${esc(me())} ${e.stopped ? 'stopped, and ' : ''}now likes <b>${ACTIONS[e.id].say}</b> ${e.good ? 'more' : 'less'} ${bar(e.after)}`, e.good ? 'good' : 'bad');
    });
    w.on('noticed', ({ id }) => rich(`${esc(me())} saw you, and is thinking about <b>${ACTIONS[id].say}</b>.`, 'plain'));
    w.on('creatureLearned', ({ m }) => { this.sound('learned'); say(`${me()} has learned ${MIRACLES[m].name} by watching you!`, 'good'); });
    w.on('learnedMiracle', ({ m }) => { this.sound('learned'); say(`You learned ${MIRACLES[m].name}. ${MIRACLES[m].text}.`, 'good'); });
    w.on('faithful', (v) => { this.sound('faithful'); say(`${v.name} believes in you!`, 'good'); fireworks(v, 7); });
    w.on('answered', ({ v, want }) => { say(`${v.name} asked for ${want}, and got it. They won’t forget.`, 'good'); w.fx('hearts', v.x, v.z, { y: w.h(v.x, v.z) + 4 }); });
    w.on('lostFaith', (v) => say(`${v.name} has stopped believing in you.`, 'bad'));
    w.on('job', ({ e, job }) => say(`${e.name} is now a ${{ farm: 'farmer', wood: 'woodcutter', build: 'builder' }[job]}.`));
    w.on('born', ({ v, c }) => { if (v.faithful) { this.sound('born'); say(`A baby in ${v.name}! Welcome, ${c.name}.`); } });
    w.on('lesson', (e) => { this.sound('store'); if (e.finished) say('That’s everything you need. The rest is up to you.', 'good'); });
    w.on('wish', ({ id }) => { this.sound('call'); say(`A wish from ${w.s.villages.find((v) => v.id === WISHES[id].vid).name}: ${WISHES[id].title}`); });
    w.on('wishDone', ({ id, res }) => { this.sound(res === 'won' ? 'faithful' : 'no'); say(WISHES[id][res], res === 'won' ? 'good' : 'bad'); if (id === 'festival' && res === 'won') fireworks(w.s.villages.find((v) => v.id === 'reedmere'), 9); });
    w.on('changed', ({ text, tone }) => { const c = w.s.creature; this.sound('learned'); say(text, tone); w.fx(tone === 'bad' ? 'cross' : 'mend', c.x, c.z, { y: c.y + 1.4 * c.size }); });
    w.on('won', () => { this.sound('faithful'); this.finale(w, 7000, fireworks); });
  }

  simulate(dt) { this.acc = Math.min(this.acc + dt, 0.12); while (this.acc >= STEP) { this.world.step(STEP); this.acc -= STEP; } }
  frame() { const now = performance.now(), dt = Math.min(0.1, (now - this.last) / 1000); this.last = now; if (dt <= 0) return; this.tune(dt); this.tick(dt); }
  // One frame of game and picture. Tests call this directly.
  tick(dt) {
    if (!this.world) return;
    if (!this.playing) { this.controls.want.yaw += dt * 0.04; Object.assign(this.controls.want, { x: -8, z: 0, dist: 58, pitch: 0.3 }); }
    if (!this.paused) this.simulate(dt);
    this.controls.update(dt); this.hand.group.visible &&= this.playing && !this.paused;
    const m = this.world.s.creature; Object.assign(audio.mood, { align: this.world.s.god.align, night: this.world.night, size: m?.size, creature: m?.align });
    if (this.playing) { const g = this.ui.goalNow().at; this.view.setMarker(g ? { x: g.x, z: g.z, lift: g === m ? 3.4 * m.size + 1 : g.kind === 'store' ? 7.5 : 5 } : null); this.ui.hud(); const c = this.controls; this.ui.label(c.mode === 'pan' || c.mode === 'orbit' || this.paused || c.mouse.onLand === false ? null : c.hit, c.mouse.x, c.mouse.y); if (!this.paused && (this.saveIn -= dt) < 0) { this.saveIn = 20; this.save(); } } else this.view.setMarker(null);
    this.view.update(this.paused ? 0.0001 : dt, this.controls.cam); this.renderer.render(this.view.scene, this.view.camera);
  }
  // Drop sharpness, then shadows, if this computer is struggling.
  tune(dt) {
    // One long frame is a hitch; several in a row mean this computer is struggling.
    this.hitch = dt > 0.09 ? (this.hitch || 0) + 1 : 0; if (document.hidden || this.hitch === 1) return;
    this.slow = dt > 0.03 ? this.slow + dt : Math.max(0, this.slow - dt * 2); if (this.slow > 4 && this.quality < 3) { this.quality++; this.slow = 0; if (this.quality < 3) this.resize(); else { this.renderer.shadowMap.enabled = false; this.view.scene.traverse((o) => { if (o.material) for (const m of [o.material].flat()) m.needsUpdate = true; }); } } }
}

const game = new Game();
// For playtesting: run the game forward without waiting for the screen.
window.colossling = { game, run(secs, dt = STEP) { for (let t = 0; t < secs; t += dt) game.world.step(dt); game.tick(1 / 60); }, draw(n = 1) { for (let i = 0; i < n; i++) game.tick(1 / 30); } };
