// Two things three.js works out again in every picture, here worked out once. Nothing looks any different.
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
