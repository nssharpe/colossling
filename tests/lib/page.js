// The game's screens without a browser: a pretend page where asking for the same thing twice gives you the same thing, and
// whatever was written on it can be read back. Import this before anything that draws on a page.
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
    set: (t, k, v) => ((t[k] = v), true),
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
// `is` is the selector it answers to, so a pretend key press can land on "a button".
export function el(is = '') {
  const inside = new Map(),
    marks = new Map(),
    names = new Set(),
    ears = {};
  return {
    is,
    ears,
    names,
    style: { setProperty() {} },
    dataset: {},
    innerHTML: '',
    textContent: '',
    value: '',
    hidden: false,
    width: 1,
    height: 1,
    offsetWidth: 400,
    offsetHeight: 300,
    clientWidth: 880,
    scrollTop: 0,
    children: [],
    isConnected: true,
    classList: {
      add: (...n) => n.forEach((x) => names.add(x)),
      remove: (...n) => n.forEach((x) => names.delete(x)),
      toggle: (n, on = !names.has(n)) => (on ? names.add(n) : names.delete(n), on),
      contains: (n) => names.has(n),
    },
    getContext: () => pen,
    toDataURL: () => '',
    getBoundingClientRect: () => ({ left: 0, top: 0, right: 0, bottom: 0, width: 0, height: 0 }),
    addEventListener: (n, f) => (ears[n] ||= []).push(f),
    append() {},
    insertAdjacentHTML() {},
    appendChild() {},
    replaceChildren() {},
    remove() {},
    replaceWith() {},
    click() {},
    focus() {
      document.activeElement = this;
    },
    blur() {
      if (document.activeElement === this) document.activeElement = document.body;
    },
    setAttribute: (k, v) => marks.set(k, String(v)),
    getAttribute: (k) => marks.get(k) ?? null,
    removeAttribute: (k) => marks.delete(k),
    toggleAttribute: (k, on) => (on ? marks.set(k, '') : marks.delete(k)),
    matches: (q) => !!is && q.split(',').some((x) => x.trim() === is),
    closest: () => null,
    querySelector: (q) => inside.get(q) || inside.set(q, el(q)).get(q),
    querySelectorAll: () => [],
  };
}
const body = el('body'),
  page = el('document'),
  kept = new Map();
export const windowEars = {};
Object.assign(globalThis, {
  addEventListener: (n, f) => (windowEars[n] ||= []).push(f),
  innerWidth: 1366,
  innerHeight: 768,
  window: globalThis,
  requestAnimationFrame: () => {},
  matchMedia: () => ({ matches: false, addEventListener() {} }),
  location: { hash: '', search: '', pathname: '/', protocol: 'http:', hostname: '127.0.0.1' },
  localStorage: {
    getItem: (k) => kept.get(k) ?? null,
    setItem: (k, v) => void kept.set(k, String(v)),
    removeItem: (k) => void kept.delete(k),
  },
  document: Object.assign(page, {
    body,
    documentElement: el('html'),
    activeElement: body,
    createElement: el,
    createElementNS: () => el(),
  }),
});

const { World } = await import('../../js/sim/world.js'),
  { UI } = await import('../../js/ui.js'),
  { Controls } = await import('../../js/controls.js');
export const save = (name) => JSON.parse(readFileSync(new URL(`../saves/${name}.json`, import.meta.url), 'utf8'));
export const open = (state) => World.load(state.slot?.state || state.state || state);
// A game with its real screens and controls, and no picture. `heard` is every sound it asked for, `said` every line of news.
export function play(world) {
  const heard = [],
    g = {
      world,
      playing: true,
      paused: false,
      sailing: false,
      slot: 0,
      sound: (n) => heard.push(n),
      save() {},
      wake() {},
      picture: () => '',
      onScreen: () => null,
      pickMiracle: (m) => heard.push(`miracle ${m}`),
      renderer: { compileAsync: async () => {}, shadowMap: {}, render() {} },
      view: { own: null },
    };
  g.ui = new UI(g);
  Object.assign(g.ui.helpers, { drawn: true, view: { render() {} } });
  g.controls = new Controls(el('#scene'), g);
  const key = (code, k, on = body) => {
    const e = {
      code,
      key:
        k ??
        (/^Key/.test(code) ? code[3].toLowerCase() : /^Digit/.test(code) ? code[5] : code === 'Space' ? ' ' : code),
      target: on,
      stopped: false,
      preventDefault() {
        this.stopped = true;
      },
      stopPropagation() {},
    };
    g.controls.key(e);
    return e;
  };
  return { g, ui: g.ui, c: g.controls, heard, key };
}
