// How sharp the picture is, kept to what this computer can manage. It looks at how many pictures a second get drawn and
// goes down a step when that's too few. Two things make that no use, and both are noticed: a browser or a screen that holds
// the pace by itself (30 to save the battery, or a 50 a second screen), and a processor that can't keep up, which doesn't
// care how sharp the picture is but is helped by leaving out the shadows.
export const STEPS = [
  { size: 1, shadows: true },
  { size: 0.86, shadows: true },
  { size: 0.74, shadows: true },
  { size: 0.62, shadows: true, lean: true },
  { size: 0.56, shadows: false, lean: true },
  { size: 1, shadows: false, lean: true }, // for a slow processor
];
const SHADOWLESS = 5,
  SCREENS = [1 / 50, 1 / 48],
  near = (a, b) => Math.abs(a - b) < b * 0.03;

export class Sharp {
  constructor() {
    this.q = 0;
    this.times = [];
    this.sum = 0;
    this.wait = 0; // a second or so after a change says nothing
    this.bad = this.good = this.steady = 0; // seconds in a row
    this.screen = 0; // the time between pictures on a slower screen, once it has shown itself
    this.held = 0; // a pace that nothing here can improve
    this.start = null; // { q, pace } before going down, while it isn't known yet whether that helps
    this.slowChip = false;
    this.patience = 10; // good seconds before trying a sharper step
    this.rose = Infinity; // seconds since the last try
  }
  // One picture took `dt` seconds. The new step when it's time to change, or null.
  frame(dt) {
    if (dt > 0.25) return null; // that was a hitch, or another window
    this.times.push(dt);
    this.sum += dt;
    if (this.sum < 1) return null;
    const pace = this.times.sort((a, b) => a - b)[this.times.length >> 1],
      was = this.q;
    this.times = [];
    this.sum = 0;
    this.second(pace);
    return this.q === was ? null : this.q;
  }
  second(pace) {
    this.rose++;
    if (this.wait > 0) return void this.wait--;
    this.steady = SCREENS.some((s) => near(pace, s)) ? this.steady + 1 : 0;
    if (this.steady > 2) this.screen = pace;
    if (pace < this.held * 0.85) this.held = 0;
    const slow = pace > Math.max(0.0215, this.held * 1.25),
      full = pace <= Math.max(1 / 60, this.screen, this.held) * 1.08;
    this.bad = slow ? this.bad + 1 : Math.max(0, this.bad - 2);
    this.good = full && !slow ? this.good + 1 : 0;
    if (this.bad >= 3) this.down(pace);
    else if (this.good >= 3) {
      if (this.q === SHADOWLESS) this.slowChip = true;
      this.start = null; // whatever it was, this step is enough
    }
    if (this.good >= this.patience && this.q > 0) {
      this.rose = 0;
      this.go(this.q === SHADOWLESS ? 0 : this.q - 1);
    }
  }
  down(pace) {
    if (this.rose < 25) this.patience = Math.min(300, this.patience * 3);
    this.rose = Infinity;
    this.start ||= { q: this.q, pace };
    const better = pace < this.start.pace * 0.9;
    if (this.q === SHADOWLESS) {
      this.slowChip = better || this.start.q === SHADOWLESS;
      if (this.slowChip) return;
      this.held = pace;
      this.go(this.start.q);
      this.start = null;
    } else if (this.q === 0 && this.slowChip) this.go(SHADOWLESS);
    else if (this.q < 3) this.go(this.q + 1);
    else if (this.q === 3) this.go(better ? 4 : SHADOWLESS);
  }
  go(q) {
    this.q = q;
    this.wait = 1;
    this.bad = this.good = 0;
  }
}
