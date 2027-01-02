// Works out one sound. It runs in a worker so the game never waits for it. A job is ['n', instrument, note, length] for a note,
// ['f', name, version, wicked] for an effect, ['surf'] or ['room'].
import { BAND, room } from './band.js';
import { effect, surf } from './effects.js';
export const make = ([k, a, b, c]) =>
  k === 'n' ? [BAND[a](b, c || 1, 0.7)] : k === 'f' ? [effect(a, b, c)] : k === 'surf' ? [surf()] : room();
