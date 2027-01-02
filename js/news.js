// The short lines of news above the miracles: what gets said next, and for how long. Nothing here touches the page.
//
// Most news waits its turn. Two kinds don't:
//   'first'  danger, and anything that asks for a decision. It goes to the front, in place of ordinary news if there's no room.
//   'reply'  the answer to something the player just did ("Too heavy"). It shows at once or not at all.
// And 'habit' is the creature doing what it usually does, which is only worth a line when there's nothing else to say.
export const LOG = 30; // lines kept to look back at
export const stay = (text) => Math.min(16, 4 + 0.065 * text.length); // seconds, at a 10-year-old's reading speed
const STALE = { first: 60, plain: 25, habit: 4, reply: 2.5 }, // after waiting this long it's old news, and only goes in the log
  QUEUE = 6;

export class News {
  constructor() {
    this.log = [];
    this.clear();
  }
  // Forget what's showing and waiting, but not what has been said.
  clear() {
    this.up = [];
    this.next = [];
  }
  note(text, tone = 'plain') {
    if (this.log[0]?.text !== text) this.log.unshift({ text, tone });
    this.log.length = Math.min(this.log.length, LOG);
  }
  add(text, tone = 'plain', kind = 'plain', more = {}) {
    if ([...this.up, ...this.next].some((n) => n.text === text)) return null;
    if (kind !== 'reply' || more.log) this.note(text, tone);
    const n = { ...more, text, tone, kind, age: 0, left: stay(text) };
    if (kind === 'habit') this.next = this.next.filter((o) => o.kind !== 'habit');
    const at =
      kind === 'plain' || kind === 'habit' ? -1 : this.next.findIndex((o) => o.kind !== kind && o.kind !== 'first');
    if (at < 0) this.next.push(n);
    else this.next.splice(at, 0, n);
    while (this.next.length > QUEUE) {
      const i = this.next.findIndex((o) => o.kind === 'habit' || o.kind === 'plain');
      this.next.splice(Math.max(0, i), 1);
    }
    return n;
  }
  drop(text) {
    this.up = this.up.filter((n) => n.text !== text);
    this.next = this.next.filter((n) => n.text !== text);
  }
  // Take down what's showing, except what can't wait. It's all still in the log.
  hush() {
    this.up = this.up.filter((n) => n.kind === 'first');
  }
  // `room` is how many lines fit. With `hush`, nothing new is said and nothing goes stale.
  tick(dt, room = 3, hush = false) {
    for (const n of this.up) n.left -= dt;
    this.up = this.up.filter((n) => n.left > 0);
    if (hush) return this.up;
    while (this.next.length) {
      const n = this.next[0];
      if (this.up.length >= room) {
        // Ordinary news makes way. So does anything that has been up long enough to read, for an answer that can't wait.
        const i = this.up.findIndex(
          (o) =>
            (n.kind === 'first' && o.kind !== 'first') ||
            (n.kind === 'reply' && (o.kind !== 'first' || o.left < stay(o.text) / 2)),
        );
        if (i < 0) break;
        this.up.splice(i, 1);
      }
      this.up.push(n);
      this.next.shift();
    }
    while (this.up.length > room) this.up.shift();
    for (const n of this.next) n.age += dt;
    this.next = this.next.filter((n) => n.age < STALE[n.kind]);
    return this.up;
  }
}

// When the creature's own doings are news. Early on they show what there is to praise; later the player knows.
export class Habits {
  constructor() {
    this.last = {};
    this.good = this.bad = -1e9;
  }
  worth(id, moral, t, taught) {
    const since = t - (this.last[id] ?? -1e9);
    if (moral > 0) {
      if (t - this.good < (taught < 3 ? 60 : taught < 10 ? 120 : 400)) return false;
      this.good = t;
    } else if (moral < 0) {
      if (since < 45 || t - this.bad < (taught < 10 ? 0 : 20)) return false;
      this.bad = t;
    } else return false;
    this.last[id] = t;
    return true;
  }
}
