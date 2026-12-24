// One 3D world behind the whole page. A storm of gold grains forms the portrait, then the grains
// reshape for each chapter as you scroll. The gyroscope can be spun, the grains pushed, a tap sends a wave.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import outline from './figure.js?v=6';
import * as shapes from './shapes.js?v=6';
import { makeGyro } from './gyro.js?v=6';

const canvas = document.getElementById('world'), root = document.documentElement, H = 10;
const stages = [...document.querySelectorAll('[data-stage]')], solids = [...document.querySelectorAll('.solid')];
const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
let renderer;
try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' }); }
catch { root.classList.add('flat'); }
if (renderer) {
  const img = new Image(); img.src = 'vasyl.jpg?v=6';
  img.decode().then(() => start(img), () => { root.classList.add('flat'); });
}

function start(img) {
  let ratio = Math.min(devicePixelRatio, innerWidth < 821 ? 1.6 : 2);
  renderer.setPixelRatio(ratio); renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 1, 100), D = H / 2 / Math.tan(Math.PI / 12);
  cam.position.z = D;                                  // the view is 10 units tall at z = 0
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(renderer), 0.02).texture;
  const gold = new THREE.MeshPhysicalMaterial({ metalness: 1, roughness: 0.1, envMapIntensity: 1.25, clearcoat: 0.15, clearcoatRoughness: 0.05 });
  gold.color.setRGB(1, 0.77, 0.42, THREE.SRGBColorSpace);   // the Clio ring viewer's 14K Yellow
  const lamp = new THREE.PointLight(0xfff1dc, 60, 0, 2); lamp.position.set(2, 3, 5); scene.add(lamp);

  // Solid figure
  const path = new THREE.ShapePath();
  for (const [t, ...v] of outline) { if (t === 'M') path.moveTo(...v); else if (t === 'L') path.lineTo(...v); else if (t === 'Q') path.quadraticCurveTo(...v); else if (t === 'C') path.bezierCurveTo(...v); }
  const geo = new THREE.ExtrudeGeometry(path.toShapes(), { depth: 16, bevelThickness: 3.2, bevelSize: 2.2, bevelOffset: -1, bevelSegments: 6, curveSegments: 16 });
  geo.center(); geo.computeBoundingBox(); const wide = 2 / (geo.boundingBox.max.x - geo.boundingBox.min.x); geo.scale(wide, wide, wide);
  const pour = new THREE.Plane(new THREE.Vector3(-1, 0, 0), 0), cast = gold.clone(); cast.clippingPlanes = [pour]; cast.side = THREE.DoubleSide;
  const figure = new THREE.Mesh(geo, cast); scene.add(figure);

  // Grains
  const small = innerWidth < 821, N = small ? 11000 : 24000;
  const face = shapes.portrait(N, img), g = new THREE.BufferGeometry(), seed = new Float32Array(N).map(Math.random);
  const cloud = [shapes.dust(N, H * innerWidth / innerHeight), shapes.surface(N, geo, 1), shapes.fullerene(N), shapes.drop(N), shapes.fan(N), shapes.resort(N), shapes.bridge(N)];
  g.setAttribute('position', new THREE.BufferAttribute(cloud[0], 3));
  g.setAttribute('face', new THREE.BufferAttribute(face.pos, 3)); g.setAttribute('lum', new THREE.BufferAttribute(face.lum, 1)); g.setAttribute('seed', new THREE.BufferAttribute(seed, 1));
  for (let i = 1; i < 7; i++) g.setAttribute('s' + i, new THREE.BufferAttribute(cloud[i], 3));
  const U = {
    few: { value: small ? .02 : .04 }, time: { value: 0 }, intro: { value: 0 }, burst: { value: still ? 1 : 0 }, p: { value: 0 }, px: { value: 1 }, grain: { value: small ? .052 : .045 },
    off: { value: Array.from({ length: 7 }, () => new THREE.Vector3()) }, size: { value: [1, 1, 1, 1, 1, 1, 1] }, rot: { value: Array.from({ length: 7 }, () => new THREE.Matrix3()) },
    mouse: { value: new THREE.Vector3(99, 99, 0) }, wave: { value: new THREE.Vector3(0, 0, 9) }, cut: { value: -99 }, faceOff: { value: new THREE.Vector4() },
  };
  const grains = new THREE.Points(g, new THREE.ShaderMaterial({
    uniforms: U,
    vertexShader: `
      attribute vec3 face, s1, s2, s3, s4, s5, s6; attribute float lum, seed;
      uniform float few, time, intro, burst, p, px, grain, size[7], cut; uniform vec3 off[7], mouse, wave; uniform mat3 rot[7]; uniform vec4 faceOff;
      varying float tone;
      vec3 at(int i){
        if(i==1) return rot[1]*(s1*size[1])+off[1];
        if(i==2) return rot[2]*(s2*size[2])+off[2];
        if(i==3) return rot[3]*(s3*size[3])+off[3];
        if(i==4) return rot[4]*(s4*size[4])+off[4];
        if(i==5) return rot[5]*(s5*size[5])+off[5];
        if(i==6) return rot[6]*(s6*size[6])+off[6];
        vec3 d=position; d.y=mod(d.y+5.75+time*(.05+.12*seed)+off[0].y,11.5)-5.75; d.x+=sin(time*.3+seed*40.)*.25; return d;
      }
      void main(){
        float i=floor(min(p,5.999)), f=p-i, q=seed*.35, m=smoothstep(.24+q*.5,.6+q*.5,f);
        vec3 a=at(int(i)), b=at(int(i)+1), v=mix(a,b,m);
        float fly=sin(m*3.14159);                                    // swirl while travelling
        v+=fly*vec3(sin(seed*61.+v.y*1.3),cos(seed*47.+v.x*1.1),sin(seed*83.)*1.6)*.75;
        float free=1.-smoothstep(0.,.4,p);                           // how much we are still in the opening
        // opening: storm, then portrait, then burst into dust
        float gather=smoothstep(q,q+.65,intro), ang=(1.-gather)*(5.+seed*3.)+time*.2*(1.-gather), c=cos(ang), s=sin(ang);
        vec3 storm=position*(1.25+seed); storm.xy=mat2(c,-s,s,c)*storm.xy; storm.z+=4.*seed;
        vec3 pic=vec3(face.xy*faceOff.w+faceOff.xy,face.z*2.+.4+sin(time*2.+face.x*5.)*.04);
        float gone=smoothstep(seed*.3,seed*.3+.7,burst);
        vec3 open=mix(mix(storm,pic,gather),v+normalize(vec3(face.xy,seed-.3))*sin(gone*3.14159)*4.,gone);
        v=mix(v,open,step(.0001,1.-burst)*free);
        // pointer pushes, tap sends a wave
        vec2 d=v.xy-mouse.xy; float r=length(d)+1e-4; v+=vec3(d/r*.85,.9)*exp(-r*r*1.4)*mouse.z;
        vec2 e=v.xy-wave.xy; float k=length(e)+1e-4, ring=exp(-pow((k-wave.z*9.)*1.5,2.))*exp(-wave.z*1.6); v+=vec3(e/k,1.2)*ring*.9;
        float dusty=(1.-smoothstep(0.,.5,p))*gone, keep=mix(1.,step(seed,few)*(.5+seed*22.),dusty);
        if(v.x<cut) keep=0.;
        vec4 mv=modelViewMatrix*vec4(v,1.);
        gl_PointSize=px*grain*(.75+.5*seed+fly*.5)*mix(1.,faceOff.w*.52,(1.-gone)*free*gather)*keep/-mv.z;
        gl_Position=keep>0.?projectionMatrix*mv:vec4(2.,2.,2.,1.);
        tone=mix(1.,lum*1.25,gather*(1.-gone)*free);
      }`,
    fragmentShader: `
      varying float tone;
      void main(){
        vec2 u=gl_PointCoord*2.-1.; float r=dot(u,u); if(r>1.) discard;
        vec3 n=vec3(u.x,-u.y,sqrt(1.-r));
        float l=max(dot(n,normalize(vec3(-.45,.7,.6))),0.), sky=smoothstep(-.2,.9,n.y), spec=pow(l,22.);
        vec3 c=mix(vec3(.23,.08,.02),vec3(1.,.72,.34),l*.75+sky*.25)+vec3(1.,.93,.78)*spec*.9;
        gl_FragColor=vec4(c*mix(.12,1.08,tone),1.);
      }`,
  }));
  grains.frustumCulled = false; scene.add(grains);

  const gyro = makeGyro(scene, gold, lamp, img, still);
  let W = 1, vh = innerHeight, vw = innerWidth;
  const P = { x: 99, y: 99, speed: 0 }, spin = { x: .3, y: .4, vx: 0, vy: 0, on: false }, state = { p: 0, fan: 0, scroll: scrollY, cut: 0 };
  const wx = x => (x / vw - .5) * W, wy = y => (.5 - y / vh) * H;

  function resize() {
    vw = root.clientWidth; vh = canvas.clientHeight; renderer.setSize(vw, vh, false); cam.aspect = vw / vh; cam.updateProjectionMatrix(); W = H * vw / vh;
    U.px.value = vh * ratio / (2 * Math.tan(Math.PI / 12)); gyro.build(W, vw);
    if (still) requestAnimationFrame(frame);
  }
  const E = new THREE.Euler(), M = new THREE.Matrix4(), turn = (i, x, y, z) => U.rot.value[i].setFromMatrix4(M.makeRotationFromEuler(E.set(x, y, z)));
  const ease = t => t < 0 ? 0 : t > 1 ? 1 : t * t * (3 - 2 * t);

  let t0 = 0, last = 0, acc = 0, slow = 0, count = 0, skip = false;
  function frame(now) {
    if (!still) requestAnimationFrame(frame);
    if (document.hidden) { last = 0; return; }
    const dt = Math.min(last ? now - last : 16.7, 50); last = now;
    // nothing to draw while a solid section covers the screen
    if (solids.some(s => { const r = s.getBoundingClientRect(); return r.top <= 0 && r.bottom >= vh; }) || coveredByPair()) return;
    t0 = t0 || now; const T = (now - t0) / 1000; U.time.value = still ? 3 : T;

    // chapters: each empty stage box on the page says where its shape goes and how big it is
    const box = stages.map(s => s.getBoundingClientRect()), far = box.map(b => Math.abs((b.top + b.bottom) / 2 - vh / 2));
    let k = 0; while (k < 5 && (box[k + 1].top + box[k + 1].bottom) / 2 < vh / 2) k++;
    const goal = (box[0].top + box[0].bottom) / 2 >= vh / 2 ? 0 : k === 5 && (box[6].top + box[6].bottom) / 2 < vh / 2 ? 6 : k + far[k] / (far[k] + far[k + 1] || 1);
    state.p += (goal - state.p) * (still ? 1 : 1 - Math.pow(.0009, dt / 1000)); U.p.value = state.p;
    box.forEach((b, i) => { if (!i) return; U.off.value[i].set(wx(b.left + b.width / 2), wy(b.top + b.height / 2), 0); U.size.value[i] = (i === 1 ? Math.min(b.width * .45, b.height * 1.7) : Math.min(b.width, b.height) / 2.15) / vh * H; });
    const v = (scrollY - state.scroll) / dt; state.scroll = scrollY; U.off.value[0].y = scrollY / vh * 3;

    // each shape moves in its own way
    const mx = P.x === 99 ? 0 : P.x / W * 2, my = P.y === 99 ? 0 : P.y / H * 2;
    if (!spin.on) { spin.y += spin.vy + dt * (still ? 0 : .00025); spin.x += spin.vx; spin.vx *= .95; spin.vy *= .95; }
    state.fan += still ? 0 : dt * .0016 + Math.abs(v) * dt * .0035;
    const lean = still ? -.2 : mx * .3 - .12, nod = still ? .08 : -my * .16;
    turn(1, nod, lean, 0); turn(2, spin.x, spin.y, 0); turn(3, .32 - my * .12, spin.y * .6, 0); turn(4, -.1 - my * .3, -.45 + mx * .45, 0);
    M.makeRotationFromEuler(E.set(-.1 - my * .3, -.45 + mx * .45, 0)).multiply(new THREE.Matrix4().makeRotationZ(-state.fan)); U.rot.value[4].setFromMatrix4(M);
    turn(5, .24 - my * .12, -.5 + mx * .4 + (still ? 0 : Math.sin(T * .35) * .15), 0);
    turn(6, .16 - my * .12, .5 + mx * .4 + (still ? 0 : Math.sin(T * .4) * .12), 0);

    // the figure is poured in solid gold once the grains have arrived
    const near = 1 - Math.min(1, Math.abs(state.p - 1) / .36); state.cut += (ease((near - .1) / .45) - state.cut) * (still ? 1 : 1 - Math.pow(.02, dt / 1000));
    const o = U.off.value[1], half = U.size.value[1] * 1.08, x = o.x - half + state.cut * half * 2;
    figure.visible = state.cut > .01; pour.constant = x; U.cut.value = Math.abs(state.p - 1) < .45 && figure.visible ? x - .04 : -99;
    figure.position.copy(o); figure.scale.setScalar(U.size.value[1]); figure.rotation.set(nod, lean, 0);

    // opening
    const go = skip ? 99 : T, big = vw < 821 ? Math.min(W * .4, 2) : 3.1; let drop = 1;
    if (!still) {
      U.intro.value = Math.min(1, go / 1.7); U.burst.value = Math.max(U.burst.value, Math.min(1, Math.max(0, (go - 3.5) / 1.3)));
      if (skip) U.burst.value = Math.min(1, U.burst.value + dt / 500);
      drop = go > 3.4 ? 1 : 0;
      U.faceOff.value.set(vw < 821 ? 0 : W * .2, vw < 821 ? 1.7 : .35, 0, big);
    }
    lamp.position.set(P.x === 99 ? 2 : P.x, P.y === 99 ? 3 : P.y, 5);
    gyro.group.position.y = scrollY / vh * H; gyro.group.visible = scrollY < vh * 1.3;
    if (gyro.group.visible) { acc = Math.min(acc + dt, 50); while (acc >= 16.6) { gyro.tick(.9, drop); acc -= 16.6; } gyro.draw(); }

    P.speed *= .93; U.mouse.value.set(P.x, P.y, still ? 0 : Math.min(1.25, .3 + P.speed)); U.wave.value.z += dt / 1000;
    renderer.render(scene, cam);

    // if the device struggles, lower the resolution first, then the number of grains
    if (T > 1 && dt > 24) slow++; if (++count === 90) {
      if (slow > 45) { if (ratio > 1) { ratio = Math.max(1, ratio * .7); renderer.setPixelRatio(ratio); resize(); } else g.setDrawRange(0, Math.max(5000, Math.min(N, g.drawRange.count) * .7 | 0)); }
      slow = count = 0;
    }
  }
  function coveredByPair() { const a = solids[0].getBoundingClientRect(), b = solids[solids.length - 1].getBoundingClientRect(); return a.top <= 0 && b.bottom >= vh; }

  // pointer
  const link = e => e.target.closest('a,button');
  const move = e => { const x = wx(e.clientX), y = wy(e.clientY); if (P.x !== 99) P.speed = Math.min(1.2, P.speed + Math.hypot(x - P.x, y - P.y) * .35); P.x = x; P.y = y; };
  const hit = () => gyro.near(P.x, P.y - scrollY / vh * H);
  let sx = 0, sy = 0;
  addEventListener('pointermove', e => {
    move(e); if (gyro.held) gyro.pull(P.x, P.y - scrollY / vh * H);
    else if (spin.on) { spin.vy = (e.clientX - sx) * .006; spin.vx = (e.clientY - sy) * .006; spin.y += spin.vy; spin.x += spin.vx; sx = e.clientX; sy = e.clientY; }
    else if (e.pointerType === 'mouse') root.style.cursor = scrollY < vh && hit() ? 'grab' : overOrb(e) ? 'grab' : '';
  }, { passive: true });
  const overOrb = e => state.p > 1.6 && state.p < 2.4 && e.clientX > box2().left && e.clientX < box2().right && e.clientY > box2().top && e.clientY < box2().bottom, box2 = () => stages[2].getBoundingClientRect();
  addEventListener('pointerdown', e => {
    if (link(e)) return; move(e);
    if (scrollY < vh && hit()) { gyro.grab(P.x, P.y - scrollY / vh * H); root.classList.add('held'); return; }
    if (overOrb(e) && e.pointerType === 'mouse') { spin.on = true; sx = e.clientX; sy = e.clientY; root.classList.add('held'); return; }
    if (!still) U.wave.value.set(P.x, P.y, 0);
  });
  const drop = () => { gyro.release(); spin.on = false; root.classList.remove('held'); };
  addEventListener('pointerup', e => { drop(); if (e.pointerType !== 'mouse') P.x = P.y = 99; }); addEventListener('pointercancel', () => { drop(); P.x = P.y = 99; });
  document.addEventListener('pointerleave', () => { P.x = P.y = 99; });
  addEventListener('touchstart', e => { if (link(e) || scrollY >= vh) return; const t = e.touches[0]; if (gyro.near(wx(t.clientX), wy(t.clientY) - scrollY / vh * H)) e.preventDefault(); }, { passive: false });
  addEventListener('scroll', () => { if (scrollY > 40) skip = true; if (still) requestAnimationFrame(frame); }, { passive: true });
  if (scrollY > 40) skip = true;

  const ro = new ResizeObserver(resize); ro.observe(canvas);
  root.classList.add('ready'); resize(); requestAnimationFrame(frame);
}
