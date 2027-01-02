// A brand-new game brings things in one at a time. The clock starts when the last lesson ends, and it's kept in `s.heard`,
// so games from before this, and anybody who skipped the lessons, have everything at once.
const ORDER = ['spire', 'small', 'build', 'ball', 'dream', 'percent', 'whelks'],
  FIRST = 75,
  GAP = 65;
export const GOAL_FIRST = 30; // seconds the main goal has the card to itself before the first wish takes it

export function startPace(s) {
  s.heard ||= {};
  s.heard.goalup = Math.round(s.t);
  if (!s.wishes.quick) s.heard.pace = Math.round(s.t);
}
export const goalFirst = (s) => s.t - (s.heard?.goalup ?? -1e9) < GOAL_FIRST;
// Has this had its turn yet?
export function met(s, what) {
  const from = s.heard?.pace;
  return from === undefined || !!s.won || s.isle !== 'home' || s.t - from >= FIRST + GAP * ORDER.indexOf(what);
}
// Has the last new thing had half a minute to itself? Something that can wait (the first knack) waits for that.
export function roomy(s) {
  const t = s.t - (s.heard?.pace ?? -1e9) - FIRST;
  return !pacing(s) || (t < 0 ? t < -12 && !goalFirst(s) : t % GAP > 25 && t % GAP < GAP - 12);
}
export const pacing = (s) => !met(s, ORDER.at(-1));
