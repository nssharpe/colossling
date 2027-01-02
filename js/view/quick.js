// Things three.js works out again and again, here worked out once. Nothing looks any different.
import * as THREE from 'three';

// Colors written as text, like '#ffd873'. Every tree, villager and crop asks for one each time it's drawn.
const known = new Map(),
  read = THREE.Color.prototype.setStyle;
THREE.Color.prototype.setStyle = function (text, space = THREE.SRGBColorSpace) {
  if (space !== THREE.SRGBColorSpace) return read.call(this, text, space);
  let c = known.get(text);
  if (!c) {
    if (known.size > 2000) known.clear();
    known.set(text, (c = read.call(new THREE.Color(), text, space)));
  }
  this.r = c.r;
  this.g = c.g;
  this.b = c.b;
  return this;
};

// Shadows. One material does for everything that casts one, and its shader is looked up again each time the next thing is of
// another sort (drawn many at once, with or without colors of their own, or bending with its bones). So each sort gets its own.
const shades = {},
  sort = (what) => ({
    configurable: true,
    get() {
      const m = this.material,
        k = what(this);
      // See-through things and the like already have one each.
      if (Array.isArray(m) || m.alphaTest > 0 || m.alphaToCoverage || m.displacementMap) return undefined;
      return (shades[k] ||= new THREE.MeshDepthMaterial());
    },
    set(value) {
      if (value === undefined) return; // three.js says so for everything it makes
      Object.defineProperty(this, 'customDepthMaterial', {
        value,
        writable: true,
        configurable: true,
        enumerable: true,
      });
    },
  });
Object.defineProperty(
  THREE.InstancedMesh.prototype,
  'customDepthMaterial',
  sort((o) => (o.instanceColor ? 'many, colored' : 'many')),
);
Object.defineProperty(
  THREE.SkinnedMesh.prototype,
  'customDepthMaterial',
  sort(() => 'bones'),
);

// Shaders take the graphics card seconds to make, and three.js throws each away with the last thing that used it, which is all of
// them whenever one island makes way for the next. So they're counted as used once more than they are. There are only so many of
// three.js's own sorts. Our hand-written ones get a new number each time they're made, which is how their key starts, so an old one
// would never be found again: those are let go, or they'd pile up with every trip.
const kept = new WeakSet();
export function keepShaders(renderer) {
  for (const p of renderer.info.programs || [])
    if (!kept.has(p) && !/^\d/.test(p.cacheKey)) {
      kept.add(p);
      p.usedTimes++;
    }
}
