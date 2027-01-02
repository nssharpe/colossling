// How somebody likes the game: sound, text size, motion, and how the hand works. Kept with the saves, for the whole computer.
// Nothing here touches the page, and nothing from a file or the browser is trusted until `tidy` has been over it.
export const TEXT = { 1: 'Normal', 1.15: 'Large', 1.3: 'Very large' };
const yes = (v, or) => (typeof v === 'boolean' ? v : or),
  part = (v, or) => (typeof v === 'number' && v >= 0 && v <= 1 ? v : or);

export function tidy(o) {
  o = o && typeof o === 'object' ? o : {};
  const out = {
    sound: yes(o.sound, true),
    music: yes(o.music, true),
    vol: part(o.vol, 1),
    mvol: part(o.mvol, 1),
    text: TEXT[o.text] ? Number(o.text) : 1,
    sticky: yes(o.sticky, false),
  };
  if (['all', 'few', 'off'].includes(o.helpers)) out.helpers = o.helpers;
  if (typeof o.calm === 'boolean') out.calm = o.calm; // left out, it does what the computer says
  return out;
}
