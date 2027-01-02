// Every name the code uses has to come from somewhere. A missing import only shows up when that exact line runs,
// which once meant a crash the moment a lost child was set down at home.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { parsers } from 'prettier/plugins/acorn';

const KNOWN = new Set(
  (
    'undefined NaN Infinity globalThis window document location navigator console Math JSON Object Array String Number Boolean Symbol Date RegExp ' +
    'Map Set WeakMap WeakSet Promise Proxy Reflect Error TypeError RangeError BigInt Intl Function ' +
    'Float32Array Float64Array Uint8Array Uint8ClampedArray Uint16Array Uint32Array Int8Array Int16Array Int32Array ArrayBuffer DataView ' +
    'isNaN isFinite parseInt parseFloat encodeURIComponent decodeURIComponent btoa atob structuredClone queueMicrotask ' +
    'setTimeout clearTimeout setInterval clearInterval requestAnimationFrame cancelAnimationFrame requestIdleCallback performance fetch Request Response ' +
    'Headers URL URLSearchParams Blob File FileReader FormData TextEncoder TextDecoder CompressionStream DecompressionStream ReadableStream crypto ' +
    'AbortController AbortSignal Event CustomEvent MessageChannel BroadcastChannel Worker SharedWorker self postMessage caches clients ' +
    'localStorage sessionStorage indexedDB history screen matchMedia getComputedStyle getSelection innerWidth innerHeight devicePixelRatio ' +
    'addEventListener removeEventListener dispatchEvent Image Audio Path2D Element HTMLElement Node NodeFilter MutationObserver ResizeObserver IntersectionObserver ' +
    'DOMParser XMLSerializer OffscreenCanvas ImageData createImageBitmap AudioContext webkitAudioContext OfflineAudioContext AudioWorkletNode AudioBuffer ' +
    'alert confirm prompt open close focus scrollTo process Buffer arguments onmessage PointerEvent KeyboardEvent __BUILD__ __SOUNDS__'
  ).split(' '),
);
const walk = (n, parent, key, see) => {
  if (!n || typeof n !== 'object') return;
  if (Array.isArray(n)) return n.forEach((o) => walk(o, parent, key, see));
  if (typeof n.type !== 'string') return;
  see(n, parent, key);
  for (const k in n) if (k !== 'loc' && k !== 'range' && k !== 'comments' && k !== 'tokens') walk(n[k], n, k, see);
};
const binds = (p, into) => {
  if (!p) return;
  if (p.type === 'Identifier') into.add(p.name);
  else if (p.type === 'ObjectPattern')
    p.properties.forEach((o) => binds(o.type === 'RestElement' ? o.argument : o.value, into));
  else if (p.type === 'ArrayPattern') p.elements.forEach((o) => binds(o, into));
  else if (p.type === 'AssignmentPattern') binds(p.left, into);
  else if (p.type === 'RestElement') binds(p.argument, into);
};
// Names used in this code that nothing in the file makes or brings in.
export function loose(code) {
  const ast = parsers.acorn.parse(code, { filepath: 'x.mjs' }),
    made = new Set(),
    used = new Map();
  walk(ast, null, null, (n, parent, key) => {
    if (n.type === 'VariableDeclarator') binds(n.id, made);
    else if (/^Import(Default|Namespace)?Specifier$/.test(n.type)) made.add(n.local.name);
    else if (/Function/.test(n.type)) {
      if (n.id) made.add(n.id.name);
      n.params.forEach((p) => binds(p, made));
    } else if (/^Class/.test(n.type) && n.id) made.add(n.id.name);
    else if (n.type === 'CatchClause') binds(n.param, made);
    else if (n.type === 'Identifier') {
      if (key === 'property' && parent.type === 'MemberExpression' && !parent.computed) return;
      if (key === 'key' && !parent.computed) return;
      if (key === 'label' || /^(Export|Import)/.test(parent?.type) || parent?.type === 'MetaProperty') return;
      if (parent?.type === 'UnaryExpression' && parent.operator === 'typeof') return;
      used.set(n.name, code.slice(0, n.range?.[0] ?? n.start).split('\n').length);
    }
  });
  return [...used]
    .filter(([name]) => !made.has(name) && !KNOWN.has(name))
    .map(([name, line]) => `${name} (line ${line})`);
}
test('the check itself works', () => {
  assert.deepEqual(
    loose('import { a } from "./a.js"; const { b, c: [d] } = a; export const f = (x) => x.y + b + d;'),
    [],
  );
  assert.deepEqual(loose('export const f = (x) => near(x.z);'), ['near (line 1)']);
});
for (const dir of ['js', 'js/sim', 'js/view', 'js/sound', 'server'])
  test(`every name used in ${dir} comes from somewhere`, () => {
    const found = [];
    for (const f of readdirSync(new URL(`../${dir}/`, import.meta.url)).filter((f) => f.endsWith('.js')))
      for (const name of loose(readFileSync(new URL(`../${dir}/${f}`, import.meta.url), 'utf8')))
        found.push(`${dir}/${f} never imports ${name}`);
    assert.deepEqual(found, []);
  });
