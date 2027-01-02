// Starts everything and runs the clock.
import * as THREE from 'three';
import { World, MIRACLES, SAVE_VERSION } from './sim/world.js';
import { ACTIONS, SPECIES } from './sim/brain.js';
import { ringInfo } from './sim/rings.js';
import { RING_COLORS } from './rings.js';
import { ISLES } from './sim/isles.js';
import { TITANS } from './sim/titans.js';
import { PERILS } from './sim/perils.js';
import { TRIALS } from './sim/trials.js';
import { TOWN } from './sim/town.js';
import { FINERY, KNACKS } from './sim/growth.js';
import { wishInfo, homeOf } from './sim/wishes.js';
import { canSail } from './sim/voyage.js';
import { warmTitan } from './view/titanView.js';
import { keepShaders } from './view/quick.js';
import { IslandView } from './view/island.js';
import { HandView } from './view/handView.js';
import { Handwear } from './view/handwearView.js';
import { DEGREE } from './sim/small.js';
import { Controls } from './controls.js';
import { UI, esc, TAKEN } from './ui.js';
import { knackText } from './panels.js';
import { startPace, met } from './pace.js';
import { noPicture, watchPicture, wentWrong } from './sorry.js';
import { Habits } from './news.js';
import * as audio from './audio.js';
import { loadAll, sync, saveAll, writeSlot, openSlot, addEgg, keepSafe, changed, giveUp } from './store.js';
import * as cloud from './cloud.js';
import { unsaved } from './keeping.js';
import { carryOn } from './early.js';
import { Sharp, STEPS } from './sharp.js';
import * as fresh from './fresh.js';
import { readShape, SHAPES } from './shapes.js';
import { tally } from './sim/tally.js';
import { portrait, warmPortrait, snapshot } from './view/portrait.js';
import { PAINTS, theBall } from './sim/play.js';
import { knotsOn } from './knots.js';
import { clamp, dist2 } from './util.js';
import { Jolt } from './jolt.js';
import { meantText, keptText } from './why.js';

const DEV = typeof __BUILD__ === 'undefined', // tools/build.mjs sets it
  STEP = 1 / 60,
  spotV = new THREE.Vector3();
const canvas = document.getElementById('scene');
// Answers to something the player has just tried to do, out of everything the rules have to say.
const NO =
  /^(That stays where|Far too heavy|You haven.t learned|Not enough Wonder|The shelf in the Spire is full|The echo comes back)|storehouse has no food/;
const NEWER = 'That game was saved by a newer Colossling than this page. Reload the page and it will open.';

class Game {
  constructor() {
    this.world = null;
    this.playing = false;
    this.paused = false;
    this.slot = 0;
    this.acc = 0;
    this.saveIn = 20;
    this.quality = 0;
    this.sharp = new Sharp();
    this.stood = 0; // seconds it has been paused
    this.painted = document.getElementById('dawn');
    const r = (this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
    }));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.12;
    r.shadowMap.enabled = true;
    r.debug.checkShaderErrors = DEV; // asking after every shader makes the browser stop and wait for it
    r.shadowMap.type = THREE.PCFShadowMap;
    this.view = new IslandView(r);
    this.hand = new HandView();
    this.view.scene.add(this.hand.group);
    this.ui = new UI(this);
    this.controls = new Controls(canvas, this);
    this.jolt = new Jolt(this.controls);
    audio.mood.on = loadAll().settings.sound;
    audio.mood.music = loadAll().settings.music;
    this.ui.settings.apply();
    audio.setEar((x, z) => {
      const v = spotV.set(x, 0, z).applyMatrix4(this.view.camera.matrixWorldInverse),
        d = v.length() || 1;
      return { pan: (v.x / d) * 1.2, d };
    });
    addEventListener(
      'click',
      (e) => {
        const b = e.target.closest?.('button');
        if (b && !b.disabled) audio.play('press');
      },
      true,
    );
    addEventListener('resize', () => this.resize());
    this.resize();
    addEventListener('pagehide', () => {
      this.save(true);
      cloud.leave();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.away = Date.now();
        this.save(true);
      } else this.back();
      audio.hush(document.hidden);
    });
    this.last = performance.now();
    r.setAnimationLoop(() => this.frame());
    // A quiet island behind the title.
    this.attach(World.create({ seed: 7 }));
    if (!this.ui.account.start()) {
      this.ui.title();
      carryOn();
    }
    this.early();
  }
  // Gets the title's island ready in the background. Drawing it straight away would freeze the menu until every shader is built.
  early() {
    this.waiting = true;
    this.woken = Promise.race([
      this.renderer.compileAsync(this.view.scene, this.view.camera),
      new Promise((r) => setTimeout(r, 20000)),
    ])
      .catch((e) => console.warn(e))
      .then(() => {
        this.waiting = false;
      });
    this.woken.then(() => this.ahead()).catch((e) => console.warn(e)); // only a head start, so the title does without
  }
  // While somebody reads the title: a creature, which is most of the wait when a game is opened, and then Posset and Urk.
  ahead() {
    const view = this.view,
      w = this.world,
      here = () => this.world === w && !this.playing && !this.starting,
      last = sync()
        .slots.filter(Boolean)
        .sort((a, b) => b.at - a.at)[0];
    if (here()) view.makeCreature(SPECIES[last?.species] ? last.species : 'brambuck');
    setTimeout(() => {
      if (here()) view.ahead();
      this.ui.helpers.prepare();
    }, 60);
  }
  // A laptop left open and picked up again: has the game been played on another computer since?
  async back() {
    if (!this.playing || Date.now() - this.away < 60000) return;
    const w = this.world;
    if ((await cloud.behind(this.slot)) && this.playing && this.world === w) this.elsewhere();
  }
  resize() {
    const most = Math.min(devicePixelRatio, 1.5, Math.sqrt(2.5e6 / (innerWidth * innerHeight)));
    this.stood = 0; // the picture went blank, so draw it again at once
    this.renderer.setPixelRatio(most * STEPS[this.quality].size);
    this.renderer.setSize(innerWidth, innerHeight, false);
    this.view.camera.aspect = innerWidth / innerHeight;
    this.view.camera.updateProjectionMatrix();
  }
  sound(n, o) {
    audio.play(n, o);
  }
  // Tells the music and the sea what's going on, and makes the creature's footsteps.
  hear(dt) {
    const w = this.world,
      S = w.s,
      c = S.creature,
      T = S.titan,
      F = S.tussle,
      M = audio.mood,
      C = this.controls.cam;
    if ((this.earIn = (this.earIn || 0) - dt) < 0) {
      this.earIn = 0.25;
      let sea = 0;
      for (let i = 0; i < 8; i++)
        if (w.h(C.focus.x + Math.sin(i * 0.785) * 22, C.focus.z + Math.cos(i * 0.785) * 22) < 0.2) sea++;
      const high = clamp((C.dist - 40) / 90),
        knots = this.ui.knots.on;
      Object.assign(M, {
        align: S.god.align,
        night: w.night,
        size: c?.size,
        creature: c?.align,
        species: c?.species,
        isle: S.isle,
        tune: S.tune?.length
          ? this.tuned === S.tune
            ? M.tune
            : ((this.tuned = S.tune), S.tune.map(([i, d]) => [i === null ? null : DEGREE[i], d]))
          : null,
        storm: S.peril?.on ? 1 : 0,
        quiet: S.peril?.on && w.isle.hazard === 'silence' ? 1 : 0,
        giant: T && !T.done && T.st !== 'sleep' ? 1 : 0,
        place: knots ? 'knots' : this.ui.dream.on ? 'dream' : this.ui.home.on ? 'room' : this.playing ? '' : 'title',
        undone: knots ? knotsOn(S.isle).filter((id) => S.knots[id]).length : 0,
        fight: F && F.st !== 'down' && F.st !== 'after' ? 1 : 0,
        heat: F ? 1 - Math.min(F.me.puff / F.me.full, F.it.puff / F.it.full) : 0,
        sea: clamp(sea / 8 + high * 0.4) * (1 - high * 0.55),
        high,
        folk: C.dist < 46 ? S.folk.filter((f) => Math.hypot(f.x - C.focus.x, f.z - C.focus.z) < 13).length : 0,
      });
    }
    if (!c || this.paused || !this.playing) {
      this.foot = null;
      return;
    }
    const f = (this.foot ||= { x: c.x, z: c.z, go: 0 }),
      d = Math.hypot(c.x - f.x, c.z - f.z);
    f.x = c.x;
    f.z = c.z;
    f.go = d > 3 ? 0 : f.go + d;
    const stride = 0.75 + c.size * 0.55;
    if (f.go > stride) {
      f.go %= stride;
      if (w.h(c.x, c.z) > -0.1)
        audio.play('step', {
          x: c.x,
          z: c.z,
          v: clamp(0.1 + c.size * 0.16, 0.1, 0.95),
          rate: 1.5 / (0.6 + c.size * 0.45),
        });
      // A big one, close by, can just be felt.
      const big = c.size * (c.big || 1),
        eye = this.view.camera.position;
      if (big > 2.2 && !this.ui.small.on)
        this.jolt.hit(Math.min(0.13, (big - 2) * 0.035), 2.4 * Math.hypot(c.x - eye.x, c.y - eye.y, c.z - eye.z));
      else if (Math.random() < 0.5) audio.play('plop', { x: c.x, z: c.z, v: 0.35, rate: 0.9 });
    }
  }
  wake() {
    audio.wake();
  }
  setSound(on) {
    sync().settings.sound = on;
    saveAll();
    audio.wake();
    audio.setSound(on);
  }

  setMusic(on) {
    sync().settings.music = on;
    saveAll();
    audio.wake();
    audio.setMusic(on);
  }
  fullScreen() {
    if (document.fullscreenElement) document.exitFullscreen();
    else document.documentElement.requestFullscreen?.().catch(() => {});
  }
  // Where a point in the world falls on the page, or null if it's behind you.
  onScreen(x, y, z) {
    const v = spotV.set(x, y, z).project(this.view.camera);
    return v.z > 1 ? null : { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }
  picture(creature, opts) {
    return creature.wild || creature.deco || creature.tree
      ? snapshot(this.renderer, creature, opts)
      : portrait(this.renderer, creature, opts);
  }

  attach(world) {
    if (this.ui.small.on) this.ui.small.reset();
    this.world = world;
    keepShaders(this.renderer);
    this.view.setWorld(world);
    this.shadows(STEPS[this.quality].shadows);
    this.listen(world);
  }
  // Gets an island ready to draw while a card is up. Until then the picture stands still.
  async settle() {
    const f = this.world.s.egg || this.world.s.creature;
    this.still = true;
    this.waiting = false; // the title's own wait is over
    try {
      await this.view.prepare(f.species);
    } catch (e) {
      console.warn(e);
    } finally {
      this.still = false;
    }
  }
  // `agreed` says which game in this slot the player has deleted to make room, if there was one.
  async start(slot, species, name, agreed = 0) {
    if (this.starting) return;
    this.starting = true;
    this.wake();
    keepSafe();
    this.ui.loading();
    await cloud.settled(5000);
    this.starting = false;
    // A game from another computer, or another window, may have landed here while the egg was being picked.
    const no = () => changed(slot, agreed) || (agreed && cloud.cloud.clash[slot]);
    if (no()) return this.ui.title(TAKEN);
    setTimeout(async () => {
      this.slot = slot;
      this.attach(World.create({ seed: 7, species, name }));
      await this.settle();
      if (no()) return this.ui.title(TAKEN);
      if (agreed) giveUp(slot); // the new island is standing, so the old game can go
      openSlot(slot);
      this.begin();
    }, 60);
  }
  async load(slot) {
    this.wake();
    keepSafe();
    this.ui.loading('Finding your island…');
    if (cloud.player()) {
      if (Date.now() - cloud.cloud.saved > 30000) await cloud.pull(5000);
      if (cloud.cloud.clash[slot]) return this.ui.account.choose(slot);
      if (!sync().slots[slot]) return this.ui.title();
    }
    setTimeout(async () => {
      try {
        const state = openSlot(slot);
        if (state?.v > SAVE_VERSION) return this.ui.title(NEWER);
        const w = World.load(state);
        if (!w) throw new Error('unknown save');
        this.slot = slot;
        this.attach(w);
        await this.settle();
        this.begin();
      } catch (e) {
        console.warn(e);
        this.playing = false;
        this.attach(World.create({ seed: 7 }));
        this.ui.title('That island could not be opened. Your other islands are fine.');
      }
    }, 60);
  }
  // Off along the shell road to another island. The game is saved first, so a hiccup loses nothing.
  sail(id) {
    const w = this.world;
    if (!this.playing || this.sailing || !canSail(w.s, id)) return;
    this.ui.shaper.putBack();
    this.controls.cancel();
    this.controls.setCasting(false);
    w.s.trial = null;
    this.save(true);
    if (!this.playing) return;
    this.sound('chime');
    this.ui.panels.voyage(w.s.isle, id);
    this.paused = this.sailing = true;
    const off = performance.now();
    setTimeout(async () => {
      try {
        const next = w.sail(id);
        if (ISLES[id].titan) warmTitan(ISLES[id].titan);
        this.attach(next);
        await this.settle();
        setTimeout(
          () => {
            this.begin();
            this.ui.panels.arrive(next);
          },
          Math.max(0, 2900 - (performance.now() - off)),
        );
      } catch (e) {
        console.warn(e);
        this.sailing = false;
        this.load(this.slot);
      }
    }, 500);
  }
  begin() {
    const f = this.world.s.egg || this.world.s.creature;
    this.view.warmUp(f.species);
    warmPortrait(this.renderer, f.species);
    readShape(SHAPES.circle.map(([x, y]) => [x * 200, y * 200]));
    this.playing = true;
    this.paused = this.sailing = false;
    this.reckon();
    this.controls.cancel();
    this.controls.setCasting(false);
    this.controls.follow = false;
    // From far enough back to see all of it, however big it has grown. It looks up at you before it wanders off.
    const big = this.world.s.creature ? f.size * (f.big || 1) : 1,
      yaw = 0.5;
    Object.assign(this.controls.want, {
      x: f.x - 1,
      z: f.z + 1,
      dist: Math.max(26, 12 + 7 * big),
      yaw,
      pitch: clamp(0.62 - 0.05 * big, 0.36, 0.55),
    });
    if (this.world.s.creature && f.anim !== 'sleep' && !f.plan?.started) {
      f.ry = yaw;
      f.think = Math.max(f.think || 0, 3);
    }
    if (this.world.s.isle === 'own')
      Object.assign(this.controls.want, { x: 4, z: 16, dist: 48, yaw: 0.25, pitch: 0.72 });
    this.ui.enter();
    this.ui.home.prepare();
    this.ui.knots.prepare();
    this.ui.small.prepare();
    this.save();
    if (this.world.s.won && !this.world.s.won.seen) this.finale(this.world, 1500); // closed the game before the ending came up
  }
  // One last look at the creature before the story ends.
  finale(w, ms, fireworks) {
    this.ui.small.leave();
    const c = w.s.creature,
      C = this.controls;
    if (!this.ui.panels.close() && this.paused) (this.ui.hide(), (this.paused = false));
    C.cancel();
    C.setCasting(false);
    C.closeUp(c, 9 + 5 * c.size);
    C.follow = true;
    document.body.classList.add('finale');
    fireworks?.(c, Math.floor(ms / 400));
    setTimeout(() => {
      if (this.world === w && this.playing && !w.s.won.seen) this.ui.ending(w);
    }, ms);
  }
  quit() {
    this.save(true);
    this.playing = false;
    this.paused = false;
    this.ui.title();
  }
  save(now) {
    if (!this.playing || !this.world) return;
    const held = this.ui.shaper.moving,
      own = this.world.s.own;
    if (held) own.deco.push(held); // something being moved is still yours
    const ok = writeSlot(this.slot, this.world.save());
    if (held) own.deco.pop();
    if (ok === true) cloud.push(now);
    unsaved(this, !ok);
    if (ok === 'elsewhere') this.elsewhere();
  }
  // Anything done here from now on would be lost, so stop.
  elsewhere() {
    this.controls.cancel();
    this.controls.setCasting(false);
    const leave = () => {
      this.ui.panels.open = false;
      this.paused = false;
      this.ui.title();
    };
    this.ui.panels.card(
      '<h1>Played somewhere else</h1><p class="lead">These islands have been played in another window or on another computer since you opened them here. That newer game is safe.</p><p>Carry on there, or open the newer game here from the title.</p><div class="row"><button class="big go" data-a="title">Back to the title</button></div>',
    ).onclick = (e) => {
      if (e.target.closest('[data-a="title"]')) leave();
    };
    this.ui.back = leave;
    this.playing = false;
  }
  pickMiracle(m) {
    if (!this.playing || this.paused || this.world.s.tussle) return;
    if (this.world.s.trial?.ask)
      return this.ui.toast('This one has to be drawn. Press Space, then draw the shape.', 'plain', 'reply');
    this.controls.setCasting(false);
    if (this.world.hand.charge === m) {
      this.world.hand.charge = null;
      return;
    }
    if (this.world.charge(m)) this.world.hand.charge = m;
    else this.sound('no');
  }

  listen(w) {
    const fireworks = (at, n) => {
      for (let i = 0; i < n; i++)
        setTimeout(() => {
          if (this.world === w && !this.paused)
            w.fx('party', at.x + Math.cos(i * 2.4) * 8, at.z + Math.sin(i * 2.4) * 8, {
              y: w.h(at.x, at.z) + 6 + (i % 3) * 2,
              dark: at.fear === undefined ? w.s.god.align < -0.1 : at.fear > at.love,
            });
        }, i * 350);
    };
    this.ui.helpers.listen(w);
    this.ui.bouts.listen(w);
    this.ui.little.listen(w);
    this.ui.shaper.listen(w);
    this.ui.small.listen(w);
    this.ui.post.listen(w);
    const ui = this.ui,
      say = (t, tone, kind) => {
        if (this.playing) ui.toast(t, tone, kind);
      },
      rich = (t, tone) => {
        if (this.playing) ui.toast(t, tone, 'reply', { html: true, log: true });
      },
      me = () => w.s.creature?.name || 'Your creature',
      habits = new Habits(),
      told = {};
    w.on('sfx', (e) => {
      if (
        e.x === undefined ||
        Math.hypot(e.x - this.controls.cam.focus.x, e.z - this.controls.cam.focus.z) < 55 + this.controls.cam.dist
      )
        this.sound(e.name, e);
    });
    w.on('toast', (e) => say(e.text, e.tone, NO.test(e.text) ? 'reply' : 'plain'));
    w.on('grab', (e) => {
      this.sound('grab');
      if (e.kind === 'folk') this.sound('yelp');
      if (e.kind === 'tree') this.sound('root', { rate: 1.15 / (0.7 + 0.3 * (e.size || 1)) });
    });
    w.on('outOfReach', () => {
      this.sound('no');
      say(
        w.s.creature
          ? 'Your power doesn’t reach that far. Call your creature there (C) and it will.'
          : 'Your power doesn’t reach that far yet.',
        'plain',
        'reply',
      );
    });
    w.on('cast', (e) =>
      this.sound(
        {
          rain: 'rain',
          bounty: 'bounty',
          grove: 'grove',
          mend: 'mending',
          ward: 'shield',
          lantern: 'lamp',
          frost: 'ice',
          bubble: 'bloop',
          lightning: 'thunder',
          fireball: 'whoosh',
          gust: 'wind',
          slumber: 'sigh',
          quake: 'crack',
          skyfall: 'chime',
          flock: 'giggle',
          mighty: 'faithful',
          dawn: 'faithful',
          echo: 'chime',
        }[e.m] || 'miracle',
      ),
    );
    w.on('hatched', (c) => {
      setTimeout(() => {
        if (this.world === w && this.playing) this.ui.home.prepare();
      }, 9000); // so the first visit home doesn't stall
      const C = this.controls;
      C.shy = 3.5;
      c.ry = C.cam.yaw;
      C.closeUp(c, 10, 4);
      this.sound('learned');
      setTimeout(() => this.sound('hello'), 700);
      say(`${c.name} has hatched!`, 'good');
    });
    w.on('did', ({ id }) => {
      if (id === 'scare') this.sound('roar');
      const m = ACTIONS[id].moral;
      if (habits.worth(id, m, w.s.t, w.s.stats.praise + w.s.stats.scold))
        say(`${me()} was ${ui.doing(id)}.`, m > 0 ? 'good' : 'bad', m > 0 ? 'habit' : 'plain');
    });
    w.on('learn', (e) => {
      if (e.asleep)
        return say(
          `${me()} smiles in its sleep. Praise it when it’s awake and has just done something.`,
          'plain',
          'reply',
        );
      if (!e.id)
        return say(e.good ? `${me()} enjoyed that.` : `${me()} doesn’t know what it did wrong.`, 'plain', 'reply');
      ui.unsay(`${me()} was ${ui.doing(e.id)}.`);
      if (e.same) return rich(`${esc(me())} already knows how you feel about <b>${ui.doing(e.id)}</b>.`);
      const bar = (v) =>
        `<span class="op"><i class="${v > 0 ? 'yes' : 'no'}" style="${v > 0 ? `left:50%;width:${v * 50}%` : `right:50%;width:${-v * 50}%`}"></i></span>`;
      rich(
        `${esc(me())} ${e.stopped ? 'stopped, and ' : ''}now likes <b>${ui.doing(e.id)}</b> ${e.good ? 'more' : 'less'} ${bar(e.after)}`,
        e.good ? 'good' : 'bad',
      );
    });
    w.on('meant', (e) => {
      this.sound('learned');
      rich(meantText(e, esc(me())), 'good');
    });
    w.on('kept', (e) => rich(keptText(e, esc(me())), e.first ? 'good' : 'plain'));
    w.on('noticed', ({ id }) => rich(`${esc(me())} saw you, and is thinking about <b>${ui.doing(id)}</b>.`, 'plain'));
    w.on('creatureLearned', ({ m }) => {
      this.sound('learned');
      say(`${me()} has learned ${MIRACLES[m].name} by watching you!`, 'good');
    });
    w.on('learnedMiracle', ({ m }) => {
      this.sound('learned');
      say(`You learned ${MIRACLES[m].name}. ${MIRACLES[m].text}.`, 'good');
    });
    w.on('faithful', (v) => {
      this.sound('faithful');
      if (this.playing && ui.won(v)) fireworks(v, 16);
      else {
        say(`${v.name} believes in you!`, 'good');
        fireworks(v, 7);
      }
    });
    w.on('answered', ({ v, want }) => {
      say(`${v.name} asked for ${want}, and got it. They won’t forget.`, 'good');
      w.fx('hearts', v.x, v.z, { y: w.h(v.x, v.z) + 4 });
      this.sound('cheer', { x: v.x, z: v.z });
    });
    w.on('lostFaith', (v) => {
      this.sound('lost');
      say(`${v.name} has stopped believing in you.`, 'bad');
    });
    w.on('job', ({ e, job }) =>
      say(`${e.name} is now a ${{ farm: 'farmer', wood: 'woodcutter', build: 'builder' }[job]}.`),
    );
    w.on('born', ({ v, c }) => {
      if (v.faithful) {
        this.sound('born');
        say(`A baby in ${v.name}! Welcome, ${c.name}.`);
      }
    });
    w.on('lesson', (e) => {
      this.sound('store');
      if (e.finished) startPace(w.s);
      if (e.finished && ui.helpers.level === 'off') say('That’s everything you need. The rest is up to you.', 'good');
    });
    w.on('wish', ({ id, more }) => {
      this.sound('call');
      const o = wishInfo(w, id);
      say(
        more
          ? `“${o.title}” isn’t over yet. There’s a new part to it.`
          : `A wish from ${w.s.villages.find((v) => v.id === o.vid).name}: ${o.title}`,
      );
    });
    w.on('dropped', (e) => {
      const home = homeOf(w, e),
        v = w.s.villages.find((o) => dist2(o.x, o.z, e.x, e.z) < 22);
      if (home && v && v !== home) say(`This is ${v.name}. ${e.name} lives in ${home.name}.`);
    });
    w.on('wishDone', ({ id, res, text, good, alone, title }) => {
      this.sound(good === -1 ? 'no' : 'faithful');
      say(
        `${alone ? `${me()} settled “${title}”. ` : ''}${text.replaceAll('{n}', me())}`,
        good === -1 ? 'bad' : 'good',
      );
      if (id === 'festival' && res === 'won')
        fireworks(
          w.s.villages.find((v) => v.id === 'reedmere'),
          9,
        );
    });
    w.on('changed', ({ text, tone }) => {
      const c = w.s.creature;
      this.sound('learned');
      say(text, tone);
      w.fx(tone === 'bad' ? 'cross' : 'mend', c.x, c.z, { y: c.y + 1.4 * c.size });
    });
    // A ring is mostly a sound and a sparkle. Somebody owed a whole lot of them only hears about the first and the last.
    w.on('ring', ({ n, kind, left, first, past }) => {
      const c = w.s.creature,
        k = c.size * (c.big || 1),
        o = ringInfo(c, n - 1);
      this.sound('ring');
      w.fx('ringed', c.x, c.z, { y: c.y + 0.3 * k, k, c: RING_COLORS[kind] });
      if (first) {
        if (left > 2)
          say(
            `${me()} is owed some rings, for what you two did before anybody was counting. Here’s the first.`,
            'good',
          );
        ui.helpers.say('rings');
      } else if (past && !left) say(`That’s ${me()} all caught up, with ${n} rings.`, 'good');
      else if (!past && left < 3) say(`Ring ${n} for ${me()}: ${o.name}. ${o.text}`, 'good');
    });
    // Something new has grown out of it.
    w.on('ringstage', ({ stage, text, tone }) => {
      const c = w.s.creature,
        k = c.size * (c.big || 1);
      this.sound(stage > 3 ? 'faithful' : 'grown');
      say(text, tone);
      w.fx('ringed', c.x, c.z, { y: c.y + 0.3 * k, k, c: tone === 'bad' ? '#b46cff' : '#ffe27a', big: true });
      // The last of each kind is once in a game, so it's worth a look, if you aren't in the middle of something.
      if (stage > 3 && this.playing && !w.hand.hold && !w.small && !this.controls.fitting) {
        this.controls.flyTo(c.x, c.z, 9 + k * 4.5);
        if (stage > 4) w.fx('party', c.x, c.z, { y: c.y + 2.4 * k });
      }
    });
    w.on('won', () => {
      this.sound('faithful');
      const egg = Object.keys(SPECIES).find((k) => SPECIES[k].from === w.s.isle);
      if (this.playing && egg && addEgg(egg)) w.s.won.egg = egg;
      setTimeout(
        () => {
          if (this.world === w && this.playing) this.finale(w, 6500, fireworks);
        },
        w.s.titan ? 3500 : 0,
      );
    });
    // ---- the wider sea ----
    w.on('fx', (e) => {
      this.jolt.fx(e, this.view.camera.position);
      if (e.kind === 'clash') this.stop = 0.05 + 0.05 * e.k; // time holds its breath for a blink when a blow lands
    });
    w.on('titan', ({ id, st, tired, kind, who }) => {
      const T = TITANS[id];
      if (st === 'wake') {
        this.sound('giant');
        this.jolt.rumble(0.5, 2.2);
        this.view.tremble(w.s.titan.x, w.s.titan.z, 0.8, 60);
        say(T.wake, 'bad', 'first');
        ui.focusGiant();
        this.controls.flyTo(w.s.titan.x, w.s.titan.z, 58 * w.s.titan.size + 12);
        this.controls.want.pitch = 0.5;
      } else if (st === 'calmer' && tired && w.s.t - (told.tired ?? -99) > 12) {
        told.tired = w.s.t;
        say(
          `${T.name} has had enough ${MIRACLES[kind]?.name || (kind === 'dance' ? 'cuddling' : 'food')} for now. Try something else it likes.`,
        );
      } else if (st === 'happy' || st === 'beaten') {
        this.sound(st === 'happy' ? 'sigh' : 'boom');
        say(T[st], st === 'happy' ? 'good' : 'bad');
        setTimeout(() => audio.sing(w.s.verses.length), 1400);
        fireworks(w.s.titan, 7);
        void who;
      }
    });
    w.on('peril', ({ kind, st, harm }) => {
      const P = PERILS[kind];
      if (st === 'warn') {
        this.sound('wind');
        if (ui.bannerUp)
          ui.news.note(P.warn, 'bad'); // the banner at the top says it, and goes on saying it
        else say(P.warn, 'bad', 'first');
      } else if (st === 'on') {
        this.sound(kind === 'eruption' ? 'boom' : kind === 'murks' ? 'giggle' : 'wind');
        if (kind === 'tide')
          setTimeout(() => {
            if (this.world !== w || this.paused || !w.s.peril?.on) return;
            this.sound('splash', { rate: 0.55 });
            this.jolt.rumble(0.35, 1.4);
          }, 3500);
        if (kind === 'eruption') {
          this.jolt.rumble(0.6, 2.6);
          const at = w.isle.crater || { x: 0, z: 0 };
          this.view.tremble(at.x, at.z, 0.7, 120);
        }
      } else if (st === 'stopped') {
        this.sound('learned');
        say(P.won, 'good');
      } else {
        this.sound('calm');
        say(`It’s over. ${harm ? P.cost : 'Nothing was lost, this time.'}`, harm ? 'bad' : 'plain');
      }
    });
    w.on('trial', (e) => {
      if (e.st === 'start') {
        this.sound('call');
        ui.panels.trialOn(e.id);
      } else {
        this.controls.setCasting(false);
        if (e.medal) this.sound('medal');
        if (this.playing) ui.panels.trialOver(e);
      }
    });
    w.on('shell', ({ n, of, line, who }) => {
      this.sound('chime');
      say(`${who === 'creature' ? `${me()} found a shell! ` : ''}The shell sings: “${line}” (${n} of ${of})`, 'good');
    });
    w.on('finery', ({ id }) => {
      this.sound('learned');
      setTimeout(
        () => say(`New for ${me()} to wear: ${FINERY[id].name}. Look under More, then Wardrobe.`, 'good'),
        900,
      );
    });
    w.on('ravel', ({ prize }) => {
      if (prize) {
        if (prize.paint) ui.freshPaint = prize.paint;
        setTimeout(() => this.sound('medal'), 700);
      }
    });
    w.on('goldthread', () => setTimeout(() => this.sound('chime'), 350));
    // ---- playing ----
    w.on('ball', (e) => {
      if (e.st === 'new' && met(w.s, 'ball')) ui.helpers.say('ball');
      else if (e.st === 'caught') {
        this.sound('cheer');
        say(`${me()} caught it!`, 'good');
      } else if (e.st === 'back') {
        if (e.n > 1)
          say(
            e.best ? `${e.n} times back and forth. That’s a record!` : `${e.n} times back and forth.`,
            e.best ? 'good' : 'plain',
          );
      }
    });
    w.on('ball', (e) => {
      if (e.st === 'thrown') this.controls.watch(theBall(w));
    });
    w.on('skipping', (e) => this.controls.watch(e, true));
    w.on('noball', ({ st }) => {
      if (w.s.t - (told.noball ?? -99) < 12) return;
      told.noball = w.s.t;
      say(
        {
          asleep: `${me()} is asleep. It’ll want to play when it wakes up.`,
          tired: `${me()} is too tired to play just now.`,
          far: `${me()} is too far away to notice. Call it over with C.`,
          told: `${me()} thinks it isn’t allowed to play with the ball. You told it so.`,
        }[st],
        'plain',
        'reply',
      );
    });
    w.on('skips', ({ n, best }) => {
      ui.helpers.say('skips');
      if (best && n > 2) this.sound('ding');
      if (n > 1) say(`${n} skips${best ? '. Your best yet!' : '.'}`, best ? 'good' : 'plain');
    });
    w.on('statue', (e) => {
      this.sound(e.st === 'up' ? 'learned' : 'crash');
      say(
        e.st === 'up' ? `${e.v} has carved a statue of ${me()}.` : `${e.v} has pulled down its statue of ${me()}.`,
        e.st === 'up' ? 'good' : 'bad',
      );
      ui.helpers.say(e.st === 'up' ? 'carved' : 'toppled');
    });
    w.on('door', (e) => {
      if (e.st === 'lit')
        say(e.n < e.of ? `A picture stone is glowing. ${e.n} of ${e.of}.` : 'Every stone is glowing.', 'good');
      else {
        ui.freshPaint = e.paint;
        ui.helpers.say('dooropen');
        ui.knots.prepare();
        fireworks(w.s.spots.door, 5);
        setTimeout(
          () =>
            say(
              `The old door is open! New paint for ${me()}: ${PAINTS[e.paint]}. Look under More, then Wardrobe.`,
              'good',
            ),
          2600,
        );
      }
    });
    w.on('marked', () => ui.helpers.say('marked'));
    w.on('knack', () => {
      this.sound('learned');
      say(
        `${me()} is ready for a new knack. Pick one in its panel.`,
        'good',
        w.s.heard?.firstknack ? 'first' : 'plain',
      );
    });
    w.on('knackChosen', ({ k }) => {
      this.sound('faithful');
      say(`${me()} now has ${KNACKS[k].name}. ${knackText(k)}`, 'good');
    });
    w.on('project', ({ v, kind }) => {
      this.sound('store');
      say(`${v.name} has started on a ${TOWN[kind].name.toLowerCase()}.`, 'good');
    });
  }

  simulate(dt) {
    this.world.title = !this.playing; // nothing anybody would want to have seen happens behind the title
    this.acc = Math.min(this.acc + dt, 0.12);
    while (this.acc >= STEP) {
      this.world.step(STEP);
      this.acc -= STEP;
    }
  }
  frame() {
    const now = performance.now(),
      dt = Math.min(0.1, (now - this.last) / 1000);
    if (dt <= this.gap()) return;
    this.last = now;
    this.stood = this.paused ? this.stood + dt : 0;
    this.tune(dt);
    try {
      this.tick(dt);
      this.slips = Math.max(0, (this.slips || 0) - 0.1);
    } catch (e) {
      this.slip(e);
    }
    if (this.painted) this.unveil();
  }
  // A mistake somewhere in the clockwork would stop the picture for good. Instead the creature drops what it was up to, which is
  // nearly always what went wrong, and the game goes on. If that doesn't help it stops and says so, and nothing is saved over.
  slip(e) {
    if (!this.slips) console.error(e);
    this.slips = (this.slips || 0) + 1;
    const c = this.world?.s.creature;
    if (c) c.plan = c.order = null;
    if (this.slips < 40) return;
    this.still = true;
    this.playing = false;
    wentWrong();
  }
  // How many seconds a picture can stay up, to save the battery. Nothing moves behind a card once the view has settled, so
  // ten a second will do there, and thirty are plenty for the title.
  gap() {
    if (this.inside) return 0;
    if (!this.playing) return 0.029;
    return this.paused && this.stood > 1.5 ? 0.095 : 0;
  }
  // In the creature's home, a knot or a dream, which all keep the island waiting and have a picture of their own.
  get inside() {
    const U = this.ui;
    return U.home.on || U.knots.on || U.dream.on;
  }
  // A creature's picture for the title, made without holding anything up.
  async face(creature, opts) {
    await this.woken;
    await Promise.race([warmPortrait(this.renderer, creature.species), new Promise((r) => setTimeout(r, 20000))]);
    return this.picture(creature, opts);
  }
  // The painting in index.html comes off once there's an island under it.
  unveil() {
    if (this.renderer.info.render.frame < 2) return;
    this.painted.classList.add('gone');
    setTimeout((p) => p.remove(), 900, this.painted);
    this.painted = null;
  }
  // How much is done, worked out every few seconds. Every tenth of the way gets a mention.
  reckon() {
    this.tallyIn = 3;
    const s = this.world.s,
      t = tally(s),
      was = this.done;
    this.done = { ...t, w: this.world };
    if (!s.creature) return;
    if (t.pct === 100 && !s.ever.all) {
      s.ever.all = true;
      this.sound('faithful');
      const w = this.world,
        c = s.creature;
      for (let i = 0; i < 24; i++)
        setTimeout(() => {
          if (this.world === w && !this.paused)
            w.fx('party', c.x + Math.cos(i * 2.4) * 9, c.z + Math.sin(i * 2.4) * 9, {
              y: w.h(c.x, c.z) + 7 + (i % 3) * 2,
            });
        }, i * 170);
      setTimeout(() => this.ui.panels.everything(this.world), 4200);
    } else if (was?.w === this.world && Math.floor(t.pct / 10) > Math.floor(was.pct / 10)) {
      this.sound('chime');
      this.ui.toast(`You’ve done ${Math.floor(t.pct / 10) * 10}% of everything.`, 'good');
    }
  }
  // One frame of game and picture. Tests call this directly.
  tick(dt) {
    if (!this.world || this.still || this.waiting) return;
    this.hear(dt);
    if (this.playing) this.ui.tickNews(dt);
    if (this.ui.home.on) return this.ui.home.tick(dt); // indoors: the island waits
    if (this.ui.knots.on) return this.ui.knots.tick(dt);
    if (this.ui.dream.on) return this.ui.dream.tick(this.ui.settings.on ? 0 : dt); // nothing else holds a dream still
    if (!this.playing) {
      this.controls.want.yaw += dt * 0.04;
      Object.assign(this.controls.want, { x: -8, z: 0, dist: 58, pitch: 0.3 });
    }
    const real = dt;
    if (this.stop > 0 && !this.paused) {
      this.stop -= dt;
      dt *= 0.06;
    }
    if (!this.paused) this.simulate(dt);
    const small = this.ui.small;
    if (small.on) {
      small.update(this.paused ? 0 : dt);
      this.hand.group.visible = false;
    } else {
      this.controls.update(real);
      (this.wear ||= new Handwear(this.hand, true)).set(this.world.s.tiny?.hand);
      this.wear.update(performance.now() / 1000);
      this.hand.group.visible &&= this.playing && !this.paused && !this.ui.little.shy;
    }
    const m = this.world.s.creature,
      S = this.world.s;
    if (this.playing && (this.tallyIn = (this.tallyIn ?? 0) - dt) < 0) this.reckon();
    if (this.playing) {
      const g = this.ui.goalNow().at;
      this.view.setMarker(
        g
          ? { x: g.x, z: g.z, lift: g === m ? 3.4 * m.size + 1 : g === S.titan ? 13 : g.kind === 'store' ? 7.5 : 5 }
          : null,
      );
      this.ui.hud();
      const c = this.controls;
      this.ui.label(
        small.on || c.mode === 'pan' || c.mode === 'orbit' || this.paused || c.mouse.onLand === false ? null : c.hit,
        c.mouse.x,
        c.mouse.y,
      );
      if (!this.paused && (this.saveIn -= dt) < 0) {
        this.saveIn = 20;
        this.save();
      }
    } else this.view.setMarker(null);
    this.view.calm = this.controls.calm;
    this.view.landU.uRing.value = this.playing ? 0.6 : 0; // the edge of your reach means nothing on the title
    this.view.update(this.paused ? 0.0001 : dt, this.controls.cam);
    small.pose(this.paused ? 0 : dt);
    this.jolt.update(this.paused ? 0 : real);
    this.jolt.on(this.view.camera);
    this.renderer.render(this.view.scene, this.view.camera);
    this.jolt.off(this.view.camera);
    if (small.on) small.develop(this.renderer.domElement);
    this.ui.bubble();
    this.ui.toward();
    this.ui.why.update();
    this.ui.names();
    this.ui.helpers.update(dt);
    this.ui.helpers.draw(dt);
  }
  // Steps the sharpness up or down when this computer can't keep up, or can again.
  tune(dt) {
    if (document.hidden || this.still || this.waiting || this.gap() || (this.paused && !this.inside)) return;
    const was = STEPS[this.quality],
      q = this.sharp.frame(dt);
    if (q === null) return;
    this.quality = q;
    this.view.lean = !!STEPS[q].lean;
    this.resize();
    if (STEPS[q].shadows !== was.shadows) this.shadows(STEPS[q].shadows);
  }
  shadows(on) {
    this.renderer.shadowMap.autoUpdate = on;
    this.view.sun.shadow.intensity = on ? 1 : 0;
  }
}

let game;
try {
  game = new Game();
} catch (e) {
  if (!canvas.getContext('webgl2')) noPicture(); // it's this computer, not the game
  throw e;
}
watchPicture(canvas, game);
fresh.start();
// For playtesting: run the game forward without waiting for the screen.
window.colossling = {
  game,
  run(secs, dt = STEP) {
    for (let t = 0; t < secs; t += dt) game.world.step(dt);
    game.tick(1 / 60);
  },
  draw(n = 1) {
    for (let i = 0; i < n; i++) game.tick(1 / 30);
  },
};
