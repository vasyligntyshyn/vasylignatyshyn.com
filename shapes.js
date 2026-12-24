// Point clouds the gold grains can form. Each returns a Float32Array of n * 3, about 2 units across.
import * as THREE from 'three';
import { MeshSurfaceSampler } from 'three/addons/math/MeshSurfaceSampler.js';

const R = Math.random, TAU = Math.PI * 2;
const fill = (n, f) => { const a = new Float32Array(n * 3), v = new THREE.Vector3(); for (let i = 0; i < n; i++) { f(v, i, R()); v.toArray(a, i * 3); } return a; };
const ball = (v, r) => { const z = R() * 2 - 1, t = R() * TAU, s = Math.sqrt(1 - z * z); return v.set(s * Math.cos(t), s * Math.sin(t), z).multiplyScalar(r); };

export const dust = (n, w) => fill(n, v => v.set((R() - .5) * w * 1.15, (R() - .5) * 11.5, (R() - 1.1) * 6));

// Evenly spread grains in a disc, with the brightness of the photo under each one
export function portrait(n, img) {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s;
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, s, s);
  // Coins of gold have few tones, so lift the local contrast: eyes, brows and smile have to read
  const grey = () => { const d = x.getImageData(0, 0, s, s).data; return Float32Array.from({ length: s * s }, (_, i) => (d[i * 4] * .3 + d[i * 4 + 1] * .59 + d[i * 4 + 2] * .11) / 255); };
  const sharp = grey(); x.imageSmoothingQuality = 'high'; x.drawImage(img, 0, 0, 14, 14); x.drawImage(c, 0, 0, 14, 14, 0, 0, s, s);
  const soft = grey(), lum = new Float32Array(n);
  const order = Uint32Array.from({ length: n }, (_, i) => i);             // shuffled, so fewer grains still cover the whole face
  for (let i = n - 1; i > 0; i--) { const j = R() * (i + 1) | 0; [order[i], order[j]] = [order[j], order[i]]; }
  const pos = fill(n, (v, i) => {
    const r = Math.sqrt((order[i] + .5) / n), t = order[i] * 2.399963, px = r * Math.cos(t), py = r * Math.sin(t);
    const k = (Math.min(s - 1, (1 - py) / 2 * s | 0) * s + Math.min(s - 1, (px + 1) / 2 * s | 0));
    lum[i] = Math.min(1, Math.max(.02, .12 + soft[k] * .72 + (sharp[k] - soft[k]) * 2.4));
    v.set(px, py, lum[i] * .16);
  });
  return { pos, lum };
}
export function surface(n, geometry, k) {
  const s = new MeshSurfaceSampler(new THREE.Mesh(geometry)).build();
  return fill(n, v => { s.sample(v); v.multiplyScalar(k); });
}
// A nested fullerene: 60 atoms and 90 bonds, with a second cage inside
export function fullerene(n) {
  const g = (1 + Math.sqrt(5)) / 2, ico = [];
  for (const a of [-1, 1]) for (const b of [-g, g]) ico.push([0, a, b], [a, b, 0], [b, 0, a]);
  const I = ico.map(p => new THREE.Vector3(...p)), at = [], bonds = [];
  for (const a of I) for (const b of I) if (a !== b && a.distanceTo(b) < 2.01) at.push(a.clone().lerp(b, 1 / 3));
  at.forEach((a, i) => at.forEach((b, j) => { if (j > i && a.distanceTo(b) < .68) bonds.push([a, b]); }));
  const k = 1 / at[0].length(), o = new THREE.Vector3();
  return fill(n, (v, i, t) => {
    const inner = t > .78, m = inner ? .5 : 1;
    if (R() < .55) v.copy(at[i % 60]).multiplyScalar(k).add(ball(o, .085));
    else { const [a, b] = bonds[i % bonds.length]; v.copy(a).lerp(b, R()).multiplyScalar(k).add(ball(o, .022)); }
    v.multiplyScalar(m);
  });
}
// A drop of oil above its ripples
export const drop = n => fill(n, (v, i, t) => {
  if (t < .72) {
    const a = Math.acos(1 - 2 * R()), b = R() * TAU, r = Math.sin(a) * Math.pow(Math.sin(a / 2), 1.6) * .78;
    v.set(r * Math.cos(b), Math.cos(a) * .85 + .3, r * Math.sin(b));
  } else {
    const ring = 1 + (i % 4), r = ring * .25 + (R() - .5) * .035, b = R() * TAU;
    v.set(r * Math.cos(b), -.85 + (R() - .5) * .02, r * Math.sin(b));
  }
});
// A cooling fan: guard rings, hub and five pitched blades
export const fan = n => fill(n, (v, i, t) => {
  if (t < .24) { const b = R() * TAU, r = [1, .97, .5][i % 3]; v.set(r * Math.cos(b), r * Math.sin(b), i % 3 === 2 ? .2 : .16 * (i % 2 ? 1 : -1)).add(ball(new THREE.Vector3(), .018)); }
  else if (t < .34) { ball(v, .19); v.z *= .8; }
  else { const r = .2 + .7 * Math.sqrt(R()), w = (R() - .5), b = (i % 5) / 5 * TAU + w * (.5 + .35 * r) + r * .55; v.set(r * Math.cos(b), r * Math.sin(b), w * .34); }
});
// A resort: a terraced hotel with lit windows, a pool and two palms
export const resort = n => {
  const floors = 6, h = .2, floor = -.55, bend = x => .22 * x * x;                    // the front curves around the pool
  const palms = [[-.72, .5, .62], [.74, .42, .5]];
  return fill(n, (v, i, t) => {
    const j = k => (R() - .5) * 2 * k;
    if (t < .66) {
      const f = Math.min(floors - 1, Math.pow(R(), 1.35) * floors | 0), w = .82 - f * .1, d = .34 - f * .035, y = floor + f * h, x = j(w), kind = R();
      if (kind < .4) v.set(x, y + (R() < .5 ? h - .012 : .0) + j(.008), bend(x) + d + .035 + j(.008));                         // balcony edges
      else if (kind < .72) { const c = Math.round(x / .09) * .09; v.set(c + j(.012), y + R() * h, bend(c) + d); }              // piers between the windows
      else if (kind < .86) v.set(x, y + h, bend(x) + d + .03 - R() * (d * 2 + .03));                                          // terraces
      else { const s = R() < .5 ? -1 : 1; v.set(s * w, y + R() * h, bend(w) + j(d)); }                                       // end walls
      v.z -= .25;
    } else if (t < .8) {
      const [px, pz, tall] = palms[i % 2], q = R();
      if (q < .3) { const k = R(); v.set(px + Math.sin(k * 1.5) * .07 + j(.014), floor + k * tall, pz + j(.014)); }
      else { const leaf = (R() * 9 | 0) / 9 * TAU, k = R(), l = k * .3; v.set(px + .07 + Math.cos(leaf) * l, floor + tall + Math.sin(k * 2.6) * .11 - k * k * .13 + j(.01), pz + Math.sin(leaf) * l + j(.02 * (1 - k))); }
    } else {
      const ring = i % 5, b = R() * TAU, k = ring < 2 ? 1 + j(.02) : Math.sqrt(R()) * .93, wob = 1 + .16 * Math.cos(b * 2 + .6);       // pool rim and water
      v.set(Math.cos(b) * .5 * k * wob, floor + (ring < 2 ? .02 : 0), .5 + Math.sin(b) * .2 * k * wob);
    }
  });
};
// A suspension bridge: two towers, a deck, main cables and hangers
export const bridge = n => fill(n, (v, i, t) => {
  const side = i % 2 ? .17 : -.17, T = .52, top = .62, low = -.3;
  const cable = x => { const a = Math.abs(x); return a <= T ? low + .1 + (top - low - .1) * (a / T) ** 2 : top - (top - low) * ((a - T) / (1 - T)) ** .85; };
  const near = .012, j = () => (R() - .5) * 2;
  if (t < .3) v.set(j(), low + j() * .022, j() * .19);                                                   // deck
  else if (t < .52) { const x = (R() < .5 ? -T : T); v.set(x + j() * .035, -.72 + R() * (top + .74), side + j() * .03); }   // tower legs
  else if (t < .58) { const x = (R() < .5 ? -T : T), y = [top, .28, -.42][i % 3]; v.set(x + j() * .03, y + j() * .03, j() * .17); }  // cross beams
  else if (t < .82) { const x = j(); v.set(x + j() * near, cable(x) + j() * near, side + j() * near); }                    // main cables
  else { const x = Math.round(j() * 19) / 19.5; v.set(x + j() * .004, low + R() * (cable(x) - low), side + j() * .004); }  // hangers
});
