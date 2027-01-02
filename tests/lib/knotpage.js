// The puzzle screen without a browser: just enough of a page for js/knots.js to draw on and be played. Import this first.
import { registerHooks } from 'node:module';
import { readFileSync } from 'node:fs';

registerHooks({
  resolve: (name, at, next) =>
    name === 'three'
      ? { url: new URL('../../vendor/three.module.js', import.meta.url).href, shortCircuit: true, format: 'module' }
      : next(name, at),
});
const pen = new Proxy(
  {},
  {
    set: (t, k, v) => {
      t[k] = v;
      return true;
    },
    get: (t, k) =>
      t[k] ??
      (/^create\w+Gradient$/.test(k)
        ? () => ({ addColorStop() {} })
        : k === 'getImageData' || k === 'createImageData'
          ? (a, b, w = a, h = b) => ({ data: new Uint8ClampedArray((w || 1) * (h || 1) * 4), width: w, height: h })
          : k === 'measureText'
            ? () => ({ width: 10 })
            : () => {}),
  },
);
const make = () => ({
  style: {},
  dataset: {},
  classList: { add() {}, remove() {}, toggle() {} },
  innerHTML: '',
  hidden: false,
  width: 1,
  height: 1,
  offsetWidth: 400,
  offsetHeight: 300,
  getContext: () => pen,
  toDataURL: () => '',
  addEventListener() {},
  appendChild() {},
  focus() {},
});
const el = { knot: make(), panel: make(), status: make(), hint: make(), rule: make() },
  shown = (part, name) => (el.panel.innerHTML.includes(part) ? el[name] : null);
Object.assign(globalThis, {
  addEventListener() {},
  innerWidth: 1400,
  innerHeight: 900,
  window: globalThis,
  document: {
    createElement: make,
    createElementNS: make,
    body: make(),
    addEventListener() {},
    querySelectorAll: () => [],
    querySelector: (q) =>
      q === '#knot'
        ? el.knot
        : q === '#knot section'
          ? el.panel
          : q.includes('.status')
            ? shown('class="status"', 'status')
            : q.includes('data-k="hint"')
              ? shown('data-k="hint"', 'hint')
              : q.includes('.rule')
                ? shown('soft rule', 'rule')
                : make(),
  },
});

const { KnotRoom } = await import('../../js/knots.js'),
  { World } = await import('../../js/sim/world.js'),
  { KINDS } = await import('../../js/sim/knots.js');
// A game on Tidewrack with its door open and the first island's three undone, or whatever save you hand it.
export const game = (state = JSON.parse(readFileSync(new URL('../saves/v5-tide.json', import.meta.url), 'utf8'))) =>
  World.load(state.slot?.state || state.state || state);
export function room(w) {
  const sounds = [],
    ui = { toast() {}, closeMind() {}, home: { enter() {} }, helpers: { say() {} }, panels: { chart() {} } };
  const g = {
      world: w,
      playing: true,
      paused: false,
      sailing: false,
      controls: { cancel() {}, setCasting() {}, mouse: {} },
      sound: (n) => sounds.push(n),
      save() {},
      picture: () => '',
      renderer: { compileAsync: async () => {}, shadowMap: {}, render() {} },
    },
    k = new KnotRoom(ui, g);
  k.hook();
  ui.knots = k;
  const rest = () => {
      for (let i = 0; i < 400 && k.view.stage.busy; i++) k.tick(1 / 30);
    },
    step = () => {
      const m = KINDS[k.def.f].solve(k.def, k.s)[0];
      k.move(m);
    };
  return {
    k,
    sounds,
    rest,
    step,
    text: () =>
      el.panel.innerHTML
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    solve: () => {
      for (let n = 0; !k.run.done && n < 400; n++) {
        step();
        rest();
      }
    },
  };
}
