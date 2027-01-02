// Draws the world. Reads World.s every frame and never changes it.
import * as THREE from 'three';
import { clamp, lerp, damp, smoothstep, noise2, fbm, makeRng, dist2 } from '../util.js';
import { winksAll } from '../sim/winks.js';
import { HALF, N } from '../sim/terrain.js';
import { VILLAGE } from '../sim/isles.js';
import { MIRACLES } from '../sim/world.js';
import { wears } from '../sim/handwear.js';
import * as M from './models.js';
import { Particles } from './particles.js';
import { CreatureView, glowTexture, fuse } from './creatureView.js';
import { OwnView } from './ownView.js';
import * as S from './scenery.js';
import { Extras } from './extras.js';
import { reveal } from './rivalView.js';
import { noiseTexture, cloudTexture, Patches } from './air.js';
import { Faces } from './faces.js';

const C = (c) => new THREE.Color(c),
  T2 = C('#000');
// What the big things do to whatever stands close by: how hard trees and houses rock and how far that reaches, how much your creature
// jumps and how near it has to be.
const SHOCK = {
  quake: { tilt: 1, far: 48, fright: 0.9, near: 30 },
  slam: { tilt: 0.6, far: 30, fright: 0.7, near: 16 },
  explode: { tilt: 0.45, far: 17, fright: 1, near: 20 },
  bolt: { tilt: 0.3, far: 11, fright: 1, near: 20 },
};
const SKIN = ['#f0c9a4', '#d9a67c', '#b97f56', '#8d5a3b', '#6b4029', '#f6d9bd'].map(C),
  HAIR = ['#2a1c1a', '#5a3825', '#a5652e', '#d9b25c', '#8c8c94', '#7a2f25'].map(C);
export const EGG = {
  brambuck: ['#c98a4b', '#fff0d0'],
  puddlefin: ['#4fa8a8', '#f19aa8'],
  owlmoth: ['#8f80c4', '#f1c766'],
  kettleback: ['#4b444c', '#ff9a4a'],
  drowsel: ['#a9cdf0', '#ffffff'],
  gloamhare: ['#5b4a8c', '#8ff0d8'],
};
export const eggColors = (sp) => EGG[sp] || EGG.brambuck;

// Everything that grows shares this: the land itself turns lush or ashen with your alignment, clouds drift over it, wind
// runs across the grass, and the shore stays wet where the sea has just been.
const landU = {
  uAlign: { value: 0 },
  uTime: { value: 0 },
  uReach: { value: [...Array(6)].map(() => new THREE.Vector4(0, 0, -1, 0)) },
  uRing: { value: 0.6 },
  uGrey: { value: 0 },
  uMark: { value: new THREE.Vector4(0, 0, 1, 0) },
  uWarm: { value: [...Array(3)].map(() => new THREE.Vector4()) },
  uNoise: { value: null },
  uCloud: { value: 0.2 },
  uSea: { value: 0 },
  uWind: { value: 1 },
  uPush: { value: [new THREE.Vector4(0, 0, 1, 0), new THREE.Vector4(0, 0, 1, 0)] },
  uFar: { value: 130 },
  uSunD: { value: new THREE.Vector3(0, 1, 0) },
  uSunG: { value: new THREE.Color('#000') },
  uMist: { value: 0 },
  uSnow: { value: 0 },
  uIce: { value: new THREE.Vector3() },
  uSkyC: { value: new THREE.Color() },
  uRim: { value: new THREE.Color('#000') },
};
// sway: how far the tops lean. ring: the ground itself. blade: grass, which bends away from the hand and the creature and thins
// out in the distance. bloom: 1 for what kindness grows, -1 for what cruelty does. soil: furrows.
// leaf: a crown of leaves, dappled and lit through from behind. clay: things people made, which keep their color whatever you're like.
function landMaterial({
  sway = 0,
  ring = false,
  blade = false,
  bloom = 0,
  soil = false,
  leaf = false,
  clay = false,
  ...opts
} = {}) {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, ...opts });
  m.onBeforeCompile = (s) => {
    landU.uNoise.value ||= noiseTexture();
    Object.assign(s.uniforms, landU);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vW; varying float vTip; uniform float uTime, uWind, uFar, uAlign; uniform vec4 uPush[2]; uniform sampler2D uNoise;' +
          (soil ? 'varying vec3 vL, vF;' : ''),
      )
      .replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
#ifdef USE_INSTANCING
 mat4 mI = modelMatrix * instanceMatrix;
#else
 mat4 mI = modelMatrix;
#endif
 vTip = 0.; ${soil ? 'vL = position; vF = normalize(mI[2].xyz);' : ''}
 vec4 o0 = mI * vec4(0., 0., 0., 1.);
 ${bloom ? `{ float hs = fract(sin(dot(o0.xz, vec2(12.98, 78.23))) * 43758.5); transformed *= ${bloom > 0 ? 'smoothstep(hs - .02, hs + .14, .34 + uAlign * .8)' : 'smoothstep(hs * .8 + .1, hs * .8 + .3, -uAlign * 1.15)'}; }` : ''}
 ${
   sway
     ? `{ float gust = texture2D(uNoise, o0.xz * .009 - uTime * vec2(.034, .02)).a; float tall = ${blade ? 'position.y' : 'position.y * position.y'};
  vec2 lean = (vec2(.86, .5) * (smoothstep(.38, .68, gust) * 1.5 - .1) + .22 * vec2(sin(uTime * 2.1 + o0.x * .7), cos(uTime * 1.7 + o0.z * .6))) * uWind * ${sway.toFixed(3)} * tall;
  ${
    blade
      ? `for (int i = 0; i < 2; i++) { vec2 aw = o0.xz - uPush[i].xy; float l = length(aw), k = smoothstep(uPush[i].z, uPush[i].z * .25, l) * uPush[i].w; lean += aw / max(l, .1) * k * tall * 1.1; transformed.y *= 1. - .6 * k; }
  transformed *= smoothstep(uFar, uFar * .72, distance(o0.xyz, cameraPosition)); vTip = position.y * (.35 + smoothstep(.45, .7, gust) * uWind);`
      : ''
  }
  vec3 la = mI[0].xyz; transformed += (vec4(lean.x, 0., lean.y, 0.) * mI).xyz / dot(la, la); }`
     : ''
 }
 vW = (mI * vec4(transformed, 1.)).xyz;`,
      );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        '#include <common>\nvarying vec3 vW; varying float vTip; uniform sampler2D uNoise; uniform float uAlign, uTime, uRing, uGrey, uCloud, uSea, uMist, uWind; uniform vec4 uReach[6], uMark, uWarm[3]; uniform vec3 uSunD, uSunG, uRim, uIce, uSkyC; uniform float uSnow;' +
          (soil ? 'varying vec3 vL, vF;' : ''),
      )
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
vec3 bump = vec3(0.);${ring ? ' vec4 n1, n2;' : ''}
${
  ring
    ? `{ // Brushwork: broad patches, then fine grain that melts away with distance. A gust shows as a paler band crossing the meadow.
  n1 = texture2D(uNoise, vW.xz * .047); n2 = texture2D(uNoise, vW.zx * .27 + .37); float near = smoothstep(120., 25., distance(vW, cameraPosition));
  diffuseColor.rgb *= .84 + .2 * n1.r + (n2.r - .5) * .3 * near; diffuseColor.rgb += (n1.a - .5) * vec3(.09, .035, -.05) * diffuseColor.g;
  bump = -vec3(n2.b - .5, 0., n2.g - .5) * .55 * near - vec3(n1.g - .5, 0., n1.b - .5) * .22;
  float gust = smoothstep(.45, .7, texture2D(uNoise, vW.xz * .009 - uTime * vec2(.034, .02)).a) * uWind; diffuseColor.rgb *= 1. + gust * .13 * smoothstep(.02, .16, diffuseColor.g - diffuseColor.r);
  float lap = uSea + .32 + .16 * sin(uTime * .9 + n1.r * 7.); float wet = smoothstep(lap + .5, lap - .05, vW.y); diffuseColor.rgb *= mix(vec3(1.), vec3(.66, .7, .74), wet); }`
    : ''
}
${blade ? 'diffuseColor.rgb *= 1. + vTip * .55;' : ''}${
          soil
            ? `{ // Furrows with a lit side and a shaded side, crumbling away into the grass at the edge.
  vec4 n = texture2D(uNoise, vW.xz * .4); float e = length(vec2(vL.x, vL.z / .78)) + (n.r - .5) * .9 + (n.a - .5) * 1.1; if (e > 4.05) discard;
  float f = vL.z * 5.02 + 1.57 + sin(vL.x * 1.7) * .25, row = smoothstep(4., 3.1, e); diffuseColor.rgb *= .82 + .26 * smoothstep(-.6, .7, sin(f)) * row + (n.r - .5) * .34; diffuseColor.rgb *= mix(.8, 1., row); bump = -vF * cos(f) * .6 * row - vec3(n.g - .5, 0., n.b - .5) * .7; }`
            : ''
        }
${leaf ? '{ vec4 n = texture2D(uNoise, vW.xz * .9 + vW.y * vec2(.66, .78)); diffuseColor.rgb *= .74 + .52 * smoothstep(.15, .85, n.r); bump = vec3(n.g - .5, 0., n.b - .5) * .7; }' : ''}
${clay ? '{ vec4 n = texture2D(uNoise, vW.xz * .22 + vW.y * vec2(.17, .23)); diffuseColor.rgb *= .91 + .18 * n.r; bump = vec3(n.g - .5, 0., n.b - .5) * .3; }' : ''}
${
  clay
    ? ''
    : `{ float bad = max(0., -uAlign), good = max(0., uAlign); float l = dot(diffuseColor.rgb, vec3(.3, .59, .11));
  diffuseColor.rgb = mix(diffuseColor.rgb, vec3(l) * vec3(.62, .5, .6), bad * .72);
  diffuseColor.rgb = mix(vec3(l), diffuseColor.rgb, 1. + good * .28) * (1. + good * .06); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(dot(diffuseColor.rgb, vec3(.3, .59, .11))), uGrey); }`
}`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        opts.side === THREE.DoubleSide
          ? 'normal = normalize(vNormal); // a blade is lit like the ground it stands on, whichever side you see'
          : ring || soil || leaf || clay
            ? '#include <normal_fragment_maps>\nnormal = normalize(normal + (viewMatrix * vec4(bump, 0.)).xyz);'
            : '#include <normal_fragment_maps>',
      )
      .replace(
        '#include <opaque_fragment>',
        `outgoingLight *= 1. - uCloud * smoothstep(.5, .66, texture2D(uNoise, vW.xz * .0042 - uTime * vec2(.0034, .002)).a);
${leaf || clay ? `{ float nv = max(0., dot(normal, normalize(vViewPosition))); outgoingLight += uRim * (diffuseColor.rgb * .75 + .08) * pow(1. - nv, 3.); }` : ''}
${leaf ? `{ float thru = pow(max(0., dot(normalize(vW - cameraPosition), uSunD)), 2.); outgoingLight += diffuseColor.rgb * uSunG * thru * 3.2; }` : ''}
${
  ring
    ? `
// A frozen lake: dark, clear ice that holds the sky, with old cracks running through it and snow blown in at the edge.
float lake = distance(vW.xz, uIce.xy); if (lake < uIce.z + 3.) { float ice = smoothstep(uIce.z - .5, uIce.z - 4.5, lake + (n1.a - .5) * 9.) * smoothstep(.74, .6, n2.a * .5 + n1.a * .5);
  if (ice > 0.) { vec3 v = normalize(cameraPosition - vW); float crack = smoothstep(.022, .0, abs(n1.r - .5)) * .8 + smoothstep(.03, .0, abs(n2.r - .47)) * .25, fr = pow(1. - max(0., v.y), 2.5); vec3 deep = mix(vec3(.10, .33, .46), vec3(.25, .56, .68), n1.a) * (uSunG.r * 4. + .25 + dot(uSkyC, vec3(.3)));
    vec3 h = normalize(v + uSunD); deep = mix(deep, uSkyC, clamp(.16 + fr * .75, 0., .9)) + uSunG * 9. * pow(max(0., h.y), 240.) + crack * .3 * uSkyC; outgoingLight = mix(outgoingLight, deep, ice * .9); } }
// Snow glitters, a few grains at a time, as you move over it.
if (uSnow > 0.) { vec3 eye = cameraPosition - vW; float away = length(eye); if (away < 58.) { float id = fract(sin(dot(floor(vW.xz * 11.), vec2(12.98, 78.23))) * 43758.5); vec2 cell = fract(vW.xz * 11.) - .5; outgoingLight += vec3(.9, .97, 1.1) * step(.9, id) * smoothstep(.96, 1., fract(id * 57. + dot(eye / away, vec3(3.1, 4.3, 2.7)) + uTime * .02)) * smoothstep(.32, .05, length(cell)) * smoothstep(60., 14., away) * uSnow * (uSunG.r * 7. + .25); } }
{ float sd = 1e4; for (int i = 0; i < 6; i++) if (uReach[i].z > 0.) sd = min(sd, distance(vW.xz, uReach[i].xy) - uReach[i].z);
  float line = smoothstep(.34, .0, abs(sd)); float dash = smoothstep(.2, .5, sin(vW.x * 1.3 + uTime) * sin(vW.z * 1.3 - uTime) + .6);
  vec3 rc = mix(vec3(1., .82, .42), vec3(1., .32, .16), clamp(-uAlign * 1.5, 0., 1.));
  outgoingLight = mix(outgoingLight, rc * 1.25, line * dash * uRing); outgoingLight *= 1. - .16 * smoothstep(0., 6., sd);
  // Lantern light on the ground, and the patch where a giant is about to hit (or a pen or haystack to aim for).
  for (int i = 0; i < 3; i++) if (uWarm[i].w > 0.) outgoingLight += diffuseColor.rgb * vec3(1., .72, .36) * uWarm[i].w * 1.5 * pow(max(0., 1. - distance(vW.xz, uWarm[i].xy) / uWarm[i].z), 1.4);
  if (abs(uMark.w) > .01) { float md = distance(vW.xz, uMark.xy) / uMark.z, rim = smoothstep(.12, .0, abs(md - .94)), fill = step(md, 1.) * .35; outgoingLight = mix(outgoingLight, uMark.w > 0. ? vec3(1., .16, .1) : vec3(1., .84, .36), clamp((rim + fill) * abs(uMark.w), 0., .85)); } }`
    : ''
}
#include <opaque_fragment>`,
      )
      // Haze that glows toward the sun, and mist lying in the low places at the ends of the day.
      .replace(
        '#include <fog_fragment>',
        `#include <fog_fragment>
{ vec3 ray = vW - cameraPosition; float far = length(ray); float s = max(0., dot(ray / far, uSunD)); gl_FragColor.rgb += uSunG * pow(s, 5.) * smoothstep(30., 260., far); gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, uMist * smoothstep(7., .5, vW.y) * smoothstep(25., 130., far)); }`,
      );
  };
  // three.js would otherwise share one compiled shader between all of these.
  m.customProgramCacheKey = () => `land:${sway}:${ring}:${blade}:${bloom}:${soil}:${leaf}:${clay}`;
  return m;
}

export class IslandView {
  constructor(renderer) {
    this.landU = landU;
    this.extras = new Extras(this);
    this.r = renderer;
    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(46, 1, 0.5, 900);
    this.scene.fog = new THREE.Fog('#bfe0e0', 120, 420);
    this.hemi = new THREE.HemisphereLight('#dff1ff', '#8a7a5a', 1.5);
    this.sun = new THREE.DirectionalLight('#fff0d0', 2.6);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.05;
    this.flash = 0;
    this.tip = [0, 0];
    this.scene.add(this.hemi, this.sun, this.sun.target);
    this.fx = new Particles(this.scene);
    this.world = null;
    this.dyn = new THREE.Group();
    this.scene.add(this.dyn);
    this.makeSky();
    this.makeAim();
    this.tmp = {
      m: new THREE.Matrix4(),
      q: new THREE.Quaternion(),
      e: new THREE.Euler(),
      p: new THREE.Vector3(),
      s: new THREE.Vector3(),
      c: new THREE.Color(),
    };
    this.shown = 0;
    this.t = 0;
  }

  // The ring on the ground under the hand: what you'd pick up, where a held thing will land, how far a miracle spreads.
  // It hugs the slope, and shows faintly through hills so it's never lost.
  makeAim() {
    const n = 56,
      g = new THREE.BufferGeometry(),
      ix = [];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 6), 3).setUsage(THREE.DynamicDrawUsage));
    for (let i = 0; i < n; i++) {
      const a = i * 2,
        b = ((i + 1) % n) * 2;
      ix.push(a, b, a + 1, b, b + 1, a + 1);
    }
    g.setIndex(ix);
    const mat = (o) =>
      new THREE.MeshBasicMaterial({
        transparent: true,
        depthWrite: false,
        fog: false,
        side: THREE.DoubleSide,
        toneMapped: false,
        ...o,
      });
    this.aimRing = new THREE.Mesh(g, mat({ polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    this.aimGhost = new THREE.Mesh(g, mat({ depthTest: false }));
    for (const m of [this.aimRing, this.aimGhost]) {
      m.frustumCulled = false;
      m.renderOrder = 4;
      m.visible = false;
      this.scene.add(m);
    }
    this.aimN = n;
    this.aimK = 0;
  }
  noAim() {
    this.aimK = 0;
    this.aimP = null;
    this.aimRing.visible = this.aimGhost.visible = false;
  }
  aim(p, k = 1) {
    this.aimK = damp(this.aimK, p ? 1 : 0, 16, 1 / 60);
    const on = this.aimK > 0.02;
    this.aimRing.visible = this.aimGhost.visible = on;
    if (p) this.aimP = p;
    if (!on || !this.aimP) return;
    const { x, z, r, kind } = this.aimP,
      a = this.aimRing.geometry.attributes.position,
      wide = clamp(0.09 * k, 0.09, 0.3),
      R = r * (0.7 + 0.3 * this.aimK) * (kind === 'pick' ? 1 + Math.sin(this.t * 5) * 0.04 : 1),
      sea = this.extras.level || 0;
    for (let i = 0; i < this.aimN; i++) {
      const t = (i / this.aimN) * 6.2832,
        c = Math.cos(t),
        s = Math.sin(t);
      for (const o of [0, 1]) {
        const px = x + c * (R - o * wide),
          pz = z + s * (R - o * wide);
        a.setXYZ(i * 2 + o, px, Math.max(sea, this.world.h(px, pz)) + 0.12, pz);
      }
    }
    a.needsUpdate = true;
    const col = { pick: '#fff2c4', drop: '#ffd45e', cast: '#8ff0ff', far: '#ff8a66' }[kind];
    this.aimRing.material.color.set(col);
    this.aimGhost.material.color.set(col);
    this.aimRing.material.opacity = 0.95 * this.aimK;
    this.aimGhost.material.opacity = 0.22 * this.aimK;
  }

  setWorld(w) {
    this.world = w;
    this.asides = null;
    this.creature?.dispose();
    this.creature = null;
    this.extras.dispose();
    this.fx?.clear(); // no smoke or petals left over from the last island
    this.pop = 1;
    this.dyn.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      for (const m of [o.material].flat())
        if (m) {
          if (m.map && m.map !== glowTexture()) m.map.dispose();
          for (const u of Object.values(m.uniforms || {})) if (u.value?.isTexture) u.value.dispose();
          m.dispose();
        }
    });
    this.dyn.clear();
    this.shown = w.s.god.align;
    landU.uSnow.value = w.isle.look.snowy ? 1 : 0;
    landU.uIce.value.set(w.isle.lake?.x || 0, w.isle.lake?.z || 0, w.isle.lake?.r || 0);
    const inst = (...a) => this.inst(...a);
    this.own = w.s.isle === 'own' ? new OwnView(this, { landMaterial, inst }) : null;
    this.makeTerrain();
    this.makeWater();
    this.makeGrass();
    this.makeInstances();
    this.makeLandmarks();
    this.extras.setWorld(w);
    w.on('fx', (e) => this.onFx(e));
  }

  // ---- fixed scenery --------------------------------------------------------------------------
  makeSky() {
    this.skyU = {
      uTop: { value: C('#5fb4d6') },
      uLow: { value: C('#ffe9c9') },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uSunC: { value: C('#fff3d0') },
      uStars: { value: 0 },
      uTime: { value: 0 },
      uGlow: { value: C('#000') },
      uDay: { value: 1 },
      uNoise: { value: noiseTexture() },
    };
    const m = new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: this.skyU,
      vertexShader:
        'varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: `varying vec3 vD; uniform sampler2D uNoise; uniform vec3 uTop,uLow,uSun,uSunC,uGlow; uniform float uStars,uTime,uDay; float h(vec3 p){ return fract(sin(dot(p,vec3(12.98,78.23,37.71)))*43758.5); }
void main(){ vec3 d=normalize(vD); float y=max(d.y,0.); vec3 c=mix(uLow,uTop,pow(y,.4)); c+=vec3(1.,.9,.7)*uDay*.1*pow(1.-y,16.); float s=max(dot(d,uSun),0.); c+=uSunC*(pow(s,900.)*3.+pow(s,14.)*.22); c+=uGlow*(pow(s,3.)*.55*(1.-y)+pow(1.-y,7.)*.35);
 // High thin cloud, lit from the sun's side.
 if(d.y>0.){ vec2 q=d.xz/(d.y+.22); float k=texture2D(uNoise,q*.085+uTime*.0011).a*.62+texture2D(uNoise,q*vec2(.21,.33)-uTime*.0008).a*.38; float cl=smoothstep(.43,.62,k)*smoothstep(.01,.13,d.y); c=mix(c,mix(uTop,vec3(1.),.2+.75*uDay)*(.6+.5*uDay)+uGlow*(.5+s*1.2),cl*.8); }

 // Round stars, a few bright ones among the faint.
 if(uStars>.01){ vec3 q=d*105., g=floor(q); float k=h(g); if(k>.9905){ float r=.13+.3*pow(h(g+7.),5.), s=smoothstep(r,r*.25,length(fract(q)-.5)); c+=mix(vec3(.75,.85,1.),vec3(1.,.9,.75),h(g+5.))*s*uStars*smoothstep(.02,.25,d.y)*(.65+.35*sin(uTime*2.+k*9000.)); } } gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(700, 32, 18), m);
    this.sky.renderOrder = 5;
    /* last, so only the sky you can see is painted */ this.scene.add(this.sky);
    // Slow, flat-bottomed clouds.
    const parts = [],
      r = makeRng(12);
    for (let i = 0; i < 7; i++) {
      const g = new THREE.SphereGeometry(1, 10, 7);
      g.scale(1.6 + r(), 0.75 + r() * 0.4, 1.2 + r() * 0.5);
      g.translate((i - 3) * 1.25, r() * 0.7, (r() - 0.5) * 1.3);
      parts.push([g, '#e9eef2', '#ffffff']);
    }
    this.puff = M.merge(parts);
    this.cloudMats = [3, 8, 14].map(
      (n) => new THREE.SpriteMaterial({ map: cloudTexture(n), depthWrite: false, fog: false }),
    );
    this.clouds = [...Array(12)].map((_, i) => {
      const m = new THREE.Sprite(this.cloudMats[i % 3]),
        k = 46 + (i % 4) * 13;
      m.position.set(Math.cos(i * 2.4) * (130 + i * 14), 55 + (i % 4) * 9, Math.sin(i * 2.4) * (130 + i * 14));
      m.scale.set(k, k * 0.5, 1);
      this.scene.add(m);
      return m;
    });
  }

  makeTerrain() {
    if (this.own) return this.own.makeTerrain(); // the land there changes, so it's drawn its own way
    const T = this.world.terrain,
      W = T.W,
      pos = new Float32Array(W * W * 3),
      col = new Float32Array(W * W * 3),
      idx = [];
    const L = this.world.isle.look,
      [sand, grass, grass2, dry, rock, snow, deep, path] = L.land.map(C),
      c = C('#000'),
      lake = this.world.isle.lake,
      ice = C('#bfe3f0'),
      cr = this.world.isle.crater,
      lava = C('#ff7a2a');
    for (let j = 0; j < W; j++)
      for (let i = 0; i < W; i++) {
        const n = j * W + i,
          x = -HALF + (i * HALF * 2) / N,
          z = -HALF + (j * HALF * 2) / N,
          h = T.grid[n],
          sl = T.slopeAt(x, z),
          nn = fbm(x * 0.05, z * 0.05, 90, 3),
          fine = noise2(x * 0.6, z * 0.6, 4);
        pos.set([x, h, z], n * 3);
        c.copy(grass)
          .lerp(grass2, smoothstep(0.42, 0.62, nn))
          .lerp(dry, smoothstep(0.52, 0.32, nn) * 0.55);
        c.lerp(sand, smoothstep(1.7, 0.9, h + (nn - 0.5) * 1.2));
        if (h < 0) c.lerp(deep, smoothstep(0, -4, h));
        c.lerp(rock, smoothstep(0.62, 1.05, sl + (fine - 0.5) * 0.25));
        c.lerp(
          snow,
          L.snowy ? smoothstep(3, 14, h + fine * 5) * smoothstep(0.9, 0.5, sl) * 0.8 : smoothstep(19, 23, h + fine * 3),
        );
        if (lake) c.lerp(ice, smoothstep(lake.r, lake.r - 3, dist2(x, z, lake.x, lake.z)) * (0.8 + fine * 0.2));
        if (cr) c.lerp(lava, smoothstep(cr.r * 0.62, cr.r * 0.3, dist2(x, z, cr.x, cr.z)));
        for (const v of this.world.s.villages) {
          const d = dist2(x, z, v.x, v.z);
          c.lerp(path, smoothstep(9 + fine * 4, 4, d) * 0.85);
        }
        c.lerp(path, smoothstep(9, 5, dist2(x, z, this.world.isle.spire.x, this.world.isle.spire.z)) * 0.6);
        const k = 0.92 + fine * 0.14;
        col.set([c.r * k, c.g * k, c.b * k], n * 3);
      }
    for (let j = 0; j < N; j++)
      for (let i = 0; i < N; i++) {
        const a = j * W + i;
        if ((i + j) & 1) idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1);
        else idx.push(a, a + W, a + W + 1, a, a + W + 1, a + 1);
      }
    // Hollows gather shade and ridges catch light. Nothing far under the sea is drawn, since the water hides it.
    const G = T.grid;
    for (let j = 0; j < W; j++)
      for (let i = 0; i < W; i++) {
        let sum = 0,
          cnt = 0;
        for (const [a, b] of [
          [3, 0],
          [-3, 0],
          [0, 3],
          [0, -3],
          [2, 2],
          [-2, 2],
          [2, -2],
          [-2, -2],
          [7, 0],
          [-7, 0],
          [0, 7],
          [0, -7],
        ]) {
          const x = i + a,
            y = j + b;
          if (x >= 0 && y >= 0 && x < W && y < W) {
            sum += Math.max(G[y * W + x], -1);
            cnt++;
          }
        }
        const n = j * W + i,
          dip = sum / cnt - Math.max(G[n], -1),
          k = 1 - clamp(dip * 0.16, -0.12, 0.34);
        col[n * 3] *= k;
        col[n * 3 + 1] *= k * 0.4 + 0.6 * Math.min(1.05, k * 1.05);
        col[n * 3 + 2] *= k * 0.5 + 0.5;
      }
    this.groundC = col;
    const seen = [];
    for (let i = 0; i < idx.length; i += 3)
      if (Math.max(G[idx[i]], G[idx[i + 1]], G[idx[i + 2]]) > -4) seen.push(idx[i], idx[i + 1], idx[i + 2]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    g.setIndex(seen);
    const m = new THREE.Mesh(g, landMaterial({ ring: true }));
    m.receiveShadow = true;
    m.renderOrder = 2;
    this.dyn.add(m); // after what stands on it
  }

  makeWater() {
    const T = this.world.terrain,
      W = T.W,
      d = new Uint8Array(W * W * 4);
    for (let i = 0; i < W * W; i++) d[i * 4] = clamp((T.grid[i] + 8) / 10) * 255;
    const tex = new THREE.DataTexture(d, W, W);
    tex.magFilter = tex.minFilter = THREE.LinearFilter;
    tex.needsUpdate = true;
    landU.uNoise.value ||= noiseTexture();
    this.waterU = {
      uDepth: { value: tex },
      uTime: { value: 0 },
      uShallow: { value: C('#7fdccb') },
      uDeep: { value: C('#1f7f96') },
      uSky: { value: C('#ffe9c9') },
      uTop: { value: C('#5fb4d6') },
      uSun: { value: new THREE.Vector3() },
      uSunC: { value: C('#fff') },
      uFog: { value: C('#fff') },
      uLight: { value: 1 },
      uLevel: { value: 0 },
      uHaze: { value: new THREE.Vector2(120, 420) },
    };
    this.waterC = this.world.isle.look.water.map(C);
    const m = new THREE.ShaderMaterial({
      transparent: true,
      uniforms: this.waterU,
      vertexShader:
        'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: `varying vec3 vW; uniform sampler2D uDepth, uNoise; uniform float uTime,uLight,uLevel; uniform vec2 uHaze; uniform vec3 uShallow,uDeep,uSky,uTop,uSun,uSunC,uFog;
void main(){ vec2 uv=(vW.xz+${HALF.toFixed(1)})/${(HALF * 2).toFixed(1)}; float land=texture2D(uDepth,clamp(uv,0.,1.)).r*10.-8.; float depth=(uv.x<0.||uv.y<0.||uv.x>1.||uv.y>1.)?8.:uLevel-land;
 // Two sheets of ripples sliding over each other, and a slow swell beneath them.
 vec3 ray=vW-cameraPosition; float dist=length(ray); vec3 v=-ray/dist;
 vec4 a=texture2D(uNoise,vW.xz*.043+uTime*vec2(.011,.007)), b=texture2D(uNoise,vec2(vW.z,-vW.x)*.071+uTime*vec2(-.009,.013)); float swell=texture2D(uNoise,vW.xz*.0061+uTime*.0016).a;
 vec2 g=(a.gb-.5)*1.1+vec2(-(b.b-.5),b.g-.5)*.85; vec3 n=normalize(vec3(-g.x,1.35+dist*.004,-g.y)); float w=a.r+b.r*.75;
 float fr=pow(1.-max(dot(v,n),0.),4.);
 vec3 c=mix(uShallow,uDeep,smoothstep(0.,5.5,depth+(swell-.5)*3.*smoothstep(1.,4.,depth))); c*=.9+.2*a.r; c=mix(c,mix(uSky,uTop,clamp(n.x*.6+n.z*.4+.3,0.,1.)*.45),fr*.6);
 // Light wobbling on a shallow bottom.
 float ca=1.-abs(a.r+b.r-1.)*5.; c+=max(0.,ca)*.16*smoothstep(2.6,.4,depth)*smoothstep(0.,.3,depth)*vec3(1.,1.,.85);
 float s=max(dot(reflect(-uSun,n),v),0.); c+=uSunC*(pow(s,140.)*.8+pow(s,18.)*.12+smoothstep(.72,.8,b.r*.5+a.r*.5)*pow(s,12.)*.9*smoothstep(240.,50.,dist));
 // Waves only break where the bottom is rising, so a flat lagoon stays clear.
 float o=2.5/${(HALF * 2).toFixed(1)}; float rise=length(vec2(texture2D(uDepth,uv+vec2(o,0.)).r-texture2D(uDepth,uv-vec2(o,0.)).r,texture2D(uDepth,uv+vec2(0.,o)).r-texture2D(uDepth,uv-vec2(0.,o)).r))*10.; float breaks=smoothstep(.35,1.1,rise);
 float swash=.55+.35*sin(uTime*.9+w*3.); float lace=smoothstep(.3,.62,b.r); float foam=breaks*(smoothstep(swash+.28,swash,depth)*mix(lace*.62,1.,smoothstep(.24,.05,depth))+smoothstep(.1,.0,abs(depth-1.35-sin(uTime*.6+w*4.)*.35))*.6*lace+smoothstep(.08,.0,abs(depth-2.7-sin(uTime*.45+w*3.)*.5))*.3*lace*lace);
 c=mix(c,vec3(1.,.99,.95),clamp(foam,0.,1.)*.88); c*=uLight; c=mix(c,uFog,smoothstep(uHaze.x,uHaze.y,dist)); c+=uSunC*pow(max(0.,dot(-v,uSun)),5.)*.16*smoothstep(40.,280.,dist);
 gl_FragColor=vec4(c,clamp(.42+depth*.26+foam,0.,.985));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`,
    });
    m.uniforms.uNoise = landU.uNoise;
    const g = new THREE.PlaneGeometry(1400, 1400);
    g.rotateX(-Math.PI / 2);
    const w = new THREE.Mesh(g, m);
    w.renderOrder = 1;
    this.sea = w;
    this.dyn.add(w);
  }

  // Grass takes its color from the ground it grows in. It's planted in squares, so squares out of sight cost nothing.
  makeGrass() {
    if (this.own) return this.own.makeGrass();
    const L = this.world.isle.look,
      thick = L.grass ?? 1,
      r = makeRng(21),
      T = this.world.terrain,
      W = T.W,
      V = this.world.s.villages,
      F = this.world.s.fields,
      sp = this.world.isle.spire,
      col = this.groundC,
      c = C('#000');
    const ground = (x, z) => {
      const i = clamp(Math.round(((x + HALF) / (HALF * 2)) * N), 0, N),
        j = clamp(Math.round(((z + HALF) / (HALF * 2)) * N), 0, N),
        n = (j * W + i) * 3;
      return c.setRGB(col[n], col[n + 1], col[n + 2]);
    };
    const free = (x, z, lo = 1.5) => {
      const h = T.heightAt(x, z);
      return h > lo &&
        h < 15.5 &&
        T.slopeAt(x, z) < 0.6 &&
        !V.some((v) => dist2(x, z, v.x, v.z) < 7) &&
        !F.some((f) => dist2(x, z, f.x, f.z) < 4.4) &&
        dist2(x, z, sp.x, sp.z) > 5.5
        ? h
        : null;
    };
    const plant = (geo, mat, spots, square, far) => {
      const cells = new Map();
      for (const q of spots) {
        const k = `${Math.floor(q.x / square)}:${Math.floor(q.z / square)}`;
        if (!cells.has(k)) cells.set(k, []);
        cells.get(k).push(q);
      }
      const o = new THREE.Object3D();
      for (const list of cells.values()) {
        const m = new THREE.InstancedMesh(geo, mat, list.length);
        list.forEach((q, i) => {
          o.position.set(q.x, q.h - 0.04, q.z);
          o.rotation.set(0, q.a, 0);
          o.scale.set(q.s, q.s * (q.t || 1), q.s);
          o.updateMatrix();
          m.setMatrixAt(i, o.matrix);
          m.setColorAt(i, q.c);
        });
        m.receiveShadow = true;
        m.renderOrder = 1;
        m.computeBoundingSphere();
        m.userData.far = far;
        this.meadow.push(m);
        this.dyn.add(m);
      }
    };
    this.meadow = [];
    const grass = [],
      flowers = [],
      thorns = [],
      want = Math.round(11500 * thick);
    for (let i = 0; i < want * 7 && grass.length < want; i++) {
      const x = r.range(-104, 104),
        z = r.range(-104, 104),
        lush = noise2(x * 0.09, z * 0.09, 6);
      if (lush < 0.36 + r() * 0.2) continue;
      const h = free(x, z);
      if (h === null) continue;
      grass.push({
        x,
        z,
        h,
        a: r() * 6.28,
        s: r.range(0.75, 1.15) * (0.75 + lush * 0.6),
        t: r.range(0.8, 1.35),
        c: ground(x, z)
          .clone()
          .multiplyScalar(1.02 + r() * 0.14),
      });
    }
    const hues = (
        L.drift === 'spores'
          ? ['#8ff0d8', '#c9a8ff', '#ffb0e0', '#fff1b8']
          : L.grey
            ? ['#e6e6ea', '#d2d4dc']
            : ['#ff9fb8', '#ffe07a', '#ffffff', '#b9a4f4', '#ff8f6b']
      ).map(C),
      many = Math.round(3000 * Math.max(thick, L.lushness ? 0.25 : 0));
    // Flowers come up in drifts of one color. How many are open depends on how kind you've been.
    for (let i = 0; i < 6000 && flowers.length < many; i++) {
      const x = r.range(-100, 100),
        z = r.range(-100, 100),
        hue = r.pick(hues);
      if (free(x, z, 1.7) === null) continue;
      for (let k = 0; k < 9 && flowers.length < many; k++) {
        const a = r() * 6.28,
          d = Math.sqrt(r()) * 4.5,
          px = x + Math.cos(a) * d,
          pz = z + Math.sin(a) * d,
          h = free(px, pz, 1.7);
        if (h !== null)
          flowers.push({ x: px, z: pz, h, a: r() * 6.28, s: r.range(1.0, 1.75), c: r() < 0.8 ? hue : r.pick(hues) });
      }
    }
    for (let i = 0; i < 6000 && thorns.length < 520; i++) {
      const x = r.range(-100, 100),
        z = r.range(-100, 100),
        h = free(x, z);
      if (h !== null)
        thorns.push({ x, z, h, a: r() * 6.28, s: r.range(0.7, 1.7), c: C(r() < 0.25 ? '#a04a52' : '#8a7484') });
    }
    plant(M.bladesGeometry(), landMaterial({ sway: 0.34, blade: true, side: THREE.DoubleSide }), grass, 30, 130);
    plant(
      M.flowerGeometry(),
      landMaterial({ sway: 0.2, blade: true, bloom: 1, side: THREE.DoubleSide }),
      flowers,
      50,
      130,
    );
    plant(M.thornGeometry(), landMaterial({ bloom: -1 }), thorns, 70, 220);
  }

  inst(geo, max, mat, shadow = true) {
    const m = new THREE.InstancedMesh(geo, mat, max);
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    m.setColorAt(0, C('#fff'));
    m.count = 0;
    m.frustumCulled = false;
    m.castShadow = shadow;
    m.receiveShadow = true;
    this.dyn.add(m);
    return m;
  }
  makeInstances() {
    const inst = (...a) => this.inst(...a);
    const land = landMaterial(),
      plain = landMaterial({ clay: true });
    const home = this.world.s.isle === 'home' || !!this.own,
      H = home ? { house: M.houseGeometry(), windows: M.windowGeometry() } : S.houseFor(this.world.s.isle);
    this.trees = (home ? M.treeGeometries() : S.treesFor(this.world.s.isle)).map((g) =>
      inst(g.clone(), 420, landMaterial({ sway: 0.008, leaf: true })),
    );
    this.rocks = inst(M.rockGeometry(), 130, land);
    this.food = inst(M.foodGeometry(), 80, plain);
    this.wood = inst(M.woodGeometry(), 40, plain);
    this.poop = inst(M.poopGeometry(), 20, plain);
    this.woollops = inst(M.woollopGeometry(), 40, plain);
    this.houses = inst(H.house.clone(), 70, plain);
    this.windowMat = new THREE.MeshStandardMaterial({ color: '#5a4a52', emissive: '#ffc864', emissiveIntensity: 0 });
    this.windows = inst(H.windows.clone(), 70, this.windowMat, false);
    const f = M.folkParts();
    this.folk = {
      robe: inst(f.robe, 320, plain),
      head: inst(f.head, 320, plain),
      hair: inst(f.hair, 320, plain),
      armL: inst(f.arm, 320, plain, false),
      armR: inst(f.arm, 320, plain, false),
    };
    this.faces = new Faces(inst);
    this.crops = inst(M.cropGeometry(), 9 * 30, landMaterial({ sway: 0.16, side: THREE.DoubleSide }), false);
    const soil = landMaterial({ soil: true });
    this.soils = this.world.s.fields.map((f) => inst(this.plot(f), 1, soil, false));
    this.cropY = [];
    this.shade = new Patches(this.dyn, 900, { color: '#2a3550' });
    this.glows = new Patches(this.dyn, 90, { light: true, color: '#ffdca4' });
    this.prints = [];
    this.stride = 0;
    this.fireballs = [...Array(4)].map(() => {
      const g = new THREE.Group();
      g.add(new THREE.Mesh(new THREE.SphereGeometry(0.7, 14, 10), new THREE.MeshBasicMaterial({ color: '#ffd25e' })));
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: glowTexture(),
          color: '#ff6a1f',
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        }),
      );
      s.scale.setScalar(5);
      g.add(s);
      g.visible = false;
      this.dyn.add(g);
      return g;
    });
    this.rainClouds = [...Array(5)].map(() => {
      const m = new THREE.Mesh(
        this.puff,
        new THREE.MeshLambertMaterial({
          vertexColors: true,
          color: '#8ea6bd',
          transparent: true,
          opacity: 0,
          depthWrite: true,
        }),
      );
      m.visible = false;
      this.dyn.add(m);
      return m;
    });
    // Lightning: two ribbons turned to the camera, a white one inside a violet glow.
    this.bolt = new THREE.Mesh(
      new THREE.BufferGeometry(),
      new THREE.MeshBasicMaterial({
        vertexColors: true,
        transparent: true,
        depthWrite: false,
        fog: false,
        toneMapped: false,
        side: THREE.DoubleSide,
      }),
    );
    this.bolt.frustumCulled = false;
    this.bolt.renderOrder = 6;
    this.bolt.visible = false;
    this.dyn.add(this.bolt);
    this.boltT = 0;
  }

  // A plowed patch that lies along the ground it's dug in, a little heaped in the middle.
  plot(f) {
    const P = [],
      I = [],
      R = 7,
      A = 30,
      c = Math.cos(f.ry),
      s = Math.sin(f.ry);
    for (let i = 0; i <= R; i++)
      for (let j = 0; j < A; j++) {
        const r = (i / R) * 4.7,
          a = (j / A) * 6.2832,
          x = Math.cos(a) * r,
          z = Math.sin(a) * r * 0.78;
        P.push(
          x,
          this.world.h(f.x + x * c + z * s, f.z - x * s + z * c) - f.y + 0.16 * smoothstep(4.6, 2.4, r) + 0.03,
          z,
        );
        if (i < R) {
          const n = i * A + j,
            m = i * A + ((j + 1) % A);
          I.push(n, m, n + A, m, m + A, n + A);
        }
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setIndex(I);
    g.computeVertexNormals();
    return M.merge([[g, '#fff']]);
  }

  makeLandmarks() {
    const w = this.world,
      S = w.isle.spire,
      y = w.h(S.x, S.z);
    this.spireMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, side: THREE.DoubleSide });
    const sp = new THREE.Mesh(M.spireModel(), this.spireMat);
    sp.position.set(S.x, y - 0.8, S.z);
    sp.castShadow = sp.receiveShadow = true;
    this.dyn.add(sp);
    this.spireLight = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture(), blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    this.spireLight.renderOrder = 3;
    /* after the sea, which would cut it in half */ this.spireLight.position.set(S.x, y + 17, S.z);
    this.dyn.add(this.spireLight);
    // Dark coral that climbs the Spire as you turn cruel, and blossoms that ring it when you're kind.
    this.coral = new THREE.Group();
    const r = makeRng(5),
      dark = new THREE.MeshStandardMaterial({
        color: '#23161d',
        emissive: '#ff3b14',
        emissiveIntensity: 0.12,
        roughness: 0.6,
      });
    for (let i = 0; i < 26; i++) {
      const a = i * 2.4,
        h = r.range(1.5, 4.5) * (1 - i / 40),
        yy = i * 0.45,
        rad = 4.4 * (1 - i / 32) ** 1.1;
      const c = new THREE.Mesh(new THREE.ConeGeometry(0.3, h, 6), dark);
      c.position.set(Math.cos(a) * rad, yy, Math.sin(a) * rad);
      c.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9);
      this.coral.add(c);
    }
    fuse(this.coral).children[0].castShadow = true;
    const pet = ['#ff9db5', '#ffd873', '#ffffff', '#bfe8ff'].map(C);
    this.bloom = new THREE.InstancedMesh(new THREE.SphereGeometry(0.42, 8, 6), new THREE.MeshLambertMaterial(), 46);
    this.bloom.frustumCulled = false;
    this.bloomAt = [];
    this.bloomed = -1;
    for (let i = 0; i < 46; i++) {
      const a = i * 2.4,
        rad = r.range(4.9, 7.4),
        x = Math.cos(a) * rad,
        z = Math.sin(a) * rad;
      this.bloomAt.push([x, w.h(S.x + x, S.z + z) - y + 0.25, z]);
      this.bloom.setColorAt(i, pet[i % 4]);
    }
    this.coral.position.set(S.x, y, S.z);
    this.bloom.position.set(S.x, y, S.z);
    this.dyn.add(this.coral, this.bloom);
    this.glyphs = w.s.glyphs.map((g) => {
      const o = new THREE.Group(),
        st = new THREE.CylinderGeometry(0.85, 1.15, 3.6, 7);
      st.scale(1, 1, 0.5);
      const slab = new THREE.Mesh(st, new THREE.MeshLambertMaterial({ color: '#8b8796', flatShading: true }));
      slab.position.y = 1.5;
      slab.castShadow = true;
      o.add(slab);
      const face = new THREE.Mesh(
        new THREE.PlaneGeometry(1.25, 1.25),
        new THREE.MeshBasicMaterial({
          map: M.glyphTexture(MIRACLES[g.m].shape),
          transparent: true,
          color: '#8ff0ff',
          depthWrite: false,
        }),
      );
      face.position.set(0, 1.95, 0.56);
      const back = face.clone();
      back.position.z = -0.56;
      back.rotation.y = Math.PI;
      o.add(face, back);
      const beam = new THREE.Mesh(
        M.fadeUp(new THREE.CylinderGeometry(0.7, 0.9, 40, 14, 8, true)),
        new THREE.MeshBasicMaterial({
          color: '#8ff0ff',
          vertexColors: true,
          fog: false,
          transparent: true,
          opacity: 0.05,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        }),
      );
      beam.position.y = 20;
      beam.renderOrder = 2;
      o.add(beam);
      o.position.set(g.x, w.h(g.x, g.z), g.z);
      o.rotation.y = 0.3;
      this.dyn.add(o);
      return { g, face, beam, o };
    });
    this.stores = w.s.villages.map((v) => {
      const s = M.storeModel(VILLAGE[v.id].hue),
        b = w.storeOf(v.id);
      s.group.position.set(b.x, b.y, b.z);
      this.dyn.add(s.group);
      return { v, b, ...s };
    });
    // Highcairn's beacon.
    this.beacon = null;
    this.boat = null;
    if (w.s.isle === 'home') {
      const hc = w.s.villages[2],
        bx = hc.x - 12,
        bz = hc.z - 13;
      this.beacon = new THREE.Mesh(
        M.merge([
          [new THREE.CylinderGeometry(1.1, 1.6, 3.2, 8).translate(0, 1.6, 0), '#8d8a94', '#c3bdc0'],
          [new THREE.CylinderGeometry(1.7, 1.1, 0.8, 10).translate(0, 3.5, 0), '#5a4a52', '#7c6a70'],
        ]),
        new THREE.MeshLambertMaterial({ vertexColors: true }),
      );
      this.beacon.position.set(bx, w.h(bx, bz), bz);
      this.beacon.castShadow = true;
      this.dyn.add(this.beacon);
    }
    this.egg = null;
    // A sailing boat that comes by once the beacon is lit.
    if (this.beacon)
      this.boat = new THREE.Mesh(
        M.boatModel(),
        new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
      );
    if (this.boat) {
      this.boat.visible = false;
      this.dyn.add(this.boat);
    }
    // A small golden copy of the Spire, upside down, points at whatever the current lesson or wish is about.
    this.marker = new THREE.Mesh(
      M.spireModel().scale(0.14, 0.1, 0.14).rotateX(Math.PI).translate(0, 0.9, 0),
      new THREE.MeshLambertMaterial({
        color: '#ffd23f',
        emissive: '#c98a10',
        emissiveIntensity: 0.55,
        vertexColors: true,
        side: THREE.DoubleSide,
      }),
    );
    this.marker.visible = false;
    this.dyn.add(this.marker);
  }

  makeEgg(e) {
    const g = new THREE.Group(),
      pts = [...Array(15)].map((_, i) => {
        const a = (i / 14) * Math.PI;
        return [Math.max(0.001, Math.sin(a) * 0.98 * (1 - 0.16 * -Math.cos(a))), 1.3 - Math.cos(a) * 1.3];
      });
    const [base, spot] = eggColors(e.species),
      shell = new THREE.LatheGeometry(
        pts.map(([x, y]) => new THREE.Vector2(x, y)),
        26,
      ),
      p = shell.attributes.position,
      col = [],
      a = C(base),
      b = C(spot),
      c = C('#000');
    for (let i = 0; i < p.count; i++) {
      c.copy(a).lerp(b, smoothstep(0.6, 0.66, noise2(p.getX(i) * 2.6 + 9, p.getY(i) * 2.2 + p.getZ(i) * 2.6, 3)));
      col.push(c.r, c.g, c.b);
    }
    shell.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    this.eggMat = new THREE.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.4,
      emissive: '#ffb45e',
      emissiveIntensity: 0,
    });
    const m = new THREE.Mesh(shell, this.eggMat);
    m.castShadow = true;
    g.add(m);
    for (let i = 0; i < 16; i++) {
      const t = i * 0.3927,
        s = new THREE.Mesh(
          new THREE.CapsuleGeometry(0.1, 1, 3, 6),
          new THREE.MeshLambertMaterial({ color: i % 2 ? '#a9835a' : '#c7a06d' }),
        );
      s.position.set(Math.cos(t) * 1.05, 0.12 + (i % 3) * 0.12, Math.sin(t) * 1.05);
      s.rotation.set(1.4, t + 0.4, 0.2);
      g.add(s);
    }
    g.scale.setScalar(1.25);
    g.position.set(e.x, this.world.h(e.x, e.z), e.z);
    this.dyn.add(g);
    return g;
  }

  onFx(e) {
    if (e.kind === 'clash') {
      // The two of them are in the way of it, so it's drawn on the side you're watching from.
      const p = this.tmp.p.copy(this.camera.position).sub({ x: e.x, y: e.y, z: e.z }).normalize();
      this.fx.play({ ...e, x: e.x + p.x * 1.7 * e.r, y: e.y + p.y * 1.7 * e.r, z: e.z + p.z * 1.7 * e.r });
      if (e.ouch) this.creature?.wince();
    } else this.fx.play(e);
    if (e.kind === 'bolt') {
      this.flash = this.calm ? 0.3 : 0.9;
      this.boltT = 0.46;
      this.boltAt = e;
      this.strike();
    }
    const S = SHOCK[e.kind];
    if (S) {
      this.tremble(e.x, e.z, S.tilt, S.far);
      this.startle(e, S.fright, S.near);
    }
    if (e.kind === 'explode') this.flash = Math.max(this.flash, this.calm ? 0.15 : 0.4);
  }
  // A new path for the lightning, from the clouds to where it strikes.
  strike() {
    const e = this.boltAt,
      eye = this.camera.position,
      pos = [],
      col = [],
      idx = [],
      far = Math.max(0.7, eye.distanceTo(this.tmp.p.set(e.x, e.y, e.z)) / 42),
      A = new THREE.Vector3(),
      B = new THREE.Vector3(),
      side = new THREE.Vector3();
    const run = (pts, k) => {
      for (const [w, a, [r, g, b]] of [
        [0.95, 0.5, [0.5, 0.36, 1]],
        [0.2, 1, [1, 1, 1]],
      ])
        pts.forEach((p, i) => {
          A.copy(pts[Math.min(i + 1, pts.length - 1)]).sub(pts[Math.max(0, i - 1)]);
          side
            .crossVectors(A, B.copy(eye).sub(p))
            .normalize()
            .multiplyScalar(w * far * k * (0.75 + 0.5 * Math.random()));
          const n = pos.length / 3,
            sharp = w < 0.5 ? 1 : 0;
          pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x, p.y, p.z, p.x + side.x, p.y + side.y, p.z + side.z);
          col.push(r, g, b, sharp * 0.9, r, g, b, a, r, g, b, sharp * 0.9);
          if (i < pts.length - 1)
            idx.push(n, n + 3, n + 1, n + 1, n + 3, n + 4, n + 1, n + 4, n + 2, n + 2, n + 4, n + 5);
        });
    };
    const jag = (from, to, n, wide) =>
      [...Array(n + 1)].map((_, i) => {
        const t = i / n,
          loose = wide * (i && i < n ? 1 - t * 0.7 : 0);
        return new THREE.Vector3(
          lerp(from.x, to.x, t) + (Math.random() - 0.5) * loose,
          lerp(from.y, to.y, t) + (Math.random() - 0.5) * loose * 0.5,
          lerp(from.z, to.z, t) + (Math.random() - 0.5) * loose,
        );
      });
    const main = jag({ x: e.x + 8, y: e.y + 62, z: e.z - 6 }, e, 17, 7);
    run(main, 1);
    for (const i of [4, 7, 10, 12]) {
      const p = main[i],
        q = Math.random() * 6.283,
        r = 7 + Math.random() * 7;
      run(jag(p, { x: p.x + Math.cos(q) * r, y: p.y - r * 0.9, z: p.z + Math.sin(q) * r }, 5, 3), 0.45);
    }
    const g = this.bolt.geometry;
    g.dispose();
    this.bolt.geometry = new THREE.BufferGeometry();
    this.bolt.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    this.bolt.geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    this.bolt.geometry.setIndex(idx);
  }
  // The ground jumps here, and everything standing on it rocks as the wave goes by.
  tremble(x, z, k, far) {
    const Q = this.tremor;
    if (Q && Q.k * Math.exp(-2 * Q.t) > k) return;
    this.tremor = { x, z, k: this.calm ? k * 0.5 : k, far, t: 0 };
  }
  // How far something here leans because of that, as [x, z]. high: how far its top swings.
  rock(x, z, high = 1) {
    const Q = this.tremor,
      L = this.tip;
    L[0] = L[1] = 0;
    if (!Q) return L;
    const d = dist2(x, z, Q.x, Q.z),
      s = Q.t - d / 45,
      a = s > 0 && d < Q.far ? high * Q.k * 0.19 * Math.exp(-2.3 * s) * Math.min(1, s * 9) * (1 - d / Q.far) : 0;
    if (a > 0.001) {
      L[0] = Math.sin(s * 21 + x) * a;
      L[1] = Math.cos(s * 17 + z) * a;
    }
    return L;
  }
  // Your creature jumps at a bang close by, and looks to see what it was.
  startle(e, k, near) {
    const c = this.world.s.creature;
    if (!c || !k || !this.creature || c.anim === 'sleep' || c.anim === 'cast' || this.world.s.tussle) return;
    const d = dist2(c.x, c.z, e.x, e.z) - 1.5 * c.size;
    if (d < near) this.creature.flinch(e, k * (1 - 0.6 * clamp(d / near)));
  }

  // ---- every frame ------------------------------------------------------------------------------
  put(mesh, n, x, y, z, ry, sx, sy = sx, sz = sx, rx = 0, rz = 0) {
    const t = this.tmp;
    t.e.set(rx, ry, rz, 'YXZ');
    t.q.setFromEuler(t.e);
    t.m.compose(t.p.set(x, y, z), t.q, t.s.set(sx, sy, sz));
    mesh.setMatrixAt(n, t.m);
  }

  // A stone copy of the creature, or of how it once looked, for shrines and villages.
  statue(look) {
    const c = look || this.world.s.creature;
    if (!c) return null;
    const v = new CreatureView(c.species),
      body = v.statue(look || undefined);
    v.dispose();
    if (!body) return null;
    const N = body.attributes.normal,
      col = new Float32Array(N.count * 3);
    for (let i = 0; i < N.count; i++) {
      const k = 0.84 + 0.16 * N.getY(i);
      col[i * 3] = 0.62 * k;
      col[i * 3 + 1] = 0.6 * k;
      col[i * 3 + 2] = 0.53 * k;
    }
    body.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const m = new THREE.Mesh(body, (this.stoneMat ||= new THREE.MeshLambertMaterial({ vertexColors: true })));
    m.castShadow = true;
    m.scale.setScalar(0.8);
    return m;
  }

  update(dt, cam) {
    this.fx.frozen(dt < 0.001);
    this.shade.begin();
    this.glows.begin();
    const w = this.world,
      s = w.s;
    this.t += dt;
    const t = this.t;
    this.shown = damp(this.shown, s.god.align, 0.8, dt);
    landU.uAlign.value = this.shown;
    landU.uTime.value = t;
    const reach = w.reach();
    landU.uReach.value.forEach((v, i) => {
      const c = reach[i];
      if (c) v.set(c.x, c.z, c.r, 0);
      else v.z = -1;
    });
    this.extras.cam = { focus: cam.focus, dist: cam.dist, x: this.camera.position.x, z: this.camera.position.z };
    this.updateLight(dt, cam);
    this.updateThings(dt);
    this.updateVillages(dt);
    this.updateFolk(dt);
    this.updateLandmarks(dt);
    this.updateCreature(dt);
    this.extras.update(dt);
    this.own?.update(dt);
    this.ground(dt);
    this.shade.end();
    this.glows.end();
    this.fx.update(dt, (this.r.domElement.height * 0.9) / Math.tan((this.camera.fov * Math.PI) / 360) / 1.8);
  }

  updateLight(dt, cam) {
    const w = this.world,
      d = w.dayTime,
      a = this.shown,
      bad = clamp(-a),
      good = clamp(a),
      T = this.tmp.c;
    const sunH = Math.sin((d - 0.25) * 6.283),
      day = smoothstep(-0.12, 0.25, sunH) * (w.isle.dusk ? 0.3 : 1),
      dusk = Math.exp(-((sunH / 0.22) ** 2));
    this.day = day;
    const ang = (d - 0.25) * 6.283,
      dir = this.skyU.uSun.value.set(Math.cos(ang) * 0.8, Math.max(0.27, Math.abs(sunH)), 0.45).normalize();
    const top = this.skyU.uTop.value
      .set('#16224a')
      .lerp(T.set('#1b84dc'), day)
      .lerp(T.set('#6a5fae'), dusk * 0.55)
      .lerp(T.set(day > 0.5 ? '#6a3347' : '#1c0f1e'), bad * 0.75)
      .lerp(T.set('#2fa4ee'), good * day * 0.4);
    const low = this.skyU.uLow.value
      .set('#33406b')
      .lerp(T.set('#8fd2f4'), day)
      .lerp(T.set('#ff9d5e'), dusk * 0.82)
      .lerp(T.set(day > 0.5 ? '#c9775e' : '#3b1a22'), bad * 0.65)
      .lerp(T.set('#ffeec2'), good * day * 0.22);
    // Each island's own air, and whatever the weather is doing to it.
    const L = w.isle.look,
      X = this.extras,
      storm = X.storm || 0,
      grey = L.grey ? X.grey : 1;
    if (L.sky) {
      const k = L.sky[1] * grey * (1 - bad * 0.5),
        dim = w.isle.dusk ? 1 : 0.25 + 0.75 * day;
      T.set(L.sky[0]).multiplyScalar(dim);
      const deep = L.grey || w.isle.dusk;
      top.lerp(T, k * (deep ? 0.8 : 0.25));
      low.lerp(T, deep ? k : Math.min(0.85, k * 2.2));
    } // the tint gathers at the horizon, and the blue stays overhead
    const haze = {
      blizzard: ['#e2ebf2', -6, 62, 0.95],
      sandstorm: ['#dba968', -4, 66, 0.92],
      silence: ['#c2c5cd', 20, 150, 0.8],
      eruption: ['#a8553a', 60, 280, 0.55],
      tide: ['#8fb4bc', 50, 260, 0.35],
      murks: ['#2a2348', 30, 190, 0.5],
    }[X.kind];
    if (haze && storm > 0.01) {
      T.set(haze[0]).multiplyScalar(0.3 + 0.7 * Math.max(day, w.isle.dusk ? 0.6 : 0));
      top.lerp(T, storm * haze[3]);
      low.lerp(T, storm * haze[3]);
    }
    const f0 = lerp(120, haze ? haze[1] + cam.dist * 0.5 : 120, storm),
      f1 = lerp(420, haze ? haze[2] + cam.dist * 1.35 : 420, storm);
    this.scene.fog.near = f0;
    this.scene.fog.far = f1;
    this.waterU.uHaze.value.set(f0, f1);
    this.waterU.uLevel.value = X.level || 0;
    this.sea.position.y = X.level || 0;
    this.skyU.uSunC.value.set('#aab8ff').lerp(T.set('#fff1c9'), day);
    this.skyU.uStars.value = (1 - day) * (1 - bad * 0.5);
    this.skyU.uTime.value = this.t;
    // The sun's own glow in the haze: gold at midday, deep orange at the ends of the day, silver under the moon.
    this.skyU.uGlow.value.set('#ff7a35').multiplyScalar(dusk * (1 - bad * 0.3));
    this.skyU.uDay.value = day;
    landU.uSunD.value.copy(dir);
    landU.uSunG.value
      .set('#ffe2a8')
      .multiplyScalar(0.1 * day)
      .add(T.set('#ff7a30').multiplyScalar(dusk * 0.34));
    landU.uMist.value = (dusk * 0.5 + (1 - day) * 0.22) * (1 - storm);
    landU.uCloud.value = 0.05 + 0.2 * day * (1 - storm);
    landU.uSea.value = X.level || 0;
    landU.uWind.value = 1 + storm * 1.3;
    this.waterU.uTop.value.copy(top);
    this.waterU.uSunC.value
      .set('#9fb4ff')
      .lerp(T.set('#fff0c4'), day)
      .lerp(T.set('#ffa25e'), dusk * 0.7);
    this.scene.fog.color
      .copy(low)
      .add(T.setRGB(1, 0.9, 0.7).multiplyScalar(0.1 * day))
      .add(T.copy(this.skyU.uGlow.value).multiplyScalar(0.37));
    /* the same color the sky has at the horizon, so the sea has no edge */ this.waterU.uFog.value.copy(
      this.scene.fog.color,
    );
    this.waterU.uSky.value.copy(low);
    this.waterU.uSun.value.copy(dir);
    this.waterU.uTime.value = this.t;
    this.waterU.uLight.value = lerp(0.42, 1, day);
    this.waterU.uShallow.value.copy(this.waterC[0]).lerp(T.set('#7a5a5e'), bad * 0.7);
    this.waterU.uDeep.value.copy(this.waterC[1]).lerp(T.set('#2b1a2e'), bad * 0.75);
    this.flash = Math.max(0, this.flash - dt * 3.5);
    // It strikes, and strikes again a moment later along a new path. Only the lightning flickers, never the whole picture.
    if (this.boltT > 0) {
      const was = this.boltT;
      this.boltT -= dt;
      if (was > 0.3 && this.boltT <= 0.3) this.strike();
      this.bolt.material.opacity = this.boltT > 0.34 ? 1 : this.boltT > 0.3 ? 0.25 : clamp(this.boltT / 0.26);
    }
    this.bolt.visible = this.boltT > 0;
    if (this.tremor && (this.tremor.t += dt) > 3) this.tremor = null;
    this.sun.color
      .set('#9bb0f2')
      .lerp(T.set('#fff0cf'), day)
      .lerp(T.set('#ff9a50'), dusk * 0.68)
      .lerp(T.set('#ff9a78'), bad * 0.35);
    this.sun.intensity = (lerp(1.0 * (L.moon || 1), 2.7, day) + dusk * 0.9) * (1 - bad * 0.18) + this.flash * 5;
    this.hemi.color.copy(top).lerp(T.set('#ffffff'), 0.45);
    this.hemi.groundColor.set('#8a7a5a').lerp(T.set('#5a3a3a'), bad);
    this.hemi.intensity = lerp(1.02 * (L.moon || 1), 1.45, day) + dusk * 0.45 + this.flash * 2;
    this.hemi.groundColor.lerp(T.set('#46507e'), (1 - day) * 0.7);
    landU.uSkyC.value.copy(low).lerp(top, 0.45);
    if (L.snowy) {
      this.hemi.color.lerp(T.set('#7fb2ff'), 0.6 * day);
      this.hemi.groundColor.lerp(T.set('#86aef2'), 0.7 * day);
      this.sun.intensity *= 1 + 0.42 * day;
      this.hemi.intensity *= 1 + 0.1 * day;
    }
    landU.uRim.value
      .copy(top)
      .lerp(low, 0.5)
      .lerp(T.set('#ffd9a8'), 0.35 * day)
      .multiplyScalar(0.25 + 0.5 * day);
    T.copy(top)
      .lerp(low, 0.7)
      .lerp(T2.set('#aab4d4'), 0.3) // at night the clouds are this island's own sky with the moon on it
      .lerp(T2.set('#ffffff'), day)
      .lerp(T2.set('#ffb48a'), dusk * 0.6)
      .lerp(T2.set('#8a5a62'), bad * 0.6);
    T.multiplyScalar(w.isle.dusk ? 0.75 : 1 + 0.75 * day);
    for (const m of this.cloudMats) {
      m.color.copy(T);
      m.opacity = (0.6 + 0.35 * day) * (1 - storm * 0.7);
    }
    this.clouds.forEach((c, i) => {
      c.position.x += dt * (0.7 + (i % 3) * 0.3);
      if (c.position.x > 320) c.position.x = -320;
      const k = (46 + (i % 4) * 13) * smoothstep(35, 105, c.position.distanceTo(this.camera.position)); // none so near that it fills the view
      c.scale.set(k, k * 0.5, 1);
      c.visible = k > 1;
    });
    // The shadow picture sits a little ahead of where you're looking, since that's the part of the ground you can see.
    const fx = cam.focus.x - this.camera.position.x,
      fz = cam.focus.z - this.camera.position.z,
      fl = Math.hypot(fx, fz) || 1,
      e = clamp(cam.dist * 1.0, 28, 88),
      ahead = e * 0.4 * smoothstep(1.3, 0.5, cam.pitch ?? 0.8),
      f = { x: cam.focus.x + (fx / fl) * ahead, y: cam.focus.y, z: cam.focus.z + (fz / fl) * ahead },
      sc = this.sun.shadow.camera,
      snap = (e * 2) / 2048;
    if (this.shE !== e) {
      this.shE = e;
      sc.left = sc.bottom = -e;
      sc.right = sc.top = e;
      sc.near = 10;
      sc.far = 260;
      sc.updateProjectionMatrix();
    }
    this.sun.target.position.set(Math.round(f.x / snap) * snap, f.y, Math.round(f.z / snap) * snap);
    this.sun.position.copy(this.sun.target.position).addScaledVector(dir, 130);
    this.sky.position.copy(this.camera.position);
  }

  // Shade where things stand, lamplight round the houses, footprints, and grass parting round the hand and the creature.
  ground(dt) {
    const w = this.world,
      s = w.s,
      S = this.shade,
      c = s.creature,
      h = w.hand,
      day = this.day,
      k = 0.34 + 0.3 * (1 - day),
      P = landU.uPush.value,
      night = clamp(1 - day * 1.6),
      cp = this.camera.position;
    for (const e of s.things) {
      if (e.mode !== 'rest') {
        if (e.mode === 'held') S.add(w, e.x, e.z, (e.size || 1) * 1.4, 0.4);
        continue;
      }
      if (e.kind === 'tree') S.add(w, e.x, e.z, e.size * 1.75, k + 0.16, { id: e.id });
      else if (e.kind === 'rock' || e.kind === 'boulder')
        S.add(w, e.x, e.z, e.size * (e.kind === 'boulder' ? 2.4 : 1.25), k, { id: e.id });
      else if (e.kind !== 'glim') S.add(w, e.x, e.z, 0.95 * (e.size || 1), k);
    }
    for (const f of s.folk) if (f.mode === 'walk') S.add(w, f.x, f.z, f.child ? 0.4 : 0.55, k);
    for (const b of s.buildings) {
      S.add(w, b.x, b.z, b.kind === 'store' ? 5.2 : 3.4, k + 0.1, { id: b.id });
      if (night > 0.02 && b.progress >= 1)
        this.glows.add(
          w,
          b.x,
          b.z,
          b.kind === 'house' ? 5.8 : 7.6,
          night * (0.42 + 0.03 * Math.sin(this.t * 7 + b.id)),
          {
            id: b.id,
            lift: 0.12,
          },
        );
    }
    if (c) {
      const z = c.size * (c.big || 1);
      if (this.creature?.group.visible) S.add(w, c.x, c.z, z * 1.05, 0.5);
      const go = this.trod ? dist2(c.x, c.z, this.trod.x, this.trod.z) : 0;
      if (!this.trod || go > 6 * z) this.trod = { x: c.x, z: c.z };
      else if (go > 0.85 * z) {
        this.trod = { x: c.x, z: c.z };
        const q = (this.stride ^= 1) ? 1 : -1;
        if (w.h(c.x, c.z) > 0.3)
          this.prints.push({
            x: c.x + Math.cos(c.ry) * 0.3 * z * q,
            z: c.z - Math.sin(c.ry) * 0.3 * z * q,
            r: 0.27 * z,
            ry: c.ry,
            t: 0,
          });
        if (this.prints.length > 44) this.prints.shift();
      }
      P[1].set(c.x, c.z, z * 1.15 + 0.4, 1);
    } else P[1].w = 0;
    for (const p of this.prints) {
      p.t += dt;
      S.add(w, p.x, p.z, p.r, 0.62 * clamp(1 - p.t / 26), { ry: p.ry, rz: p.r * 1.6, lift: 0.05 });
    }
    while (this.prints[0]?.t > 26) this.prints.shift();
    const low = clamp(1 - (h.y - w.h(h.x, h.z)) / 7);
    P[0].set(h.x, h.z, 2.6, low * 0.9); // Down among the grass you can't make out blades very far off, and drawing them was most of the work.
    const reach = (this.reach = damp(this.reach ?? 130, this.small ? (w.small?.ride ? 92 : 60) : 130, 1.6, dt)),
      most = Math.min(reach, this.lean ? 80 : 130);
    landU.uFar.value = most;
    for (const m of this.meadow) {
      const b = m.boundingSphere;
      m.visible = cp.distanceTo(b.center) - b.radius < (m.userData.far > 130 && !this.small ? m.userData.far : most);
    }
  }

  // While two creatures tussle, whatever stands between them and the camera sinks out of the way.
  aside(e) {
    const T = this.world.s.tussle,
      k = (this.asides ||= new Map()),
      K = this.clip;
    if (!T && !K && !k.size) return 1;
    let to = 1;
    if (K && !T && e.mode === 'rest' && e.kind === 'tree') {
      const dx = K.x - K.fx,
        dz = K.z - K.fz,
        D = dx * dx + dz * dz || 1,
        f = clamp(((e.x - K.fx) * dx + (e.z - K.fz) * dz) / D, 0, 1.25),
        r = 1.75 * e.size + 0.5;
      if (f > 0.1 && dist2(e.x, e.z, K.fx + dx * f, K.fz + dz * f) < r && K.fy + (K.y - K.fy) * f > e.y + 0.7 * e.size)
        to = 0.02;
    } // small, and leaves are in the way
    if (T && e.mode === 'rest') {
      const p = this.camera.position,
        dx = p.x - T.x,
        dz = p.z - T.z,
        D = Math.hypot(dx, dz) || 1,
        x = e.x - T.x,
        z = e.z - T.z,
        f = (x * dx + z * dz) / D;
      if (f > 3 && f < D + 4 && Math.abs(x * dz - z * dx) / D < 4 + f * 0.3) to = 0.02;
    }
    const v = damp(k.get(e.id) ?? 1, to, 7, this.dt || 0);
    if (to === 1 && v > 0.985) {
      k.delete(e.id);
      return 1;
    }
    k.set(e.id, v);
    return v;
  }

  updateThings(dt) {
    this.dt = dt;
    const s = this.world.s,
      t = this.t,
      n = { t: Array(this.own ? 21 : 3).fill(0), rock: 0, food: 0, wood: 0, poop: 0, woollop: 0 };
    let balls = 0;
    const T = this.tmp.c;
    for (const e of s.things) {
      const air = e.mode !== 'rest',
        tumble = e.mode === 'fly' ? t * 6 : 0;
      if (e.kind === 'tree') {
        const m = (this.trees[e.type] ||= this.own.tree(e.type)),
          i = n.t[e.type]++;
        if (i >= 420) continue;
        const k = e.size * 1.05 * this.aside(e),
          L = this.rock(e.x, e.z);
        this.put(
          m,
          i,
          e.x,
          e.y - (air ? k * 1.2 : 0.05),
          e.z,
          e.ry,
          k,
          k * (0.92 + (e.id % 5) * 0.05),
          k,
          tumble * 0.5 + L[0],
          (e.mode === 'held' ? 0.35 : 0) + L[1],
        );
        m.setColorAt(
          i,
          e.burn > 0
            ? T.set('#fff').lerp(tmpDark, clamp(e.burn / 7))
            : T.set('#fff').offsetHSL(0, 0, -((e.id * 7) % 10) * 0.012),
        );
        if (e.burn > 0 && Math.random() < 0.5) this.fx.flame(e.x, e.y + 1.5 * e.size + Math.random() * 1.6, e.z, 0.9);
      } else if (e.kind === 'rock' || (e.kind === 'boulder' && !e.look)) {
        if (n.rock < 130)
          this.put(
            this.rocks,
            n.rock++,
            e.x,
            e.y - 0.08,
            e.z,
            e.ry,
            e.size * (e.kind === 'boulder' ? 1.7 : 1) * this.aside(e),
            undefined,
            undefined,
            tumble + this.rock(e.x, e.z, 0.7)[0],
            this.tip[1],
          );
      } else if (e.kind === 'food') {
        if (n.food < 80) this.put(this.food, n.food++, e.x, e.y, e.z, e.ry, 0.7 + e.amount * 0.045);
      } else if (e.kind === 'wood') {
        if (n.wood < 40) this.put(this.wood, n.wood++, e.x, e.y, e.z, e.ry, 1);
      } else if (e.kind === 'poop') {
        if (n.poop < 20) this.put(this.poop, n.poop++, e.x, e.y, e.z, e.ry, e.size);
      } else if (e.kind === 'woollop' && n.woollop < 40) {
        const hop = !air && e.go ? Math.abs(Math.sin(e.hop * 7)) * 0.28 : 0;
        this.put(
          this.woollops,
          n.woollop++,
          e.x,
          e.y + hop,
          e.z,
          e.ry,
          e.size,
          e.size * (1 - hop * 0.2 + Math.sin(t * 2 + e.id) * 0.02),
          e.size,
          tumble,
          e.mode === 'held' ? Math.sin(t * 9) * 0.25 : 0,
        );
      } else if (e.kind === 'fireball' && balls < 4) {
        const b = this.fireballs[balls++];
        b.visible = true;
        b.position.set(e.x, e.y, e.z);
        for (let i = 0; i < 2; i++) this.fx.flame(e.x, e.y, e.z, 1.2);
      }
    }
    for (; balls < 4; balls++) this.fireballs[balls].visible = false;
    this.trees.forEach((m, i) => {
      m.count = Math.min(420, n.t[i]);
      m.visible = m.count > 0;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
    });
    for (const [m, c] of [
      [this.rocks, n.rock],
      [this.food, n.food],
      [this.wood, n.wood],
      [this.poop, n.poop],
      [this.woollops, n.woollop],
    ]) {
      m.count = c;
      m.instanceMatrix.needsUpdate = true;
    }
    this.rainClouds.forEach((m, i) => {
      const c = s.clouds[i];
      m.visible = !!c;
      if (!c) return;
      const y = Math.max(0, this.world.h(c.x, c.z)) + 17;
      m.position.set(c.x, y, c.z);
      m.scale.set(1.9, 1.7, 2.6);
      m.material.opacity = clamp(Math.min(13 - c.t, c.t) * 0.9, 0, 0.95);
      if (c.t > 0.8) this.fx.rain(c.x, c.z, 9, y - 0.5, (x, z) => Math.max(0, this.world.h(x, z)));
    });
  }

  updateVillages() {
    const s = this.world.s,
      T = this.tmp.c;
    let h = 0,
      c = 0;
    this.windowMat.emissiveIntensity = damp(
      this.windowMat.emissiveIntensity,
      this.world.night || this.world.isle.dusk ? 1.7 : 0.05,
      2,
      0.02,
    );
    for (const b of s.buildings) {
      if (b.kind !== 'house' || h >= 70) continue;
      const k = 0.25 + 0.75 * b.progress,
        v = 0.92 + (b.id % 4) * 0.04;
      const L = this.rock(b.x, b.z, 0.5),
        tip = L[0] + (b.hp < 0.6 ? (0.6 - b.hp) * 0.3 : 0);
      for (const m of [this.houses, this.windows]) this.put(m, h, b.x, b.y - 0.08, b.z, b.ry, v, v * k, v, tip, L[1]);
      T.set(VILLAGE[b.vid].hue[2]).offsetHSL(((b.id * 13) % 7) * 0.006 - 0.02, 0.12, -0.04);
      if (b.burn > 0 || b.hp < 0.6) T.lerp(tmpDark, clamp(1 - b.hp) * 0.7);
      this.houses.setColorAt(h, T);
      h++;
      if (b.burn > 0)
        for (let i = 0; i < 2; i++)
          if (Math.random() < 0.6)
            this.fx.flame(
              b.x + (Math.random() - 0.5) * 2.4,
              b.y + 1 + Math.random() * 2.2,
              b.z + (Math.random() - 0.5) * 2.4,
              1.2,
            );
    }
    this.houses.count = this.windows.count = h;
    this.houses.instanceMatrix.needsUpdate =
      this.windows.instanceMatrix.needsUpdate =
      this.houses.instanceColor.needsUpdate =
        true;
    s.fields.forEach((f, i) => {
      const m = this.soils[i];
      if (!m) return;
      this.put(m, 0, f.x, f.y, f.z, f.ry, 1);
      m.setColorAt(0, T.set('#b08a5a').lerp(tmpWet, f.wet * 0.7));
      m.count = 1;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
      for (let j = 0; j < 28; j++) {
        const u = ((j % 7) - 3) * 0.95,
          v = (Math.floor(j / 7) - 1.5) * 1.25,
          cs = Math.cos(f.ry),
          sn = Math.sin(f.ry),
          x = f.x + u * cs + v * sn,
          z = f.z - u * sn + v * cs,
          g = Math.max(0.05, f.growth * (0.85 + ((j * 7) % 5) * 0.07));
        this.put(
          this.crops,
          c,
          x,
          (this.cropY[c] ??= this.world.h(x, z) + 0.1),
          z,
          j,
          0.55 + g * 0.7,
          g * 1.25,
          0.55 + g * 0.7,
        );
        this.crops.setColorAt(c++, T.set('#6fae52').lerp(tmpGold, smoothstep(0.55, 0.95, f.growth)));
      }
    });
    this.crops.count = c;
    this.crops.instanceMatrix.needsUpdate = this.crops.instanceColor.needsUpdate = true;
    for (const o of this.stores) {
      const f = clamp(o.v.food / 60),
        d = clamp(o.v.wood / 60);
      o.food.scale.setScalar(0.3 + f * 1.7);
      o.food.visible = o.v.food >= 1;
      o.wood.scale.setScalar(0.35 + d * 0.8);
      o.wood.visible = o.v.wood >= 1;
    }
  }

  updateFolk() {
    const F = this.folk,
      t = this.t,
      T = this.tmp.c;
    let n = 0;
    const S = this.world.small;
    if (S && wears(this.world.s, 'lamp')) this.glows.add(this.world, S.x, S.z, 7, this.world.night * 0.4);
    const kids = S?.game?.kids,
      J = this.thump;
    if (J && (J.t += this.dt) > 0.6) this.thump = null; // somebody very heavy has landed
    const face = this.faces,
      you = S || this.world.hand, // who they look at: you, whatever size you are
      home = Object.fromEntries(this.world.s.villages.map((v) => [v.id, v])),
      hm = (this.tmp.head ||= new THREE.Matrix4());
    face.begin(this.camera.position, this.dt, t, this.day);
    for (const f of kids && this.world.small.game.t > 0 ? this.world.s.folk.concat(kids) : this.world.s.folk) {
      if (f.mode === 'hidden' || n >= 320) continue;
      const k = f.child ? 0.68 : 1,
        air = f.mode !== 'walk',
        ph = t * 11 + f.id,
        walking = f.move > 0 && !air,
        bob = walking ? Math.abs(Math.sin(ph)) * 0.09 : 0,
        cheer = f.st === 'gawk' && !f.scared,
        hop = f.st === 'hide' && f.t < 0.7 ? Math.abs(Math.sin(f.t * 9)) * 0.3 : 0,
        y =
          f.y +
          bob +
          hop +
          (cheer ? Math.abs(Math.sin(t * 8 + f.id)) * 0.35 : 0) +
          (J && !air
            ? Math.max(0, 1 - dist2(f.x, f.z, J.x, J.z) / J.r) * Math.sin(Math.min(1, J.t / 0.6) * 3.14) * 1.7
            : 0);
      const nap = f.st === 'nap' && f.dizzy > 0,
        rx =
          f.mode === 'fly'
            ? t * 9
            : nap
              ? -1.5
              : f.dizzy > 0
                ? -0.2
                : f.act && f.move === 0 && (f.st === 'tend' || f.st === 'chop' || f.st === 'build')
                  ? 0.3 + Math.sin(t * 5 + f.id) * 0.25
                  : 0,
        rz = air
          ? Math.sin(t * 13 + f.id) * 0.3
          : nap || f.st === 'frozen'
            ? 0
            : f.dizzy > 0
              ? Math.sin(t * 5) * 0.3
              : walking
                ? Math.sin(ph) * 0.06
                : 0;
      this.put(F.robe, n, f.x, y, f.z, f.ry, k, k, k, rx, rz);
      const turn = face.turn(f, !rx && !air, you);
      for (const m of [F.head, F.hair]) this.put(m, n, f.x, y, f.z, f.ry + turn, k, k, k, rx, rz);
      F.head.getMatrixAt(n, hm);
      face.add(f, home[f.vid], hm, HAIR[(f.look >> 3) % HAIR.length]);
      const up =
          air || f.st === 'flee' || cheer || f.carry || hop
            ? -2.8
            : f.st === 'lost'
              ? -2.2
              : walking
                ? Math.sin(ph) * 0.7
                : rx * 2 - 0.1,
        shake = air || f.st === 'flee' || cheer ? Math.sin(t * 17 + f.id) * 0.35 : 0;
      for (const [m, q] of [
        [F.armL, 1],
        [F.armR, -1],
      ]) {
        const a = f.ry,
          ox = (up < -2 ? 0.14 : 0.21) * q * k; // raised, they still start at the shoulder
        this.put(
          m,
          n,
          f.x + Math.cos(a) * ox,
          y + 0.86 * k,
          f.z - Math.sin(a) * ox,
          a,
          k,
          k,
          k,
          (up < -2 ? up : up * q) + shake * q,
          0.28 * q,
        );
      }
      const L = f.look,
        hue = VILLAGE[f.vid].hue;
      T.set(hue[L % 2]).offsetHSL(((L % 9) - 4) * 0.008, 0, ((L % 5) - 2) * 0.03);
      F.robe.setColorAt(n, T);
      F.armL.setColorAt(n, T);
      F.armR.setColorAt(n, T);
      F.head.setColorAt(n, SKIN[L % SKIN.length]);
      F.hair.setColorAt(n, HAIR[(L >> 3) % HAIR.length]);
      if (f.carry && !air) {
        const m = f.carry.k === 'food' ? this.food : this.wood,
          i = m.count;
        if (i < 40) {
          this.put(m, i, f.x, y + 1.45 * k, f.z, f.ry, 0.55);
          m.count++;
          m.instanceMatrix.needsUpdate = true;
        }
      }
      n++;
    }
    face.end();
    for (const m of Object.values(F)) {
      m.count = n;
      m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = true;
    }
  }

  updateLandmarks(dt) {
    const w = this.world,
      a = this.shown,
      bad = clamp(-a),
      good = clamp(a),
      t = this.t,
      T = this.tmp.c;
    this.spireMat.color.set('#f4e4d4').lerp(T.set('#fffaf0'), good).lerp(T.set('#4a333f'), bad);
    this.spireMat.emissive.set(a < 0 ? '#5a1010' : '#ffd98a');
    this.spireMat.emissiveIntensity = bad * 0.35 + good * 0.14 + (1 - this.day) * 0.12;
    this.spireLight.material.color.set('#ffe9b0').lerp(T.set('#ff4a1c'), bad);
    this.spireLight.material.opacity = 1 - 0.72 * this.day;
    this.spireLight.scale.setScalar(6 + Math.sin(t * 1.7) * 0.8 + Math.abs(a) * 5);
    this.coral.visible = bad > 0.08;
    this.coral.scale.setScalar(Math.max(0.01, smoothstep(0.05, 0.8, bad)));
    this.bloom.visible = good > 0.08;
    if (Math.abs(good - this.bloomed) > 0.01) {
      this.bloomed = good;
      const m = new THREE.Matrix4();
      this.bloomAt.forEach((p, i) => {
        const k = Math.max(0.001, clamp(good * 1.6 - (i % 12) * 0.05) * (0.7 + (i % 5) * 0.12));
        this.bloom.setMatrixAt(i, m.makeScale(k, k, k).setPosition(...p));
      });
      this.bloom.instanceMatrix.needsUpdate = true;
    }
    for (const g of this.glyphs) {
      g.beam.visible = !g.g.found;
      g.face.material.color.set(g.g.found ? '#ffd873' : '#8ff0ff');
      g.beam.material.opacity =
        (0.13 + 0.12 * (1 - this.day) + 0.03 * Math.sin(t * 2)) *
        smoothstep(7, 26, Math.hypot(this.camera.position.x - g.g.x, this.camera.position.z - g.g.z));
    }
    const lit = !!this.beacon && w.s.wishes.done.beacon?.res === 'won';
    if (this.boat) this.boat.visible = lit;
    if (lit) {
      const a = t * 0.02 + 2,
        R = 122;
      this.boat.position.set(Math.cos(a) * R, -0.15 + Math.sin(t * 1.1) * 0.18, Math.sin(a) * R);
      this.boat.rotation.set(Math.sin(t * 0.9) * 0.05, -a, Math.sin(t * 1.3) * 0.05);
      const p = this.beacon.position;
      for (let i = 0; i < 2; i++) this.fx.flame(p.x, p.y + 4, p.z, 1.6);
    }
    const e = w.s.egg;
    if (e && !this.egg) this.egg = this.makeEgg(e);
    if (!e && this.egg) {
      this.egg.removeFromParent();
      this.egg = null;
    }
    if (this.egg) {
      const k = e.warmth;
      this.egg.rotation.z = Math.sin(t * (3 + k * 22)) * (0.02 + k * 0.09);
      this.eggMat.emissiveIntensity = k * 0.7 + 0.08 + 0.06 * Math.sin(t * 3);
    }
    for (const c of w.s.things)
      if (c.kind === 'boulder' && Math.random() < 0.03)
        this.fx.play({ kind: 'spark', x: c.x, y: c.y + 2.6, z: c.z, color: '#8ff0ff' });
    void dt;
  }
  setMarker(p) {
    this.marker.visible = !!p;
    if (p) {
      this.marker.position.set(
        p.x,
        Math.max(0, this.world.h(p.x, p.z)) + (p.lift || 5) + Math.sin(this.t * 3) * 0.4,
        p.z,
      );
      this.marker.rotation.y = this.t * 2;
      const k = Math.min(1.3, 0.25 + this.camera.position.distanceTo(this.marker.position) * 0.025);
      this.marker.scale.set(k, k * 1.5, k);
    }
  }

  makeCreature(species) {
    this.creature = new CreatureView(species);
    this.creature.group.visible = false;
    this.dyn.add(this.creature.group);
  }
  // Build the body and ready every material while the loading card is up, so hatching doesn't stall.
  // The slow part, done side by side in the background: nothing may be drawn until it has finished.
  async prepare(species) {
    if (!this.creature) this.makeCreature(species);
    this.creature.ready();
    const R = this.extras.rivals,
      own = this.creature.group;
    R?.warm(true);
    this.extras.little?.warm(true);
    reveal(own, true);
    try {
      await Promise.race([this.r.compileAsync(this.scene, this.camera), new Promise((r) => setTimeout(r, 30000))]);
    } finally {
      reveal(own, false);
      R?.warm(false);
      this.extras.little?.warm(false);
    }
  }
  // The same from the title, where the island is on show: everything is hidden again before the next picture, and the graphics
  // card gets on with it by itself.
  ahead() {
    const R = this.extras.rivals,
      own = this.creature?.group;
    if (!own) return;
    this.creature.ready();
    R?.warm(true);
    reveal(own, true);
    this.r.compile(this.scene, this.camera);
    reveal(own, false);
    R?.warm(false);
  }
  warmUp(species) {
    if (!this.creature) this.makeCreature(species);
    this.creature.ready();
    const R = this.extras.rivals,
      own = this.creature.group;
    R?.warm(true);
    this.extras.little?.warm(true);
    reveal(own, true);
    this.r.compile(this.scene, this.camera);
    this.r.render(this.scene, this.camera);
    reveal(own, false);
    R?.warm(false);
    this.extras.little?.warm(false);
  }

  updateCreature(dt) {
    const real = this.world.s.creature;
    if (!real) return;
    const c = { ...real, size: real.size * (real.big || 1) };
    if (!this.creature) this.makeCreature(c.species);
    if (!this.creature.group.visible) {
      this.creature.group.visible = true;
      this.creature.a = c.align;
      this.pop = 0.05;
    }
    this.pop = Math.min(1, (this.pop ?? 1) + dt * 1.2);
    const v = this.creature,
      g = v.group;
    g.position.set(c.x, c.y, c.z);
    g.rotation.y = c.ry;
    const held = c.hold && this.world.get(c.hold),
      h = this.world.hand,
      near = dist2(h.x, h.z, c.x, c.z) < 40;
    this.look ||= new THREE.Vector3();
    if (held) this.look.set(held.x, held.y, held.z);
    else if (c.plan && c.plan.steps[c.plan.i]?.tid && this.world.get(c.plan.steps[c.plan.i].tid)) {
      const o = this.world.get(c.plan.steps[c.plan.i].tid);
      this.look.set(o.x, o.y + 1, o.z);
    } else this.look.set(h.x, h.y, h.z);
    const touch = h.pat && h.touch > this.world.s.t;
    if (touch) this.look.set(h.x, h.y, h.z);
    v.update({ ...c, size: c.size * (1 - (1 - this.pop) ** 3), touch }, dt, held || near || c.plan ? this.look : null);
    const was = this.clear ?? 1;
    this.clear = damp(was, this.veil ? 0.22 : 1, 9, dt);
    if (this.clear > 0.985) this.clear = 1;
    if (this.clear < 1 || was < 1) v.fade(this.clear);
    // All forty winks found: gold drifts up out of its dreams.
    if (c.anim === 'sleep' && Math.random() < dt * 11 && winksAll(this.world.s) >= 40) {
      const q = Math.random() * 6.283,
        d = Math.sqrt(Math.random()) * c.size * 1.1,
        big = 0.35 + c.size * 0.13,
        gold = Math.random() < 0.7,
        hard = Math.random() < 0.55;
      /* glow alone goes green over grass */ this.fx[hard ? 'solid' : 'glow'].add({
        x: c.x + Math.cos(q) * d,
        y: c.y + (1.2 + Math.random() * 0.8) * c.size,
        z: c.z + Math.sin(q) * d,
        vx: Math.cos(q) * 0.25,
        vy: 1.1 + Math.random() * 0.9 + c.size * 0.16,
        vz: Math.sin(q) * 0.25,
        size: big * (hard ? 0.45 : 1) * (0.7 + Math.random() * 0.8),
        life: 3.4 + Math.random() * 2,
        c: gold ? GOLD : LILAC,
        a: 0.95,
      });
    }
    if (c.anim === 'sleep' && Math.random() < 0.02)
      this.fx.play({ kind: 'spark', x: c.x, y: c.y + 2.2 * c.size, z: c.z, color: '#bcd4ff' });
    if (c.anim === 'cast' && Math.random() < 0.7)
      this.fx.play({
        kind: 'spark',
        x: c.x + (Math.random() - 0.5) * c.size * 2,
        y: c.y + 2.9 * c.size,
        z: c.z + (Math.random() - 0.5) * c.size * 2,
      });
    if (c.align < -0.6 && Math.random() < 0.12)
      this.fx.solid.add({
        x: c.x,
        y: c.y + 1.9 * c.size,
        z: c.z,
        vy: 1.2,
        vx: Math.random() - 0.5,
        vz: Math.random() - 0.5,
        size: 0.4 * c.size,
        grow: 0.7,
        life: 1.6,
        c: tmpDark,
        a: 0.3,
      });
  }
}
const GOLD = new THREE.Color('#ffc845'),
  LILAC = new THREE.Color('#cfa8ff');
const tmpDark = C('#2a2226'),
  tmpWet = C('#6a4a34'),
  tmpGold = C('#f2c14e');
