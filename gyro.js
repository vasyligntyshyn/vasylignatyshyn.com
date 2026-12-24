// A gyroscope: three gimbal rings in black, navy and beige turn around the portrait badge.
// Drag or flick it and the rings spin, then settle back so the face stays clear.
import * as THREE from 'three';

export function makeGyro(scene, gold, lamp, img, still) {
  const group = new THREE.Group(), rig = new THREE.Group(); scene.add(group); group.add(rig);
  const paint = (hex, more) => new THREE.MeshPhysicalMaterial({ color: hex, metalness: .35, roughness: .28, clearcoat: 1, clearcoatRoughness: .06, envMapIntensity: 1.3, ...more });
  const black = paint(0x07090f), navy = paint(0x0e2561), beige = paint(0xe2cfae, { metalness: .1, roughness: .4 });

  const mark = new THREE.BoxGeometry(1, 1, 1);
  function ring(r, w, d, body, ticks, tickPaint) {
    const g = new THREE.Group(), b = .02, a = r - w / 2, c = r + w / 2, h = d / 2;
    const side = [[a + b, -h], [c - b, -h], [c, -h + b], [c, h - b], [c - b, h], [a + b, h], [a, h - b], [a, -h + b], [a + b, -h]].map(p => new THREE.Vector2(...p));
    // each face keeps its own flat shading so the edges stay crisp
    for (let i = 0; i < side.length - 1; i++) { const m = new THREE.Mesh(new THREE.LatheGeometry([side[i], side[i + 1]], 180).rotateX(Math.PI / 2), body); m.material.side = THREE.DoubleSide; g.add(m); }
    for (const z of [-h, h]) for (const e of [a, c]) { const t = new THREE.Mesh(new THREE.TorusGeometry(e, .014, 10, 180), gold); t.position.z = z; g.add(t); }
    if (ticks) {
      const m = new THREE.InstancedMesh(mark, tickPaint, ticks * 2), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1); m.frustumCulled = false;
      for (let i = 0; i < ticks * 2; i++) { const k = i % ticks, t = k / ticks * Math.PI * 2, long = k % 6 === 0, l = w * (long ? .62 : .32), q = c - .03 - l / 2; m.setMatrixAt(i, M.compose(new THREE.Vector3(Math.cos(t) * q, Math.sin(t) * q, i < ticks ? h : -h), Q.setFromAxisAngle(Z, t), new THREE.Vector3(l, long ? .02 : .011, .008))); }
      g.add(m);
    }
    return g;
  }
  function pins(host, r1, r2, axis) {
    for (const s of [-1, 1]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(.045, .045, r2 - r1, 24), gold), knob = new THREE.Mesh(new THREE.SphereGeometry(.075, 32, 20), gold), m = s * (r1 + r2) / 2, k = s * r2;
      if (axis === 'x') { p.rotation.z = Math.PI / 2; p.position.x = m; knob.position.x = k; } else { p.position.y = m; knob.position.y = k; }
      host.add(p, knob);
    }
  }
  const outer = ring(1.62, .17, .15, black, 72, gold), middle = ring(1.36, .13, .13, navy, 48, beige), inner = ring(1.14, .09, .11, beige, 0);
  pins(outer, 1.70, 1.80, 'y'); pins(middle, 1.42, 1.55, 'x'); pins(inner, 1.18, 1.30, 'y');
  rig.add(outer); outer.add(middle); middle.add(inner);

  const badge = new THREE.Group(); rig.add(badge);
  const photo = new THREE.Texture(img); photo.needsUpdate = true; photo.colorSpace = THREE.SRGBColorSpace; photo.anisotropy = 8;
  const face = new THREE.Mesh(new THREE.CircleGeometry(.86, 96), new THREE.MeshBasicMaterial({ map: photo, toneMapped: false })); face.position.z = .05; badge.add(face);
  const back = new THREE.Mesh(new THREE.CylinderGeometry(.9, .9, .09, 96), navy); back.rotation.x = Math.PI / 2; badge.add(back);
  badge.add(new THREE.Mesh(new THREE.TorusGeometry(.88, .05, 24, 160), gold));

  // angle, speed and resting pose of each ring
  const A = [{ a: 0, v: 0, rest: -.52 }, { a: 0, v: 0, rest: .56 }, { a: 0, v: 0, rest: .34 }], TAU = Math.PI * 2;
  let R = 1, W = 0, grown = still ? 1 : 0, started = still, held = false, at = { x: 0, y: 0 }, time = 0;
  A.forEach(o => { o.a = o.rest; });

  function build(w, vw) {
    if (Math.abs(w - W) < .01) return; W = w; const narrow = vw < 821;
    R = narrow ? Math.min(w * .235, 1.12) : Math.min(1.95, w * .125); rig.position.set(narrow ? 0 : w * .23, narrow ? 1.95 : .3, 0);
  }
  function tick(damp, down) {
    if (down && !started) { started = true; A[0].v = .34; A[1].v = -.42; A[2].v = .5; }        // enters spinning
    if (started && grown < 1) grown = Math.min(1, grown + (1 - grown) * .055 + .0006);
    time += still ? 0 : .0167;
    A.forEach((o, i) => {
      const goal = o.rest + Math.sin(time * (.5 + i * .13) + i * 2) * .1, turns = Math.round((o.a - goal) / TAU) * TAU, slow = Math.max(0, 1 - Math.abs(o.v) / .16);
      if (!held) o.v += (goal + turns - o.a) * .0055 * slow;
      o.v *= held ? .9 : slow > 0 ? .95 : .985; o.a += o.v;
    });
  }
  function draw() {
    rig.scale.setScalar(Math.max(.0001, R * grown)); rig.visible = grown > .004;
    outer.rotation.y = A[0].a; middle.rotation.x = A[1].a; inner.rotation.y = A[2].a;
    badge.rotation.set((rig.position.y - lamp.position.y) * .05, (lamp.position.x - rig.position.x) * .05, 0);
  }
  const near = (x, y) => grown > .5 && Math.hypot(x - rig.position.x, y - rig.position.y) < R * 1.8;
  return {
    group, build, tick, draw, near,
    grab: (x, y) => { held = near(x, y); at = { x, y }; },
    pull: (x, y) => { const dx = (x - at.x) / R, dy = (y - at.y) / R; at = { x, y }; A[0].v += dx * .16; A[1].v -= dy * .2; A[2].v += (dx - dy) * .14; },
    release: () => { held = false; }, get held() { return held; },
  };
}
