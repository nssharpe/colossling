// The sounds are only numbers until somebody hears them, so check what can be checked without ears.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { BAND, HANDS, HELD, SR, hz, pick, room } from '../js/sound/band.js';
import { FX, TUNELETS, CREATURE, effect, surf } from '../js/sound/effects.js';
import { bar, fresh, allLines, TUNES, MODES, LEVEL, SIDE, yours } from '../js/sound/score.js';
import { make } from '../js/sound/maker.js';

const files = (d) =>
  readdirSync(new URL(d, import.meta.url), { withFileTypes: true }).flatMap((f) =>
    f.isDirectory()
      ? files(`${d}${f.name}/`)
      : f.name.endsWith('.js')
        ? [readFileSync(new URL(d + f.name, import.meta.url), 'utf8')]
        : [],
  );
const fine = (b) => {
  let most = 0;
  for (const x of b) {
    if (!Number.isFinite(x)) return NaN;
    most = Math.max(most, Math.abs(x));
  }
  return most;
};
const roll = (s) => () => (s = (s * 16807) % 2147483647) / 2147483647;

test('every sound the game asks for exists', () => {
  const code = files('../js/').join('\n'),
    asked = new Set(
      [
        ...code.matchAll(/(?:sound|audio\.play|\bplay|snd)\('([a-z]\w*)'/g),
        ...code.matchAll(/'sfx', \{ name: '(\w+)'/g),
      ].map((m) => m[1]),
    );
  assert.ok(asked.size > 25, `only found ${asked.size}`);
  const gone = [...asked].filter((n) => !FX[n] && !TUNELETS[n]);
  assert.deepEqual(gone, []);
});
test('effects come out whole, and none is silent', () => {
  for (const [k, f] of Object.entries(FX))
    for (let n = 0; n < Math.min(2, f[1]); n++)
      for (const bad of CREATURE.has(k) ? [0, 1] : [0]) {
        const p = fine(effect(k, n, bad));
        assert.ok(p > 0.5 && p <= 0.86, `${k} ${n} peaks at ${p}`);
      }
  assert.ok(fine(surf()) > 0.5);
});
test('instruments come out whole, and the worker can make each one', () => {
  for (const k of Object.keys(BAND)) {
    assert.ok(k in LEVEL && k in SIDE, `${k} has no place in the mix`);
    for (const m of HANDS.has(k) ? [0, 3] : [36, 60, 84]) {
      const p = fine(make(['n', k, m, 0.6])[0]);
      assert.ok(p > 0.2 && p < 1, `${k} ${m} peaks at ${p}`);
    }
  }
  assert.equal(room().length, 2);
});
test('instruments are in tune', () => {
  const amp = (b, f) => {
    let c = 0,
      s = 0;
    for (let i = 0; i < 24000; i++) {
      const w = 0.5 - 0.5 * Math.cos((6.28318 * i) / 24000),
        x = b[2000 + i] * w,
        p = (6.283185307 * f * i) / SR;
      c += x * Math.cos(p);
      s += x * Math.sin(p);
    }
    return Math.hypot(c, s);
  };
  for (const k of ['thumb', 'string', 'bass', 'glass', 'flute'])
    for (const m of [48, 63, 78]) {
      const b = BAND[k](m, 1.5, 0.7);
      let best = -99,
        top = 0;
      for (let c = -42; c <= 42; c += 6) {
        const v = amp(b, hz(m) * 2 ** (c / 1200));
        if (v > top) {
          top = v;
          best = c;
        }
      }
      assert.ok(Math.abs(best) <= 12, `${k} at ${m} is ${best} cents out`);
    }
});
test('every line fills its bars', () => {
  for (const { name, line, beats, chords, hands, arp } of allLines()) {
    assert.equal(line.length, 8, name);
    assert.equal(chords.length, 8, name);
    assert.equal(arp.length, beats, name);
    for (const [i, b] of line.entries())
      assert.equal(
        b.reduce((a, n) => a + n[1], 0),
        beats,
        `${name}, bar ${i + 1}`,
      );
    for (const h of hands) for (const s of Object.values(h)) assert.equal(s.length, beats, name);
  }
});
test('long notes sit well on the chord under them', () => {
  const rough = [];
  for (const { name, line, beats, chords } of allLines())
    for (const [i, b] of line.entries()) {
      let s = 0;
      for (const [d, len] of b) {
        const C = [chords[i]].flat(),
          c = C[s * 2 >= beats && C[1] !== undefined ? 1 : 0];
        if (d !== null && len >= 3) {
          const q = (((d - c) % 7) + 7) % 7;
          if (![0, 2, 4, 1, 5, 6].includes(q)) rough.push(`${name} bar ${i + 1}: ${d} over ${c}`);
        }
        s += len;
      }
    }
  assert.deepEqual(rough, []);
});
test('music plays in every place and mood, without piling up', () => {
  const r = roll(11);
  for (const isle of Object.keys(TUNES))
    for (const mood of [
      { align: 0.8 },
      { align: -0.8 },
      { align: 0, night: true },
      { align: 0.2, storm: 1 },
      { fight: 1, heat: 0.9 },
      { giant: 1 },
      { place: 'room' },
      { place: 'title' },
      { place: 'knots', undone: 3 },
      { place: 'dream', align: 0.6 },
      { place: 'dream', align: -0.8 },
      { quiet: 1 },
      {
        align: 0.6,
        tune: [
          [0, 1],
          [2, 1],
          [4, 6],
        ],
      },
    ]) {
      const st = fresh();
      let n = 0,
        most = 0;
      for (let b = 0; b < 130; b++) {
        const x = bar(st, { isle, size: 2, ...mood }, r);
        assert.ok(x.pace > 0.1 && x.pace < 0.5);
        n += x.notes.length;
        most = Math.max(most, x.notes.length);
        for (const o of x.notes) {
          assert.ok(BAND[o.i], o.i);
          assert.ok(Number.isFinite(o.m) && Number.isFinite(o.t) && o.v > 0 && o.v < 1.1 && o.d > 0, JSON.stringify(o));
          if (!HANDS.has(o.i)) assert.ok(o.m >= 30 && o.m <= 96, `${isle} ${o.i} ${o.m}`);
        }
      }
      if (mood.quiet) assert.equal(n, 0);
      else {
        assert.ok(n > 300, `${isle} ${JSON.stringify(mood)} ${n}`);
        assert.ok(most < 46, `${isle} ${JSON.stringify(mood)}: ${most} notes in a bar`);
      }
    }
});
test('a stand-in for a note is never more than a semitone off, or too short', () => {
  for (const i of Object.keys(BAND))
    for (let m = 36; m < 90; m++)
      for (const d of [0.1, 0.5, 1.3, 4]) {
        const q = pick(i, HANDS.has(i) ? m % 4 : m, d);
        if (HANDS.has(i)) assert.equal(q.rate, 1);
        else {
          assert.ok(Math.abs(q.m0 - m) <= 1);
          assert.ok(!HELD.has(i) || q.d0 >= d);
        }
      }
});
test('a tune somebody made up is cut into bars that fill', () => {
  const r = roll(5);
  for (let k = 0; k < 60; k++) {
    const t = Array.from({ length: 4 + Math.floor(r() * 20) }, () => [
      r() < 0.2 ? null : Math.floor(r() * 9),
      1 + Math.floor(r() * 4),
    ]);
    for (const L of [6, 7, 8, 10])
      for (let b = 0; b < 8; b++)
        assert.equal(
          yours(t, b, L).reduce((a, n) => a + n[1], 0),
          L,
        );
  }
});
test('kind and wicked play the same tune in different scales', () => {
  for (const T of Object.values(TUNES)) assert.notDeepEqual(MODES[T.mode], MODES[T.bad]);
});
