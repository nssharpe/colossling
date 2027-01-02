// Fingers or a mouse, and how big a screen? Everything that depends on either asks here.
const ask = (q) => typeof matchMedia === 'function' && !!matchMedia(q).matches;
let last = null; // what was used last. Plenty of machines have a touchscreen and a mouse.

export const byFinger = () => (last ? last === 'touch' : ask('(pointer: coarse)'));
// A phone, either way up. css/game.css asks the same question.
export const tight = () => ask('(max-width: 640px), (max-height: 520px)');
export function used(kind) {
  last = kind === 'touch' ? 'touch' : 'mouse';
  mark();
}
// Marks the page, so the style sheet knows too.
export function mark() {
  document.documentElement?.classList.toggle('fingers', byFinger());
}
