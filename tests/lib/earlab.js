// A pretend loudspeaker, as strict as a browser about bad numbers, so the real js/audio.js can run without one. The clock only moves when told to.
export function earlab() {
  const L = { t: 0, real: 0, starts: [], params: [], workers: [], ticks: [] };
  class Param {
    constructor(v) {
      this.v = v;
      this.ev = [];
    }
    ok(...a) {
      for (const x of a) if (!Number.isFinite(x)) throw new TypeError(`not a number: ${x}`);
    }
    get value() {
      return this.v;
    }
    set value(x) {
      this.ok(x);
      this.v = x;
    }
    setValueAtTime(x, t) {
      this.ok(x, t);
      this.ev.push([t, x, 0]);
    }
    setTargetAtTime(x, t, k) {
      this.ok(x, t, k);
      this.ev.push([t, x, k]);
    }
    cancelScheduledValues(t) {
      this.ev = this.ev.filter((e) => e[0] < t);
    }
    at(t) {
      let v = this.v,
        on = null;
      const run = (to) => {
        if (on) v = on[1] + (v - on[1]) * Math.exp(-(to - on[0]) / on[2]);
      };
      for (const e of [...this.ev].sort((a, b) => a[0] - b[0])) {
        if (e[0] > t) break;
        run(e[0]);
        if (e[2]) on = e;
        else {
          v = e[1];
          on = null;
        }
      }
      run(t);
      return v;
    }
  }
  class Thing {
    constructor(kind) {
      this.kind = kind;
      this.to = [];
      for (const p of ['gain', 'pan', 'frequency', 'playbackRate', 'threshold', 'knee', 'ratio', 'attack', 'release'])
        this[p] = new Param(p === 'playbackRate' || p === 'gain' ? 1 : 0);
      L.params.push(this);
    }
    connect(n) {
      if (!n) throw new TypeError('connected to nothing');
      this.to.push(n);
      return n;
    }
    disconnect() {
      this.to = [];
    }
    start(t = 0) {
      if (!Number.isFinite(t)) throw new TypeError('start');
      this.at = Math.max(t, L.t);
      L.starts.push(this);
    }
    stop() {
      if (this.at === undefined) throw new Error('stopped before it started');
    }
  }
  class Ctx {
    constructor() {
      this.sampleRate = 48000;
      this.state = 'running';
      this.destination = new Thing('out');
    }
    get currentTime() {
      return L.t;
    }
    resume() {
      this.state = 'running';
    }
    suspend() {
      this.state = 'suspended';
    }
    createBuffer(c, n, r) {
      if (!(n > 0)) throw new Error('empty buffer');
      const d = Array.from({ length: c }, () => new Float32Array(n));
      return {
        numberOfChannels: c,
        length: n,
        sampleRate: r,
        duration: n / r,
        getChannelData: (i) => d[i],
        copyToChannel(x, i) {
          d[i].set(x);
        },
      };
    }
  }
  for (const k of ['Gain', 'StereoPanner', 'BiquadFilter', 'Convolver', 'DynamicsCompressor', 'BufferSource'])
    Ctx.prototype[`create${k}`] = () => new Thing(k);
  // The worker answers at once with a click the right shape, or never, if it's been told to sulk.
  class Worker {
    constructor() {
      L.workers.push(this);
    }
    postMessage(m) {
      if (L.sulk) return;
      queueMicrotask(() =>
        this.onmessage?.({ data: { key: m.key, parts: [new Float32Array(64), new Float32Array(64)] } }),
      );
    }
    terminate() {
      this.dead = true;
    }
  }
  globalThis.window = { AudioContext: Ctx };
  globalThis.Worker = Worker;
  globalThis.setInterval = (f) => {
    L.ticks.push(f);
    return 1;
  };
  Object.defineProperty(globalThis, 'performance', { value: { now: () => L.real }, configurable: true });
  L.run = async (sec) => {
    for (let i = 0; i < sec / 0.11; i++) {
      L.t += 0.11;
      L.real += 110;
      for (const s of L.starts)
        if (!s.loop && !s.over && s.at < L.t) {
          s.over = true;
          s.onended?.();
        }
      L.ticks.forEach((f) => f());
      await new Promise((r) => setImmediate(r));
    }
  };
  // How loud a sound comes out, before the master volume: every gain on its way to the out.
  L.loud = (s) => s.to.reduce((a, n) => a + (n.kind === 'Gain' ? n.gain.v : 1), 0);
  return L;
}
