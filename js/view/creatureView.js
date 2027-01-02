// The creature's body. One jointed sculpture per species; alignment, age, food and exercise all
// reshape it continuously, so you can watch a sweet thing turn wicked (or the other way around).
import * as THREE from 'three';
import { clamp, lerp, damp, dampAngle, makeRng, smoothstep } from '../util.js';
import { FINERY_MODELS } from './finery.js';
import { sculpt, graft, scatter, makeSkeleton, coatMaterial } from './sculpt.js';
import { PAINTS, TINTS } from '../sim/play.js';
import { RingsView } from './ringsView.js';

const PALETTES = {
  brambuck: {
    evil: { main: '#2b2130', belly: '#4d3338', accent: '#5d1720', glow: '#ff5a1f', horn: '#17121a', eye: '#ffb02e' },
    mid: { main: '#8f6a47', belly: '#dcc59c', accent: '#6b8a48', glow: '#ffe2a8', horn: '#6d5138', eye: '#fdf6e8' },
    good: { main: '#e8b86f', belly: '#fff2d8', accent: '#8ccf6b', glow: '#ffe9a6', horn: '#c79a62', eye: '#ffffff' },
  },
  puddlefin: {
    evil: { main: '#152a33', belly: '#3c4a45', accent: '#6b1f63', glow: '#8dff3f', horn: '#0d1719', eye: '#c8ff4a' },
    mid: { main: '#4a9a9d', belly: '#cfeadd', accent: '#e07d8c', glow: '#c9fff4', horn: '#d98391', eye: '#fdf9ee' },
    good: { main: '#8fe3d6', belly: '#ffffff', accent: '#ff9fb6', glow: '#d6fff6', horn: '#ffb5c5', eye: '#ffffff' },
  },
  owlmoth: {
    evil: { main: '#231b36', belly: '#443349', accent: '#7c1836', glow: '#cf4dff', horn: '#130e1c', eye: '#ff5470' },
    mid: { main: '#7d6fae', belly: '#e7dded', accent: '#d8a44c', glow: '#f0e0ff', horn: '#c6924a', eye: '#fff9ec' },
    good: { main: '#c9bbf4', belly: '#fffaf0', accent: '#ffd166', glow: '#fff0bf', horn: '#f3c96b', eye: '#ffffff' },
  },
  // These three have a horn color and a lit color in the coat itself (see graft).
  kettleback: {
    evil: {
      main: '#33191a',
      belly: '#5e2618',
      accent: '#2a1214',
      glow: '#ff9a14',
      horn: '#141016',
      eye: '#ffd53a',
      lit: '#ff5a0a',
    },
    mid: {
      main: '#a9604c',
      belly: '#efc592',
      accent: '#8d5b4c',
      glow: '#ffd9a0',
      horn: '#46434f',
      eye: '#fdf3e4',
      lit: '#ff9440',
    },
    good: {
      main: '#eeb48e',
      belly: '#fff1da',
      accent: '#e08c5a',
      glow: '#ffdf9c',
      horn: '#d9854a',
      eye: '#ffffff',
      lit: '#ffb556',
    },
  },
  drowsel: {
    evil: {
      main: '#2b3546',
      belly: '#586675',
      accent: '#18202c',
      glow: '#6fe6ff',
      horn: '#d3f3fd',
      eye: '#a5f2ff',
      lit: '#8feaff',
    },
    mid: {
      main: '#8b7f80',
      belly: '#d9ccc0',
      accent: '#5f84ab',
      glow: '#e8f4ff',
      horn: '#77707a',
      eye: '#fdf8f0',
      lit: '#bfe6ff',
    },
    good: {
      main: '#f7ece2',
      belly: '#ffffff',
      accent: '#a6d2f3',
      glow: '#eaf8ff',
      horn: '#cfe6f8',
      eye: '#ffffff',
      lit: '#cfefff',
    },
  },
  gloamhare: {
    evil: {
      main: '#2e2b26',
      belly: '#565139',
      accent: '#6b5a1c',
      glow: '#d8e63a',
      horn: '#171411',
      eye: '#e6f25a',
      lit: '#c3d61f',
    },
    mid: {
      main: '#96687a',
      belly: '#efd8c8',
      accent: '#3b8796',
      glow: '#a8f5dc',
      horn: '#4b3550',
      eye: '#fff7ec',
      lit: '#5fe0c0',
    },
    good: {
      main: '#eba6b4',
      belly: '#fff3e2',
      accent: '#45b8c9',
      glow: '#b9ffe6',
      horn: '#8f5688',
      eye: '#ffffff',
      lit: '#8ffbdc',
    },
  },
};
const cA = new THREE.Color(),
  cB = new THREE.Color();
export function tint(out, pal, key, a) {
  cA.set(pal.mid[key]);
  cB.set(a < 0 ? pal.evil[key] : pal.good[key]);
  return out.copy(cA).lerp(cB, Math.pow(Math.abs(a), 0.8));
}

const JOINTS = [
  ['root', null, [0, 0, 0]],
  ['hips', 'root', [0, 0.95, 0]],
  ['spine', 'hips', [0, 1.15, 0]],
  ['belly', 'spine', [0, 1.14, 0.06]],
  ['chest', 'spine', [0, 1.45, 0]],
  ['ribs', 'chest', [0, 1.5, 0]],
  ['neck', 'chest', [0, 1.8, 0.02]],
  ['head', 'neck', [0, 2.0, 0.04]],
  ['tail1', 'hips', [0, 0.95, -0.3]],
  ['tail2', 'tail1', [0, 0.7, -0.72]],
];
for (const [s, k] of [
  ['L', 1],
  ['R', -1],
])
  JOINTS.push(
    ['arm' + s, 'chest', [0.36 * k, 1.62, 0]],
    ['armF' + s, 'arm' + s, [0.52 * k, 1.48, 0.01]],
    ['fore' + s, 'arm' + s, [0.72 * k, 1.3, 0.03]],
    ['foreF' + s, 'fore' + s, [0.86 * k, 1.17, 0.06]],
    ['hand' + s, 'fore' + s, [1.0 * k, 1.04, 0.1]],
    ['leg' + s, 'hips', [0.22 * k, 0.88, 0]],
    ['shin' + s, 'leg' + s, [0.27 * k, 0.5, 0.04]],
    ['foot' + s, 'shin' + s, [0.28 * k, 0.14, 0]],
    ['ear' + s, 'head', [0.3 * k, 2.32, -0.02]],
  );

// The same joints in different places: [x, y, z] for the left side, mirrored for the right.
const FRAMES = {
  kettleback: {
    hips: [0, 0.56, -0.05],
    spine: [0, 0.78, -0.05],
    belly: [0, 0.84, 0.03],
    chest: [0, 1.08, -0.02],
    ribs: [0, 1.14, -0.02],
    neck: [0, 1.26, 0.16],
    head: [0, 1.32, 0.3],
    tail1: [0, 0.52, -0.5],
    tail2: [0, 0.44, -0.74],
    arm: [0.54, 1.14, 0.12],
    armF: [0.68, 1.02, 0.14],
    fore: [0.82, 0.88, 0.18],
    foreF: [0.9, 0.78, 0.21],
    hand: [0.98, 0.65, 0.26],
    leg: [0.33, 0.5, 0],
    shin: [0.37, 0.3, 0.03],
    foot: [0.38, 0.13, 0],
    ear: [0.33, 1.56, 0.36],
  },
  drowsel: {
    hips: [0, 0.72, 0],
    spine: [0, 0.94, 0],
    belly: [0, 0.98, 0.05],
    chest: [0, 1.28, 0],
    ribs: [0, 1.36, 0],
    neck: [0, 1.6, 0.02],
    head: [0, 1.76, 0.05],
    tail1: [0, 0.74, -0.34],
    tail2: [0, 0.74, -0.46],
    arm: [0.4, 1.46, 0],
    armF: [0.58, 1.32, 0.01],
    fore: [0.8, 1.14, 0.03],
    foreF: [0.95, 0.99, 0.06],
    hand: [1.16, 0.78, 0.11],
    leg: [0.24, 0.66, 0],
    shin: [0.28, 0.38, 0.03],
    foot: [0.29, 0.14, 0],
    ear: [0.24, 2.2, 0.02],
  },
  gloamhare: {
    hips: [0, 1.14, 0],
    spine: [0, 1.32, 0],
    belly: [0, 1.32, 0.04],
    chest: [0, 1.58, 0],
    ribs: [0, 1.64, 0],
    neck: [0, 1.88, 0.02],
    head: [0, 2.06, 0.05],
    tail1: [0, 1.1, -0.24],
    tail2: [0, 1.1, -0.4],
    arm: [0.27, 1.74, 0],
    armF: [0.42, 1.6, 0.01],
    fore: [0.6, 1.42, 0.03],
    foreF: [0.71, 1.29, 0.05],
    hand: [0.85, 1.13, 0.09],
    leg: [0.17, 1.06, 0],
    shin: [0.22, 0.62, 0.13],
    foot: [0.23, 0.13, -0.11],
    ear: [0.13, 2.44, 0],
  },
};
const jointsOf = (species) => {
  const F = FRAMES[species];
  return F
    ? JOINTS.map(([n, parent, p]) => {
        const k = n.at(-1) === 'R' ? -1 : 1,
          f = F[n] || F[n.slice(0, -1)];
        return [n, parent, f ? [f[0] * k, f[1], f[2]] : p];
      })
    : JOINTS;
};

// look: height of its gaze. legs: leg length against the first three. droop: how heavy its eyelids are at rest.
const SPEC = {
  brambuck: {
    eye: [0.19, 2.28, 0.3],
    eyeR: 0.118,
    mouth: [0, 2.0, 0.71],
    mouthW: 0.13,
    crown: [0, 2.46, 0],
    iris: '#7a4b22',
  },
  puddlefin: {
    eye: [0.36, 2.32, 0.27],
    eyeR: 0.125,
    mouth: [0, 2.06, 0.56],
    mouthW: 0.24,
    crown: [0, 2.44, 0.02],
    iris: '#1c5a6b',
    yaw: 0.45,
  },
  owlmoth: {
    eye: [0.18, 2.25, 0.335],
    eyeR: 0.15,
    mouth: [0, 2.02, 0.43],
    mouthW: 0.08,
    crown: [0, 2.58, 0],
    iris: '#c07a16',
  },
  kettleback: {
    eye: [0.225, 1.62, 0.655],
    eyeR: 0.088,
    mouth: [0, 1.355, 0.975],
    mouthW: 0.17,
    crown: [0, 1.79, 0.36],
    iris: '#b8701c',
    yaw: 0.34,
    look: 1.55,
    legs: 0.55,
    cell: 0.051,
    tall: 1.9,
  },
  drowsel: {
    eye: [0.14, 1.99, 0.375],
    eyeR: 0.09,
    mouth: [0, 1.8, 0.475],
    mouthW: 0.075,
    crown: [0, 2.3, 0.04],
    iris: '#3d6d9c',
    yaw: 0.16,
    look: 1.95,
    legs: 0.74,
    droop: 0.6,
    cell: 0.05,
    tall: 2.3,
  },
  gloamhare: {
    eye: [0.185, 2.31, 0.24],
    eyeR: 0.118,
    mouth: [0, 2.088, 0.572],
    mouthW: 0.085,
    crown: [0, 2.5, 0.03],
    iris: '#1f8574',
    yaw: 0.5,
    look: 2.25,
    legs: 1.15,
    droop: -0.22,
    tall: 2.6,
  },
};

// Bodies of the island creatures. Tone 3 is horn. Their plates, fur and ears are grafted on afterward.
const BLOBS = {
  kettleback(add, both) {
    add('hips', 0, [0, 0.58, -0.06], [0.56, 0.34, 0.5]);
    add('belly', 0, [0, 0.86, 0], [0.68, 0.5, 0.58]);
    add('belly', 1, [0, 0.77, 0.22], [0.5, 0.46, 0.46], { paint: 1.7 });
    add('ribs', 0, [0, 1.18, -0.04], [0.61, 0.36, 0.5]);
    add('ribs', 1, [0, 1.06, 0.24], [0.4, 0.3, 0.33], { paint: 1.4 });
    add('neck', 0, [0, 1.24, 0.12], 0.34, { b: [0, 1.36, 0.32], r2: 0.3 });
    add('head', 0, [0, 1.53, 0.42], [0.38, 0.27, 0.34]);
    add('head', 0, [0, 1.42, 0.72], [0.31, 0.19, 0.25], { melt: 0.1 });
    add('head', 1, [0, 1.3, 0.66], [0.27, 0.1, 0.25], { paint: 1.6 });
    add('tail1', 0, [0, 0.52, -0.46], 0.22, { b: [0, 0.42, -0.74], r2: 0.12 });
    both((s, k) => {
      add('head', 0, [0.24 * k, 1.44, 0.44], 0.2);
      add('arm' + s, 0, [0.53 * k, 1.14, 0.12], 0.225);
      add('armF' + s, 0, [0.6 * k, 1.09, 0.13], 0.215, { b: [0.81 * k, 0.9, 0.18], r2: 0.19 });
      add('foreF' + s, 0, [0.82 * k, 0.88, 0.18], 0.19, { b: [0.95 * k, 0.7, 0.25], r2: 0.195 });
      add('hand' + s, 3, [1.0 * k, 0.58, 0.28], [0.21, 0.175, 0.21], { melt: 0.07 });
      for (const [dx, dy, dz] of [
        [0.13, -0.1, 0.09],
        [0.13, -0.12, -0.04],
        [0, -0.1, 0.18],
      ])
        add('hand' + s, 3, [1.0 * k, 0.56, 0.28], 0.09, {
          b: [(1.0 + dx) * k, 0.56 + dy, 0.28 + dz],
          r2: 0.07,
          melt: 0.05,
        });
      add('leg' + s, 0, [0.32 * k, 0.5, 0], 0.29, { b: [0.37 * k, 0.32, 0.03], r2: 0.24 });
      add('shin' + s, 0, [0.37 * k, 0.3, 0.03], 0.235, { b: [0.38 * k, 0.15, 0], r2: 0.205 });
      add('foot' + s, 3, [0.38 * k, 0.125, -0.03], 0.155, { b: [0.42 * k, 0.115, 0.24], r2: 0.155, melt: 0.08 });
    });
  },
  drowsel(add, both) {
    add('hips', 0, [0, 0.76, -0.02], [0.44, 0.35, 0.4]);
    add('belly', 0, [0, 0.98, 0.04], [0.46, 0.44, 0.43]);
    add('belly', 1, [0, 0.94, 0.2], [0.33, 0.4, 0.32], { paint: 1.6 });
    add('ribs', 0, [0, 1.36, 0], [0.42, 0.33, 0.36]);
    add('neck', 0, [0, 1.5, 0], 0.27, { b: [0, 1.76, 0.05], r2: 0.26 });
    add('head', 0, [0, 1.99, 0.05], [0.36, 0.34, 0.35]);
    add('head', 1, [0, 1.94, 0.24], [0.26, 0.22, 0.18], { paint: 2.4, melt: 0.06 });
    add('head', 1, [0, 1.84, 0.36], [0.13, 0.095, 0.1], { paint: 1.6, melt: 0.07 });
    add('tail1', 0, [0, 0.74, -0.32], 0.17, { b: [0, 0.78, -0.5], r2: 0.13 });
    both((s, k) => {
      add('arm' + s, 0, [0.39 * k, 1.45, 0], 0.19);
      add('armF' + s, 0, [0.46 * k, 1.42, 0], 0.18, { b: [0.79 * k, 1.15, 0.03], r2: 0.155 });
      add('foreF' + s, 0, [0.8 * k, 1.14, 0.03], 0.155, { b: [1.12 * k, 0.82, 0.1], r2: 0.17 });
      add('hand' + s, 2, [1.25 * k, 0.67, 0.13], [0.235, 0.25, 0.2], { melt: 0.09 });
      add('hand' + s, 2, [1.14 * k, 0.68, 0.26], 0.1, { b: [1.05 * k, 0.6, 0.37], r2: 0.085, melt: 0.06 });
      add('leg' + s, 0, [0.23 * k, 0.65, 0], 0.25, { b: [0.27 * k, 0.4, 0.03], r2: 0.2 });
      add('shin' + s, 0, [0.28 * k, 0.38, 0.03], 0.2, { b: [0.29 * k, 0.17, 0], r2: 0.17 });
      add('foot' + s, 2, [0.29 * k, 0.12, -0.02], 0.135, { b: [0.32 * k, 0.11, 0.25], r2: 0.145, melt: 0.08 });
    });
  },
  gloamhare(add, both) {
    add('hips', 0, [0, 1.13, -0.02], [0.29, 0.26, 0.27]);
    add('belly', 0, [0, 1.32, 0.03], [0.28, 0.34, 0.265]);
    add('belly', 1, [0, 1.32, 0.12], [0.215, 0.34, 0.21], { paint: 1.6 });
    add('ribs', 0, [0, 1.63, 0], [0.29, 0.27, 0.26]);
    add('ribs', 1, [0, 1.6, 0.11], [0.19, 0.25, 0.19], { paint: 1.4 });
    add('neck', 0, [0, 1.76, 0], 0.16, { b: [0, 2.04, 0.05], r2: 0.155 });
    add('head', 0, [0, 2.26, 0.05], [0.285, 0.27, 0.31]);
    add('head', 1, [0, 2.17, 0.27], 0.16, { b: [0, 2.14, 0.47], r2: 0.105, paint: 1.3 });
    add('tail1', 1, [0, 1.12, -0.3], [0.15, 0.17, 0.15], { melt: 0.06 });
    both((s, k) => {
      add('head', 1, [0.12 * k, 2.12, 0.3], 0.13);
      add('head', 0, [0.13 * k, 2.44, 0], 0.09);
      add('arm' + s, 0, [0.26 * k, 1.73, 0], 0.125);
      add('armF' + s, 0, [0.3 * k, 1.7, 0], 0.115, { b: [0.59 * k, 1.43, 0.03], r2: 0.09 });
      add('foreF' + s, 0, [0.6 * k, 1.42, 0.03], 0.09, { b: [0.83 * k, 1.16, 0.09], r2: 0.105 });
      add('hand' + s, 3, [0.9 * k, 1.07, 0.11], [0.125, 0.12, 0.125], { melt: 0.06 });
      for (const [dx, dy, dz] of [
        [0.12, -0.12, 0.05],
        [0.11, -0.14, -0.04],
        [0.0, -0.1, 0.14],
      ])
        add('hand' + s, 3, [0.9 * k, 1.06, 0.11], 0.055, {
          b: [(0.9 + dx) * k, 1.06 + dy, 0.11 + dz],
          r2: 0.042,
          melt: 0.04,
        });
      add('leg' + s, 0, [0.17 * k, 1.05, 0], 0.205, { b: [0.22 * k, 0.66, 0.12], r2: 0.13 });
      add('shin' + s, 3, [0.22 * k, 0.63, 0.13], 0.12, { b: [0.23 * k, 0.2, -0.12], r2: 0.075 });
      add('foot' + s, 3, [0.23 * k, 0.1, -0.15], 0.085, { b: [0.27 * k, 0.085, 0.42], r2: 0.105, melt: 0.07 });
    });
  },
};

// Where a forearm or shin runs, so cuffs fit whoever wears them: { a, b, r, r2 } on the left side.
export const limb = (species, bone) => blobsFor(species, { [bone]: 1 }).find((q) => q.bone === 1 && q.b);
export { SPEC, spike, twig, flower };

function blobsFor(species, ix) {
  const q = [];
  const add = (bone, tone, a, r, more = {}) => q.push({ bone: ix[bone], tone, a, r, ...more });
  const both = (fn) => {
    fn('L', 1);
    fn('R', -1);
  };
  if (BLOBS[species]) {
    BLOBS[species](add, both);
    return q;
  }
  const slim = species === 'puddlefin' ? 0.92 : 1;
  add('hips', 0, [0, 0.97, -0.02], [0.4 * slim, 0.33, 0.36]);
  add('belly', 0, [0, 1.16, 0.06], [0.45 * slim, 0.42, 0.41]);
  add('belly', 1, [0, 1.13, 0.19], [0.35 * slim, 0.4, 0.33], { paint: 1.6 });
  add('ribs', 0, [0, 1.52, 0], [0.42 * slim, 0.32, 0.35]);
  add('ribs', 1, [0, 1.46, 0.14], [0.28, 0.28, 0.255], { paint: 1.4 });
  add('neck', 0, [0, 1.7, 0], 0.23, { b: [0, 1.98, 0.04], r2: 0.22 });
  both((s, k) => {
    add('arm' + s, 0, [0.34 * k, 1.61, 0], 0.17);
    add('armF' + s, 0, [0.42 * k, 1.56, 0], 0.165, { b: [0.7 * k, 1.32, 0.03], r2: 0.135 });
    add('foreF' + s, 0, [0.72 * k, 1.3, 0.03], 0.135, { b: [0.98 * k, 1.07, 0.09], r2: 0.15 });
    add('hand' + s, 2, [1.07 * k, 0.98, 0.12], [0.16, 0.14, 0.16], { melt: 0.07 });
    for (const [dx, dy, dz] of [
      [0.13, -0.11, 0.08],
      [0.15, -0.13, -0.02],
      [0.02, -0.12, 0.16],
    ])
      add('hand' + s, 2, [1.07 * k, 0.96, 0.12], 0.07, {
        b: [(1.07 + dx) * k, 0.96 + dy, 0.12 + dz],
        r2: 0.052,
        melt: 0.05,
      });
    add('leg' + s, 0, [0.22 * k, 0.86, 0], 0.24, { b: [0.27 * k, 0.52, 0.04], r2: 0.17 });
    add('shin' + s, 0, [0.27 * k, 0.5, 0.04], 0.165, { b: [0.28 * k, 0.17, 0], r2: 0.14 });
    add('foot' + s, 2, [0.28 * k, 0.11, -0.03], 0.12, { b: [0.31 * k, 0.1, 0.24], r2: 0.125, melt: 0.08 });
  });
  if (species === 'brambuck') {
    add('head', 0, [0, 2.22, 0.04], [0.35, 0.33, 0.36]);
    add('head', 1, [0, 2.1, 0.3], 0.2, { b: [0, 2.06, 0.6], r2: 0.145 });
    add('ribs', 2, [0, 1.72, -0.12], [0.46, 0.2, 0.31], { paint: 1.5 });
    add('spine', 2, [0, 1.38, -0.3], [0.24, 0.32, 0.13], { paint: 1.4 });
    add('tail1', 1, [0, 1.0, -0.32], 0.15, { b: [0, 1.16, -0.6], r2: 0.1 });
    both((s, k) => {
      add('head', 0, [0.2 * k, 2.12, 0.18], 0.17);
      add('ear' + s, 0, [0.52 * k, 2.36, -0.03], [0.25, 0.085, 0.13], { melt: 0.06 });
      add('ear' + s, 1, [0.53 * k, 2.35, 0.03], [0.18, 0.05, 0.09], { melt: 0.04, paint: 1.6 });
    });
  } else if (species === 'puddlefin') {
    add('head', 0, [0, 2.17, 0.08], [0.53, 0.31, 0.4]);
    add('head', 1, [0, 2.05, 0.28], [0.4, 0.2, 0.28], { paint: 1.4 });
    both((s, k) => {
      add('head', 0, [0.35 * k, 2.32, 0.2], 0.14);
    });
    add('tail1', 0, [0, 0.93, -0.26], 0.23, { b: [0, 0.66, -0.78], r2: 0.15 });
    add('tail2', 0, [0, 0.66, -0.78], 0.15, { b: [0, 0.64, -1.3], r2: 0.09 });
    add('tail2', 2, [0, 0.72, -1.24], [0.045, 0.3, 0.38], { melt: 0.07 });
    add('ribs', 2, [0, 1.6, -0.4], [0.045, 0.34, 0.2], { melt: 0.07 });
  } else {
    add('head', 0, [0, 2.22, 0.02], [0.46, 0.42, 0.4]);
    both((s, k) => {
      add('head', 1, [0.18 * k, 2.23, 0.22], [0.22, 0.24, 0.18], { paint: 1.7, melt: 0.06 });
      add('ear' + s, 0, [0.34 * k, 2.55, -0.02], 0.13, { b: [0.46 * k, 2.76, -0.06], r2: 0.045, melt: 0.09 });
    });
    add('neck', 1, [0, 1.82, 0.03], [0.45, 0.17, 0.38], { paint: 1.4 });
    add('tail1', 2, [0, 0.86, -0.46], [0.23, 0.075, 0.3], { melt: 0.09 });
  }
  return q;
}

// ---- plates, fur and ears: [neutral, kind, wicked] shapes grafted onto the sculpted body ----------
const unit = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const from = (p, s, a, t, b, n, c) => [
  p[0] + s[0] * a + t[0] * b + n[0] * c,
  p[1] + s[1] * a + t[1] * b + n[1] * c,
  p[2] + s[2] * a + t[2] * b + n[2] * c,
];
const mix3 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
// A fat lock of fur, a leaf or a thorn. Each mood is { d: direction, l: length, r: width, bend: where the tip is
// pulled, flat, full: how late it tapers, round: under 1 blunts the tip }.
function tuft(p, moods, more) {
  const fr = moods.map((q) => {
    const d = unit(q.d),
      s = unit(cross(Math.abs(d[1]) > 0.95 ? [0, 0, 1] : [0, 1, 0], d));
    return { ...q, d, s, t: cross(d, s) };
  });
  return {
    nu: 7,
    nv: 5,
    at(u, v, m) {
      const q = fr[m],
        a = u * 6.2832,
        w = v === 1 ? 0 : q.r * (1 - v ** (q.full ?? 2.2)) ** (q.round ?? 1) * (0.78 + 0.5 * v),
        o = from(p, q.s, Math.cos(a) * w, q.t, Math.sin(a) * w * (q.flat ?? 0.6), q.d, q.l * v);
      return q.bend ? from(o, q.bend, v * v, q.d, 0, q.d, 0) : o;
    },
    ...more,
  };
}
// A pot turned upside down: foot ring on top, thick rolled rim. n points out of the body, w across, l along it.
const POT = [
  [0.72, 0.05],
  [1, -0.14],
  [1.06, -0.14],
  [1.08, 0.1],
  [1.08, 0.1],
  [0.94, 0.16],
  [0.94, 0.16],
  [0.86, 0.52],
  [0.66, 0.84],
  [0.44, 0.95],
  [0.44, 0.95],
  [0.41, 1.16],
  [0.28, 1.16],
  [0.25, 0.98],
  [0, 1],
]; // doubled points make creases
function pot(c, n, { w, l, h, wrap = 0.7, seed = 0, wild = 1 }, more) {
  n = unit(n);
  const X = [1, 0, 0],
    S = cross(n, X),
    nu = 20,
    rnd = makeRng(seed + 3),
    jag = [...Array(nu)].map((_, i) => (i % 2 ? 0.12 : -0.1) + (rnd() - 0.5) * 0.24),
    split = 5 + Math.floor((rnd() - 0.5) * 7);
  return {
    nu,
    nv: POT.length - 1,
    at(u, v, m) {
      const i = Math.round(u * nu),
        j = Math.round(v * (POT.length - 1)),
        a = u * 6.2832;
      let [r, y] = POT[j],
        lift = 0,
        k = 1;
      if (m === 1) {
        k = 1.05;
        y *= 1.12;
      }
      if (m === 2) {
        // broken open, tipped up at the back edge, its foot ring drawn into a peak
        const edge = clamp((r - 0.35) / 0.6);
        r *= 1 + jag[i] * edge * 1.3;
        if (i === split) r *= 1 - 0.55 * edge;
        if (Math.abs(i - split) === 1) r *= 1 - 0.18 * edge;
        lift = Math.max(0, Math.sin(a)) * r * l * 0.75 * wild;
        if (j > 8) {
          y = [1.1, 1.1, 1.6, 2.0, 2.3, 2.6][j - 9];
          r *= [0.9, 0.9, 0.66, 0.5, 0.3, 0][j - 9];
        }
        y *= 1.1 + 0.4 * wild;
        k = 0.98;
      }
      const x = Math.cos(a) * r * w * k;
      return from(c, X, x, S, Math.sin(a) * r * l * k, n, y * h + lift - x * x * wrap);
    },
    tone: [0, 0, 0],
    ...more,
  };
}
const VENTS = [
  [0.47, 1.4, 0.4, 0.06, 0.08, 0.18],
  [0.62, 1.29, 0.7, 0, 0.058, 0.12],
  [-0.54, 1.37, -0.5, 0.03, 0.07, 0.15],
]; // x, y, lean, z, width, height
const GRAFTS = {
  kettleback(g, ix) {
    const out = [],
      P = (bone, c, n, o, more) => out.push(pot(c, n, { seed: out.length * 7, ...o }, { bone: ix[bone], ...more }));
    P('tail1', [0, 0.44, -0.68], [0, 0.4, -1], { w: 0.25, l: 0.17, h: 0.1 });
    P('hips', [0, 0.6, -0.52], [0, 0.25, -1], { w: 0.54, l: 0.27, h: 0.17, wrap: 0.66 });
    P('spine', [0, 0.87, -0.52], [0, 0.4, -1], { w: 0.72, l: 0.33, h: 0.21, wrap: 0.56 });
    P('chest', [0, 1.18, -0.45], [0, 0.66, -1], { w: 0.8, l: 0.36, h: 0.23, wrap: 0.48 });
    P('chest', [0, 1.52, -0.22], [0, 1.1, -0.8], { w: 0.78, l: 0.38, h: 0.25, wrap: 0.36 });
    P('head', [0, 1.575, 0.87], [0, 1, 0.42], { w: 0.17, l: 0.12, h: 0.075, wrap: 1.4, wild: 0.5 });
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ])
      P('arm' + s, [0.57 * k, 1.27, 0.12], [0.22 * k, 1, 0.12], { w: 0.25, l: 0.25, h: 0.15, wrap: 1.1, wild: 0.7 });
    P('head', [0, 1.755, 0.36], [0, 1, 0.1], { w: 0.25, l: 0.24, h: 0.11, wrap: 0.9, wild: 0.35 });
    // Little steam vents, no two alike.
    for (const [x, y, lean, z, r, h] of VENTS) {
      const n = unit([lean, 1, -0.25]),
        s = unit(cross([0, 0, 1], n)),
        t = cross(n, s),
        row = [
          [0.95, 0],
          [0.8, 0.55],
          [1.15, 0.8],
          [1.2, 1],
          [0.8, 1],
          [0.6, 0.6],
          [0, 0.55],
        ];
      out.push({
        bone: ix.chest,
        nu: 9,
        nv: 6,
        tone: [0, 0, 0],
        fx: (u, v) => (v > 0.75 ? [0.5, 0.9, 0] : [0, 0, 0]),
        at(u, v, m) {
          const [q, y] = row[Math.round(v * 6)],
            a = u * 6.2832,
            j = Math.round(u * 9);
          return from(
            [x, y0(m), z],
            s,
            Math.cos(a) * q * r,
            t,
            Math.sin(a) * q * r,
            n,
            y * h * (m === 2 ? 1.7 + (j % 3) * 0.35 : 1),
          );
        },
      });
      const y0 = () => y - 0.03;
    }
    // Ears like jug handles.
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ])
      out.push({
        bone: ix['ear' + s],
        nu: 16,
        nv: 7,
        tone: [1, 0, 0],
        fx: [0, 0, 0.7],
        at(u, v, m) {
          const a = v * 6.2832,
            b = u * 6.2832,
            tip = Math.max(0, Math.cos(b - 0.7)),
            R = 0.1 + (m === 2 ? 0.2 * tip ** 6 : 0),
            r = [0.036, 0.042, 0.028][m],
            q = R + Math.cos(a) * r;
          return [
            (0.385 + Math.cos(b) * q * (Math.cos(b) > 0 ? 1.15 : 0.6)) * k,
            1.56 + Math.sin(b) * q * 1.4,
            0.36 + Math.sin(a) * r * 1.5 * k,
          ];
        },
      });
    return [
      out,
      {
        fx: (x, y, z, n) => {
          const b = clamp((n[1] * 0.4 - n[2] - 0.1) * 1.6) * clamp((y - 0.4) * 4) * clamp((-0.1 - z) * 5);
          return [b * 0.3, b * 1.3, 0];
        },
      },
    ];
  },
  drowsel(g, ix) {
    const rnd = makeRng(11),
      out = [],
      face = (x, y, z) => y > 1.7 && z > 0.17 && Math.hypot(x / 0.31, (y - 1.93) / 0.28) < 1,
      tone = (a) => (u, v) => mix3(a, [a[0] * 0.3, 1 - a[0] * 0.3, 0], v * v);
    const hair = scatter(
      g,
      0.15,
      (x, y, z, n) =>
        y > 0.3 &&
        Math.abs(x) < 1.08 &&
        !(Math.abs(x) > 0.98 && y < 0.92) &&
        !face(x, y, z) &&
        !(z > 0.24 && y < 1.22 && y > 0.56 && Math.abs(x) < 0.21),
    );
    for (const h of hair) {
      const [x, y, z] = h.p,
        n = h.n,
        mane = y > 1.55 && Math.abs(x) < 0.55 ? 1 : 0,
        side = [(rnd() - 0.5) * 0.5, 0, (rnd() - 0.5) * 0.5],
        big = 0.86 + rnd() * 0.34 + mane * 0.28,
        p = from(h.p, n, -0.05, n, 0, n, 0);
      // Lies along the body, falling away from the crown, and parts around the face so it can peer through.
      const c = unit([x + side[0] * 0.2, 0, z - 0.04 + (mane && z > 0 ? -0.34 : 0)]),
        fall = unit([
          c[0] * Math.max(0.12, n[1]) + side[0] * 0.3,
          -1.05 + Math.max(0, n[1]),
          c[2] * Math.max(0.12, n[1]) + side[2] * 0.3,
        ]),
        part = mane && z > 0.02 ? [Math.sign(x || 1) * 0.55, (y - 1.9) * 0.9, -0.5] : [0, 0, 0];
      const way = (out, down) => [
          n[0] * out + fall[0] * down + part[0],
          n[1] * out + fall[1] * down + part[1],
          n[2] * out + fall[2] * down + part[2],
        ],
        paint = z > 0.2 && y < 1.3 ? 0.55 : 1,
        top = 1 - 0.5 * clamp((y - 2.12) / 0.14); // flatter on the crown, so hats sit down
      out.push(
        tuft(
          p,
          [
            {
              d: way(0.6 * top, 0.95),
              l: 0.27 * big * (0.4 + 0.6 * top),
              r: 0.112 * big,
              bend: [0, 0.03, 0],
              flat: 0.62,
              full: 2.4,
              round: 0.8,
            },
            {
              d: way(1.05 * top, 0.55),
              l: 0.235 * big * (0.4 + 0.6 * top),
              r: 0.15 * big * (0.5 + 0.5 * top),
              bend: [0, 0.05, 0],
              flat: 0.85,
              full: 2.6,
              round: 0.55,
            },
            { d: way(0.36, 1.1), l: 0.38 * big, r: 0.085 * big, bend: [0, -0.09, 0], flat: 0.5, full: 1.3 },
          ],
          {
            like: h.i,
            tone: tone([paint, 1 - paint, 0]),
            fx: (u, v) => [0, 0, v > 0.6 ? (v - 0.6) * 1.9 : 0],
            soft: 1.5,
            out: n,
          },
        ),
      );
    }
    return [out, {}];
  },
  gloamhare(g, ix) {
    const rnd = makeRng(5),
      out = [];
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ]) {
      // Tall leaf-shaped ears, cupped forward. Wicked ones are bitten and split.
      const bite = [
        [0.34, 1],
        [0.58, -1],
        [0.74, 1],
      ].map(([v, e]) => [v + (k < 0 ? 0.07 : 0), e * k]);
      out.push({
        bone: ix['ear' + s],
        nu: 12,
        nv: 18,
        tone: (u, v) => {
          const inside = Math.sin(u * 6.2832) < -0.2 ? 1 : 0;
          return mix3(mix3([1, 0, 0], [0.4, 0.6, 0], inside), [0.05, 0, 0], clamp((v - 0.3) / 0.5));
        },
        fx: (u, v) => {
          const t = clamp((v - 0.7) / 0.2);
          return [t * 0.9, t * 0.5, clamp((v - 0.3) * 1.2)];
        },
        at(u, v, m) {
          const a = u * 6.2832,
            L = [1.12, 1.3, 1.0][m],
            out = [0.32, 0.36, 0.52][m];
          let w =
            [0.13, 0.15, 0.12][m] *
            (0.42 + 0.95 * Math.sin(Math.min(1, v * 1.02) ** 0.85 * 3.05)) *
            (v > 0.98 ? 0.1 : 1);
          const c = Math.cos(a),
            sn = Math.sin(a);
          if (m === 2) for (const [bv, e] of bite) if (c * e > 0.1) w *= 1 - 0.8 * Math.exp(-(((v - bv) / 0.045) ** 2));
          return [
            (0.14 + 0.05 * v + out * v * v) * k + c * w,
            2.42 + L * v - c * k * w * out * v,
            -0.02 - [0.16, 0.1, 0.3][m] * v * v - sn * 0.034 * (1 - v * 0.5) + c * c * w * 0.55,
          ];
        },
      });
      // Shelf mushrooms on one shoulder and the other hip, in tiers.
      const up = [-0.72 * k, 0.69, 0],
        out2 = [0.69 * k, 0.72, 0];
      for (const [bone, c, q, n, x] of k > 0
        ? [
            ['armL', [0.375, 1.75, -0.02], 1, up, out2],
            ['armL', [0.45, 1.665, 0.02], 0.8, up, out2],
            ['armL', [0.515, 1.59, -0.03], 0.58, up, out2],
            ['hips', [0.17, 1.2, -0.17], 0.8, [0.1, 1, -0.2], [0.7, 0, -0.7]],
          ]
        : [
            ['hips', [-0.18, 1.29, -0.15], 0.85, [-0.1, 1, -0.2], [-0.75, 0, -0.65]],
            ['hips', [-0.21, 1.17, -0.17], 1.1, [-0.1, 1, -0.2], [-0.7, 0, -0.7]],
            ['hips', [-0.17, 1.06, -0.18], 0.7, [-0.1, 1, -0.2], [-0.6, 0, -0.8]],
            ['armR', [-0.39, 1.735, -0.02], 0.8, up, out2],
          ]) {
        const t = cross(n, x),
          rows = [
            [0, -0.34],
            [0.5, -0.24],
            [0.9, -0.06],
            [1.05, 0.04],
            [1.02, 0.15],
            [0.82, 0.24],
            [0.76, 0.25],
            [0.5, 0.34],
            [0.44, 0.35],
            [0.2, 0.42],
            [0, 0.44],
          ];
        out.push({
          bone: ix[bone],
          nu: 20,
          nv: 10,
          tone: (u, v) =>
            [
              [0, 1, 0],
              [0, 1, 0],
              [0, 1, 0],
              [0, 1, 0],
              [0, 0.9, 0.1],
              [0, 0.35, 0.65],
              [0, 0, 1],
              [0, 0, 1],
              [0, 0, 0.45],
              [0, 0, 0.35],
              [0, 0, 0.3],
            ][Math.round(v * 10)],
          fx: (u, v) => (v < 0.45 ? [v < 0.15 ? 0.25 : 0.7, 0.6, 0] : [0, 0, 0.7]),
          at(u, v, m) {
            const a = u * 6.2832,
              [r, y] = rows[Math.round(v * 10)],
              z = [0.185, 0.235, 0.185][m] * q,
              w = m === 2 ? 1 + 0.3 * Math.sin(a * 5 + q * 9) * r : 1 + 0.07 * Math.sin(a * 6 + q * 9) * r;
            return from(
              c,
              x,
              Math.cos(a) * r * z * w * 1.1,
              t,
              Math.sin(a) * r * z * w,
              n,
              (y + 0.09 * Math.sin(a * 5 + q * 7) * r * r) * z,
            );
          },
        });
      }
    }
    // The ruff: three rows of soft leaves. Kind it fans out, wicked it turns to thorns.
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 13; i++) {
        const a = ((i + row * 0.5) / 13) * 6.2832,
          sx = Math.sin(a),
          cz = Math.cos(a),
          j = 0.85 + rnd() * 0.3,
          r = [0.17, 0.2, 0.16][row],
          p = [sx * r, 1.84 - row * 0.03 + (row === 2 ? 0.1 : 0) - cz * 0.03, cz * r + 0.01],
          down = [-0.85, -0.45, -0.1][row];
        out.push(
          tuft(
            p,
            [
              { d: [sx, down * 0.85, cz], l: 0.32 * j, r: 0.092, bend: [0, -0.09, 0], flat: 0.45 },
              { d: [sx, down * 0.55 + 0.05, cz], l: 0.37 * j, r: 0.105, bend: [0, -0.1, 0], flat: 0.45, full: 3 },
              {
                d: [sx, down * 0.4 + 0.25 + (rnd() - 0.5) * 0.5, cz],
                l: 0.36 * j * (i % 2 ? 1.15 : 0.75),
                r: 0.05,
                bend: [sx * 0.03, 0.05, cz * 0.03],
                flat: 0.8,
                full: 1.1,
              },
            ],
            {
              bone: ix.neck,
              tone: (u, v) => mix3([0.35, 0.65, 0], [0, 1, 0], v),
              fx: (u, v) => [0, 0, 0.35 + v * 0.65],
              soft: 0.5,
              out: [sx * 0.8, 0.5, cz * 0.8],
            },
          ),
        );
      }
    // A puff of a tail, and a tousled lock between the ears.
    for (let i = 0; i < 9; i++) {
      const a = i * 2.4,
        q = i / 9,
        d = [Math.cos(a) * 0.8, Math.sin(a) * 0.8 + 0.2, -0.5 - q * 0.8];
      out.push(
        tuft(
          [d[0] * 0.07, 1.12 + d[1] * 0.07, -0.32 + d[2] * 0.05],
          [
            { d, l: 0.17, r: 0.085, flat: 0.8 },
            { d, l: 0.22, r: 0.11, flat: 0.9, full: 3 },
            { d, l: 0.25, r: 0.04, full: 1.1 },
          ],
          { bone: ix.tail1, tone: [0.1, 0.9, 0], fx: [0, 0, 0.8], soft: 0.5, out: unit(d) },
        ),
      );
    }
    for (let i = 0; i < 5; i++) {
      const x = (i - 2) * 0.045,
        d = [x * 5, 1, 0.6 - Math.abs(i - 2) * 0.2];
      out.push(
        tuft(
          [x, 2.48, 0.06],
          [
            { d, l: 0.17, r: 0.05, bend: [0, -0.05, 0.05] },
            { d, l: 0.22, r: 0.065, bend: [0, -0.07, 0.07], full: 3 },
            { d: [x * 9, 1, -0.6], l: 0.22, r: 0.035, full: 1.1 },
          ],
          { bone: ix.head, tone: [0.7, 0.3, 0], fx: [0, 0, 0.8], soft: 0.4, out: unit(d) },
        ),
      );
    }
    return [out, {}];
  },
};

const bodyCache = {};
function bodyGeometry(species, ix) {
  return (bodyCache[species] ||= (() => {
    const g = sculpt(blobsFor(species, ix), { cell: SPEC[species].cell ?? 0.046, melt: 0.13 });
    return GRAFTS[species] ? graft(g, ...GRAFTS[species](g, ix)) : g;
  })());
}

// ---- parts that hang off the body --------------------------------------------------------------
const mat = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
function spike(r, h, bend = 0.25) {
  const g = new THREE.ConeGeometry(r, h, 7, 5);
  g.translate(0, h / 2, 0);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / h;
    p.setZ(i, p.getZ(i) - bend * h * y * y);
  }
  g.computeVertexNormals();
  return g;
}
function twig(points, r0, r1) {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
  const g = new THREE.TubeGeometry(curve, 14, 1, 7);
  const p = g.attributes.position,
    c = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    const t = Math.floor(i / 8) / 14;
    curve.getPointAt(Math.min(1, t), c);
    const r = lerp(r0, r1, t);
    p.setXYZ(i, c.x + (p.getX(i) - c.x) * r, c.y + (p.getY(i) - c.y) * r, c.z + (p.getZ(i) - c.z) * r);
  }
  g.computeVertexNormals();
  return g;
}
// Bake a group's meshes into one mesh per material, so small details don't each cost a draw call.
// With `paint`, colors move into the vertices and everything shares one material; userData.fx (see painted) goes along.
let paintMat = null;
const NONE = [0, 0, 0],
  NO_SLOTS = [],
  TOKENED = [
    [2, 'tide'],
    [3, 'glass'],
  ];
export function fuse(group, paint = false) {
  group.updateMatrixWorld(true);
  const back = group.matrixWorld.clone().invert(),
    sets = new Map(),
    m4 = new THREE.Matrix4();
  group.traverse((o) => {
    if (!o.isMesh) return;
    const key = paint
      ? (paintMat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }))
      : o.material;
    if (!sets.has(key)) sets.set(key, []);
    sets.get(key).push({
      g: o.geometry.clone().applyMatrix4(m4.multiplyMatrices(back, o.matrixWorld)),
      c: o.material.color,
      f: o.userData.fx,
    });
  });
  group.clear();
  for (const [material, list] of sets) {
    const pos = [],
      nor = [],
      col = [],
      idx = [],
      fx = paint && list.some((q) => q.f || q.g.attributes.fx) ? [] : null;
    for (const { g, c, f } of list) {
      const base = pos.length / 3;
      for (const v of g.attributes.position.array) pos.push(v);
      for (const v of g.attributes.normal.array) nor.push(v);
      for (let i = 0; i < g.attributes.position.count; i++) {
        const k = g.attributes.color;
        if (k) col.push(k.getX(i), k.getY(i), k.getZ(i));
        else col.push(c.r, c.g, c.b);
      }
      if (fx) {
        const k = g.attributes.fx;
        for (let i = 0; i < g.attributes.position.count; i++)
          if (k) fx.push(k.getX(i), k.getY(i), k.getZ(i));
          else fx.push(...(f || NONE));
      }
      for (const i of g.index.array) idx.push(base + i);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    if (paint) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    if (fx) g.setAttribute('fx', new THREE.Float32BufferAttribute(fx, 3));
    g.setIndex(idx);
    group.add(new THREE.Mesh(g, material));
  }
  return group;
}
function flower(color, size) {
  const g = new THREE.Group(),
    petal = new THREE.SphereGeometry(size * 0.5, 8, 6),
    m = mat(color);
  for (let i = 0; i < 5; i++) {
    const p = new THREE.Mesh(petal, m),
      a = i * 1.257;
    p.scale.set(1, 0.55, 1);
    p.position.set(Math.cos(a) * size * 0.5, 0, Math.sin(a) * size * 0.5);
    g.add(p);
  }
  const mid = new THREE.Mesh(new THREE.SphereGeometry(size * 0.3, 8, 6), mat('#ffd65a'));
  mid.position.y = size * 0.1;
  g.add(mid);
  return fuse(g, true);
}

// Paint for baked meshes. Every point carries fx = [glow, sway, shine]: how lit it is, how far it swings in the
// breeze and in step (1 is a cape's hem), and how glossy it is (2 throws rainbows).
function painted(extra = {}, u = { uTime: { value: 0 }, uStride: { value: 0 } }) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide, ...extra });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nattribute vec3 fx; varying vec3 vFx; uniform float uTime, uStride;',
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
vFx = fx; transformed += fx.y * vec3(.05 * sin(uTime * 1.3 + position.y * 2.) + .05 * uStride * sin(uTime * 7. + position.y * 3.), .02 * sin(uTime * 1.9 + position.x * 4.) + .1 * uStride, -.03 + .035 * sin(uTime * 1.7 + position.x * 5. + position.y * 2.) - uStride * (.2 + .05 * sin(uTime * 8. + position.x * 6.)));`,
      );
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vFx;')
      .replace(
        '#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .2, min(1., vFx.z));',
      )
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
totalEmissiveRadiance += diffuseColor.rgb * vFx.x; if (vFx.z > 1.) { float tip = 1. - saturate(dot(normalize(vViewPosition), normal)); totalEmissiveRadiance += (.5 + .5 * cos(6.283 * (tip * 1.6 + normal.x * .7 + vec3(0., .33, .67)))) * (.1 + .5 * tip) * (vFx.z - 1.); }`,
      );
  };
  m.customProgramCacheKey = () => 'painted';
  m.userData.u = u;
  return m;
}
const dyes = new Map();
export const dye = (c) => dyes.get(c) || dyes.set(c, mat(c)).get(c); // only a note of the color: painted meshes never draw with it
// Many small pieces on many bones, made into arrays for one skinned mesh. A piece is { bone, at, obj }, in body space
// at rest. It can hang partly from a second bone: { to, share: 0..1 or (x, y, z) => 0..1 }, or ride on body point
// `like`. With `slots`, pieces can shrink away into where they are rooted: morph 0 is all of them, then one morph
// for each slot, for the pieces whose `under` is that slot.
function bake(pieces, { where, index, body }, slots = null) {
  const torso = new Set(['hips', 'spine', 'belly', 'chest', 'ribs'].map((n) => index[n])),
    B = body.attributes,
    skin = body.userData.skin ?? B.position.count;
  const under1 = (x, y, z) => {
    let i = 0,
      d = 1e9;
    for (let j = 0; j < skin; j++) {
      if (!torso.has(B.skinIndex.getX(j))) continue;
      const e = (B.position.getX(j) - x) ** 2 + (B.position.getY(j) - y) ** 2 + (B.position.getZ(j) - z) ** 2;
      if (e < d) {
        d = e;
        i = j;
      }
    }
    return i;
  }; // the torso skin nearest a point
  const pos = [],
    nor = [],
    col = [],
    fx = [],
    si = [],
    sw = [],
    idx = [],
    shrink = slots ? [[], ...slots.map(() => [])] : [],
    settle = pieces.some((p) => p.sink) ? [] : null,
    v = new THREE.Vector3(),
    nm = new THREE.Matrix3();
  for (const { bone, at, obj, to, share = 0, like, under, cling, sink } of pieces) {
    obj.position.set(...at);
    obj.updateMatrixWorld(true);
    obj.traverse((o) => {
      if (!o.isMesh) return;
      const a = o.geometry.attributes,
        c = o.material.color,
        f = o.userData.fx || NONE,
        base = pos.length / 3,
        turned = o.matrixWorld.determinant() < 0;
      nm.getNormalMatrix(o.matrixWorld);
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(o.matrixWorld);
        pos.push(v.x, v.y, v.z);
        const s = to ? (typeof share === 'function' ? clamp(share(v.x, v.y, v.z)) : share) : 0;
        shrink.forEach((m, k) => {
          if (!k || under === slots[k - 1]) m.push(at[0] - v.x, at[1] - v.y, at[2] - v.z);
          else m.push(0, 0, 0);
        });
        if (settle) {
          const [d, k] = sink || [0, 1];
          settle.push((v.x - at[0]) * (k - 1), (v.y - at[1]) * (k - 1) + d, (v.z - at[2]) * (k - 1));
        }
        const own = cling ? under1(v.x, v.y, v.z) : like;
        if (own !== undefined)
          for (let b = 0; b < 4; b++) {
            si.push(B.skinIndex.array[own * 4 + b]);
            sw.push(B.skinWeight.array[own * 4 + b]);
          }
        else {
          si.push(index[bone], to ? index[to] : 0, 0, 0);
          sw.push(1 - s, s, 0, 0);
        }
        v.fromBufferAttribute(a.normal, i).applyMatrix3(nm).normalize();
        nor.push(v.x, v.y, v.z);
        if (a.color) col.push(a.color.getX(i), a.color.getY(i), a.color.getZ(i));
        else col.push(c.r, c.g, c.b);
        if (a.fx) fx.push(a.fx.getX(i), a.fx.getY(i), a.fx.getZ(i));
        else fx.push(...f);
      }
      const t = o.geometry.index.array;
      for (let i = 0; i < t.length; i += 3)
        idx.push(base + t[i], base + t[i + (turned ? 2 : 1)], base + t[i + (turned ? 1 : 2)]);
    });
  }
  const g = new THREE.BufferGeometry(),
    put = (k, d, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(d, n));
  put('position', pos, 3);
  put('normal', nor, 3);
  put('color', col, 3);
  put('fx', fx, 3);
  put('skinWeight', sw, 4);
  g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4));
  g.setIndex(idx);
  if (slots) {
    g.morphTargetsRelative = true;
    g.morphAttributes.position = shrink.map((m) => new THREE.Float32BufferAttribute(m, 3));
  }
  if (settle) {
    g.morphTargetsRelative = true;
    g.morphAttributes.position = [new THREE.Float32BufferAttribute(settle, 3)];
  }
  return g;
}

// A few soft lights or puffs drawn in one go. Fill `at` (x, y, z, size) and `see` (strength), then call show().
class Motes {
  constructor(n, color, add) {
    const g = new THREE.InstancedBufferGeometry(),
      q = new THREE.PlaneGeometry(1, 1);
    g.setIndex(q.index);
    g.setAttribute('position', q.attributes.position);
    g.instanceCount = n;
    this.n = n;
    this.at = new Float32Array(n * 4);
    this.see = new Float32Array(n);
    g.setAttribute('aAt', new THREE.InstancedBufferAttribute(this.at, 4).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSee', new THREE.InstancedBufferAttribute(this.see, 1).setUsage(THREE.DynamicDrawUsage));
    this.mesh = new THREE.Mesh(
      g,
      new THREE.ShaderMaterial({
        uniforms: { uColor: { value: new THREE.Color(color) } },
        transparent: true,
        depthWrite: false,
        blending: add ? THREE.AdditiveBlending : THREE.NormalBlending,
        vertexShader:
          'attribute vec4 aAt; attribute float aSee; varying vec2 vQ; varying float vSee; void main() { vQ = position.xy * 2.; vSee = aSee; vec4 p = modelViewMatrix * vec4(aAt.xyz, 1.); p.xy += position.xy * aAt.w * length(modelMatrix[0].xyz); gl_Position = projectionMatrix * p; }',
        fragmentShader: `varying vec2 vQ; varying float vSee; uniform vec3 uColor; void main() { float d = length(vQ), a = ${add ? 'smoothstep(1., .55, d) * .3 + smoothstep(.62, .1, d) * .75' : 'smoothstep(1., .1, d)'}; if (a * vSee < .004) discard; gl_FragColor = vec4(uColor, a * vSee);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}`,
      }),
    );
    this.mesh.frustumCulled = false;
    this.color = this.mesh.material.uniforms.uColor.value;
  }
  put(i, x, y, z, size, see) {
    const k = i * 4;
    this.at[k] = x;
    this.at[k + 1] = y;
    this.at[k + 2] = z;
    this.at[k + 3] = size;
    this.see[i] = see;
  }
  removeFromParent() {
    this.mesh.removeFromParent();
  }
  show() {
    const a = this.mesh.geometry.attributes;
    a.aAt.needsUpdate = a.aSee.needsUpdate = true;
  }
}

// What sprouts on the grafted creatures: [side, bone, at, obj, under]. All of one side is baked into one mesh.
const bit = (g, color, fx) => {
  const m = new THREE.Mesh(g, dye(color));
  if (fx) m.userData.fx = fx;
  return m;
};
const turned = (o, x, y, z, s = 1) => {
  o.rotation.set(x, y, z);
  o.scale.setScalar(s);
  return o;
};
const UP = new THREE.Vector3(0, 1, 0),
  facing = (o, x, y, z, s = 1) => {
    o.quaternion.setFromUnitVectors(UP, new THREE.Vector3(x, y, z).normalize());
    o.scale.setScalar(s);
    return o;
  };
function star(color, size, glow = 0) {
  // a frost flower: six long petals, six short
  const g = new THREE.Group();
  for (let i = 0; i < 12; i++) {
    const a = i * 0.5236,
      l = i % 2 ? 0.5 : 1,
      p = bit(new THREE.SphereGeometry(size * 0.5, 6, 4), i % 2 ? '#e8f6ff' : color, [glow, 0, 0.6]);
    p.scale.set(l, 0.22, 0.34);
    p.rotation.y = -a;
    p.position.set(Math.cos(a) * size * 0.5 * l, 0, Math.sin(a) * size * 0.5 * l);
    g.add(p);
  }
  g.add(bit(new THREE.SphereGeometry(size * 0.2, 6, 5), '#fff3c0', [glow, 0, 0.6]));
  return g;
}
const claws = (put, tips, r, h, color, fx) => {
  for (const [s, k] of [
    ['L', 1],
    ['R', -1],
  ])
    for (const [x, y, z, dx, dy, dz] of tips)
      put('evil', 'hand' + s, [x * k, y, z], facing(bit(spike(r, h, 0.25), color, fx), dx * k, dy, dz));
};
const SPROUTS = {
  kettleback(put) {
    const back = (x, y) => [
        x,
        y,
        { 1.62: -0.24, 1.35: -0.66, 1.03: -0.78, 0.74: -0.76 }[y] + x * x * (y > 1.5 ? 0.34 : 0.52),
      ],
      cols = ['#ffd27a', '#ffffff', '#ff9fb0'],
      rnd = makeRng(8);
    for (const [y, xs, bone] of [
      [1.62, [-0.56, -0.3, 0.02, 0.33, 0.58], 'chest'],
      [1.35, [-0.62, -0.36, -0.08, 0.2, 0.5, 0.7], 'chest'],
      [1.03, [-0.66, -0.42, -0.14, 0.12, 0.44, 0.66], 'spine'],
      [0.74, [-0.46, -0.18, 0.1, 0.4], 'hips'],
    ])
      xs.forEach((x, i) => {
        const at = back(x, y),
          moss = new THREE.Group(),
          n = [x * 0.9, y > 1.5 ? 1.2 : 0.75, y > 1.5 ? -0.1 : -0.7];
        for (let j = 0; j < 4; j++) {
          const b = bit(new THREE.SphereGeometry(0.075 + rnd() * 0.03, 7, 5), ['#7fb352', '#96c763', '#67a04c'][j % 3]);
          b.scale.y = 0.6;
          b.position.set((rnd() - 0.5) * 0.17, rnd() * 0.02, (rnd() - 0.5) * 0.1);
          moss.add(b);
        }
        if (i % 2 === (y === 1.03 ? 1 : 0)) {
          const f = flower(cols[(i + (y > 1.2 ? 1 : 0)) % 3], 0.17);
          f.position.y = 0.075;
          moss.add(f);
        }
        for (const o of moss.children) o.position.y += 0.09;
        put('good', bone, from(at, unit(n), -0.09, n, 0, n, 0), facing(moss, ...n), 'back'); // rooted under the plate, so small ones don't hover
      });
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ]) {
      put(
        'evil',
        'head',
        [0.21 * k, 1.36, 0.88],
        facing(bit(spike(0.045, 0.24, 0.3), '#f3e2c4', [0, 0, 0.4]), 0.25 * k, 1, 0.3),
      );
      put(
        'evil',
        'arm' + s,
        [0.62 * k, 1.27, 0.08],
        facing(bit(spike(0.1, 0.34, 0.2), '#17121a', [0, 0, 0.5]), 0.7 * k, 1, -0.2),
      );
      put(
        'evil',
        'foreF' + s,
        [0.95 * k, 0.86, 0.1],
        facing(bit(spike(0.075, 0.26, 0.2), '#17121a', [0, 0, 0.5]), 0.9 * k, 0.4, -0.7),
      );
    }
    for (const [x, y] of [
      [-0.3, 1.35],
      [0.34, 1.35],
      [0.02, 1.03],
      [-0.48, 1.03],
      [0.24, 0.74],
    ]) {
      const at = back(x, y);
      put(
        'evil',
        { 1.35: 'chest', 1.03: 'spine', 0.74: 'hips' }[y],
        [at[0], at[1], at[2] + 0.1],
        facing(bit(spike(0.075, 0.42, 0.2), '#2a1512', [0.05, 0, 0.5]), x * 0.9, 0.55, -1),
        'back',
      );
    }
    claws(
      put,
      [
        [1.14, 0.45, 0.38, 0.5, -0.7, 0.6],
        [1.14, 0.43, 0.24, 0.7, -0.8, 0],
        [1.0, 0.45, 0.47, 0, -0.7, 0.9],
      ],
      0.055,
      0.2,
      '#ffd9a0',
      [0.25, 0, 0.6],
    );
  },
  drowsel(put) {
    for (const [bone, x, y, z, s] of [
      ['head', 0.3, 2.3, 0.16, 1.1],
      ['head', -0.36, 2.12, 0.2, 0.9],
      ['head', 0.42, 2.02, 0.05, 0.8],
      ['head', -0.18, 2.42, 0.0, 0.85],
      ['head', 0.02, 2.36, -0.26, 1],
      ['chest', -0.4, 1.62, 0.12, 0.95],
      ['chest', 0.32, 1.6, 0.26, 0.8],
      ['chest', 0.2, 1.42, -0.44, 1.1],
      ['spine', -0.3, 1.1, -0.46, 0.95],
      ['hips', 0.36, 0.86, -0.36, 0.9],
      ['armL', 0.62, 1.52, 0.06, 0.9],
      ['armR', -0.7, 1.44, 0.04, 0.8],
      ['hips', -0.42, 0.8, 0.22, 0.75],
    ]) {
      const c = bone === 'head' ? [0, 2.0, 0.02] : [0, y - 0.15, 0];
      const d = unit([x - c[0], y - c[1], z - c[2] + (z > 0.1 ? 0.25 : 0)]);
      put(
        'good',
        bone,
        from([x, y, z], d, y > 2.25 ? -0.03 : bone === 'head' ? 0.05 : 0.1, d, 0, d, 0),
        facing(star('#a9d8ff', 0.2, 0.2), ...d, s),
        bone === 'head' && y > 2.25 ? 'head' : undefined,
      );
    }
    const ice = (r, h, c = '#bfeeff') => bit(spike(r, h, 0.12), c, [0.28, 0, 1]);
    for (const [bone, x, y, z, h] of [
      ['neck', 0, 1.78, -0.32, 0.3],
      ['chest', 0, 1.6, -0.4, 0.46],
      ['chest', 0.03, 1.36, -0.46, 0.52],
      ['spine', -0.02, 1.1, -0.47, 0.44],
      ['hips', 0, 0.86, -0.44, 0.3],
    ])
      put('evil', bone, [x, y, z], facing(ice(h * 0.2, h), x, 0.7, -1), 'back');
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ]) {
      for (const [x, y, z, h] of [
        [0.62, 1.2, 0, 0.3],
        [0.78, 1.04, -0.02, 0.38],
        [0.94, 0.9, 0.02, 0.3],
      ])
        put('evil', x < 0.8 ? 'arm' + s : 'fore' + s, [x * k, y, z], facing(ice(0.05, h), 0.55 * k, -0.95, -0.1)); // hang straight once the arm drops
      put('evil', 'arm' + s, [0.46 * k, 1.6, -0.04], facing(ice(0.09, 0.36), 0.35 * k, 1, -0.3));
      put('evil', 'head', [0.13 * k, 1.74, 0.36], facing(ice(0.03, 0.17), 0, -1, 0.1));
      put('evil', 'head', [0.26 * k, 1.78, 0.27], facing(ice(0.035, 0.25), 0, -1, 0.1));
    }
    put('evil', 'head', [0.02, 1.71, 0.38], facing(ice(0.03, 0.24), 0, -1, 0.1));
    claws(
      put,
      [
        [1.36, 0.52, 0.2, 0.75, -0.8, 0.35],
        [1.28, 0.47, 0.25, 0.5, -0.9, 0.5],
        [1.41, 0.56, 0.1, 0.9, -0.7, 0.05],
        [1.05, 0.58, 0.38, -0.2, -0.7, 0.8],
      ],
      0.055,
      0.32,
      '#dff7ff',
      [0.35, 0, 1],
    );
  },
  gloamhare(put, sp) {
    const ring = new THREE.Group(),
      cols = ['#ffd9a0', '#bdf7e2', '#ffb7c4'];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * 6.283 + 0.2,
        f =
          i % 3 === 2 ? bit(new THREE.SphereGeometry(0.045, 7, 5), '#a6ffe0', [0.6, 0, 0]) : flower(cols[i % 3], 0.17);
      f.lookAt(Math.sin(a), 0.5, Math.cos(a));
      f.rotateX(Math.PI / 2);
      f.position.set(Math.sin(a) * 0.4, 0.01 - Math.cos(a) * 0.03, Math.cos(a) * 0.4);
      ring.add(f);
    }
    put('good', 'neck', [0, 1.88, 0.01], ring, 'neck');
    for (const [x, y, z, s] of [
      [0.2, 2.5, 0.06, 1],
      [0.27, 2.43, 0.12, 0.8],
      [-0.23, 2.47, 0.08, 0.85],
    ])
      put('good', 'head', [x, y, z], facing(flower(cols[s === 1 ? 2 : 0], 0.13), x * 2, 1, 0.6, s), 'head');
    const thorn = (r, h) => bit(spike(r, h, 0.45), '#1c1712', [0, 0, 0.4]);
    for (const [bone, y, z, h] of [
      ['chest', 1.72, -0.22, 0.3],
      ['chest', 1.56, -0.24, 0.36],
      ['spine', 1.38, -0.22, 0.32],
      ['hips', 1.22, -0.2, 0.26],
    ])
      put('evil', bone, [0, y, z], facing(thorn(h * 0.2, h), 0, 0.5, -1), 'back');
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ]) {
      put('evil', 'fore' + s, [0.6 * k, 1.42, -0.04], facing(thorn(0.05, 0.3), 0.5 * k, 0.3, -1));
      put('evil', 'foreF' + s, [0.74 * k, 1.31, -0.01], facing(thorn(0.035, 0.18), 0.6 * k, 0.5, -1));
      put('evil', 'leg' + s, [0.33 * k, 0.96, -0.04], facing(thorn(0.05, 0.24), k, 0.3, -0.5));
      put('evil', 'head', [0.055 * k, 2.075, 0.52], facing(bit(spike(0.018, 0.13, 0.1), '#e9e2c0'), 0.1 * k, -1, 0.1));
      for (const x of [0.21, 0.27, 0.33])
        put(
          'evil',
          'foot' + s,
          [x * k, 0.09, 0.49],
          facing(bit(spike(0.028, 0.14, 0.2), '#e3dcb4'), (x - 0.27) * 3 * k, -0.15, 1),
        );
    }
    claws(
      put,
      [
        [1.02, 0.94, 0.16, 0.6, -0.9, 0.3],
        [1.01, 0.92, 0.07, 0.7, -0.9, -0.1],
        [0.9, 0.96, 0.25, 0.1, -0.8, 0.8],
      ],
      0.034,
      0.2,
      '#e3dcb4',
      [0, 0, 0.4],
    );
  },
};
const MARKS = ['ember', 'frost', 'tide', 'glass', 'gloam', 'dawn'];
const facet = (g) => {
  const n = g.toNonIndexed();
  n.computeVertexNormals();
  n.setIndex([...Array(n.attributes.position.count).keys()]);
  return n;
};
// The few solid parts that island markings add. near(x, y, z) finds the closest point of the bare skin.
const TOKENS = {
  tide(near, where, thick) {
    // barnacles in small clusters
    const out = [],
      rnd = makeRng(2),
      [ax, ay, az] = where.armL,
      [, hy, hz] = where.hips,
      [, cy] = where.chest;
    for (const [x, y, z, s] of [
      [ax + 0.05, ay + 0.2, az - 0.05, 1],
      [ax + 0.16, ay + 0.1, az + 0.06, 0.75],
      [ax - 0.08, ay + 0.16, az - 0.16, 0.7],
      [-ax - 0.12, ay + 0.14, az - 0.04, 0.85],
      [-ax, ay + 0.2, az + 0.1, 0.6],
      [0.16, cy + 0.12, -0.6, 1],
      [0.05, cy + 0.02, -0.6, 0.7],
      [-0.36, hy + 0.12, hz - 0.3, 0.95],
      [-0.42, hy, hz - 0.12, 0.65],
      [0.42, hy - 0.06, hz + 0.1, 0.8],
    ]) {
      const q = near(x, y, z),
        r = (0.075 + rnd() * 0.02) * s,
        h = r * (1.0 + rnd() * 0.3),
        g = new THREE.Group();
      g.add(
        bit(
          new THREE.LatheGeometry(
            [
              [1.15, -0.25],
              [1, 0.15],
              [0.62, 1],
              [0.44, 0.96],
              [0.36, 0.5],
              [0, 0.42],
            ].map(([a, b]) => new THREE.Vector2(a * r, b * h)),
            7,
          ),
          '#e9e2d0',
          [0, 0, 0.5],
        ),
        bit(new THREE.SphereGeometry(r * 0.34, 6, 4).translate(0, h * 0.55, 0), '#4fb8ae', [0.35, 0, 1]),
      );
      g.rotation.y = rnd() * 6;
      const wrap = new THREE.Group();
      wrap.add(g);
      out.push({ like: q.i, at: from(q.p, q.n, thick, q.n, 0, q.n, 0), obj: facing(wrap, ...q.n) });
    }
    return out;
  },
  glass(near, where, thick) {
    // three overlapping amber plates on each shoulder
    const out = [],
      [ax, ay, az] = where.armL;
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ])
      for (const [dx, dy, dz, r, col, lean] of [
        [-0.04, 0.2, 0.0, 1, '#ffb43a', 0.25],
        [0.11, 0.13, 0.05, 0.85, '#ff9422', 0.8],
        [0.03, 0.17, -0.13, 0.78, '#ffcb62', 0.4],
      ]) {
        const g = facet(new THREE.CylinderGeometry(0.075, 0.15, 0.075, 6, 1));
        g.scale(1, 1, 1.25);
        const p = near((ax + dx) * k, ay + dy, az + dz),
          m = bit(g, col, [0.22, 0, 1.9]),
          w = new THREE.Group();
        m.rotation.y = dz * 5;
        w.add(m);
        out.push({
          bone: 'arm' + s,
          at: from(p.p, p.n, thick * 1.2 + 0.03, p.n, 0, p.n, 0),
          obj: facing(w, lean * k, 1, dz * 2.5, r),
        });
      }
    return out;
  },
};
const WEAR = ['head', 'face', 'neck', 'back', 'arms', 'legs'];
const SLOTS = ['head', 'neck', 'back'];
// Clothes, kept once made: they are only read from, never drawn, so nothing on the graphics card holds on to them.
const wardrobe = new Map();
function garment(species, id) {
  const k = `${species}:${id}`;
  if (!wardrobe.has(k)) wardrobe.set(k, FINERY_MODELS[id] ? [FINERY_MODELS[id](species)].flat() : []);
  return wardrobe.get(k);
}

const QUICK = new Set(['rush', 'swing', 'shove', 'brace', 'dodge', 'special', 'reel']);
// What being praised does to each of them. hop: how fast and how high it bounces, sway: how far it rocks, eyes: squeezed shut with joy,
// one of them winking, or wide open and shining.
const JOY = {
  brambuck: { hop: 6.5, high: 0.1, sway: 0.16, eyes: 'shut' },
  puddlefin: { hop: 8, high: 0.09, sway: 0.24, eyes: 'shut' },
  owlmoth: { hop: 5, high: 0.15, sway: 0.08, eyes: 'wide' },
  kettleback: { hop: 5.5, high: 0.05, sway: 0.2, eyes: 'shut' },
  drowsel: { hop: 3.6, high: 0.05, sway: 0.26, eyes: 'shut' },
  gloamhare: { hop: 7.5, high: 0.22, sway: 0.06, eyes: 'wink' },
};
// The open mouth: a half-moon hanging from the line of the smile (first shape) or a round one for eating and roaring (second).
// It's painted onto the face like the line is, with a row of teeth at the top and a tongue at the bottom.
const MW = 16,
  MH = 8;
function openMouth(geometry, [, my, mz], w) {
  const near = [],
    p = geometry.attributes.position.array,
    ix = geometry.index.array;
  for (let i = 0; i < ix.length; i += 3) {
    const t = [ix[i] * 3, ix[i + 1] * 3, ix[i + 2] * 3];
    if (t.some((a) => p[a + 2] > mz - w * 2.5 && Math.abs(p[a]) < w * 1.7 && Math.abs(p[a + 1] - my) < w * 2.2))
      near.push(t);
  }
  const front = (x, y) => {
    let out = -Infinity;
    for (const [a, b, c] of near) {
      const d = (p[b + 1] - p[c + 1]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 1] - p[c + 1]);
      if (Math.abs(d) < 1e-9) continue;
      const u = ((p[b + 1] - p[c + 1]) * (x - p[c]) + (p[c] - p[b]) * (y - p[c + 1])) / d,
        v = ((p[c + 1] - p[a + 1]) * (x - p[c]) + (p[a] - p[c]) * (y - p[c + 1])) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) out = Math.max(out, u * p[a + 2] + v * p[b + 2] + (1 - u - v) * p[c + 2]);
    }
    return out;
  };
  const shut = [],
    grin = [],
    ooh = [],
    nor = [],
    col = [],
    idx = [],
    dark = new THREE.Color('#4a1420'),
    tooth = new THREE.Color('#fff6e6'),
    tongue = new THREE.Color('#e8788a'),
    c = new THREE.Color();
  // A half-open mouth would cut the corner through a round chin. This is how far it has to come forward not to.
  let out = 0;
  for (let i = 0; i <= MW; i++) {
    const x = (i / MW) * 2 - 1,
      s = Math.sqrt(Math.max(0, 1 - x * x)),
      top = x * x * w * 0.55,
      zTop = front(x * w * 1.2, my + top);
    let zg = zTop,
      zo = front(x * w * 0.75, my + w * 0.3 * s);
    for (let j = 0; j <= MH; j++) {
      const v = j / MH,
        gy = top - v * w * 1.15 * s,
        oy = lerp(w * 0.34, -w * 1.05, v) * s - w * 0.1;
      // Under the chin there's nothing to lie on, so it carries on down from the row above.
      zg = Math.max(front(x * w * 1.2, my + gy), zg - (w * 0.9) / MH);
      zo = Math.max(front(x * w * 0.75, my + oy), zo - (w * 0.9) / MH);
      const lift = w * 0.035;
      for (const [half, z] of [
        [front(x * w * 1.2, my + (top + gy) / 2), zg],
        [front(x * w * 0.975, my + (top + oy) / 2), zo],
      ])
        out = Math.max(out, half - (zTop + z) / 2);
      shut.push(x * w * 1.2, top, zTop - mz + lift * 0.5);
      grin.push(x * w * 1.2, gy, zg - mz + lift);
      ooh.push(x * w * 0.75, oy, zo - mz + lift);
      nor.push(0, 0.25, 0.97);
      c.copy(dark).lerp(tongue, smoothstep(0.55, 0.3, Math.hypot(x * 0.95, (v - 0.95) * 1.1)));
      if (v < 0.2 && Math.abs(x) < 0.82) c.copy(tooth);
      col.push(c.r, c.g, c.b);
      if (i < MW && j < MH) {
        const n = i * (MH + 1) + j;
        idx.push(n, n + 1, n + MH + 1, n + MH + 1, n + 1, n + MH + 2);
      }
    }
  }
  return { shut, grin, ooh, nor, col, idx, out };
}
const mouths = {};
// How far forward the front of the face comes at this x, at the furthest of these heights.
function faceFront(geometry, x, ys) {
  const p = geometry.attributes.position.array,
    ix = geometry.index.array;
  let out = -Infinity;
  for (let i = 0; i < ix.length; i += 3) {
    const a = ix[i] * 3,
      b = ix[i + 1] * 3,
      c = ix[i + 2] * 3;
    if (Math.max(p[a + 2], p[b + 2], p[c + 2]) <= out) continue;
    if ((p[a] > x && p[b] > x && p[c] > x) || (p[a] < x && p[b] < x && p[c] < x)) continue;
    const d = (p[b + 1] - p[c + 1]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 1] - p[c + 1]);
    if (Math.abs(d) < 1e-9) continue;
    for (const y of ys) {
      const u = ((p[b + 1] - p[c + 1]) * (x - p[c]) + (p[c] - p[b]) * (y - p[c + 1])) / d,
        v = ((p[c + 1] - p[a + 1]) * (x - p[c]) + (p[a] - p[c]) * (y - p[c + 1])) / d;
      if (u >= 0 && v >= 0 && u + v <= 1) out = Math.max(out, u * p[a + 2] + v * p[b + 2] + (1 - u - v) * p[c + 2]);
    }
  }
  return out;
}

export class CreatureView {
  // `pal` gives it colors of its own that don't follow its alignment: { main, belly, accent, horn, glow, eye, lit }.
  constructor(species, pal = null) {
    this.species = species;
    this.pal = pal
      ? {
          evil: { ...PALETTES[species].evil, ...pal },
          mid: { ...PALETTES[species].mid, ...pal },
          good: { ...PALETTES[species].good, ...pal },
        }
      : PALETTES[species];
    this.group = new THREE.Group();
    const sk = makeSkeleton(jointsOf(species));
    this.b = sk.bones;
    this.where = sk.where;
    this.index = sk.index;
    const sp = SPEC[species];
    this.grafted = !!GRAFTS[species];
    this.coat = coatMaterial({
      marks: true,
      grafted: this.grafted,
      tall: sp.tall,
      seam: species === 'kettleback' ? 1.32 : 0,
      spots: species === 'gloamhare' ? 0.75 : 0,
    });
    this.mesh = new THREE.SkinnedMesh(bodyGeometry(species, sk.index), this.coat);
    this.mesh.add(sk.bones.root);
    this.mesh.bind(new THREE.Skeleton(sk.list));
    this.mesh.castShadow = this.mesh.receiveShadow = true;
    this.mesh.frustumCulled = false;
    this.group.add(this.mesh);
    this.horn = mat('#6d5138');
    this.accent = mat('#888', { side: THREE.DoubleSide });
    this.fang = mat('#f6ecd6', { roughness: 0.4 });
    this.grow = []; // { obj, side: 'good' | 'evil', s }
    this.pose = {};
    this.t = Math.random() * 10;
    this.a = 0;
    this.blink = 2;
    this.gait = 0;
    this.look = new THREE.Vector3();
    this.paint = painted();
    this.paints = {};
    this.worn = {};
    this.outfit = [];
    this.tokens = {};
    this.near = (x, y, z) => {
      const a = this.mesh.geometry.attributes,
        n = this.mesh.geometry.userData.skin ?? a.position.count;
      let i = 0,
        d = 1e9;
      for (let j = 0; j < n; j++) {
        const e = (a.position.getX(j) - x) ** 2 + (a.position.getY(j) - y) ** 2 + (a.position.getZ(j) - z) ** 2;
        if (e < d) {
          d = e;
          i = j;
        }
      }
      return {
        i,
        p: [a.position.getX(i), a.position.getY(i), a.position.getZ(i)],
        n: [a.normal.getX(i), a.normal.getY(i), a.normal.getZ(i)],
      };
    };
    this.seatAt = new THREE.Object3D();
    this.seat = null;
    for (const s of WEAR) this.worn[s] = null;
    this.buildFace();
    this.buildParts();
    if (this.grafted) this.buildSprouts();
    else this.buildCommonParts();
  }
  // Attach to a bone using body-space coordinates.
  hang(bone, obj, at) {
    this.mine(obj);
    const w = this.where[bone];
    obj.position.set(at[0] - w[0], at[1] - w[1], at[2] - w[2]);
    this.b[bone].add(obj);
    obj.traverse((o) => {
      if (o.isMesh) {
        o.geometry.computeBoundingSphere();
        o.castShadow = o.geometry.boundingSphere.radius > 0.2;
      }
    });
    return obj;
  }
  // Flowers share one material everywhere else, but fading this creature mustn't fade anybody else's.
  mine(g) {
    g.traverse((o) => {
      if (o.material && o.material === paintMat) o.material = this.petal ||= paintMat.clone();
    });
  }
  sprout(side, bone, obj, at, under) {
    this.mine(obj);
    this.hang(bone, obj, at);
    this.grow.push({ obj, side, s: obj.scale.x, under });
    return obj;
  } // under: the clothes it makes way for

  // Baked pieces ride on the same bones as the body.
  // One material per kind of piece: sharing one between meshes with different shape counts makes three.js re-pick its program every draw.
  own(kind, extra) {
    return (this.paints[kind] ||= painted(extra, this.paint.userData.u));
  }
  skin(geometry, material = this.paint) {
    const m = new THREE.SkinnedMesh(geometry, material);
    m.frustumCulled = false;
    m.bind(this.mesh.skeleton, this.mesh.bindMatrix);
    this.group.add(m);
    return m;
  }
  get rig() {
    return { where: this.where, index: this.index, body: this.mesh.geometry };
  }

  buildSprouts() {
    const sides = { good: [], evil: [] };
    this.sprouts = {};
    SPROUTS[this.species]((side, bone, at, obj, under) => sides[side].push({ bone, at, obj, under }));
    for (const side in sides) {
      const m = (this.sprouts[side] = this.skin(bake(sides[side], this.rig, SLOTS)));
      m.castShadow = true;
      m.visible = false;
    }
    this.fireflies = new Motes(7, '#ffe9a0', true);
    this.group.add(this.fireflies.mesh);
    if (this.species === 'kettleback') {
      this.steam = new Motes(9, '#ffffff', false);
      this.b.chest.add(this.steam.mesh);
    }
  }

  // Everything it wears becomes one mesh (and one more for clear glass), remade only when the outfit changes.
  dressUp(wear) {
    let same = true;
    for (const s of WEAR) {
      const id = wear?.[s] || null;
      if (this.worn[s] !== id) {
        this.worn[s] = id;
        same = false;
      }
    }
    if (same) return;
    for (const m of this.outfit) {
      m.removeFromParent();
      m.geometry.dispose();
    }
    this.outfit.length = 0;
    this.lamp?.removeFromParent();
    const pieces = WEAR.flatMap((s) => (this.worn[s] ? garment(this.species, this.worn[s]) : []));
    for (const clear of [false, true]) {
      const some = pieces.filter((p) => !!p.clear === clear && p.obj);
      if (!some.length) continue;
      const m = this.skin(
        bake(some, this.rig),
        clear
          ? this.own('glass', { transparent: true, opacity: 0.24, depthWrite: false, side: THREE.FrontSide })
          : this.own('cloth'),
      );
      m.castShadow = !clear;
      m.renderOrder = clear ? 2 : 0;
      this.outfit.push(m);
    }
    const lit = pieces.find((p) => p.lamp);
    if (lit) {
      this.lamp ||= new Motes(1, lit.lamp, true);
      const w = this.where[lit.bone];
      this.lamp.put(0, lit.at[0] - w[0], lit.at[1] - w[1], lit.at[2] - w[2], 0.62, 0.55);
      this.lamp.show();
      this.lamp.drop = lit.drop;
      this.lamp.mesh.position.set(0, 0, 0);
      this.b[lit.bone].add(this.lamp.mesh);
    }
    const seat = pieces.find((p) => p.seat);
    this.seat = null;
    if (seat) {
      this.seat = this.seatAt;
      const w = this.where[seat.bone];
      this.seat.position.set(seat.seat[0] - w[0], seat.seat[1] - w[1], seat.seat[2] - w[2]);
      this.b[seat.bone].add(this.seat);
    }
  }

  // Island markings fade in and out one by one; the shader in sculpt.js paints them.
  setMarks(aspect, dt, t, sp) {
    const first = !this.marks,
      w = (this.marks ||= new Float32Array(6)),
      u = this.coat.userData.u;
    for (let i = 0; i < 6; i++) {
      const on = aspect === MARKS[i] ? 1 : 0;
      w[i] = first ? on : damp(w[i], on, 1.6, dt);
      if (!on && w[i] < 0.004) w[i] = 0;
    }
    u.uMark1.value.fromArray(w, 0);
    u.uMark2.value.fromArray(w, 3);
    for (const [i, k] of TOKENED) {
      let m = this.tokens[k];
      if (w[i] > 0 && !m) {
        m = this.tokens[k] = this.skin(
          bake(
            TOKENS[k](
              this.near,
              this.where,
              this.species === 'drowsel' ? 0.13 : this.species === 'kettleback' ? 0.05 : 0,
            ),
            this.rig,
            NO_SLOTS,
          ),
          this.own('token'),
        );
      }
      if (m && !w[i]) {
        m.removeFromParent();
        m.geometry.dispose();
        this.tokens[k] = null;
      } else if (m) m.morphTargetInfluences[0] = 1 - w[i];
    }
    if (w[5] > 0 && !this.halo) {
      this.halo = new Motes(12, '#ffcf8a', true);
      this.group.add(this.halo.mesh);
    }
    if (this.halo) {
      const h = this.halo;
      h.mesh.visible = w[5] > 0;
      if (w[5] > 0) {
        for (let i = 0; i < h.n; i++) {
          const o = (i / h.n) * 6.283 + t * 0.35,
            r = 0.66 + 0.05 * Math.sin(t * 0.9 + i * 2.1);
          h.put(
            i,
            Math.cos(o) * r,
            (sp.tall ?? 2.5) + 0.1 + Math.sin(o * 2 + t * 0.5) * 0.1,
            sp.crown[2] - 0.1 + Math.sin(o) * r,
            0.17 + 0.07 * Math.sin(i * 2.6),
            w[5] * (0.55 + 0.35 * Math.sin(t * 1.7 + i * 1.9)),
          );
        }
        h.show();
      }
    }
  }

  buildFace() {
    const sp = SPEC[this.species],
      r = sp.eyeR;
    this.eyes = [];
    this.eyeWhite = new THREE.MeshStandardMaterial({ color: '#fff', roughness: 0.25 });
    this.pupilMat = new THREE.MeshStandardMaterial({ color: '#191320', roughness: 0.15 });
    this.irisMat = new THREE.MeshStandardMaterial({ color: '#7a4b22', roughness: 0.3 });
    this.lidMat = mat('#888');
    for (const k of [1, -1]) {
      const g = new THREE.Group();
      g.rotation.y = k * (sp.yaw ?? 0.22);
      const cap = (rad, ang) => {
        const c = new THREE.SphereGeometry(rad, 20, 10, 0, 6.2832, 0, ang);
        c.rotateX(Math.PI / 2);
        return c;
      };
      g.add(new THREE.Mesh(new THREE.SphereGeometry(r, 20, 14), this.eyeWhite));
      const gaze = new THREE.Group();
      g.add(gaze);
      const iris = new THREE.Mesh(cap(r * 1.02, 0.78), this.irisMat),
        pupil = new THREE.Mesh(cap(r * 1.09, 0.46), this.pupilMat);
      const glint = new THREE.Mesh(
        new THREE.SphereGeometry(r * 0.2, 8, 6),
        new THREE.MeshBasicMaterial({ color: '#fff' }),
      );
      glint.position.set(r * 0.32, r * 0.42, r * 0.9);
      gaze.add(iris, pupil);
      g.add(glint);
      // An eye shut with joy is a little arch. Shut in sleep, it's the same line the other way up.
      const lash = new THREE.Mesh(
        twig(
          [...Array(9)].map((_, i) => {
            const u = (i / 8) * 2 - 1,
              x = u * r * 0.86,
              y = r * (0.3 - 0.62 * u * u);
            return [x, y, Math.sqrt((r * 1.25) ** 2 - x * x - y * y)];
          }),
          r * 0.1,
          r * 0.1,
        ),
        (this.ink ||= new THREE.MeshStandardMaterial({ color: '#3a1c1f', roughness: 0.7 })),
      );
      lash.visible = false;
      g.add(lash);
      const half = new THREE.SphereGeometry(r * 1.22, 20, 10, 0, 6.2832, 0, Math.PI / 2);
      const lid = new THREE.Mesh(half, this.lidMat),
        low = new THREE.Mesh(half, this.lidMat);
      const brow = new THREE.Group();
      brow.add(lid);
      g.add(brow, low);
      low.rotation.x = Math.PI + 0.75;
      this.hang('head', g, [sp.eye[0] * k, sp.eye[1], sp.eye[2]]);
      this.eyes.push({ g, gaze, pupil, iris, glint, lid, low, brow, lash, k });
    }
    const m = new THREE.Group(),
      w = sp.mouthW;
    const M = (mouths[this.species] ||= openMouth(this.mesh.geometry, sp.mouth, w)),
      hole = new THREE.BufferGeometry(),
      F3 = (a) => new THREE.Float32BufferAttribute(a, 3);
    hole.setAttribute('position', F3(M.shut));
    hole.setAttribute('normal', F3(M.nor));
    hole.setAttribute('color', F3(M.col));
    hole.setIndex(M.idx);
    hole.morphAttributes.position = [F3(M.grin), F3(M.ooh)];
    this.mouthIn = new THREE.Mesh(hole, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
    this.mouthIn.visible = false;
    this.mouthOut = M.out;
    // The line of the mouth lies on the face, whatever shape the snout is, and however far it's turned up or down.
    const arc = [...Array(13)].map((_, i) => {
      const x = (i / 12) * 2 - 1,
        up = x * x * w * 0.55,
        ys = [-0.9, -0.3, 0.4, 1, 1.5].map((k) => sp.mouth[1] + up * k);
      return [x * w * 1.25, up, faceFront(this.mesh.geometry, x * w * 1.25, ys) - sp.mouth[2] + w * 0.04];
    });
    this.smile = new THREE.Mesh(twig(arc, w * 0.1, w * 0.1), this.ink);
    this.teeth = new THREE.Group();
    for (let i = 0; i < 6; i++) {
      const x = (i / 5) * 2 - 1,
        t = new THREE.Mesh(new THREE.ConeGeometry(w * 0.15, w * 0.55, 5), this.fang);
      const up = x * x * w * 0.38;
      t.position.set(
        x * w * 0.95,
        up - w * 0.14,
        faceFront(this.mesh.geometry, x * w * 0.95, [sp.mouth[1] + up, sp.mouth[1] + up - w * 0.3]) - sp.mouth[2],
      );
      t.rotation.x = Math.PI;
      this.teeth.add(t);
    }
    fuse(this.teeth);
    m.add(this.mouthIn, this.smile, this.teeth);
    this.mouth = m;
    this.hang('head', m, sp.mouth);
  }

  buildParts() {
    const rnd = makeRng(4);
    if (this.grafted) {
      const [r, at, s] = {
        kettleback: [0.03, [0, 1.475, 0.965], [1.3, 0.8, 0.5]],
        drowsel: [0.045, [0, 1.89, 0.468], [1.3, 0.85, 0.8]],
        gloamhare: [0.045, [0, 2.185, 0.575], [1.2, 0.8, 0.7]],
      }[this.species];
      const nose = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 9), this.pupilMat);
      nose.scale.set(...s);
      if (this.species === 'kettleback') {
        const pair = new THREE.Group();
        for (const k of [1, -1]) {
          const n = nose.clone();
          n.position.set(0.1 * k, 0, 0);
          n.rotation.set(0, 0.25 * k, 0.4 * k);
          pair.add(n);
        }
        this.hang('head', fuse(pair), at);
      } else this.hang('head', nose, at);
    } else if (this.species === 'brambuck') {
      const nose = new THREE.Mesh(new THREE.SphereGeometry(0.075, 12, 9), this.pupilMat);
      nose.scale.set(1.25, 0.85, 0.8);
      this.hang('head', nose, [0, 2.14, 0.72]);
      this.antlers = [];
      for (const k of [1, -1]) {
        const g = new THREE.Group();
        const main = [
          [0, 0, 0],
          [0.13 * k, 0.24, -0.06],
          [0.34 * k, 0.4, -0.08],
          [0.42 * k, 0.68, 0.02],
        ];
        g.add(new THREE.Mesh(twig(main, 0.052, 0.018), this.horn));
        for (const br of [
          [
            [0.12 * k, 0.22, -0.05],
            [0.06 * k, 0.4, 0.06],
            [0.1 * k, 0.56, 0.1],
          ],
          [
            [0.3 * k, 0.38, -0.08],
            [0.48 * k, 0.4, -0.02],
            [0.6 * k, 0.52, 0.04],
          ],
          [
            [0.38 * k, 0.55, -0.04],
            [0.3 * k, 0.7, -0.12],
            [0.3 * k, 0.82, -0.12],
          ],
        ])
          g.add(new THREE.Mesh(twig(br, 0.032, 0.012), this.horn));
        fuse(g);
        this.hang('head', g, [0.15 * k, 2.48, -0.02]);
        this.antlers.push(g);
        const tips = [
          [0.42, 0.68, 0.02],
          [0.1, 0.56, 0.1],
          [0.6, 0.52, 0.04],
          [0.3, 0.82, -0.12],
          [0.3, 0.42, -0.05],
          [0.18, 0.3, -0.05],
        ];
        tips.forEach(([x, y, z], i) => {
          const f =
            i % 2
              ? new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), mat('#8ccf6b'))
              : flower(['#ffb7c9', '#fff3f6', '#ffd7a8'][i % 3], 0.13);
          if (i % 2) f.geometry.scale(1, 0.5, 1);
          f.position.set(x * k, y, z);
          f.rotation.set(0.9 + rnd() * 0.5, 0, -0.5 * k * rnd());
          g.add(f);
          this.grow.push({ obj: f, side: 'good', s: 1.35 });
          const t = new THREE.Mesh(spike(0.035, 0.24, 0.1), this.horn);
          t.position.set(x * k, y, z);
          t.rotation.set(rnd() - 0.5, 0, -k * rnd());
          g.add(t);
          this.grow.push({ obj: t, side: 'evil', s: 1.2 });
        });
        const tusk = new THREE.Mesh(spike(0.045, 0.3, 0.35), this.fang);
        tusk.rotation.set(0.25, 0, -0.35 * k);
        this.sprout('evil', 'head', tusk, [0.13 * k, 1.99, 0.52]);
      }
    } else if (this.species === 'puddlefin') {
      this.gills = [];
      for (const k of [1, -1])
        for (let i = 0; i < 3; i++) {
          const g = new THREE.Group(),
            y = 0.12 * (1 - i);
          g.add(
            new THREE.Mesh(
              twig(
                [
                  [0, 0, 0],
                  [0.18 * k, 0.07 + y, -0.05],
                  [0.4 * k, 0.08 + y * 2.2, -0.12],
                ],
                0.05,
                0.02,
              ),
              this.horn,
            ),
          );
          const soft = new THREE.Group();
          for (let j = 0; j < 9; j++) {
            const t = 0.25 + j * 0.085,
              f = new THREE.Mesh(new THREE.SphereGeometry(0.055, 6, 5), this.accent);
            f.scale.set(0.5, 1.7, 0.6);
            f.position.set(0.4 * k * t, (0.07 + y * 2) * t + (j % 2 ? 0.06 : -0.06), -0.12 * t);
            f.rotation.z = (j % 2 ? 0.5 : -0.5) * k;
            soft.add(f);
          }
          fuse(soft);
          g.add(soft);
          this.hang('head', g, [0.45 * k, 2.2 + y * 0.8, -0.05]);
          g.userData.k = k;
          g.userData.i = i;
          this.gills.push(g);
          g.userData.soft = soft;
          const sp = new THREE.Mesh(spike(0.055, 0.62, 0.2), this.horn);
          sp.rotation.set(-0.4, 0, -k * (1.3 - (1 - i) * 0.45));
          this.sprout('evil', 'head', sp, [0.42 * k, 2.2 + y, -0.06]);
        }
      const lure = new THREE.Group();
      lure.add(
        new THREE.Mesh(
          twig(
            [
              [0, 0, 0],
              [0, 0.32, 0.06],
              [0, 0.42, 0.36],
              [0, 0.26, 0.5],
            ],
            0.03,
            0.012,
          ),
          this.horn,
        ),
      );
      this.bulb = new THREE.Mesh(
        new THREE.SphereGeometry(0.075, 12, 9),
        new THREE.MeshStandardMaterial({ color: '#111', emissive: '#8dff3f', emissiveIntensity: 1.6 }),
      );
      this.bulb.position.set(0, 0.22, 0.52);
      lure.add(this.bulb);
      this.sprout('evil', 'head', lure, [0, 2.44, 0.12]);
      const lily = new THREE.Group();
      lily.add(flower('#fff', 0.2));
      const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.22, 0.03, 18, 1, false, 0.3, 5.7), mat('#6cc07a'));
      pad.position.y = -0.03;
      lily.add(pad);
      fuse(lily, true);
      lily.rotation.set(0.1, 0, -0.18);
      this.sprout('good', 'head', lily, [0.14, 2.49, -0.02], 'head');
    } else {
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.2, 8), this.horn);
      beak.rotation.x = Math.PI - 0.35;
      beak.scale.z = 1.3;
      this.hang('head', beak, [0, 2.13, 0.44]);
      this.feelers = [];
      this.wings = [];
      for (const k of [1, -1]) {
        const g = new THREE.Group();
        g.add(
          new THREE.Mesh(
            twig(
              [
                [0, 0, 0],
                [0.1 * k, 0.26, 0.06],
                [0.3 * k, 0.42, 0.12],
                [0.5 * k, 0.4, 0.16],
              ],
              0.022,
              0.01,
            ),
            this.horn,
          ),
        );
        for (let j = 0; j < 9; j++) {
          const t = 0.2 + j * 0.09,
            f = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), this.accent);
          f.scale.set(0.35, 1.4 * (1.2 - t * 0.7), 0.35);
          f.position.set(0.5 * k * t * t + 0.06 * k * t, 0.62 * t - 0.22 * t * t, 0.16 * t);
          g.add(f);
        }
        fuse(g);
        this.hang('head', g, [0.13 * k, 2.6, 0.08]);
        this.feelers.push(g);
        const horn = new THREE.Mesh(spike(0.085, 0.72, 0.55), this.horn);
        horn.rotation.set(0.15, 0.5 * k, -0.75 * k);
        this.sprout('evil', 'head', horn, [0.24 * k, 2.5, -0.02]);
        const w = this.makeWing(k);
        this.hang('chest', w, [0.2 * k, 1.68, -0.3]);
        this.wings.push(w);
        w.userData.k = k;
      }
    }
  }
  // Two outlines of the same wing, soft and torn, blended by alignment.
  makeWing(k) {
    const rows = 26,
      pos = [],
      torn = [],
      col = [],
      idx = [];
    for (let i = 0; i <= rows; i++) {
      const t = i / rows,
        a = lerp(1.15, -1.5, t);
      const soft = 1.0 + 0.34 * Math.sin(t * Math.PI) - 0.42 * Math.exp(-(((t - 0.56) / 0.08) ** 2));
      const rag = (i % 4 === 0 ? 1.34 : i % 4 === 2 ? 0.52 : 0.86) * (1.0 - 0.25 * t);
      for (let j = 0; j <= 4; j++) {
        const u = j / 4;
        pos.push(Math.cos(a) * soft * u * k, Math.sin(a) * soft * u, -0.22 * u * u);
        torn.push(Math.cos(a) * rag * u * k, Math.sin(a) * rag * u, -0.3 * u * u);
        const spot = Math.exp(-(((t - 0.28) / 0.07) ** 2) - ((u - 0.7) / 0.2) ** 2);
        col.push(lerp(0.62, 1.0, u) + spot, lerp(0.62, 1.0, u) + spot * 0.8, lerp(0.7, 1.0, u) + spot * 0.3);
      }
      if (i < rows)
        for (let j = 0; j < 4; j++) {
          const n = i * 5 + j;
          idx.push(n, n + 5, n + 1, n + 1, n + 5, n + 6);
        }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.morphAttributes.position = [new THREE.Float32BufferAttribute(torn, 3)];
    g.computeVertexNormals();
    this.wingMat ||= new THREE.MeshStandardMaterial({
      side: THREE.DoubleSide,
      vertexColors: true,
      roughness: 0.75,
      emissive: '#fff',
      emissiveIntensity: 0.0,
    });
    const m = new THREE.Mesh(g, this.wingMat);
    m.updateMorphTargets();
    m.castShadow = true;
    m.frustumCulled = false;
    const wrap = new THREE.Group();
    wrap.add(m);
    wrap.userData.mesh = m;
    return wrap;
  }

  buildCommonParts() {
    // Wicked: a ridge of spines, clawed hands. Kind: a garland, and little lights that keep it company.
    [
      ['neck', [0, 1.92, -0.2], 0.24],
      ['chest', [0, 1.74, -0.33], 0.36],
      ['chest', [0, 1.52, -0.36], 0.42],
      ['spine', [0, 1.26, -0.36], 0.36],
      ['hips', [0, 1.04, -0.36], 0.26],
    ].forEach(([bone, at, h]) => {
      const s = new THREE.Mesh(spike(h * 0.24, h, 0.4), this.horn);
      s.rotation.x = -1.05;
      this.sprout('evil', bone, s, at, 'back');
    });
    for (const [s, k] of [
      ['L', 1],
      ['R', -1],
    ]) {
      [
        [0.15, -0.14, 0.1],
        [0.17, -0.16, -0.03],
        [0.03, -0.15, 0.19],
      ].forEach(([dx, dy, dz]) => {
        const c = new THREE.Mesh(spike(0.045, 0.24, 0.2), this.fang);
        c.rotation.set(Math.PI - 0.35, 0, 0.6 * k);
        this.sprout('evil', 'hand' + s, c, [(1.07 + dx) * k, 0.99 + dy, 0.12 + dz]);
      });
      const sh = new THREE.Mesh(spike(0.09, 0.36, 0.3), this.horn);
      sh.rotation.set(-0.3, 0, -0.85 * k);
      this.sprout('evil', 'chest', sh, [0.36 * k, 1.72, -0.04]);
    }
    const colors = {
      brambuck: ['#ff9db5', '#fff1c9', '#b9e08c'],
      puddlefin: ['#ffffff', '#bdf3ea', '#ffd0dc'],
      owlmoth: ['#ffe39a', '#ffffff', '#d9c8ff'],
    }[this.species];
    const garland = new THREE.Group();
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * 6.283,
        f =
          i % 2
            ? flower(colors[i % 3], 0.15)
            : new THREE.Mesh(new THREE.SphereGeometry(0.055, 8, 6), mat(colors[i % 3]));
      f.lookAt(Math.sin(a), 0.4, Math.cos(a));
      f.rotateX(Math.PI / 2);
      f.position.set(Math.sin(a) * 0.45, -Math.cos(a) * 0.1, Math.cos(a) * 0.38);
      garland.add(f);
    }
    this.sprout('good', 'neck', fuse(garland, true), [0, 1.68, 0], 'neck');
    const tex = glowTexture();
    this.lights = [...Array(7)].map((_, i) => {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: tex,
          color: '#ffe9a0',
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          opacity: 0,
        }),
      );
      s.userData.o = i * 0.9;
      this.group.add(s);
      return s;
    });
  }

  // c: { size, fat, str, align, anim, animT, move, sad, glad, energy, hunger, hold }, look: world point or null
  // See-through for a moment, when it's between you and what you're doing. It has to be drawn after the ground behind it, and
  // only the blending changes, so no shader is rebuilt (`needsUpdate` stays alone, and one pass is enough).
  fade(k) {
    this.group.traverse((o) => {
      const m = o.material;
      if (!m?.isMaterial) return;
      const V = m.userData;
      if (k < 1) {
        if (!V.veil) {
          if (m.transparent) return;
          V.veil = { transparent: false, blending: m.blending, forceSinglePass: m.forceSinglePass };
          Object.assign(m, {
            transparent: true,
            blending: THREE.CustomBlending,
            blendSrc: THREE.ConstantAlphaFactor,
            blendDst: THREE.OneMinusConstantAlphaFactor,
            forceSinglePass: true,
          });
        }
        m.blendAlpha = k;
        o.renderOrder = 6;
      } else {
        if (V.veil) {
          Object.assign(m, V.veil);
          delete V.veil;
        }
        if (o.renderOrder === 6) o.renderOrder = 0;
      }
    });
  }
  update(c, dt, look = null) {
    this.t += dt;
    const t = this.t,
      b = this.b;
    this.a = damp(this.a, c.align, 1.5, dt);
    const a = this.a,
      g = clamp(a),
      e = clamp(-a),
      pal = this.pal,
      sp = SPEC[this.species];
    const u = this.coat.userData.u;
    tint(u.uMain.value, pal, 'main', a);
    tint(u.uBelly.value, pal, 'belly', a);
    tint(u.uAccent.value, pal, 'accent', a);
    u.uGlow.value.set(a < 0 ? pal.evil.glow : pal.good.glow);
    u.uGood.value = g;
    u.uEvil.value = e;
    u.uTime.value = t;
    const pt = c.paint && Object.hasOwn(PAINTS, c.paint.p) ? c.paint : null;
    u.uPaint.value.x = pt ? Object.keys(PAINTS).indexOf(pt.p) + 1 : 0;
    if (pt) u.uTint.value.set(TINTS[pt.c] || TINTS[0]);
    tint(this.horn.color, pal, 'horn', a);
    tint(this.accent.color, pal, 'accent', a);
    this.lidMat.color.copy(u.uMain.value).multiplyScalar(0.92);
    tint(this.eyeWhite.color, pal, 'eye', a);
    this.eyeWhite.emissive.set(pal.evil.eye);
    this.eyeWhite.emissiveIntensity = Math.pow(e, 1.5) * 0.9;
    if (this.grafted) {
      tint(u.uHorn.value, pal, 'horn', a);
      tint(u.uLit.value, pal, 'lit', a);
      const m = this.mesh.morphTargetInfluences;
      m[0] = g ** 0.8;
      m[1] = e ** 0.9 * (c.wear?.back && this.species === 'kettleback' ? 0.6 : 1);
    }
    if (this.wingMat) {
      this.wingMat.color.copy(u.uAccent.value).lerp(u.uMain.value, 0.35 + 0.4 * e);
      this.wingMat.emissive.copy(u.uGlow.value);
      this.wingMat.emissiveIntensity = 0.12 * g + 0.05 * e;
    }
    for (const p of this.grow) {
      const k =
        (p.side === 'good' ? clamp((g - 0.1) / 0.65) ** 0.7 : clamp((e - 0.12) / 0.75)) *
        (p.under && c.wear?.[p.under] ? (p.under === 'back' ? 0.3 : 0) : 1) *
        (p.under ? (this.rings?.room[p.under] ?? 1) : 1);
      p.obj.visible = k > 0.01;
      if (k > 0.01) p.obj.scale.setScalar(p.s * k);
    }

    if (this.sprouts)
      for (const side of ['good', 'evil']) {
        const m = this.sprouts[side],
          k = side === 'good' ? clamp((g - 0.1) / 0.65) ** 0.7 : clamp((e - 0.12) / 0.75),
          w = m.morphTargetInfluences;
        m.visible = k > 0.01;
        w[0] = 1 - k;
        for (let i = 0; i < 3; i++)
          w[i + 1] =
            k * (1 - (c.wear?.[SLOTS[i]] ? (SLOTS[i] === 'back' ? 0.3 : 0) : 1) * (this.rings?.room[SLOTS[i]] ?? 1));
      }
    this.paint.userData.u.uTime.value = t;
    this.paint.userData.u.uStride.value = damp(
      this.paint.userData.u.uStride.value,
      c.anim === 'dance' ? 0.45 : clamp(c.move / 4),
      5,
      dt,
    );

    // Build: food makes it round, work makes it strong, and wickedness makes it hulking.
    const { fat, str } = c,
      fists = this.rings?.fists || 0;
    b.belly.scale.set(1 + fat * 0.34 - e * 0.1, 1 + fat * 0.14, 1 + fat * 0.42 - e * 0.12);
    b.ribs.scale.set(1 + str * 0.18 + e * 0.34, 1 + str * 0.1 + e * 0.14, 1 + str * 0.14 + e * 0.2);
    for (const s of 'LR') {
      b['armF' + s].scale.setScalar(1 + str * 0.25 + e * 0.32);
      b['foreF' + s].scale.setScalar(1 + str * 0.3 + e * 0.42);
      b['hand' + s].scale.setScalar((1 + e * 0.42 + g * 0.04) * (1 + 0.16 * fists));
      b['ear' + s].scale.setScalar(1 + g * 0.22 - e * 0.12);
    }
    b.head.scale.setScalar(1.32 + g * 0.16 - e * 0.2);
    b.tail1.scale.setScalar(1 + g * 0.2);
    if (this.antlers) this.antlers.forEach((o) => o.scale.setScalar(0.9 + g * 0.18 + e * 0.5));
    if (this.gills)
      for (const o of this.gills) {
        o.userData.soft.scale.setScalar(Math.max(0.01, 1 + g * 0.45 - e * 1.1));
        o.scale.setScalar(1 + g * 0.35);
        o.rotation.z = Math.sin(t * 1.8 + o.userData.i) * 0.09 * o.userData.k;
      }
    if (this.feelers)
      this.feelers.forEach((o, i) => {
        o.rotation.set(-0.1 + Math.sin(t * 1.7 + i) * 0.07 + e * 0.5, 0, (i ? 1 : -1) * e * 0.4);
        o.scale.setScalar(1 + g * 0.3 - e * 0.3);
      });

    this.dressUp(c.wear);
    this.setMarks(c.aspect, dt, t, sp);
    for (const m of this.outfit) if (m.morphTargetInfluences) m.morphTargetInfluences[0] = e ** 0.9;
    if (this.lamp?.drop) this.lamp.mesh.position.set(...this.lamp.drop).multiplyScalar(e ** 0.9);
    this.fright = Math.max(0, (this.fright || 0) - dt * 1.15);
    this.ouch = Math.max(0, (this.ouch || 0) - dt);
    // A bang makes the wicked jump like anybody else. Then they like it.
    if (this.fright > 0) this.treat = e > 0.5 ? 1.4 : 0;
    else this.treat = Math.max(0, (this.treat || 0) - dt);
    // You see the beam best once your hand has lifted, so stroking it ends in one.
    if (this.stroked && !c.touch && c.glad > 0) {
      this.treat = Math.max(this.treat, 1.9);
      this.joyT = 0;
    }
    this.stroked = !!c.touch;
    if (this.treat > 0 && !(c.sad > 0) && !(this.fright > 0)) c = { ...c, glad: Math.max(c.glad || 0, this.treat) };
    this.setPose(c, dt, g, e, look);

    // Face.
    this.blink -= dt;
    if (this.blink < -0.13) this.blink = 1.5 + Math.random() * 4;
    const sleepy = c.anim === 'sleep' ? 1 : c.energy < 0.2 ? 0.45 : 0,
      J = JOY[this.species],
      happy = c.glad > 0 && !(c.sad > 0) && c.anim !== 'sleep' && c.anim !== 'reel',
      fresh = this.fright > 0.25; // startled, and not over it yet
    this.joyT = happy ? (this.joyT || 0) + dt : 0;
    this.joy = damp(this.joy || 0, happy && !fresh ? 1 : 0, happy ? 16 : 7, dt);
    this.pet = damp(this.pet || 0, c.touch && !fresh && c.anim !== 'sleep' ? 1 : 0, c.touch ? 9 : 3.5, dt);
    // Joy squeezes the eyes up into arches, and lets them open again now and then. The wicked only narrow theirs.
    const nice = 1 - smoothstep(0.25, 0.5, e),
      squeeze = happy && this.joyT % 2.3 < 1.35 ? this.joy : 0,
      doze = this.pet * (0.62 + 0.5 * Math.sin(t * 1.5)),
      hurt = this.ouch > 0 || (c.anim === 'reel' && c.animT < 0.6) ? 1 : 0;
    for (const y of this.eyes) {
      const wide = J.eyes === 'wide' && !this.pet ? 1 : 0,
        merry = Math.max(wide || (J.eyes === 'wink' && y.k < 0) ? 0 : squeeze, doze) * nice;
      const shut = fresh
        ? 0
        : Math.max(
            sleepy,
            this.blink < 0 ? 1 : 0,
            c.sad > 0 ? 0.35 : 0,
            merry,
            hurt,
            Math.max(this.joy * 0.34, this.pet * 0.42) * (1 - nice),
          );
      y.shut = damp(y.shut || 0, clamp(shut), 22, dt);
      y.lid.rotation.x =
        lerp(-1.36 + e * 0.85 + g * 0.05 + (sp.droop || 0) * (1 - e - g * 0.45), 0.62, y.shut) -
        (fresh ? 0.5 * this.fright : wide * this.joy * 0.12);
      y.brow.rotation.z = y.k * (e * 0.55 + this.joy * (1 - nice) * 0.12) - (c.sad > 0 ? y.k * 0.4 : 0);
      y.low.rotation.x = Math.PI + lerp(0.95, 0.35, Math.max(y.shut * 0.6, this.joy * (1 - nice) * 1.15)) - e * 0.2;
      const big = (1 + g * 0.2 - e * 0.1) * (1 + this.joy * wide * 0.12 + (fresh ? 0.1 * this.fright : 0));
      y.g.scale.set(big, big, big);
      const pin = fresh ? 0.62 : 1 + this.joy * wide * 0.14;
      y.pupil.scale.set(lerp(1.05 + g * 0.18, 0.34, e) * pin, (1.05 + g * 0.18) * pin, 1);
      y.iris.scale.setScalar(1.03);
      y.glint.visible = e < 0.55 && y.shut < 0.6;
      y.glint.scale.setScalar(1 + this.joy * wide * 0.9);
      y.gaze.rotation.set(-this.headAim.x * 0.4, this.headAim.y * 0.35, 0);
      y.lash.visible = y.shut > 0.82 && (sleepy === 1 || merry > 0.6 || hurt > 0);
      y.lash.scale.y = sleepy === 1 ? -1 : 1;
      y.lash.position.y = sleepy === 1 ? -sp.eyeR * 0.12 : 0;
      y.lash.rotation.z = hurt ? y.k * 0.5 : 0;
    }
    this.irisMat.color.set(sp.iris).lerp(cB.set(pal.evil.glow), e);
    this.irisMat.emissive.set(pal.evil.glow);
    this.irisMat.emissiveIntensity = e * 0.7;
    // Two ways to open the mouth: a grin, and a round one.
    const owl = this.species === 'owlmoth',
      grin = happy ? (0.9 + 0.1 * Math.sin(this.joyT * J.hop * 2)) * (owl ? 0.75 : 1) : hurt ? 0 : e * 0.2,
      round = fresh
        ? 0.6
        : c.anim === 'eat'
          ? 0.35 + 0.35 * Math.sin(t * 16)
          : c.anim === 'roar'
            ? 1.1
            : c.anim === 'smash'
              ? 0.8
              : hurt * 0.55;
    const M = this.mouthIn.morphTargetInfluences;
    M[1] = damp(M[1], round, 16, dt);
    M[0] = damp(M[0], round > 0.05 ? 0 : grin, 16, dt);
    this.mouthIn.visible = M[0] + M[1] > 0.04;
    this.mouthIn.position.z = 4 * this.mouthOut * Math.max(M[0] * (1 - M[0]), M[1] * (1 - M[1]), 0);
    this.smile.scale.y =
      damp(this.smile.scale.y, c.sad > 0 ? -0.9 : happy ? 1 : lerp(0.75, 1.25, g) + this.pet * 0.2 - e * 1.0, 8, dt) ||
      0.01;
    this.smile.visible = M[1] < 0.2 && !owl;
    const tooth = clamp(e * 1.25 - 0.1);
    this.teeth.visible = tooth > 0.12;
    this.teeth.scale.setScalar(Math.max(0.01, tooth * (owl ? 0.8 : 1)));

    this.group.scale.setScalar(c.size);
    if (c.rings?.length && !this.rings) this.ready();
    this.rings?.update(c, dt, g, e, this.still);
    if (this.fireflies) {
      const f = this.fireflies,
        k = clamp((g - 0.4) * 1.7);
      f.mesh.visible = k > 0;
      if (k > 0) {
        for (let i = 0; i < f.n; i++) {
          const o = i * 0.9,
            r = 0.8 + 0.25 * Math.sin(t * 0.7 + o * 3);
          f.put(
            i,
            Math.cos(t * 0.6 + o) * r,
            sp.tall * 0.6 + Math.sin(t * 0.9 + o * 2) * 0.9,
            Math.sin(t * 0.6 + o) * r,
            0.2,
            k * (0.6 + 0.4 * Math.sin(t * 3 + i)),
          );
        }
        f.show();
      }
    }
    if (this.steam) {
      // three little vents, each with a few puffs at different heights; smoke when wicked
      const f = this.steam;
      f.color.setRGB(1 - e * 0.72, 1 - e * 0.76, 1 - e * 0.78);
      for (let i = 0; i < f.n; i++) {
        const v = VENTS[i % 3],
          life = (t * (0.3 + e * 0.12) + i * 0.377) % 1,
          up = life * (0.5 + e * 0.35);
        f.put(
          i,
          v[0] + v[2] * up * 0.5 + Math.sin(t * 2 + i) * 0.03 * life,
          v[1] - this.where.chest[1] + up,
          v[3] - this.where.chest[2] - up * 0.25,
          0.1 + life * 0.24,
          Math.sin(life * 3.14) * (0.34 + e * 0.2),
        );
      }
      f.show();
    }
    if (this.lights)
      this.lights.forEach((s, i) => {
        const o = s.userData.o,
          r = 0.75 + 0.25 * Math.sin(t * 0.7 + o * 3);
        s.position.set(Math.cos(t * 0.6 + o) * r, 1.5 + Math.sin(t * 0.9 + o * 2) * 0.9, Math.sin(t * 0.6 + o) * r);
        s.material.opacity = clamp((g - 0.4) * 1.7) * (0.6 + 0.4 * Math.sin(t * 3 + i));
        s.scale.setScalar(0.2);
        s.visible = g > 0.4;
      });
  }

  // What its rings have grown on it. Made the first time it's wanted, or early, so the graphics card has it ready.
  ready() {
    return (this.rings ||= new RingsView(this));
  }

  // Something went bang over there. k: how much it jumps, 0 to 1.
  flinch(at, k) {
    (this.scare ||= new THREE.Vector3()).set(at.x, at.y + 1, at.z);
    this.fright = Math.max(this.fright || 0, 0.35 + 0.75 * k);
  }
  wince() {
    this.ouch = 0.55;
  }
  setPose(c, dt, g, e, look) {
    const b = this.b,
      t = this.t,
      P = {},
      legs = SPEC[this.species].legs ?? 1;
    const set = (n, x = 0, y = 0, z = 0) => {
      P[n] = [x, y, z];
    };
    const n = c.anim,
      k = c.animT,
      breathe = Math.sin(t * (1.6 + e * 0.5));
    // Rest: the kind stand tall and open, the wicked stoop with heavy, hanging arms.
    let y = breathe * 0.008 - e * 0.05,
      lean = 0,
      roll = 0,
      spin = 0;
    set('spine', e * 0.42 - g * 0.05 + breathe * 0.012);
    set('chest', e * 0.34 - g * 0.04 + breathe * 0.02);
    set('neck', -e * 0.42);
    set('head', -e * 0.22);
    for (const [s, q] of [
      ['L', 1],
      ['R', -1],
    ]) {
      set('arm' + s, -e * 0.5 + breathe * 0.02, 0, q * (-0.52 + e * 0.42 - g * 0.04));
      set('fore' + s, -0.25 - e * 0.5, 0, q * -0.15);
      set('hand' + s, e * 0.3);
      set('leg' + s, -e * 0.3, q * e * 0.2, q * e * 0.1);
      set('shin' + s, e * 0.45);
      set('foot' + s, -e * 0.16);
      set('ear' + s, 0, 0, q * (g * 0.22 - e * 0.55 + Math.sin(t * 0.9 + q) * 0.04 - (c.sad > 0 ? 0.6 : 0)));
    }
    set(
      'tail1',
      Math.sin(t * 1.1) * 0.05 - g * 0.15 + e * 0.3,
      Math.sin(t * (c.glad > 0 ? 11 : 1.7)) * (c.glad > 0 ? 0.55 : 0.18),
    );
    set('tail2', 0.05, Math.sin(t * 1.7 - 0.9) * 0.25);
    if (this.species === 'gloamhare')
      for (const [s, q] of [
        ['L', 1],
        ['R', -1],
      ]) {
        // ears stream back at a run, swivel when still, drop when sad
        const m = clamp(c.move / 4);
        set(
          'ear' + s,
          -0.06 -
            m * 0.55 +
            g * 0.05 +
            Math.sin(t * 0.8 + q * 1.4) * 0.07 +
            (c.glad > 0 ? Math.sin(t * 9 + q) * 0.12 : 0) -
            (c.sad > 0 ? 0.75 : 0),
          0,
          q * (-0.05 - g * 0.03 - e * 0.3 + Math.sin(t * 1.1 + q * 2) * 0.04 - (c.sad > 0 ? 0.5 : 0)),
        );
      }
    const arms = (x, z, fx = 0) => {
      for (const [s, q] of [
        ['L', 1],
        ['R', -1],
      ]) {
        set('arm' + s, x, 0, q * z);
        set('fore' + s, fx, 0, 0);
      }
    };
    const wave = (f, amp) => Math.sin(t * f) * amp;

    if (n === 'walk' || c.move > 0.1) {
      // Kind ones bounce, wicked ones prowl.
      this.gait += dt * (c.move / Math.max(0.6, c.size)) * lerp(2.5, 2.0, e);
      const w = this.gait,
        sw = 0.62 + g * 0.1;
      y += Math.abs(Math.cos(w)) * (0.05 + g * 0.09) - e * 0.05;
      roll = Math.sin(w) * (0.04 + e * 0.11);
      lean = 0.06 + e * 0.1;
      for (const [s, q] of [
        ['L', 1],
        ['R', -1],
      ]) {
        const m = Math.sin(w) * q;
        P['leg' + s][0] += -m * sw;
        P['shin' + s][0] += Math.max(0, Math.cos(w) * q) * 0.95;
        P['foot' + s][0] += m * 0.2;
        if (!c.hold) {
          P['arm' + s][0] += m * (0.5 + g * 0.2 + e * 0.15);
          P['fore' + s][0] -= 0.25 + g * 0.2;
        }
      }
      P.chest[1] = Math.sin(w) * 0.12;
      P.head[1] = -Math.sin(w) * 0.1;
    }
    if (c.hold) arms(-1.25, -0.25, -0.5);
    switch (n) {
      case 'grab':
        arms(-1.0 - Math.sin(Math.min(1, k * 2) * 3.14) * 0.3, -0.35, -0.3);
        P.spine[0] += 0.75;
        y -= 0.12;
        break;
      case 'eat': {
        const m = Math.sin(t * 9) * 0.12;
        arms(-1.7 + m, -0.1, -1.35);
        P.head[0] += 0.12 + m * 0.5;
        break;
      }
      case 'inspect':
        arms(-1.45, -0.2, -0.75);
        P.head = [0.18, Math.sin(k * 2.4) * 0.3, Math.sin(k * 2.4) * 0.22];
        break;
      case 'give':
        arms(-1.2, -0.3, -0.2);
        P.spine[0] += 0.5;
        break;
      case 'throw': {
        const m = clamp(k / 0.55);
        arms(m < 0.75 ? -2.6 * m : -1.2, -0.3, m < 0.75 ? -1.0 : 0);
        P.spine[0] += m < 0.75 ? -0.35 : 0.45;
        break;
      }
      case 'pat':
        set('armR', -1.15 + wave(7, 0.14), 0, 0.25);
        set('foreR', -0.2);
        P.spine[0] += 0.45;
        P.head[0] += 0.15;
        y -= 0.05;
        break;
      case 'dance': {
        const m = Math.sin(t * 6);
        y += Math.abs(m) * 0.2;
        roll = m * 0.18;
        spin = Math.sin(t * 1.5) * 0.9;
        set('armL', -0.4, 0, 1.1 + m * 0.7);
        set('armR', -0.4, 0, -1.1 + m * 0.7);
        P.legL[0] = -Math.max(0, m) * 0.8;
        P.legR[0] = -Math.max(0, -m) * 0.8;
        P.shinL[0] = Math.max(0, m) * 1.1;
        P.shinR[0] = Math.max(0, -m) * 1.1;
        P.head[2] = -m * 0.2;
        break;
      }
      case 'roar': {
        const m = Math.sin(clamp(k / 1.7) * 3.14);
        arms(-0.7, 0.75 * m, -0.5);
        P.spine[0] -= 0.35 * m;
        P.head[0] -= 0.45 * m;
        P.head[2] = wave(30, 0.03);
        break;
      }
      case 'smash': {
        const m = k % 1.0;
        const up = m < 0.55 ? m / 0.55 : 1 - (m - 0.55) / 0.2;
        arms(-2.9 * clamp(up), -0.35, -0.2);
        P.spine[0] += lerp(0.8, -0.4, clamp(up));
        break;
      }
      case 'cast': {
        const m = clamp(k / 0.5);
        arms(-2.5 * m, 0.35 * m + wave(5, 0.1), -0.2);
        P.head[0] -= 0.3 * m;
        y += 0.05 * m;
        this.coat.userData.u.uFlash.value = m * (0.5 + 0.3 * Math.sin(t * 9));
        break;
      }
      case 'squat':
        y -= 0.3 * legs;
        for (const s of 'LR') {
          P['leg' + s][0] = -1.15;
          P['shin' + s][0] = 1.75;
          P['foot' + s][0] = -0.55;
        }
        P.spine[0] = 0.35;
        P.head = [-0.2 + wave(14, 0.02), 0, 0];
        arms(-0.9, -0.3, -1.1);
        break;
      case 'cower':
        y -= 0.2 * legs;
        for (const s of 'LR') {
          P['leg' + s][0] = -0.8;
          P['shin' + s][0] = 1.3;
          P['foot' + s][0] = -0.4;
        }
        P.spine[0] = 0.55 + wave(27, 0.016);
        P.chest[1] = wave(31, 0.022);
        P.head = [0.35 + wave(23, 0.02), wave(12, 0.04), 0];
        arms(-1.7 + wave(29, 0.035), -0.1, -1.6);
        roll = wave(33, 0.01);
        break;
      case 'sleep':
        y -= 0.52 * legs;
        for (const [s, q] of [
          ['L', 1],
          ['R', -1],
        ]) {
          set('leg' + s, -1.5, 0, q * 0.35);
          set('shin' + s, 0.35);
          set('foot' + s, 0);
        }
        P.spine[0] = 0.5 + breathe * 0.04;
        P.chest[0] = 0.35 + breathe * 0.04;
        P.head = [0.5, 0, 0.18];
        arms(-0.55, -0.45, -0.6);
        break;
      case 'look':
        P.head[2] = Math.sin(t * 1.1) * 0.12;
        break;
      // Tussling. Each warning has its own outline, so it can be read from across the island.
      case 'tell_rush': {
        const m = clamp(k / 0.35),
          q = Math.max(0, Math.sin(k * 7));
        y -= 0.16 * legs * m;
        lean = 0.2 * m;
        P.spine[0] += 0.75 * m;
        P.head = [-0.15, wave(5, 0.08), 0];
        arms(0.7 * m, 0.15, -0.5);
        P.legL[0] = -0.55 * m;
        P.shinL[0] = 0.95 * m;
        P.legR[0] = 0.5 * q * m;
        P.shinR[0] = 0.5 * m + 0.5 * q;
        break;
      }
      case 'tell_swing': {
        const m = clamp(k / 0.35);
        P.spine[1] = -0.75 * m;
        P.chest[1] = -0.35 * m;
        P.head[1] = 0.8 * m;
        set('armR', 1.1 * m, 0, -1.25 * m);
        set('foreR', -1.0 * m);
        set('armL', -0.9 * m, 0, 0.35);
        set('foreL', -0.5);
        roll = -0.12 * m + wave(16, 0.015);
        P.legR[0] = 0.35 * m;
        P.legL[0] = -0.3 * m;
        break;
      }
      case 'tell_strut':
      case 'strut': {
        const m = clamp(k / 0.3),
          q = Math.sin(t * 5);
        y += Math.abs(q) * 0.07;
        P.spine[0] = -0.28 * m;
        P.chest[0] = -0.3 * m;
        P.head = [-0.2, q * 0.35, 0.1 * q];
        set('armL', 0.35, 0, 0.75 * m);
        set('armR', 0.35, 0, -0.75 * m);
        set('foreL', -1.5 * m, 0, -0.6 * m);
        set('foreR', -1.5 * m, 0, 0.6 * m);
        roll = q * 0.09;
        break;
      }
      case 'tell_special': {
        const m = clamp(k / 0.6);
        y -= 0.12 * legs * m;
        arms(-2.5 * m, 0.5 * m, -0.3);
        P.spine[0] -= 0.25 * m;
        P.head[0] -= 0.35 * m;
        roll = wave(34, 0.025 * m);
        this.coat.userData.u.uFlash.value = m * (0.6 + 0.35 * Math.sin(t * 11));
        break;
      }
      case 'rush': {
        const m = Math.sin(clamp(k / 0.7) * 3.14);
        lean = 0.5 * m;
        P.spine[0] += 0.7 * m;
        P.head[0] -= 0.4 * m;
        arms(0.9 * m, 0.1, -0.3);
        P.legL[0] = Math.sin(k * 22) * 0.7 * m;
        P.legR[0] = -P.legL[0];
        break;
      }
      case 'swing': {
        const m = clamp(k / 0.22),
          o = 1 - clamp((k - 0.45) / 0.5);
        P.spine[1] = lerp(-0.75, 0.85, m) * o;
        P.chest[1] = lerp(-0.35, 0.4, m) * o;
        set('armR', lerp(1.1, -1.7, m) * o, 0, -0.7 * o);
        set('foreR', -0.25 * o);
        lean = 0.14 * m * o;
        break;
      }
      case 'shove': {
        const m = clamp(k / 0.18),
          o = 1 - clamp((k - 0.45) / 0.5);
        arms(lerp(-0.7, -1.6, m) * o, -0.16, lerp(-1.6, 0, m) * o);
        lean = 0.24 * m * o;
        P.spine[0] += 0.35 * m * o;
        P.legR[0] = 0.55 * m * o;
        P.legL[0] = -0.45 * m * o;
        P.shinL[0] = 0.4 * m * o;
        break;
      }
      case 'brace': {
        const m = clamp(k / 0.14) * (1 - clamp((k - 0.7) / 0.35));
        y -= 0.2 * legs * m;
        for (const [s, q] of [
          ['L', 1],
          ['R', -1],
        ]) {
          P['leg' + s] = [-0.6 * m, 0, q * 0.32 * m];
          P['shin' + s][0] = 1.0 * m;
          P['foot' + s][0] = -0.35 * m;
        }
        P.spine[0] += 0.3 * m;
        P.head[0] += 0.2 * m;
        arms(-1.75 * m, -0.42 * m, -1.35 * m);
        break;
      }
      case 'dodge': {
        const m = Math.sin(clamp(k / 0.65) * 3.14);
        y += 0.28 * m;
        roll = 0.5 * m;
        P.spine[2] = 0.2 * m;
        set('armL', -0.5, 0, 1.4 * m);
        set('armR', -0.5, 0, -0.9 * m);
        P.legL[2] = 0.45 * m;
        P.legR[2] = -0.1;
        P.shinL[0] = 0.6 * m;
        break;
      }
      case 'special': {
        const up = Math.sin(clamp(k / 0.55) * 3.14),
          m = clamp(k / 0.3),
          o = 1 - clamp((k - 0.75) / 0.3);
        y += 0.75 * up;
        arms(lerp(-2.7, -1.1, clamp((k - 0.3) / 0.25)) * o, 0.4 * o, -0.2);
        lean = 0.22 * clamp((k - 0.3) / 0.25) * o;
        for (const s of 'LR') {
          P['leg' + s][0] = -0.9 * up;
          P['shin' + s][0] = 1.2 * up;
        }
        this.coat.userData.u.uFlash.value = m * o;
        break;
      }
      case 'reel': {
        const m = 1 - clamp((k - 0.35) / 0.65);
        lean = -0.34 * m;
        P.spine[0] = -0.4 * m;
        P.head = [-0.35 * m, wave(18, 0.2 * m), 0];
        set('armL', -0.9 * m, 0, (1.1 + wave(17, 0.45)) * m);
        set('armR', -0.9 * m, 0, (-1.1 + wave(15, 0.45)) * m);
        P.legL[0] = -0.6 * m;
        P.shinL[0] = 0.5 * m;
        break;
      }
      case 'sit': {
        const m = clamp(k / 0.3);
        y -= 0.55 * legs * m;
        for (const [s, q] of [
          ['L', 1],
          ['R', -1],
        ]) {
          set('leg' + s, -1.45 * m, 0, q * 0.38 * m);
          set('shin' + s, 0.22 * m);
          set('foot' + s, -0.1);
        }
        P.spine[0] = 0.12;
        P.head = [0.1 + wave(3.1, 0.12), 0, wave(2.3, 0.22)];
        arms(0.35 * m, 0.3 * m, -0.2);
        break;
      }
      default:
        this.coat.userData.u.uFlash.value *= 0.9;
    }
    if (n !== 'cast') this.coat.userData.u.uFlash.value *= Math.exp(-dt * 5);
    // Praised: a crouch, then a bounce of its own. The wicked hunch up and rub their hands.
    let squash = 0;
    if (c.glad > 0 && !(c.sad > 0) && (n === 'idle' || n === 'look' || n === 'happy')) {
      const J = JOY[this.species],
        k = (this.joyT || 0) + dt,
        w = (k - 0.1) * J.hop,
        up = k < 0.1 ? 0 : Math.abs(Math.sin(w)),
        calm = 1 - 0.7 * (this.pet || 0),
        bad = smoothstep(0.25, 0.5, e);
      y += up * J.high * 1.6 * calm * (1 - bad * 0.75);
      squash = (k < 0.1 ? 0.09 * Math.sin((k / 0.1) * 1.57) : 0.07 * (0.35 - up)) * calm * (1 - bad * 0.6);
      roll += Math.sin(w) * J.sway * 0.4 * calm * (1 - bad);
      P.head[2] = Math.sin(w) * J.sway * calm * (1 - bad);
      P.head[0] -= 0.1 * (1 - bad);
      if (!c.hold && !(this.pet > 0.4)) {
        for (const [s, q] of [
          ['L', 1],
          ['R', -1],
        ]) {
          // Hands up, and higher with each bounce.
          P['arm' + s][0] = lerp(-0.35 - 0.2 * up, -1.25 + wave(13, 0.07) * q, bad);
          P['arm' + s][2] = lerp(q * (0.1 + 0.35 * up), q * -0.5, bad);
          P['fore' + s] = [lerp(-0.5, -1.0 - wave(13, 0.12) * q, bad), 0, lerp(q * (1.1 + 0.35 * up), 0, bad)];
        }
      }
      P.chest[0] += bad * (0.12 + wave(19, 0.06)); // a chuckle
      P.head[0] += bad * wave(19, 0.05);
    }

    // Stroked: it leans into your hand, and pushes its head up at it.
    if (this.pet > 0.01 && look) {
      const q = this.hand || (this.hand = new THREE.Vector3());
      q.copy(look);
      this.group.worldToLocal(q);
      const side = clamp(q.x / 1.1, -1, 1) * this.pet,
        fore = clamp(q.z / 1.1, -1, 1) * this.pet,
        rub = wave(3.1, 0.05) * this.pet;
      roll -= side * 0.1;
      lean += fore * 0.07;
      P.chest[0] -= 0.05 * this.pet;
      P.neck[2] = -side * 0.1;
      P.head[2] += -side * 0.22 + rub;
      P.head[0] -= 0.14 * this.pet * (fore > -0.4 ? 1 : -0.6) - rub * 0.5;
    }
    // Startled: it drops into a crouch with its hands up, and looks for what did that.
    const fr = Math.min(1, this.fright * 1.6) * (n === 'reel' || n === 'sleep' ? 0 : 1);
    if (fr > 0) {
      const k = smoothstep(0, 1, fr),
        shiver = wave(38, 0.03) * k;
      squash = Math.max(squash, 0.13 * k);
      lean -= 0.1 * k;
      P.spine[0] = lerp(P.spine[0], 0.22, k);
      P.head[0] = lerp(P.head[0], -0.12, k);
      P.head[2] = lerp(P.head[2], shiver, k);
      if (!c.hold)
        for (const [s, q] of [
          ['L', 1],
          ['R', -1],
        ]) {
          P['arm' + s] = [lerp(P['arm' + s][0], -1.25 + shiver, k), 0, lerp(P['arm' + s][2], q * 0.25, k)];
          P['fore' + s] = [lerp(P['fore' + s][0], -1.3, k), 0, 0];
        }
      look = this.scare;
    }

    // Eyes and head follow whatever has its attention.
    this.headAim ||= new THREE.Vector2();
    let ax = 0,
      ay = 0;
    if (look && !['sleep', 'cower', 'eat', 'dance', 'sit', 'reel', 'tell_strut', 'strut'].includes(n)) {
      this.look.copy(look);
      this.group.worldToLocal(this.look);
      this.look.y -= SPEC[this.species].look ?? 2.1;
      if (this.look.z > -0.5) {
        ay = clamp(Math.atan2(this.look.x, Math.max(0.3, this.look.z)), -0.9, 0.9);
        ax = clamp(-Math.atan2(this.look.y, Math.hypot(this.look.x, this.look.z)), -0.7, 0.5);
      }
    }
    this.headAim.set(damp(this.headAim.x, ax, 6, dt), damp(this.headAim.y, ay, 6, dt));
    P.head[0] += this.headAim.x * 0.7;
    P.head[1] += this.headAim.y * 0.75;
    P.neck[1] = (P.neck[1] || 0) + this.headAim.y * 0.25;

    const rate = n === 'smash' || n === 'throw' || QUICK.has(n) ? 24 : 13;
    for (const name in P) {
      const o = b[name].rotation,
        p = P[name];
      o.x = dampAngle(o.x, p[0], rate, dt);
      o.y = dampAngle(o.y, p[1], rate, dt);
      o.z = dampAngle(o.z, p[2], rate, dt);
    }
    b.root.position.y = damp(b.root.position.y, y, 14, dt);
    this.squash = damp(this.squash || 0, squash, 20, dt);
    b.root.scale.set(1 + this.squash * 0.5, 1 - this.squash, 1 + this.squash * 0.5);
    b.root.rotation.set(
      damp(b.root.rotation.x, lean, 9, dt),
      damp(b.root.rotation.y, spin, 9, dt),
      damp(b.root.rotation.z, roll, 12, dt),
    );
    if (this.wings)
      for (const w of this.wings) {
        const q = w.userData.k,
          flap =
            n === 'dance' || n === 'cast' || c.glad > 0
              ? Math.sin(t * 12) * 0.5
              : n === 'walk'
                ? Math.sin(t * 5) * 0.12
                : Math.sin(t * 1.3) * 0.06;
        w.rotation.set(0.05 + e * 0.15, q * (0.95 - g * 0.55 - e * 0.25 + flap), q * (0.1 * g - 0.35));
        w.scale.setScalar(0.72 + g * 0.42 + e * 0.32);
        w.userData.mesh.morphTargetInfluences[0] = clamp(e * 1.2);
      }
  }
  // The creature standing still, as one plain shape in its own right: for shrines and village statues.
  statue({ align = 0, fat = 0.25, wear = null, rings = null } = {}) {
    this.still = true;
    this.group.position.set(0, 0, 0);
    this.group.rotation.set(0, 0, 0);
    const c = {
        size: 1,
        fat,
        wear,
        rings,
        str: 0.2,
        align,
        anim: align < -0.35 ? 'roar' : align > 0.35 ? 'cast' : 'idle',
        animT: align < -0.35 ? 0.85 : 0.45,
        move: 0,
        sad: 0,
        glad: 0,
        energy: 1,
        hunger: 0.2,
      },
      pos = [],
      idx = [],
      v = new THREE.Vector3();
    this.a = align;
    this.blink = 2;
    for (let i = 0; i < 40; i++) this.update(c, 1 / 20);
    this.blink = 2;
    this.update(c, 0.001);
    this.group.updateMatrixWorld(true);
    this.mesh.skeleton.update();
    this.group.traverseVisible((o) => {
      if (!o.isMesh || o.material.transparent || !o.geometry.index) return;
      const t = o.geometry.index.array,
        part = o === this.rings?.mesh && o.geometry.attributes.root,
        to = new Map(); // what isn't showing is left out, points and all
      for (let i = 0; i < t.length; i++) {
        if (part && this.rings.grown(part.getW(t[i])) < 0.02) continue;
        if (!to.has(t[i])) {
          to.set(t[i], pos.length / 3);
          o.getVertexPosition(t[i], v).applyMatrix4(o.matrixWorld);
          pos.push(v.x, v.y, v.z);
        }
        idx.push(to.get(t[i]));
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }

  dispose() {
    this.group.removeFromParent();
    this.mesh.skeleton.dispose();
    this.rings?.dispose();
    this.paint.dispose();
    for (const k in this.paints) this.paints[k].dispose();
    this.lamp?.mesh.geometry.dispose();
    this.lamp?.mesh.material.dispose();
    this.group.traverse((o) => {
      if (o.geometry && o.geometry !== bodyCache[this.species]) o.geometry.dispose();
      if (o.material && o.material !== paintMat) o.material.dispose();
    });
  }
}

let glowTex = null;
export function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d', { willReadFrequently: true });
  const r = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)');
  r.addColorStop(0.25, 'rgba(255,255,255,.7)');
  r.addColorStop(1, 'rgba(255,255,255,0)');
  x.fillStyle = r;
  x.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c);
  return glowTex;
}
