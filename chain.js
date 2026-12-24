// A 14K gold chain, every other link set with diamonds, with the portrait in a medallion.
import * as THREE from 'three';

// One oval link: half length a, half width b. Taut links sit 2a - 2 * wire apart.
class Oval extends THREE.Curve {
  constructor(a, b) { super(); this.a = a; this.b = b; }
  getPoint(t, p = new THREE.Vector3()) {
    const s = this.a - this.b, arc = Math.PI * this.b, len = 4 * s + 2 * arc; let u = (t % 1) * len;
    if (u < 2 * s) return p.set(-s + u, -this.b, 0); u -= 2 * s;
    if (u < arc) { const q = u / this.b - Math.PI / 2; return p.set(s + this.b * Math.cos(q), this.b * Math.sin(q), 0); } u -= arc;
    if (u < 2 * s) return p.set(s - u, this.b, 0); u -= 2 * s;
    const q = u / this.b + Math.PI / 2; return p.set(-s + this.b * Math.cos(q), this.b * Math.sin(q), 0);
  }
}

export function makeChain(scene, gold, lamp, img, still) {
  const group = new THREE.Group(), V = (x, y) => new THREE.Vector3(x, y, 0); scene.add(group);
  // Brilliant-cut stones; a mirror-bright flat-shaded surface reads as diamond at this size
  const cut = new THREE.LatheGeometry([[0, -.55], [1, 0], [.92, .14], [.56, .36], [0, .36]].map(([x, y]) => new THREE.Vector2(x, y)), 8).toNonIndexed();
  cut.rotateX(Math.PI / 2); cut.computeVertexNormals();
  const ice = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.02, envMapIntensity: 1.9, flatShading: true });

  const medal = new THREE.Group(), pen = { p: V(0, 0), q: V(0, 0) }; group.add(medal);
  const photo = new THREE.Texture(img); photo.needsUpdate = true; photo.colorSpace = THREE.SRGBColorSpace; photo.anisotropy = 8;
  medal.add(new THREE.Mesh(new THREE.CircleGeometry(.9, 96), new THREE.MeshBasicMaterial({ map: photo, toneMapped: false })));
  const back = new THREE.Mesh(new THREE.CylinderGeometry(.95, .95, .1, 96), gold); back.rotation.x = Math.PI / 2; back.position.z = -.07; medal.add(back);
  medal.add(new THREE.Mesh(new THREE.TorusGeometry(.93, .085, 28, 160), gold));
  const bail = new THREE.Mesh(new THREE.TorusGeometry(.17, .055, 20, 60), gold); bail.position.y = 1.13; bail.rotation.y = 1.1; medal.add(bail);
  const rim = new THREE.InstancedMesh(cut, ice, 56);
  for (let i = 0; i < 56; i++) { const t = i / 56 * Math.PI * 2; rim.setMatrixAt(i, new THREE.Matrix4().makeRotationZ(t).scale(new THREE.Vector3(.044, .044, .044)).setPosition(Math.cos(t) * .93, Math.sin(t) * .93, .08)); }
  medal.add(rim);

  let P = [], ends, step, links, gems, seats = [], low = 0, R = 1, hang = 1, held = -1, lift = still ? 0 : 11, W = 0;
  const mouse = V(0, 0);

  function build(w, vw) {
    if (Math.abs(w - W) < .01) return; W = w;
    const narrow = vw < 821, k = narrow ? .62 : 1, a = .86 * k, b = .5 * k, wire = .17 * k; step = 2 * a - 2 * wire;
    ends = narrow ? [V(-w * .42, 5.4), V(w * .62, 4.2)] : [V(-w * .02, 6), V(w * .53, 3.9)];
    const n = Math.max(8, Math.round((narrow ? Math.max(7.7, w * 1.04 + 2.4) : Math.max(12.6, w * .72)) / step));
    if (links) { group.remove(links, gems); links.geometry.dispose(); }
    links = new THREE.InstancedMesh(new THREE.TubeGeometry(new Oval(a, b), 96, wire, 24, true), gold, n);
    const oval = new Oval(a, b), per = 26, size = wire * .62; seats = [];
    for (let i = 0; i < per; i++) { const c = oval.getPoint(i / per); seats.push(new THREE.Matrix4().makeRotationZ(i * 1.7).scale(new THREE.Vector3(size, size, size)).setPosition(c.x, c.y, wire * .96)); }
    gems = new THREE.InstancedMesh(cut, ice, per * Math.ceil(n / 2)); links.frustumCulled = gems.frustumCulled = rim.frustumCulled = false; group.add(links, gems);
    P = Array.from({ length: n + 1 }, (_, i) => { const t = i / n, p = ends[0].clone().lerp(ends[1], t); p.y -= Math.sin(Math.PI * t) * 5; return { p, q: p.clone() }; });
    R = narrow ? .95 : 1.5; hang = R * 1.24; medal.scale.setScalar(R); low = 0; const up = lift; lift = 0;
    for (let i = 0; i < 400; i++) tick(.94, 1);
    low = P.reduce((m, o, i) => o.p.y < P[m].p.y ? i : m, 1);                    // hang it from the lowest joint
    pen.p.copy(P[low].p); pen.p.y -= hang; pen.q.copy(pen.p);
    for (let i = 0; i < 700; i++) tick(.94, 1);
    lift = up; if (up) for (const o of [...P, pen]) { o.p.y += up; o.q.copy(o.p); }  // waits above the screen for its entrance
  }
  function tick(damp, down) {
    const n = P.length - 1, was = lift; if (was) damp = .9;
    if (down && lift) { lift = Math.max(0, lift - Math.max(.012, lift * .05)); }
    const g = was && !down ? 0 : .006;
    for (const o of [...P.slice(1, n), pen]) { const { p, q } = o, x = p.x, y = p.y; p.x += (x - q.x) * damp; p.y += (y - q.y) * damp - g; q.set(x, y, 0); }
    if (held > 0) P[held].p.lerp(mouse, .35); else if (held === -2) pen.p.lerp(mouse, .35);
    for (let j = 0; j < 40; j++) {
      pin();
      for (let i = 0; i < n; i++) {
        const A = P[i].p, B = P[i + 1].p, dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6, f = (d - step) / d / 2;
        A.x += dx * f; A.y += dy * f; B.x -= dx * f; B.y -= dy * f;
      }
      if (low) { const A = P[low].p, B = pen.p, dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1e-6, f = (d - hang) / d; A.x += dx * f * .4; A.y += dy * f * .4; B.x -= dx * f * .6; B.y -= dy * f * .6; }
    }
    pin();
    function pin() { P[0].p.copy(ends[0]).y += lift; P[n].p.copy(ends[1]).y += lift; }
  }
  const M = new THREE.Matrix4(), G = new THREE.Matrix4(), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), C = V(0, 0), one = new THREE.Vector3(1, 1, 1), Z = new THREE.Vector3(0, 0, 1), X = new THREE.Vector3(1, 0, 0);
  function draw() {
    const top = P[low].p; medal.position.set(pen.p.x, pen.p.y, .3 * R); medal.rotation.set(0, (lamp.position.x - pen.p.x) * .06, Math.atan2(pen.p.x - top.x, top.y - pen.p.y));
    for (let i = 0; i < P.length - 1; i++) {
      const A = P[i].p, B = P[i + 1].p;
      Q.setFromAxisAngle(Z, Math.atan2(B.y - A.y, B.x - A.x)).multiply(T.setFromAxisAngle(X, i % 2 ? 1.18 : -.39));
      links.setMatrixAt(i, M.compose(C.addVectors(A, B).multiplyScalar(.5), Q, one));
      if (i % 2 === 0) seats.forEach((s, k) => gems.setMatrixAt(i / 2 * seats.length + k, G.multiplyMatrices(M, s)));
    }
    links.instanceMatrix.needsUpdate = gems.instanceMatrix.needsUpdate = true;
  }
  function find(x, y) {
    if (lift > 1) return -1; mouse.set(x, y, 0); if (mouse.distanceTo(pen.p) < R) return -2;
    let k = -1, m = 1.05; P.forEach((o, i) => { const d = o.p.distanceTo(mouse); if (i && i < P.length - 1 && d < m) { m = d; k = i; } }); return k;
  }
  return { group, build, tick, draw, near: (x, y) => find(x, y) !== -1, grab: (x, y) => { held = find(x, y); }, pull: (x, y) => mouse.set(x, y, 0), release: () => { held = -1; }, get held() { return held !== -1; } };
}
