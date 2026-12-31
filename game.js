{
const T = THREE, $ = id => document.getElementById(id), M = Models;
const TAU = Math.PI * 2, clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const turn = (a, b, max) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return a + clamp(d, -max, max); };
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- Tuning: change the feel of the game here ---------- */
const TUNE = {
  hull: 100, damageTaken: .45, shellKnock: 9.5, walk: 2.6, accel: 1.9, legTurn: 1.9, torsoTurn: 3.1,
  swing: .82, plant: .3, // seconds a foot is in the air, then seconds both are down
  jetUp: 15, jetClimb: 9, jetHeight: 8.5, jetSpeed: 10.5, jetFuel: 1.25, jetCrouch: .26, jetCool: 5, gravity: 27, // jump jets: hold for the full burn, tap for a short hop
  gunSlow: 3, gunRate: 17, gunSpin: 1.8, gunDmg: 9, gunHeat: .0165, gunCool: .3, // rounds a second at first and at full speed, and seconds to get there
  rockets: 8, rocketDmg: 48, rocketSplash: 4.2, rocketReload: 4.5, rocketGap: .3,
  laserCharge: 2.6, laserTime: 2.2, laserDps: 1500, laserRange: 66, laserWidth: 2.6, laserCool: 60, laserVsCrawler: .4,
  teslaTime: 3.4, teslaLoad: 7, teslaReach: 21, teslaJump: 9.5, teslaHops: 8, teslaDps: 85, shieldTime: 5, shieldCool: 60, shieldCut: .75, // shield: seconds up, seconds to recharge, share of the damage it stops
  // Tesla coil: chain lightning: seconds of discharge, seconds to recharge, reach to the first enemy, gap it can jump
};
// The route runs along -z, which is up and to the right on screen. "at" is distance from the start.
const HALF = 30, END = 338, WALL = 236;
const MAPS = {
  snow: { cp: 'cp', best: 'best', tune: 'battle', boss: 'Siege crawler', down: 'Crawler destroyed', still: 'The crawler still stands', wake: 'Keep moving. Charge the laser while its guns reload.', win: 'Far ridge reached', sectors: [{ name: 'Treeline', at: 0 }, { name: 'Frozen river', at: 72 }, { name: 'Village', at: 146 }, { name: 'The wall', at: 212 }] },
  desert: { cp: 'dcp', best: 'dbest', tune: 'desert', boss: 'Enemy mech', down: 'Enemy mech destroyed', still: 'The enemy mech still stands', wake: 'Same machine, different pilot. Get out of the red circle when it jumps.', win: 'Desert crossed', sectors: [{ name: 'Canyon road', at: 0 }, { name: 'Oil field', at: 72 }, { name: 'Market town', at: 146 }, { name: 'The fortress', at: 212 }] }
};
let SECTORS = MAPS.snow.sectors;
const KIND = {
  soldier: { hp: 8, r: .8, top: 1.7, speed: 4.2, range: 19 },
  tank: { armoured: true, hp: 150, r: 2.3, top: 2.4, speed: 1.6, range: 29 },
  truck: { hp: 80, r: 2.1, top: 2.6, speed: 3, range: 34 },
  heli: { hp: 90, r: 2.3, top: 2, speed: 11, range: 18, air: 7 },
  bunker: { hp: 230, r: 2.8, top: 2.6, speed: 0, range: 30 },
  rpg: { hp: 8, r: .8, top: 1.7, speed: 3.6, range: 25 },
  crawler: { armoured: true, hp: 2100, r: 6, top: 8, speed: 1.6, range: 30 },
  emech: { armoured: true, hp: 2300, r: 2.6, top: 8.6, speed: 2.7, range: 34 }
};

/* ---------- Renderer, camera, light ---------- */
const renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true, powerPreference: 'high-performance' });
renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
let ratio = Math.min(devicePixelRatio || 1, 1.75);
const scene = new T.Scene(); scene.background = new T.Color('#b9a9bd'); scene.fog = new T.Fog('#c2abb8', 116, 205);
const cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 320), CAM = new T.Vector3(60, 64, 60);
const look = new T.Vector3(0, 0, 0); let zoom = 19, shake = 0, W = 1, Hh = 1;
const sky = new T.HemisphereLight('#a9bdf0', '#7d749a', 2.4); scene.add(sky);
const sun = new T.DirectionalLight('#ffc794', 3.1); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -52, right: 52, top: 52, bottom: -52, near: 1, far: 190 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .06;
scene.add(sun, sun.target);
const lamps = [...Array(3)].map(() => { const l = new T.PointLight('#ff9a3c', 0, 34, 1.6); l.fade = 1; scene.add(l); return l; });
let lampAt = 0;
const flash = (x, y, z, power, color = '#ff9a3c', fade = 6) => { const l = lamps[lampAt = (lampAt + 1) % 2]; l.position.set(x, y, z); l.color.set(color); l.intensity = power; l.fade = fade; };
function resize() {
  W = innerWidth; Hh = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, Hh, false);
  const o = $('over'), d = Math.min(devicePixelRatio || 1, 2); o.width = W * d; o.height = Hh * d; ctx.setTransform(d, 0, 0, d, 0, 0);
}
const ctx = $('over').getContext('2d');
addEventListener('resize', resize);

const mat = new T.MeshLambertMaterial({ vertexColors: true });
const matHit = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb27a', emissiveIntensity: .75 });
const matArmy = new T.MeshPhongMaterial({ vertexColors: true, shininess: 34, specular: '#3c3c48' });
const matDark = new T.MeshLambertMaterial({ vertexColors: true, color: '#8f8b98' });
const mesh = (g, shadow = true) => { const m = new T.Mesh(g, mat); m.castShadow = shadow; m.receiveShadow = true; return m; };

/* ---------- Instanced effects ---------- */
const D = new T.Object3D(), col = new T.Color(), V = new T.Vector3(), V2 = new T.Vector3();
class Pool {
  constructor(geo, material, n) { this.m = new T.InstancedMesh(geo, material, n); this.m.frustumCulled = false; this.m.count = 0; this.n = n; this.a = []; for (let i = 0; i < n; i++) this.m.setColorAt(i, col.set('#fff')); scene.add(this.m); }
  add(p) { if (this.a.length >= this.n) this.a.shift(); p.t = 0; p.rx = rnd(TAU); p.ry = rnd(TAU); this.a.push(p); }
  tick(dt) {
    let k = 0;
    for (const p of this.a) {
      p.t += dt; if (p.t >= p.life) continue;
      const u = p.t / p.life; p.vy -= (p.g || 0) * dt; const dr = 1 - Math.min(1, (p.drag || 0) * dt); p.vx *= dr; p.vz *= dr; p.vy *= dr;
      p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt;
      if (p.y < .1) { p.y = .1; p.vy *= -.35; p.vx *= .6; p.vz *= .6; }
      D.position.set(p.x, p.y, p.z); D.rotation.set(p.rx + p.t * (p.spin || 0), p.ry, 0);
      D.scale.setScalar(p.plume ? Math.max(.001, p.s * Math.min(1, .3 + u * 2.2) * (u > .55 ? 1 - ((u - .55) / .45) ** 2 : 1)) : Math.max(.001, u < .2 && p.grow ? lerp(p.s * .4, p.s, u * 5) : p.s * (1 - (u * u))));
      D.updateMatrix(); this.m.setMatrixAt(k, D.matrix); this.m.setColorAt(k, p.c2 ? col.copy(p.c).lerp(p.c2, u) : p.c); this.a[k++] = p;
    }
    this.a.length = k; this.m.count = k; this.m.instanceMatrix.needsUpdate = true; this.m.instanceColor.needsUpdate = true;
  }
}
const Cc = Object.fromEntries(Object.entries({ hot: '#fff0b8', fire: '#ffab2e', ember: '#f0552a', smoke: '#4d4a62', smoke2: '#857f9b', snow: '#e8eefb', snow2: '#aab8d8', metal: '#4a4256', red: '#a8322a', yel: '#ffcf4a', laser: '#ff3d6e', blood: '#8e0f1a', wood: '#28514f', bark: '#8a6a55', heal: '#46c79a' }).map(([k, v]) => [k, new T.Color(v)]));
const ico = new T.IcosahedronGeometry(1, 0), box = new T.BoxGeometry(1, 1, 1);
const glow = new Pool(ico, new T.MeshBasicMaterial({ fog: false }), 700), puff = new Pool(ico, new T.MeshLambertMaterial({ flatShading: true }), 1100), chip = new Pool(box, new T.MeshLambertMaterial(), 500), smoke = new Pool(ico, new T.MeshLambertMaterial({ flatShading: true, transparent: true, opacity: .86 }), 1100);
chip.m.castShadow = smoke.m.castShadow = true;
const shotMesh = new T.InstancedMesh(box, new T.MeshBasicMaterial({ fog: false }), 500); shotMesh.frustumCulled = false; for (let i = 0; i < 500; i++) shotMesh.setColorAt(i, col); scene.add(shotMesh);
// Modelled projectiles: [mesh, spin]. A tank shell spins fast, rockets roll slowly so their fins catch the light.
const ammo = Object.fromEntries([['shell', M.shell, 26, 60], ['rocket', M.rocket, 4, 40], ['hvar', M.hvar, 7, 40], ['missile', M.hvar, 5, 60]].map(([k, g, spin, n]) => { const m = new T.InstancedMesh(g, new T.MeshPhongMaterial({ vertexColors: true, shininess: 80, specular: '#99a', emissive: '#30221c' }), n); m.frustumCulled = false; m.castShadow = true; m.max = n; m.spin = spin; m.count = 0; scene.add(m); return [k, m]; }));
// Exhaust: a white-hot core, orange flame and a rolling smoke trail from the nozzle
function exhaust(s, k, dt) {
  const v = Math.hypot(s.vx, s.vy, s.vz) || 1, bx = s.vx / v, by = s.vy / v, bz = s.vz / v, tail = 1.15 * k; for (let i = 0; i < 4; i++) { const d = tail + i * .3 * k; glow.add({ x: s.x - bx * d, y: s.y - by * d, z: s.z - bz * d, vx: rnd(-.6, .6), vy: rnd(-.6, .6), vz: rnd(-.6, .6), life: .05 + rnd(.03), s: (.36 - i * .07) * k, c: i ? Cc.fire : Cc.hot, c2: Cc.ember }); }
  s.puff = (s.puff || 0) - dt; if (s.puff < 0) { s.puff = .018; const d = tail + 1.1 * k + rnd(.5); puff.add({ x: s.x - bx * d, y: s.y - by * d, z: s.z - bz * d, vx: rnd(-.7, .7) - bx * 2, vy: rnd(.1, .8), vz: rnd(-.7, .7) - bz * 2, life: rnd(.8, 1.3), s: rnd(.34, .58) * k, c: Cc.snow, c2: Cc.smoke2, drag: 1.5, grow: 1 }); }
}
// Ground marks: footprints, scorches and beam burns in a ring buffer.
const MARKS = 520, circle = new T.CircleGeometry(1, 9); circle.rotateX(-Math.PI / 2);
const marks = new T.InstancedMesh(circle, new T.MeshBasicMaterial({ color: '#2d3352', transparent: true, opacity: .3, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), MARKS);
marks.frustumCulled = false; marks.renderOrder = 1; scene.add(marks); let markAt = 0;
const mark = (x, z, sx, sz = sx, yaw = 0) => { D.position.set(x, .05 + (markAt % 40) * .0006, z); D.rotation.set(0, yaw, 0); D.scale.set(sx, 1, sz); D.updateMatrix(); marks.setMatrixAt(markAt, D.matrix); markAt = (markAt + 1) % MARKS; marks.instanceMatrix.needsUpdate = true; };
// Burnt ground: a baked textured decal with bare earth at the edge, soot streaks and ash, plus embers that glow and die down
const vnoise = (() => { const h = (x, y) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); }; return (x, y) => { const i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, u = a * a * (3 - 2 * a), v = b * b * (3 - 2 * b); return lerp(lerp(h(i, j), h(i + 1, j), u), lerp(h(i, j + 1), h(i + 1, j + 1), u), v); }; })();
const fbm = (x, y) => vnoise(x, y) * .55 + vnoise(x * 2.1 + 9, y * 2.1) * .28 + vnoise(x * 4.3, y * 4.3 + 5) * .17, smooth = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const decalTex = (k, ember) => { const n = 256, c = document.createElement('canvas'); c.width = c.height = n; const g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
  const x = i / n * 2 - 1, y = j / n * 2 - 1, q = Math.hypot(x, y), a = Math.atan2(y, x), ca = Math.cos(a), sa = Math.sin(a), f = fbm(x * 3 + k * 7, y * 3 + 3), ray = vnoise(ca * 9 + k * 5 + 20, sa * 9 + 20), edge = .5 + fbm(ca * 1.7 + k, sa * 1.7 + 4) * .26, e = (j * n + i) * 4;
  if (ember) { const v = Math.abs(fbm(x * 6 + k * 3, y * 6 + 8) - .5), l = smooth(.035, 0, v) * smooth(.62, .1, q + (f - .5) * .5) + (vnoise(x * 34, y * 34) > .9 ? .7 : 0) * smooth(.7, .2, q); d[e] = 255 * Math.min(1, l * 1.2); d[e + 1] = 120 * l; d[e + 2] = 25 * l; d[e + 3] = 255; continue; }
  const core = smooth(edge, edge * .45, q + (f - .5) * .35), ring = smooth(edge + .16, edge - .06, q + (f - .5) * .3), streak = smooth(.62, .85, ray) * smooth(1, .4, q) * .75, ash = vnoise(x * 26 + k, y * 26) > .78 ? .5 : 0, bits = smooth(.68, .8, vnoise(x * 15 + 3, y * 15 + k * 4)) * (1 - core * .8);
  const al = clamp(Math.max(ring * .8 * (1 - bits * .8), core * .97, streak) * smooth(1, .82, q), 0, 1), mixc = (A, B, t) => A + (B - A) * t, br = .75 + f * .5; let R = mixc(96, 24, Math.max(core, streak)) * br, Gc = mixc(76, 21, Math.max(core, streak)) * br, Bc = mixc(72, 27, Math.max(core, streak)) * br; if (ash && core > .3) { R += 58 * core; Gc += 56 * core; Bc += 62 * core; }
  d[e] = R; d[e + 1] = Gc; d[e + 2] = Bc; d[e + 3] = 255 * al; }
  g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; };
let burns = [];
// Bullet craters: a dark pit with a rim of thrown-up snow. Bullet holes: dark chips on building faces.
const craterGeo = (() => { const ps = [], cs = [], n = 7, ringsAt = [[.58, .05, '#4a4f72'], [.84, .24, '#eef3ff'], [1.3, .0, '#c3cde8']], c = new T.Color(), at = (k, i) => { const [r, y] = ringsAt[k], a = (i % n) / n * TAU, w = 1 + Math.sin((i % n) * 2.4 + k) * .2; return [Math.cos(a) * r * w, y * (.75 + ((i % n) * 37 % 10) / 20), Math.sin(a) * r * w]; }, tri = (a, b, d, h) => { ps.push(...a, ...b, ...d); c.set(h); for (let i = 0; i < 3; i++) cs.push(c.r, c.g, c.b); };
  for (let i = 0; i < n; i++) { tri([0, .03, 0], at(0, i + 1), at(0, i), '#23283f'); for (let k = 0; k < 2; k++) { const h = ringsAt[k + 1][2]; tri(at(k, i), at(k, i + 1), at(k + 1, i), h); tri(at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), h); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals(); return g; })();
// Blast crater: scorched pit, broken rim of earth and snow, dark streaks thrown outwards
const blastGeo = (() => { const ps = [], cs = [], n = 26, R = [[.0, .035, '#15161f'], [.34, .035, '#1d1e2a'], [.58, .06, '#33303c'], [.76, .2, '#5b4a48'], [.9, .34, '#8d7f8c'], [1.04, .24, '#dfe5f3'], [1.32, .02, '#c3cbe2']], c = new T.Color(), w = (k, i) => { const a = (i % n) / n * TAU; return 1 + (Math.sin(a * 3 + 1) * .06 + Math.sin(a * 7 + k) * .07 + ((i % n) * 37 % 11 - 5) * .012) * Math.min(1, k / 2); }, at = (k, i) => { const [r, y] = R[k], a = i / n * TAU; return [Math.cos(a) * r * w(k, i), k > 2 && k < 6 ? y * (.7 + ((i % n) * 53 % 13) / 20) : y, Math.sin(a) * r * w(k, i)]; }, tri = (a, b, d, h, q) => { ps.push(...a, ...b, ...d); c.set(h).multiplyScalar(q); for (let i = 0; i < 3; i++) cs.push(c.r, c.g, c.b); };
  for (let i = 0; i < n; i++) { for (let k = 0; k < R.length - 1; k++) { const h = R[k + 1][2], q = .88 + ((i * 29 + k * 17) % 10) * .024; if (k) tri(at(k, i), at(k, i + 1), at(k + 1, i), h, q); tri(at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), h, q); }
    if (i % 2) { const a = i / n * TAU, l = 1.7 + (i * 31 % 9) * .11, e = .07; tri([Math.cos(a - e) * 1.15, .055, Math.sin(a - e) * 1.15], [Math.cos(a) * l, .045, Math.sin(a) * l], [Math.cos(a + e) * 1.15, .055, Math.sin(a + e) * 1.15], '#8a80a2', 1); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals(); return g; })();
const stamp = (geo, material, n) => { const m = new T.InstancedMesh(geo, material, n); m.frustumCulled = false; m.receiveShadow = true; m.at = 0; scene.add(m); m.put = () => { D.updateMatrix(); m.setMatrixAt(m.at, D.matrix); m.instanceMatrix.needsUpdate = true; const i = m.at; m.at = (m.at + 1) % n; m.count = Math.max(m.count, i + 1); return i; }; m.wipe = () => { m.count = m.at = 0; }; m.count = 0; return m; };
const craters = stamp(craterGeo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 900), holes = stamp(box, new T.MeshLambertMaterial({ color: '#1d2030' }), 260), holeOf = [];
function tearSnow(x, z, size = 1) {
  D.position.set(x, .05 + rnd(.02), z); D.rotation.set(0, rnd(TAU), 0); D.scale.set(size * rnd(.6, 1), size * rnd(.7, 1.2), size * rnd(.6, 1)); craters.put();
  for (let i = 0; i < 2; i++) puff.add({ x, y: .2, z, vx: rnd(-1.5, 1.5), vy: rnd(5, 11) * Math.sqrt(size), vz: rnd(-1.5, 1.5), life: rnd(.3, .55), s: rnd(.35, .6) * size, c: Cc.snow, c2: Cc.snow2, g: 16 });
  chips(x, .2, z, 2, Math.random() < .25 ? Cc.smoke : Cc.snow, 5 * size, size);
}
function pock(b, x, y, z) {
  const f = { house: G.sand ? [2.64, 3.2, 2.9] : [2.52, 3.02, 2.9], wall: [4.02, 1.03, 4.4], gate: [4.8, .54, 4] }[b.kind]; if (!f || y > f[2]) return; const dx = (x - b.x) / b.hw, dz = (z - b.z) / b.hd, side = Math.abs(dx) > Math.abs(dz);
  D.position.set(side ? b.x + Math.sign(dx) * f[0] : clamp(x, b.x - f[0], b.x + f[0]), y, side ? clamp(z, b.z - f[1], b.z + f[1]) : b.z + Math.sign(dz) * f[1]); D.rotation.set(side ? rnd(TAU) : 0, 0, side ? 0 : rnd(TAU)); const w = rnd(.09, .18); D.scale.set(side ? .05 : w, w, side ? w : .05); holeOf[holes.put()] = b;
}
const clearHoles = b => { D.scale.setScalar(0); D.updateMatrix(); holeOf.forEach((o, i) => { if (o === b) { holes.setMatrixAt(i, D.matrix); holeOf[i] = null; } }); holes.instanceMatrix.needsUpdate = true; };
// Rounds strip needles and splinters off a pine, then bring it down
function shootTree(t, i, s) {
  t.hp = (t.hp ?? 6) - 1; t.jolt = .22; t.jx = s.vz; t.jz = -s.vx; t.i = i; chips(s.x, s.y, s.z, 3, Cc.wood, 7, .6); chips(s.x, s.y, s.z, 1, Cc.bark, 8, .6); puff.add({ x: t.x + rnd(-.8, .8), y: rnd(2, 5) * t.s, z: t.z + rnd(-.8, .8), vx: 0, vy: -1, vz: 0, life: .7, s: rnd(.3, .5), c: Cc.snow, c2: Cc.snow2, g: 5 });
  if (t.hp <= 0) { chips(t.x, 1, t.z, 9, Cc.bark, 9); chips(t.x, 2.5, t.z, 12, Cc.wood, 10); fell(t, t.x - s.vx, t.z - s.vz); }
}
// Tank tread prints, bodies and blood. Bodies are stamped once they land, so a long battle stays cheap to draw.
const treads = stamp(new T.PlaneGeometry(.62, .2).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#2d3352', transparent: true, opacity: .34, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), 1800); treads.renderOrder = 1;
const stains = stamp(M.blood, new T.MeshBasicMaterial({ color: '#86101b', transparent: true, opacity: .86, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -6 }), 700); stains.renderOrder = 2;
// Drop triangles too small to see: snap corners to a fine grid and discard the ones that collapse
const lean = (g, q) => { g = g.index ? g.toNonIndexed() : g; const A = ['position', 'normal', 'color'].map(k => g.attributes[k].array), out = [[], [], []], p = A[0], f = v => Math.round(v / q); for (let i = 0; i < p.length; i += 9) { const k = [0, 3, 6].map(o => f(p[i + o]) + ',' + f(p[i + o + 1]) + ',' + f(p[i + o + 2])); if (k[0] === k[1] || k[1] === k[2] || k[0] === k[2]) continue; for (let j = 0; j < 9; j++) { out[0].push(f(p[i + j]) * q); out[1].push(A[1][i + j]); out[2].push(A[2][i + j]); } } const o = new T.BufferGeometry(); ['position', 'normal', 'color'].forEach((k, i) => o.setAttribute(k, new T.Float32BufferAttribute(out[i], 3))); return o; };
const bodies = [...M.corpses, ...[0, 1, 4].map(i => { const g = M.corpses[i].clone(), c = g.attributes.color = g.attributes.color.clone(), a = c.array; for (let i = 0; i < a.length; i += 3) if (a[i] > a[i + 2] * 2 && a[i + 1] < a[i] * .42) { const k = Math.min(1.15, .3 + a[i] * 1.7); a[i] = .72 * k; a[i + 1] = .4 * k; a[i + 2] = .03 * k; } return g; })].map((g, n) => { const N = n < 5 ? 36 : 14, m = stamp(lean(g, .05), matArmy, N); for (let i = 0; i < N; i++) m.setColorAt(i, col.set('#fff')); return m; });
const flatQuad = new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2), chars = [0, 1].map(k => { const m = stamp(flatQuad, new T.MeshLambertMaterial({ map: decalTex(k), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 }), 230); m.renderOrder = 1; return m; });
const embers = stamp(flatQuad, new T.MeshBasicMaterial({ map: decalTex(2, true), blending: T.AdditiveBlending, transparent: true, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -7 }), 60); embers.renderOrder = 2; for (let i = 0; i < 60; i++) embers.setColorAt(i, col.set('#000')); let charAt = 0;
// heat: seconds the ground keeps glowing, smoking and burning
function scorch(x, z, r, heat = 5, long = 1, yaw = rnd(TAU)) {
  const m = chars[charAt++ % 2]; D.position.set(x, .045 + (charAt % 40) * .0007, z); D.rotation.set(0, yaw, 0); D.scale.set(r, 1, r * long); m.put(); if (heat <= 0) return; D.position.y += .012; D.scale.set(r * .92, 1, r * long * .92); const i = embers.put(); burns = burns.filter(b => b.i !== i); burns.push({ i, x, z, r, t: 0, heat });
}
function tickBurns(dt) {
  if (!burns.length) return; burns = burns.filter(b => { b.t += dt; const u = b.t / b.heat, near = Math.abs(b.z - pl.z) < 45, v = Math.max(0, 1 - u) ** 1.5 * (.8 + Math.sin(G.t * 9 + b.i) * .2); embers.setColorAt(b.i, col.setRGB(v * 1.5, v * 1.3, v * 1.2)); if (near && u < 1) { const a = rnd(TAU), d = rnd(b.r * .55), x = b.x + Math.cos(a) * d, z = b.z + Math.sin(a) * d;
    if (Math.random() < dt * 5 * b.r * (1 - u)) glow.add({ x, y: .2, z, vx: rnd(-.3, .3), vy: rnd(1, 2.4), vz: rnd(-.3, .3), life: rnd(.25, .55), s: rnd(.14, .34) * Math.min(1.6, b.r * .6), c: Cc.fire, c2: Cc.ember }); if (Math.random() < dt * 1.6 * b.r) puff.add({ x, y: .4, z, vx: rnd(.1, .6), vy: rnd(1.2, 2.4), vz: rnd(-.5, .1), life: rnd(1, 1.9), s: rnd(.2, .45), c: Cc.smoke, c2: Cc.smoke2, grow: 1 }); if (Math.random() < dt * 1.5) glow.add({ x, y: .3, z, vx: rnd(-1, 1), vy: rnd(3, 6), vz: rnd(-1, 1), life: rnd(.5, 1.1), s: .07, c: Cc.hot, c2: Cc.ember }); } return u < 1; }); embers.instanceColor.needsUpdate = true;
}
const blasts = stamp(blastGeo, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 160);
const pits = [];
function blast(x, z, r, tall = 1) { if (pits.some(p => Math.hypot(p[0] - x, p[1] - z) < Math.max(r, p[2]) * .85)) return; pits[blasts.at] = [x, z, r]; D.position.set(x, .02 + (blasts.at % 12) * .002, z); D.rotation.set(0, rnd(TAU), 0); D.scale.set(r, r * tall * .72, r * rnd(.88, 1.1)); blasts.put(); }
let pools = [], falling = [];
function stain(x, z, s, long = 1, yaw = rnd(TAU)) { D.position.set(x, .06 + (stains.at % 50) * .0006, z); D.rotation.set(0, yaw, 0); D.scale.set(s, 1, s * long); return stains.put(); }
function bleed(x, z, kx, kz, n) {
  const l = Math.hypot(kx, kz), dx = l ? kx / l : 0, dz = l ? kz / l : 0, yaw = Math.atan2(dx, dz);
  chips(x, 1.1, z, n, Cc.blood, 6 + l * .3, .5); for (let i = 0; i < n; i++) { const d = rnd(.3, 1 + l * .22), w = rnd(-.7, .7) * (.4 + d * .4); stain(x + dx * d + dz * w + (l ? 0 : rnd(-1.2, 1.2)), z + dz * d - dx * w, rnd(.07, .24), l ? rnd(1.2, 3) : 1, l ? yaw : rnd(TAU)); }
}
// A soldier goes limp: ragdoll.js throws the body and leaves it where it comes to rest
function dropBody(f, kx, kz, how) {
  const l = Math.hypot(kx, kz), face = Math.random() < .6 ? 1 : -1, yaw = l > 1 ? Math.atan2(-kx, -kz) + (face < 0 ? Math.PI : 0) + rnd(-.5, .5) : f.g.rotation.y, vy = how === 'crush' ? 0 : 3.4 + Math.min(8, l * .5) * rnd(.7, 1.1), air = Math.max(.12, vy / 13);
  if (how !== 'burn') bleed(f.x, f.z, kx, kz, how === 'crush' ? 12 : l > 8 ? 9 : 5);
  if (window.Ragdoll?.drop(f, kx, kz, how)) return; // everything below is the simpler fall, for browsers that cannot run ragdoll.js
  world.add(f.g); f.g.rotation.set(0, yaw, 0, 'YXZ'); falling.push({ m: f.g, vx: kx * .42 + rnd(-.8, .8), vz: kz * .42 + rnd(-.8, .8), vy, t: 0, air, yaw, face, how, turns: l > 11 && Math.random() < .6 ? 1 : 0, v: f.pal ? (f.rpg ? 7 : face > 0 ? 5 : 6) : (f.rpg ? 4 : f.scout ? (face > 0 ? 2 : 3) : face > 0 ? 0 : 1) });
}
const pool = (x, z, how) => { if (how === 'burn') scorch(x, z, 1.7, 4); else pools.push({ i: stain(x, z, .1), x, z, yaw: rnd(TAU), size: how === 'crush' ? 1.7 : rnd(.95, 1.45), t: 0, y: D.position.y }); };
// Height of the ploughed banks beside the road, matching the ones props.js builds, so bodies lie on top of them
function bankAt(x, z) {
  const p = -z; if (G.endless || p < -44 || p > 396 || Math.abs(p - riverP(0)) < 12 || Math.abs(p - WALL) < 5) return 0; const o = x - roadIn(p), a = Math.abs(o); if (a < 3.5 || a > 9) return 0;
  const k = Math.sign(o), m = roadIn(p + .5) - roadIn(p - .5), u = a / Math.sqrt(1 + m * m) - (G.sand ? 4.3 : 4.6) - .87 - Math.sin(p * .5 + k) * .25, h = .36 + .2 * Math.sin(p * .9 + k) * Math.sin(p * .37); return u < 0 ? h * Math.max(0, 1 + u / .87) : h * Math.max(0, 1 - u / .83);
}
function tickBodies(dt) {
  window.Ragdoll?.tick(dt, (x, z) => snowPuff(x, z, 3, .35, 2), pool, bankAt);
  falling = falling.filter(b => {
    b.t += dt; b.vy -= 26 * dt; const m = b.m, u = Math.min(1, b.t / b.air); m.position.x += b.vx * dt; m.position.z += b.vz * dt; m.position.y = Math.max(0, m.position.y + b.vy * dt) ; b.m.children.forEach((o, i) => { if (i) { o.rotation.x = lerp(o.rotation.x, i > 1 ? .25 : -.35, u); } }); m.rotation.x = -b.face * (Math.PI / 2 + b.turns * TAU) * u; if (u < 1) return true;
    m.removeFromParent(); const s = m.scale.x, h = -b.face * .85 * s, x = m.position.x + Math.sin(b.yaw) * h, z = m.position.z + Math.cos(b.yaw) * h, inst = bodies[b.v]; D.position.set(x, 0, z); D.rotation.set(0, b.yaw, 0); D.scale.set(s, b.how === 'crush' ? s * .45 : s, s);
    inst.setColorAt(inst.put(), col.set(b.how === 'burn' ? '#2b2628' : '#ddd6da')); inst.instanceColor.needsUpdate = true; snowPuff(x, z, 3, .35, 2); pool(x, z, b.how); return false;
  });
  // Pools spread for a few seconds
  pools = pools.filter(p => { p.t += dt; const u = Math.min(1, p.t / 5), k = p.size * (.3 + .7 * (1 - (1 - u) ** 2)); D.position.set(p.x, p.y, p.z); D.rotation.set(0, p.yaw, 0); D.scale.set(k, 1, k * .85); D.updateMatrix(); stains.setMatrixAt(p.i, D.matrix); stains.instanceMatrix.needsUpdate = true; return u < 1; });
}
const wipeMarks = () => { blasts.wipe(); pits.length = 0; chars.forEach(c => c.wipe()); embers.wipe(); burns = []; treads.wipe(); stains.wipe(); bodies.forEach(b => b.wipe()); window.Ragdoll?.wipe(); pools = []; falling = []; craters.wipe(); holes.wipe(); holeOf.length = 0; D.scale.setScalar(0); D.updateMatrix(); for (let i = 0; i < MARKS; i++) marks.setMatrixAt(i, D.matrix); marks.instanceMatrix.needsUpdate = true; };

function burst(x, y, z, s) {
  for (let i = 0; i < 7 + s * 5; i++) { const a = rnd(TAU), v = rnd(2, 7) * Math.sqrt(s); glow.add({ x, y, z, vx: Math.cos(a) * v, vy: rnd(1, 8), vz: Math.sin(a) * v, life: rnd(.18, .5), s: rnd(.35, .85) * s ** .6, c: Cc.hot, c2: Cc.ember, drag: 3 }); }
  for (let i = 0; i < 4 + s * 4; i++) { const a = rnd(TAU), v = rnd(1, 4) * Math.sqrt(s); puff.add({ x, y: y + .3, z, vx: Math.cos(a) * v, vy: rnd(1.5, 5), vz: Math.sin(a) * v, life: rnd(.7, 1.7), s: rnd(.5, 1.1) * s ** .6, c: Cc.smoke, c2: Cc.smoke2, drag: 1.6, grow: 1 }); }
}
// A plume keeps feeding a rising column for a while after the blast. Smoke leans with the wind, away from the camera.
let plumes = []; const soot = new T.Color('#2b2836'), soot2 = new T.Color('#8f89a6'), lit1 = new T.Color('#b5563a');
function plumePuff(x, y, z, size, v, young) { const a = rnd(TAU), k = rnd(.25, 1) * size; smoke.add({ x: x + Math.cos(a) * k * .45, y: y + rnd(.6), z: z + Math.sin(a) * k * .45, vx: Math.cos(a) * k * .5 - .9, vy: v * rnd(.75, 1.2), vz: Math.sin(a) * k * .5 - 1.3, life: rnd(2.4, 4) + size * .35, s: rnd(.55, 1) * (.55 + size * .42), c: young && Math.random() < .4 ? lit1 : soot, c2: soot2, drag: .12, plume: 1, spin: rnd(-.5, .5) }); }
function plume(x, y, z, size) { for (let i = 0; i < 3 + size * 3; i++) plumePuff(x, y, z, size * 1.25, 2.2 + size * rnd(.4, 1.5), true); plumes.push({ x, y, z, size, t: 0, life: .7 + size * .75, next: 0 }); if (plumes.length > 26) plumes.shift(); }
function tickPlumes(dt) { plumes = plumes.filter(p => { p.t += dt; p.next -= dt; const u = p.t / p.life; while (p.next < 0) { p.next += .1 + u * .1; plumePuff(p.x, p.y, p.z, p.size * (1 - u * .5), 3.6 + p.size * 1.1 * (1 - u * .5), u < .3); } return u < 1; }); }
const chips = (x, y, z, n, c, v = 9, k0 = 1) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), k = rnd(2, v); chip.add({ x, y, z, vx: Math.cos(a) * k, vy: rnd(3, v + 3), vz: Math.sin(a) * k, life: rnd(.8, 1.7), s: rnd(.15, .5) * k0, c, g: 24, spin: rnd(-14, 14) }); } };
const snowPuff = (x, z, n, s = .5, v = 3) => { for (let i = 0; i < n; i++) { const a = rnd(TAU); puff.add({ x: x + Math.cos(a) * .5, y: .2, z: z + Math.sin(a) * .5, vx: Math.cos(a) * rnd(v), vy: rnd(1, 3), vz: Math.sin(a) * rnd(v), life: rnd(.35, .8), s: rnd(.4, 1) * s, c: Cc.snow, c2: Cc.snow2, drag: 2, g: 3 }); } };

// Shockwave rings
const rings = [...Array(14)].map(() => { const m = new T.Mesh(new T.RingGeometry(.78, 1, 30).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: '#fff4e2', transparent: true, depthWrite: false, fog: false })); m.visible = false; m.t = 1; m.renderOrder = 3; scene.add(m); return m; }); let ringAt = 0;
const ring = (x, z, r, life = .35, y = 0) => { const m = rings[ringAt = (ringAt + 1) % rings.length]; m.position.set(x, Math.max(.16, y > 3 ? y : 0), z); m.r = r; m.t = 0; m.life = life; m.visible = true; };
const tickRings = dt => { for (const m of rings) if (m.visible) { m.t += dt / m.life; if (m.t >= 1) { m.visible = false; continue; } m.scale.setScalar(m.r * (1 - (1 - m.t) ** 3) + .1); m.material.opacity = .75 * (1 - m.t); } };

/* ---------- Ground: built once ---------- */
let seed = 7; const sr = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
const roadX = p => Math.sin(p * .031) * 9 + Math.sin(p * .083) * 2.5, roadIn = p => roadX(p) * clamp(Math.abs(p - WALL) / 26, 0, 1) * clamp((END - p) / 30, 0, 1);
const land = new T.Group(); let lake = null; scene.add(land);
const riverP = x => 106 + Math.sin(x * .07) * 7;
{
  const x0 = -110, x1 = 84, z0 = 60, z1 = -430, step = 3.5, nx = Math.round((x1 - x0) / step), nz = Math.round((z0 - z1) / step);
  const h = (x, z) => {
    const n = Math.sin(x * .21 + z * .13) * Math.cos(z * .17 - x * .09) + Math.sin(x * .53 + 2) * Math.sin(z * .47) * .6;
    if (x < -HALF - 4) { const d = -HALF - 4 - x; return Math.min(34, d * .62 + (n + 1) * d * .2); }
    if (x > HALF + 5) { const d = x - HALF - 5; return -Math.min(16, d * .55 + (n + 1) * d * .1); }
    return 0;
  };
  const pos = [], cs = [], a = new T.Color(), snow = new T.Color('#c3cde8'), snowB = new T.Color('#bac6e4'), rock = new T.Color('#737b9c'), ice = new T.Color('#7fa9cf'), P = [];
  for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) { const x = x0 + i * step, z = z0 - j * step, e = 1.1; P.push([x + sr(-e, e), h(x, z), z + sr(-e, e)]); }
  const tri = (p, q, r) => {
    V.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).cross(V2.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize();
    a.copy(snow).lerp(snowB, sr()); if (V.y < .72) a.lerp(rock, clamp((.72 - V.y) * 4, 0, .9)); if (Math.min(p[1], q[1], r[1]) < -15) a.copy(ice);
    for (const v of [p, q, r]) { pos.push(...v); cs.push(a.r, a.g, a.b); }
  };
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const k = j * (nx + 1) + i, A = P[k], B = P[k + 1], C = P[k + nx + 1], E = P[k + nx + 2]; if ((i + j) & 1) { tri(A, B, C); tri(B, E, C); } else { tri(A, B, E); tri(A, E, C); } }
  const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); g.computeVertexNormals();
  const m = new T.Mesh(g, mat); m.receiveShadow = true; m.renderOrder = -10; land.add(m);

  let layer = 0; const ribbon = (pts, w, color, y) => {
    const v = []; pts.forEach(([x, z], i) => { const [ax, az] = pts[Math.max(0, i - 1)], [bx, bz] = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l, nz = (bx - ax) / l, k = w * (1 + Math.sin(i * 1.7) * .07); v.push([x + nx * k, y, z + nz * k, x - nx * k, y, z - nz * k]); });
    const ps = []; for (let i = 0; i < v.length - 1; i++) { const p = v[i], q = v[i + 1]; ps.push(p[0], y, p[2], q[0], y, q[2], p[3], y, p[5], q[0], y, q[2], q[3], y, q[5], p[3], y, p[5]); }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(ps.map((_, i) => i % 3 === 1 ? 1 : 0), 3));
    const m = new T.Mesh(g, new T.MeshLambertMaterial({ color, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 })); m.receiveShadow = true; m.renderOrder = -9 + layer++; land.add(m); // painted in order, below the road dressing
  };
  const line = (a, b, s, f) => { const o = []; for (let k = a; k <= b; k += s) o.push(f(k)); return o; };
  ribbon(line(-HALF - 6, HALF + 7, 3, x => [x, -riverP(x)]), 9.5, '#dbe4f7', .015, 1);
  ribbon(line(-HALF - 6, HALF + 7, 3, x => [x, -riverP(x)]), 8, '#7fa9cf', .025, 2);
  ribbon(line(-HALF, HALF, 3, x => [x, -riverP(x) - 3 + Math.sin(x) * .8]), .5, '#a9c9e4', .03, 3);
  ribbon(line(-50, 400, 4, p => [roadIn(p), -p]), 4.6, '#a1a9c6', .035, 3);
  for (const s of [-1.6, 1.6]) ribbon(line(-50, 400, 4, p => [roadIn(p) + s, -p]), .55, '#7f86a8', .04, 4);
  land.add(M.props.road(p => [roadIn(p), -p], -44, 396, 4.6, mat, { bare: p => Math.abs(p - riverP(0)) < 12 || Math.abs(p - WALL) < 5 }));
}
// Snowfall
const flakes = (() => { const n = 420, g = new T.BufferGeometry(), a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = rnd(-50, 50); a[i * 3 + 1] = rnd(0, 34); a[i * 3 + 2] = rnd(-50, 50); } g.setAttribute('position', new T.BufferAttribute(a, 3)); const p = new T.Points(g, new T.PointsMaterial({ color: '#ffffff', size: 2.6, sizeAttenuation: false, transparent: true, opacity: .8, fog: false })); p.frustumCulled = false; scene.add(p); return p; })();

/* ---------- World state, rebuilt on each deploy ---------- */
// Every soldier on the map shares five instanced meshes, so a crowd costs no more draw calls than one man
for (const k of ['rifleman', 'scout', 'rocketeer', 'shin']) M[k] = lean(M[k], .034); for (const k of ['hull', 'turret', 'truck', 'mortar', 'heli', 'bunker', 'bgun']) M[k] = lean(M[k], .036);
// Friendly troops use the same models with the red parts repainted in the mech's yellow
const repaint = g => { const o = g.clone(), c = o.attributes.color = g.attributes.color.clone(), a = c.array; for (let i = 0; i < a.length; i += 3) if (a[i] > a[i + 2] * 2 && a[i + 1] < a[i] * .42) { const k = Math.min(1.15, .3 + a[i] * 1.7); a[i] = .72 * k; a[i + 1] = .4 * k; a[i + 2] = .03 * k; } return o; };
const palTank = [repaint(M.hull), repaint(M.turret)]; for (const k of ['rifleman', 'rocketeer', 'thigh', 'shin']) M['a_' + k] = repaint(M[k]);
const troop = Object.fromEntries([['a_rifleman', 50], ['a_rocketeer', 24], ['a_thigh', 140], ['a_shin', 140], ['rifleman', 230], ['scout', 150], ['rocketeer', 110], ['thigh', 700], ['shin', 700]].map(([k, n]) => { const m = new T.InstancedMesh(M[k], matArmy, n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.max = n; m.count = 0; for (let i = 0; i < n; i++) m.setColorAt(i, col.set('#fff')); scene.add(m); return [k, m]; }));
const plainC = new T.Color(1, 1, 1), struckC = new T.Color(2.1, 1.6, 1.3);
// Riflemen and rocket soldiers are drawn by riflemen.js once it has loaded; everyone else, and everyone if it cannot run, is drawn here
function drawTroops() { window.Riflemen?.begin(); window.Ragdoll?.draw(look.z);
  for (const k in troop) troop[k].count = 0; const put = (g, c) => { if (Math.abs(g.position.z - look.z) > 48) return; g.updateMatrixWorld(true); if (window.Riflemen?.put(g, c)) return; g.traverse(o => { const m = troop[o.part]; if (!m || m.count >= m.max) return; m.setColorAt(m.count, c); m.setMatrixAt(m.count++, o.matrixWorld); }); };
  for (const f of foes) if (f.kind === 'soldier') f.g.man = f; for (const p of pals) if (p.kind === 'soldier') p.g.man = p; for (const f of foes) if (f.kind === 'soldier') put(f.g, f.hit > 0 ? struckC : plainC); for (const p of pals) if (p.kind === 'soldier') put(p.g, p.hit > 0 ? struckC : plainC); for (const b of falling) { b.m.down = b; put(b.m, plainC); } window.Riflemen?.end(); for (const k in troop) { troop[k].instanceMatrix.needsUpdate = true; troop[k].instanceColor.needsUpdate = true; }
}
let world = new T.Group(), pals = [], tg = null, foes = [], blocks = [], trees = [], crates = [], shots = [], strikes = [], wrecks = [], groves = [], boss = null; scene.add(world);
const heavy = f => f.kind === 'crawler' || f.kind === 'emech';
const G = { map: 'snow', sand: false, mode: 'title', t: 0, clock: 0, kills: 0, cp: 0, sector: 0, fromStart: true, endT: 0, stop: 0, stopGap: 0, flash: 0 };
const pl = { x: 0, z: 0, vx: 0, vz: 0, yaw: Math.PI, aim: Math.PI, hp: 100, heat: 0, jam: false, gunT: 0, locks: [], gunSide: 0, spin: 0, rk: TUNE.rockets, rkT: 0, salvo: 0, salvoT: 0, charge: 0, beam: 0, cool: 0, volt: 1, arc: false, shield: 0, shieldCool: 0, y: 0, vy: 0, air: false, crouch: 0, fuel: 0, thrust: false, landT: 0, boostCd: 0, safe: 0, hurt: 0, dead: false, bob: 0, recoil: 0, kick: [0, 0], stagger: 0, steady: 0, lean: [0, 0], leanT: 0, leaning: 0 };
const save = { get() { try { return JSON.parse(localStorage.getItem('mecha-save')) || {}; } catch { return {}; } }, set(o) { try { localStorage.setItem('mecha-save', JSON.stringify({ ...this.get(), ...o })); } catch {} } };

const houseGeo = ['#a7848a', '#8d8fae', '#b59a86'].map(M.houses), matSting = new T.MeshLambertMaterial({ vertexColors: true, emissive: '#ffb27a', emissiveIntensity: .32 });
function addBlock(kind, x, p, geo, hw, hd, h, hp, yaw = 0) { const stages = Array.isArray(geo) ? geo : null, m = mesh(stages ? stages[0] : geo); m.position.set(x, 0, -p); m.rotation.y = yaw; world.add(m); const b = { kind, x, z: -p, hw, hd, h, hp, max: hp, m, stages, stage: 0, hurtT: 9, jolt: 0 }; blocks.push(b); return b; }
// Squads: half hold a firing line, the rest split to work round both sides
let muster = null;
function enlist(f) { if (!muster || muster.men.length >= 9) muster = { men: [], flip: Math.random() < .5 ? 1 : -1 }; const i = muster.men.length; f.sq = muster; muster.men.push(f); f.side = i % 4 === 1 ? muster.flip : i % 4 === 2 ? -muster.flip : 0; }
function addFoe(kind, x, p) {
  // Rocket soldiers share the infantry code and differ by their stats, model and weapon
  const k = KIND[kind], rpg = kind === 'rpg'; if (rpg) kind = 'soldier'; const f = { kind, rpg, k, x, z: -p, y: k.air || 0, hp: k.hp, yaw: 0, tyaw: 0, r: k.r, awake: false, cd: rnd(1, 3), burst: 0, bt: 0, hit: 0, off: rnd(TAU), step: rnd(9), vx: 0, vz: 0, g: new T.Group() };
  const add = (g, y = 0, z = 0) => { const m = mesh(g); m.material = matArmy; m.position.set(0, y, z); f.g.add(m); return m; };
  if (kind === 'soldier') { f.scout = !rpg && Math.random() < .35; const node = (part, to, x, y) => { const o = new T.Object3D(); o.part = part; o.position.set(x, y, 0); to.add(o); return o; }; f.body = node(rpg ? 'rocketeer' : f.scout ? 'scout' : 'rifleman', f.g, 0, 0); f.legs = [-1, 1].map(s => node('thigh', f.g, s * .1, .66)); f.knees = f.legs.map(l => node('shin', l, 0, -.32)); f.g.scale.setScalar(1.18); f.low = 0; f.think = rnd(1); f.dodge = f.dodgeCd = 0; enlist(f); }
  if (kind === 'tank') { add(M.hull); f.t = add(M.turret, 1.42, .1); }
  if (kind === 'truck') { add(M.truck); f.t = add(M.mortar, 1.3, -.9); }
  if (kind === 'heli') { add(M.heli); f.rot = add(M.rotor, 1.2); f.tail = add(M.tailRotor, .95, -4.3); f.tail.position.x = .34; }
  if (kind === 'bunker') { add(M.bunker); f.t = add(M.bgun, 2.1); }
  if (kind === 'crawler') { add(M.crawler); f.t = add(M.bturret, 3.9, 4.4); f.t2 = add(M.bturret, 7.9, -3); f.t2.scale.setScalar(.72); f.dish = add(M.dish, 6.85, -4); f.dish.position.x = -1; f.dish.scale.setScalar(.8); }
  if (kind === 'emech') { f.g.position.set(0, 0, 0); f.tyaw = 0; assemble(f); march(f, .001); } else f.g.position.set(x, f.y, -p); world.add(f.g); foes.push(f); return f;
}
// Swap between the sunset campaign and the moonlit lake
let dunes = null, dk = null; const LOOK = {
  snow: { bg: '#b9a9bd', fog: '#c2abb8', sky: '#a9bdf0', gr: '#7d749a', si: 2.4, sun: '#ffc794', li: 3.1, snow: '#e8eefb', snow2: '#aab8d8', wood: '#28514f', smoke2: '#857f9b', dirt: '#ffffff', print: '#2d3352', flake: '#ffffff', fs: 2.6, fall: 3.2, drift: 1.5 },
  night: { bg: '#2c3c63', fog: '#3b4d78', sky: '#8fabf0', gr: '#4a5078', si: 1.75, sun: '#b4ccff', li: 2.1, snow: '#e8eefb', snow2: '#aab8d8', wood: '#28514f', smoke2: '#857f9b', dirt: '#ffffff', print: '#2d3352', flake: '#ffffff', fs: 2.6, fall: 3.2, drift: 1.5 },
  desert: { bg: '#eab98c', fog: '#e8b88e', sky: '#ffe3bd', gr: '#b0745a', si: 1.9, sun: '#fff0cf', li: 3.3, snow: '#f0c898', snow2: '#c9925f', wood: '#5b8a4c', smoke2: '#a08478', dirt: '#ffc48a', print: '#6d3f28', flake: '#fff0d2', fs: 2, fall: .5, drift: 11 }
}; let air = LOOK.snow;
// Swap between the sunset snow map, the moonlit lake and the desert
function setting(k) {
  const night = k === 'night', L = air = LOOK[k]; if (night && !lake) { lake = Models.arena.ground(mat); scene.add(lake); }
  if (k === 'desert' && !dunes) { const Q = Models.desert; dk = { ...Q.parts(), rock: Q.arid(M.rock), walls: M.walls.map(g => Q.arid(g)), gates: M.gates.map(g => Q.arid(g)), rubble: Q.arid(M.rubble) }; dunes = Q.ground(mat, p => [roadIn(p), -p], riverP, HALF, WALL); scene.add(dunes); }
  land.visible = k === 'snow'; if (lake) lake.visible = night; if (dunes) dunes.visible = k === 'desert';
  scene.background.set(L.bg); scene.fog.color.set(L.fog); sky.color.set(L.sky); sky.groundColor.set(L.gr); sky.intensity = L.si; sun.color.set(L.sun); sun.intensity = L.li;
  for (const c of ['snow', 'snow2', 'wood', 'smoke2']) Cc[c].set(L[c]); craters.material.color.set(L.dirt); blasts.material.color.set(L.dirt); marks.material.color.set(L.print); treads.material.color.set(L.print); flakes.material.color.set(L.flake); flakes.material.size = L.fs;
  tesla.visible = k === 'desert'; storm.g.visible = k === 'snow'; flakes.visible = k !== 'snow'; scene.fog.near = 116; scene.fog.far = 205; Sound.wind?.(k === 'snow' ? .3 : 0);
}
/* ---------- Snowstorm, for the snow campaign: thick snowfall, gusts, and loose snow racing over the ground ---------- */
const storm = (() => {
  const g = new T.Group(); g.visible = false; scene.add(g); const N = 1500, base = new Float32Array(N * 3), kind = new Float32Array(N * 2);
  for (let i = 0; i < N; i++) { base[i * 3] = rnd(0, 100); base[i * 3 + 1] = rnd(0, 34); base[i * 3 + 2] = rnd(0, 100); const u = Math.random(); kind[i * 2] = u < .62 ? rnd(2.4, 3.8) : u < .97 ? rnd(4, 5.4) : rnd(7.2, 9); kind[i * 2 + 1] = Math.random(); }
  const fg = new T.BufferGeometry(); fg.setAttribute('position', new T.BufferAttribute(base, 3)); fg.setAttribute('kind', new T.BufferAttribute(kind, 2));
  // Flakes live in a box that wraps round the camera, so the storm never runs out. Bigger ones fall and drift faster.
  const fm = new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { go: { value: new T.Vector3() }, at: { value: new T.Vector3() }, t: { value: 0 }, px: { value: 1 } },
    vertexShader: `attribute vec2 kind; uniform vec3 go, at; uniform float t, px; varying float a;
      void main() { float s = kind.x, q = .75 + s * .05 + kind.y * .3; vec3 p = position + go * q + vec3(sin(t * 1.3 + kind.y * 40.), 0., cos(t * 1.1 + kind.y * 31.)) * .7; vec3 b = vec3(100., 34., 100.), o = vec3(at.x - 50., 0., at.z - 50.);
        p = mod(p - o, b) + o; a = (s > 7. ? .34 : s > 3.9 ? .8 : .72) * smoothstep(0., 1.5, p.y) * smoothstep(34., 30., p.y); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.); gl_PointSize = s * px; }`,
    fragmentShader: 'varying float a; void main() { float d = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(1., 1., 1., a * (1. - smoothstep(.45, 1., d))); }' });
  const f = new T.Points(fg, fm); f.frustumCulled = false; f.renderOrder = 7; g.add(f);
  // Spindrift: soft, ragged streamers of loose snow
  const M2 = 44, sg = new T.PlaneGeometry(1, 1, 10, 1).rotateX(-Math.PI / 2), al = new T.InstancedBufferAttribute(new Float32Array(M2 * 2), 2); sg.setAttribute('al', al);
  const sm = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { t: { value: 0 } },
    vertexShader: 'attribute vec2 al; uniform float t; varying vec2 u; varying vec2 v; void main() { u = uv; v = al; vec4 p = instanceMatrix * vec4(position, 1.); p.z += sin(p.x * .5 + t * 3. + al.y * 20.) * .28; p.y += sin(p.x * .8 + al.y * 9.) * .1; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float t; varying vec2 u, v; float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main() { float w = n(vec2(u.x * 5. - t * .9, u.y * 7. + v.y * 50.)) * .65 + n(vec2(u.x * 14. - t * 2., u.y * 16. + v.y * 90.)) * .35, e = smoothstep(0., .35, u.x) * smoothstep(1., .7, u.x) * smoothstep(0., .4, u.y) * smoothstep(1., .6, u.y); gl_FragColor = vec4(.97, .98, 1., e * smoothstep(.34, .72, w) * v.x); }` });
  const s = new T.InstancedMesh(sg, sm, M2); s.frustumCulled = false; s.renderOrder = 3; g.add(s); const bits = [...Array(M2)].map(() => ({ life: 0, t: 1 })), dir = Math.atan2(.38, 1), wx = Math.cos(dir), wz = -Math.sin(dir);
  let shed = 0;
  return { g, gust: 0, tick(dt) {
    // Two slow waves give long lulls with a strong gust every ten seconds or so
    const T1 = G.t, w = calm ? .25 : clamp(.32 + .5 * Math.sin(T1 * .62) * Math.sin(T1 * .23 + 1) + .3 * Math.sin(T1 * 1.7) * Math.sin(T1 * .41), .06, 1) * .7; this.gust = lerp(this.gust, w, Math.min(1, dt * 1.6)); const k = this.gust, v = 2.6 + k * 17;
    const U = fm.uniforms; U.go.value.x += wx * v * dt; U.go.value.z += wz * v * dt; U.go.value.y -= (4 + k * 2.4) * dt; U.at.value.copy(look); U.t.value = sm.uniforms.t.value = T1; U.px.value = renderer.getPixelRatio() * clamp(Hh / 760, .7, 1.6);
    let n = 0; for (const b of bits) { b.t += dt; if (b.t > b.life) { if (Math.random() > dt * (.8 + k * 5)) continue; b.t = 0; b.life = rnd(1.1, 2.4); b.x = look.x + rnd(-44, 34); b.z = look.z + rnd(-36, 36); b.y = rnd(.12, .7); b.l = rnd(7, 17); b.w = rnd(1.1, 3); b.a = rnd(.3, .55) * (.5 + k * .7); b.s = rnd(.9, 1.3); b.r = Math.random(); }
      b.x += wx * (5 + v * .8) * b.s * dt; b.z += wz * (5 + v * .8) * b.s * dt; const u = b.t / b.life; D.position.set(b.x, b.y, b.z); D.rotation.set(0, dir, 0); D.scale.set(b.l, 1, b.w); D.updateMatrix(); s.setMatrixAt(n, D.matrix); al.setXY(n++, b.a * Math.sin(u * Math.PI), b.r); }
    s.count = n; s.instanceMatrix.needsUpdate = al.needsUpdate = true;
    // Gusts strip powder from the pines and the rooftops
    shed -= dt * (k > .4 ? k * 14 : 0); while (shed < 0) { shed += 1; const t = trees[Math.floor(Math.random() * trees.length)], b = blocks[Math.floor(Math.random() * blocks.length)], o = Math.random() < .8 ? t : b; if (!o || o === b && b?.kind !== 'house' || o === t && t?.f || Math.hypot(o.x - look.x, o.z - look.z) > 34) continue; const y = o === t ? (t.y || 0) + rnd(2.4, 5.4) * t.s : rnd(4.2, 5.6); for (let i = 0; i < 2; i++) puff.add({ x: o.x + rnd(-1, 1), y, z: o.z + rnd(-1, 1), vx: wx * rnd(5, 11), vy: rnd(-.6, 1.4), vz: wz * rnd(5, 11), life: rnd(.7, 1.3), s: rnd(.14, .32), c: Cc.snow, c2: Cc.snow2, g: 1.6 }); }
    // The far side of the view greys out as a gust comes through
    scene.fog.near = 116 - k * 8; scene.fog.far = 203 - k * 16; Sound.wind?.(k);
  } };
})();
const LAKE = 42; let edge = HALF; // how far the mech may roam on the lake; how far enemies may stray sideways
let pumps = [];
function build(cp) {
  scene.remove(world); world = new T.Group(); scene.add(world); groves.forEach(g => g.dispose()); groves = [];
  foes = []; pals = []; blocks = []; trees = []; crates = []; shots = []; strikes.forEach(s => s.m && scene.remove(s.m)); strikes = []; wrecks = []; plumes = []; smoke.a.length = 0; boss = null; wipeMarks(); seed = 99; tossed.length = 0; G.endless = cp < 0; G.sand = !G.endless && G.map === 'desert'; pumps = []; edge = G.endless ? 95 : HALF; setting(G.endless ? 'night' : G.map); if (G.endless) return buildLake();
  const sand = G.sand, HG = sand ? dk.homes : houseGeo, WG = sand ? dk.walls : M.walls, RG = sand ? dk.rock : M.rock;
  const from = SECTORS[cp].at;
  // Village and scattered farmhouses
  const homes = [[-15, 154], [14, 158], [-22, 168], [20, 172], [-10, 176], [11, 184], [-19, 188], [23, 194], [-9, 200], [15, 206], [18, 40], [-19, 60], [20, 128]];
  for (const [x, p] of homes) addBlock('house', x + roadIn(p) * .5, p, HG[Math.floor(sr(3))], 2.8, 3.4, 5.4, 130);
  // The wall and its gate
  for (let x = -HALF - 2; x <= HALF + 4; x += 8) if (Math.abs(x) > 6) addBlock('wall', x, WALL, WG, 4, 1.1, 5, 420);
  addBlock('wall', 9, WALL, WG, 4, 1.1, 5, 420); addBlock('gate', 0, WALL, sand ? dk.gates : M.gates, 5.2, .8, 4.4, 520);
  if (sand) { for (const [x, p] of [[-13, 84], [17, 90], [-22, 126], [12, 134]]) { const b = addBlock('fuel', x, p, dk.pump, 1.3, 3.4, 4.6, 70), o = mesh(dk.beam); o.position.set(0, 4.35, .5); b.m.add(o); pumps.push({ o, a: sr(TAU) }); }
    for (const [x, p, y] of [[-23, 58, .6], [22, 116, 2.4], [-20, 252, 1.2]]) addBlock('rock', x, p, dk.bones, 2.6, 2.6, 3, 1e9, y); }
  const clear = (x, p, r) => Math.abs(x - roadIn(p)) > r && Math.abs(p - riverP(x)) > 11 && Math.abs(p - WALL) > 6 && !blocks.some(b => Math.abs(b.x - x) < b.hw + 3 && Math.abs(-b.z - p) < b.hd + 3);
  for (let i = 0; i < 46; i++) { const x = sr(-HALF, HALF), p = sr(14, END - 8); if (clear(x, p, 8)) { const s = sr(.8, 1.5); const b = addBlock('rock', x, p, RG, 1.4 * s, 1.4 * s, 2 * s, 1e9, sr(TAU)); b.m.scale.setScalar(s); } }
  // Pines, dense on the slopes and at the start
  for (let i = 0; i < 1500 && trees.length < (sand ? 300 : 520); i++) {
    const side = sr() < .5, x = side ? sr(-62, -HALF - 1) : sr(-HALF, HALF + 3), p = sr(-40, END + 60);
    if (!side && (!clear(x, p, 7) || sr() > (p < 74 ? .9 : p > 140 && p < 215 ? .22 : .42))) continue;
    if (!side && p < 9 && (Math.abs(x) < 9 || p < x + 30 && p > -34)) continue; // clear ground behind the title
    const y = sand ? Models.desert.climb(x, -p, HALF) : x < -HALF - 4 ? Math.min(34, (-HALF - 4 - x) * .72) - .5 : 0; if (y === null) continue; trees.push({ x, z: -p, y, s: sr(.75, 1.35), yaw: sr(TAU), f: 0, live: sand ? x > -HALF - 4 : y === 0 });
  }
  // Keep the gun bunkers' fields of fire open
  const posts = [[-13, 230], [13, 230], [-20, 318], [20, 318]], blocked = (o, r) => posts.some(([x, p]) => Math.hypot(o.x - x, -o.z - p) < r);
  trees = trees.filter(t => !blocked(t, 6.5)); blocks = blocks.filter(b => { if (b.kind !== 'rock' || !blocked(b, 6)) return true; world.remove(b.m); return false; });
  plant();
  // Route markers
  for (const s of SECTORS.slice(1)) { const m = M.props.flag(false, mat); m.position.set(roadIn(s.at) - 8, 0, -s.at); world.add(m); }
  for (const x of [-7, 7]) { const m = M.props.flag(false, mat); m.position.set(x, 0, -END); world.add(m); }
  for (const x of [-8.5, 8.5]) { const m = M.props.flag(true, mat); m.position.set(x, 0, -(WALL - 4)); world.add(m); }

  // Enemy placement: [kind, x, distance]. squad = 6 infantry.
  const squad = (x, p, n = 6) => { n = Math.round(n * (sand ? 3.6 : 1.8)); muster = null; for (let i = 0; i < n; i++) put(i % 4 === 3 ? 'rpg' : 'soldier', x + sr(-5, 5) * (sand ? 1.5 : 1), p + sr(-4, 4) * (sand ? 1.7 : 1)); };
  const put = (k, x, p) => { if (p > from + 6) return addFoe(k, x, p); }, pair = (k, x, p) => { put(k, x, p); if (sand) put(k, clamp(x + (x > 0 ? -7 : 7), -HALF + 3, HALF - 3), p + (k === 'bunker' ? -1 : 7)); };
  squad(4, 34); squad(-9, 46); pair('tank', 6, 54); squad(12, 62); pair('tank', -12, 72);
  squad(-14, 84, 7); pair('tank', 12, 92); pair('truck', -4, 104); pair('heli', 14, 112); squad(8, 116, 7); pair('tank', -8, 124); pair('tank', 9, 134); pair('heli', -16, 138);
  squad(-4, 154, 7); squad(8, 164, 7); pair('truck', -16, 160); pair('tank', 0, 170); pair('heli', 20, 180); squad(-14, 180, 7); pair('tank', -4, 190); pair('truck', 18, 188); squad(6, 198, 8); pair('tank', 8, 204);
  pair('bunker', -13, 230); pair('bunker', 13, 230); squad(0, 224, 8); pair('truck', -8, 246); pair('truck', 10, 248); pair('tank', -18, 222); pair('heli', 6, 240);
  pair('tank', -11, 262); pair('tank', 12, 266); squad(0, 270, 8); pair('heli', -14, 280);
  boss = put(sand ? 'emech' : 'crawler', 0, 302); squad(-14, 296); squad(14, 296); pair('bunker', -20, 318); pair('bunker', 20, 318);
  for (const s of SECTORS.slice(1)) if (s.at > from) crate(roadIn(s.at) + 5, -s.at);
  crate(0, -(WALL + 20)); crate(-13, -284); crate(15, -290);
  if (sand) for (const [x, p] of [[-6, 60], [8, 110], [-7, 175], [7, 206], [0, 276]]) if (p > from) crate(x, -p);
  place(roadIn(from), -from); G.sector = cp; palYaw = pl.yaw; reinforce(...escort(), true);
}
const escort = () => G.sand ? [14, 3] : [10, 2];
function plant() {
  { const sets = new Map(); trees.forEach(t => { t.kind = G.sand ? (t.live && (Math.abs(-t.z - riverP(t.x)) < 20 || -t.z > 142 && -t.z < 212) && sr() < .6 ? 3 : [0, 1, 2, 2][Math.floor(sr(4))]) : t.live && sr() < .09 ? 3 : Math.floor(sr(3)); const c = Math.floor(-t.z / 36), k = c * 4 + t.kind; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(t); });
    for (const [k, list] of sets) { const m = new T.InstancedMesh((G.sand ? dk.plants : M.pines)[k & 3], mat, list.length); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.mid = -(Math.floor(k / 4) + .5) * 36; list.forEach((t, i) => { t.m = m; t.k = i; m.setColorAt(i, col.setScalar(sr(.9, 1.08))); treeAt(t); }); groves.push(m); world.add(m); } }
}
function place(x, z) {
  Object.assign(pl, { x, z, vx: 0, vz: 0, yaw: Math.PI, aim: Math.PI, hp: TUNE.hull, heat: 0, spin: 0, jam: false, rk: TUNE.rockets, rkT: 0, salvo: 0, stagger: 0, steady: 0, leaning: 0, charge: 0, beam: 0, cool: 0, volt: 1, arc: false, shield: 0, shieldCool: 0, y: 0, vy: 0, air: false, crouch: 0, fuel: 0, thrust: false, landT: 0, boostCd: 0, safe: 2.5, hurt: 0, dead: false });
  Object.assign(gait, { wait: 0, next: 0, dip: 0, dipV: 0, sway: 0, push: 1, air: false }); feet.forEach(f => { f.x = pl.x + f.s * -1.3; f.z = pl.z; f.y = 0; f.t = 1; f.yaw = pl.yaw; }); rebuildMech(); heads.forEach(h => h.visible = true);
  look.set(pl.x, 0, pl.z);
}
function buildLake() {
  const A = Models.arena, M2 = A.parts(), wall = (x, z, side) => addBlock('wall', x, -z, M.walls, side ? 1.1 : 4, side ? 4 : 1.1, 5, 420, side ? Math.PI / 2 : 0);
  // The station: broken perimeter wall with a gap on every side, huts, stores and fuel
  for (const s of [-1, 1]) for (const x of [-11, 11]) { wall(x, s * 19, false); wall(s * 19, x, true); }
  addBlock('house', -13.5, 12.5, houseGeo[1], 2.8, 3.4, 5.4, 130); addBlock('house', 27, 14, houseGeo[0], 2.8, 3.4, 5.4, 130); addBlock('house', -29, -13, houseGeo[2], 2.8, 3.4, 5.4, 130);
  addBlock('box', -13.6, 4.5, M2.box1, 1.3, 3, 2.7, 150); addBlock('box', 14.5, -8.5, M2.box2, 1.3, 3, 2.7, 150); addBlock('box', 14.5, 9, M2.box1, 3, 1.3, 2.7, 150, Math.PI / 2); addBlock('box', 6, -29, M2.box2, 1.3, 3, 2.7, 150); addBlock('box', -30, 16, M2.box1, 3, 1.3, 2.7, 150, Math.PI / 2);
  for (const [x, z] of [[-12, 13.5], [30, 6], [-7, 31], [-31, -9], [9, -30]]) addBlock('fuel', x, -z, M2.fuel, 1.2, 2.6, 2.9, 45);
  { const t = addBlock('rock', 0, 13.8, M2.tower, 2.6, 2.6, 12, 1e9); t.kind = 'rock'; }
  for (const [x, z] of A.LAMPS) { const m = mesh(M2.lamp); m.position.set(x, 0, z); m.rotation.y = Math.atan2(-x, -z); world.add(m); }
  for (let i = 0; i < 20; i++) { const a = i / 20 * TAU + .16, q = Math.abs(((a / (TAU / 4)) % 1 + 1) % 1 - .5); if (q > .36) continue; const m = mesh(M2.trap); m.position.set(Math.cos(a) * sr(27, 29), 0, Math.sin(a) * sr(27, 29)); m.rotation.y = sr(TAU); world.add(m); }
  for (let i = 0; i < 4; i++) { const a = i * TAU / 4, m = M.props.flag(true, mat); m.position.set(Math.cos(a) * 50 - Math.sin(a) * 6.5, 0, Math.sin(a) * 50 + Math.cos(a) * 6.5); world.add(m); }
  for (let i = 0; i < 16; i++) { const a = sr(TAU), d = sr(46, 60), s = sr(.8, 1.6); const b = addBlock('rock', Math.cos(a) * d, -Math.sin(a) * d, M.rock, 1.4 * s, 1.4 * s, 2 * s, 1e9, sr(TAU)); b.m.scale.setScalar(s); }
  // Forest all round the shore, thinned where the four tracks come through
  for (let i = 0; i < 1400 && trees.length < 330; i++) { const a = sr(TAU), d = 54 + sr() ** 1.3 * 58, x = Math.cos(a) * d, z = Math.sin(a) * d; if (Math.min(Math.abs(x), Math.abs(z)) < 9 || blocks.some(b => Math.hypot(b.x - x, b.z - z) < 3.5)) continue; const y = d > 86 ? A.height(x, z) - .4 : 0; if (y < -3) continue; trees.push({ x, z, y, s: sr(.8, 1.45), yaw: sr(TAU), f: 0, live: y === 0 }); }
  for (const [x, z] of [[-8.5, -8.5], [8.5, 8.5]]) { const m = M.props.flag(false, mat); m.position.set(x, 0, z); world.add(m); }
  plant(); place(0, 0); pl.yaw = pl.aim = -Math.PI * .75; feet.forEach(f => { f.x = Math.cos(pl.yaw) * f.s * 1.3; f.z = -Math.sin(pl.yaw) * f.s * 1.3; f.yaw = pl.yaw; }); G.sector = 0; palYaw = pl.yaw; reinforce(8, 2, true); Object.assign(wave, { n: 0, lull: 4.5, queue: [], fronts: [], total: 0, t: 0 });
}

/* ---------- Endless mode: waves from every side ---------- */
const wave = { n: 0, lull: 0, queue: [], fronts: [], total: 0, t: 0 };
function startWave() {
  const n = ++wave.n, big = n % 5 === 0, half = big ? .5 : 1, D = Math.min(8, 2 + n), a0 = rnd(TAU), late = n > 3 ? Math.ceil(D / 2) : 0; wave.t = 0; wave.fronts = [];
  const fronts = [...Array(D)].map((_, i) => ({ a: a0 + (i * (D % 2 ? 2 : 3 + (D === 6 ? 2 : D === 3 ? 1 : 0)) % D) / D * TAU + rnd(-.25, .25), at: i * Math.max(1.5, 4 - n * .15) + (late && i >= late ? 13 : 0), kinds: [], men: [] }));
  const give = (kind, c) => { for (let i = 0; i < c; i++) fronts[Math.floor(i * D / c + (kind === 'heli' ? 1 : 0)) % D].kinds.push(kind); };
  give('soldier', Math.round(Math.min(60, 9 + n * 6) * .75 * half)); give('rpg', Math.round(Math.min(60, 4 + n * 6) * .24 * half)); if (n > 1) give('tank', Math.ceil(Math.min(12, 1 + (n - 2) * .9) * half)); if (n > 2) { give('heli', Math.ceil(Math.min(7, (n - 1) / 1.8) * half)); give('truck', Math.ceil(Math.min(5, n / 3) * half)); } if (big) fronts[0].kinds.push('crawler');
  wave.queue = fronts.filter(f => f.kinds.length); wave.total = wave.queue.reduce((s, f) => s + f.kinds.length, 0); if (n > 1 && n - 1 > (save.get().wave || 0)) save.set({ wave: n - 1 });
  say(`Wave ${n}`, big ? 'A siege crawler is coming with them.' : n === 1 ? 'They are coming from all sides. Hold the station.' : n === 2 ? 'Tanks are joining the attack.' : n === 3 ? 'Helicopters and missile trucks inbound.' : `Attack from ${wave.queue.length} directions.`); Sound.warn();
}
function sendFront(q) {
  const sx = Math.sin(q.a), cz = Math.cos(q.a); muster = null; let car = 0;
  for (const kind of q.kinds) {
    const foot = kind === 'soldier' || kind === 'rpg', side = foot ? rnd(-6, 6) : (car++ - .5) * 7, d = 46 + (foot ? rnd(-3, 4) : kind === 'crawler' ? 8 : rnd(2, 6)); let x = pl.x + sx * d + cz * side, z = pl.z + cz * d - sx * side; const l = Math.hypot(x, z); if (l > 86) { x *= 86 / l; z *= 86 / l; }
    const f = addFoe(kind, x, -z); f.awake = true; f.yaw = f.tyaw = Math.atan2(pl.x - x, pl.z - z); f.g.rotation.y = f.yaw; f.cd = rnd(1.5, 4); q.men.push(f); if (kind === 'crawler') { boss = f; const hp = 900 + (wave.n / 5 - 1) * 350; f.k = { ...f.k, hp }; f.hp = hp; }
  }
  wave.fronts.push(q);
}
function drop(x, z) { crate(x, z); crates[crates.length - 1].h = 26; }
function tickWaves(dt) {
  if (pl.dead) return;
  // Clear away the oldest wrecks and supplies so a long run stays smooth
  while (wrecks.length > 14) { const w = wrecks.shift(); w.g?.removeFromParent(); } while (crates.length > 6) world.remove(crates.shift().m);
  if (wave.lull > 0) { wave.lull -= dt; if (wave.lull <= 0) startWave(); return; }
  wave.t += dt; wave.queue = wave.queue.filter(q => { if (wave.t < q.at || foes.length > 64) return true; sendFront(q); return false; });
  if (wave.queue.length || foes.length > (wave.t > 100 + wave.n * 6 ? 5 : 0)) return;
  const n = wave.n; wave.lull = 9; reinforce(Math.min(12, 8 + (n >> 1)), n > 6 ? 3 : 2); say(`Wave ${n} cleared`, 'Repair crates and reinforcements are on the way.'); Sound.good(); for (let i = 0; i < (n % 5 ? 1 : 2) + (n > 3 ? 1 : 0); i++) { const a = rnd(TAU), d = rnd(3.5, 7.5); drop(Math.cos(a) * d, Math.sin(a) * d); } save.set({ wave: Math.max(n, save.get().wave || 0) });
}
function treeAt(t, i) { D.position.set(t.x, t.y, t.z); D.scale.setScalar(t.s); D.rotation.set(0, t.yaw, 0); if (t.jolt > 0 && !t.f) { const l = Math.hypot(t.jx, t.jz) || 1; D.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V.set(t.jx / l, 0, t.jz / l), t.jolt * Math.cos(t.jolt * 55) * .5)); } if (t.f) { D.quaternion.premultiply(new T.Quaternion().setFromAxisAngle(V.set(t.ax, 0, t.az), t.f * 1.5)); D.scale.y *= 1; } D.updateMatrix(); t.m.setMatrixAt(t.k, D.matrix); t.m.instanceMatrix.needsUpdate = true; }
// Fire strips a tree's snow and blackens it
function singe(t, v) { if (t.burnt && t.burnt <= v) return; t.burnt = v; t.m.setColorAt(t.k, col.setRGB(v, v * .9, v * .88)); t.m.instanceColor.needsUpdate = true; for (let i = 0; i < 5; i++) glow.add({ x: t.x + rnd(-1, 1), y: rnd(1, 4) * t.s, z: t.z + rnd(-1, 1), vx: 0, vy: 2, vz: 0, life: rnd(.4, .9), s: rnd(.15, .35), c: Cc.fire, c2: Cc.ember }); }
function fell(t, fx, fz) { if (t.f || !t.live) return; const dx = t.x - fx, dz = t.z - fz, l = Math.hypot(dx, dz) || 1; t.f = .02; t.v = .6; t.ax = dz / l; t.az = -dx / l; snowPuff(t.x, t.z, 4, .5); }
function crate(x, z) { const m = mesh(M.crate); m.position.set(x, 0, z); world.add(m); crates.push({ x, z, m }); }

/* ---------- The mech ---------- */
const MP = MechParts, plate = new T.MeshPhongMaterial({ vertexColors: true, shininess: 46, specular: '#4a4a58' }), hotMetal = new T.MeshPhongMaterial({ vertexColors: true, shininess: 60, specular: '#666a78', emissive: '#ff4a12', emissiveIntensity: 0 });
const part = (g, parent, x = 0, y = 0, z = 0, m = plate) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; parent.add(o); return o; };
const lit = (g, parent, x, y, z, color) => { const o = new T.Mesh(g, new T.MeshBasicMaterial({ color, fog: false })); o.position.set(x, y, z); parent.add(o); return o; };
const mech = new T.Group(); scene.add(mech); const torso = part(MP.torso, mech), guns = [-1, 1].map(s => part(MP.barrels, torso, s * 2.5, 0, 1.35, hotMetal));
const lens = lit(ico, torso, 0, .5, MP.laserTip, '#ff3d6e'); lens.scale.setScalar(.3);
const radar = part(MP.radar, torso, -1, 2.45, -1.1);
// Loose missiles, one per tube, in firing order
const racks = [...Array(TUNE.rockets).keys()].map(i => part(MP.missile, torso, (i % 2 ? 1 : -1) * 2.3 + (i % 4 < 2 ? .3 : -.3), 2.76 + (i < 4 ? .23 : -.23), .86));
// Laser capacitor rings light one after another; cooling flaps open while it recovers
const coils = MP.laserCoils.map(z => lit(new T.TorusGeometry(.42, .055, 6, 16), torso, 0, .5, z, '#3a2030')), coilOff = new T.Color('#4b2738');
const flaps = [-1, 1].map(s => part(MP.flap, torso, s * .72, 2.24, .02));
const glass = new T.MeshPhongMaterial({ color: '#3f9fc0', shininess: 120, specular: '#ffffff', emissive: '#1f7f9c', emissiveIntensity: .7, side: T.DoubleSide, flatShading: true });
for (const [a, b, c, d] of [[-.55, -.19, -.76, -.27], [-.17, .17, -.24, .24], [.19, .55, .27, .76]]) { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute([a, 2.1, 1.35, c, 1.44, 1.7, b, 2.1, 1.35, b, 2.1, 1.35, c, 1.44, 1.7, d, 1.44, 1.7], 3)); g.computeVertexNormals(); const o = part(g, torso, 0, 0, 0, glass); o.castShadow = false; }
const bulb = new T.SphereGeometry(1, 8, 6), heads = [-1, 1].map(s => { const o = lit(bulb, torso, s * .88, 1.3, 1.6, '#fff1c4'); o.scale.set(.11, .11, .05); return o; });
const beacons = [[-2.9, 3.42, -.9, '#ff3b2a'], [2.9, 3.42, -.9, '#ff3b2a'], [1.02, 4.12, -1.35, '#ff3b2a']].map(([x, y, z, c]) => { const o = lit(bulb, torso, x, y, z, c); o.scale.setScalar(.09); return o; });
const stacks = [-1, 1].map(s => { const o = lit(new T.CircleGeometry(.19, 10).rotateX(-Math.PI / 2), torso, s * .55, 2.77, -1.6, '#ff7a2a'); return o; });
const jets = [-1, 1].map(s => { const o = lit(new T.ConeGeometry(.34, 2.2, 10, 1, true).rotateX(Math.PI).translate(0, -1.1, 0), torso, s * .55, .22, -2.2, '#ffd98a'); o.rotation.x = .75; o.visible = false; return o; });
// Stencilled markings
const decal = (draw, w, h, x, y, z, rx, ry, rz = 0) => { const c = document.createElement('canvas'); c.width = 256; c.height = 256 * h / w; const k = c.getContext('2d'); draw(k, c.width, c.height); const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 })); o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); torso.add(o); };
const stencil = (txt, color, size) => (k, w, h) => { k.fillStyle = color; k.font = `${size}px "Saira Stencil One",Impact,"Arial Black",sans-serif`; k.textAlign = 'center'; k.textBaseline = 'middle'; k.fillText(txt, w / 2, h / 2 + size * .05, w * .94); for (let i = 0; i < 26; i++) k.clearRect(rnd(w), rnd(h), rnd(2, 9), rnd(1, 4)); };
function markings() {
  for (const s of [-1, 1]) { decal(stencil('07', '#1c2132', 190), 1, .8, s * 2.3, 3.395, .22, -Math.PI / 2, 0, Math.PI); decal(stencil('07', '#f1f3f8', 200), .8, .62, s * 3.075, 1.56, -.1, 0, s * Math.PI / 2); decal(stencil('CAUTION', '#c2392c', 58), .8, .2, s * 2.3, 2.42, -1.1, 0, Math.PI); decal(stencil('NO STEP', '#1c2132', 54), .52, .16, s * .7, 2.215, .28, -Math.PI / 2, 0, Math.PI); }
  decal((k, w, h) => { k.strokeStyle = k.fillStyle = '#1c2132'; k.lineWidth = 16; k.beginPath(); k.moveTo(w / 2, 24); k.lineTo(w - 24, h - 30); k.lineTo(24, h - 30); k.closePath(); k.stroke(); k.fillRect(w / 2 - 9, 100, 18, 70); k.fillRect(w / 2 - 9, 184, 18, 18); }, .34, .34, .98, 1.72, 1.17, -.32, 0);
}
(document.fonts?.load ? Promise.race([document.fonts.load('40px "Saira Stencil One"'), new Promise(r => setTimeout(r, 2500))]) : Promise.resolve()).catch(() => {}).then(markings);
// Tesla coil, fitted for the desert: ceramic base, copper winding and a toroid that glows with the charge
const tesla = new T.Group(); torso.add(tesla); tesla.position.set(0, 2.3, -.62); tesla.visible = false;
part(M.merge([M.C(.62, .74, .3, 14, 0, .1, 0, '#3a4256'), M.C(.5, .56, .22, 14, 0, .34, 0, '#c9ced8'), M.C(.33, .37, .66, 14, 0, .76, 0, '#8d4a26'), ...[...Array(5)].map((_, i) => M.C(.39 - i * .006, .39 - i * .006, .06, 14, 0, .52 + i * .12, 0, '#d98a48')), M.C(.46, .36, .12, 14, 0, 1.12, 0, '#c9ced8'), ...[0, 1, 2, 3].map(i => M.C(.05, .05, .6, 6, Math.cos(i * 1.571 + .785) * .56, .5, Math.sin(i * 1.571 + .785) * .56, '#c9ced8'))]), tesla);
const torus = part(new T.TorusGeometry(.62, .21, 10, 22).rotateX(Math.PI / 2), tesla, 0, 1.3, 0, new T.MeshPhongMaterial({ color: '#0a1c52', shininess: 90, specular: '#3f6cff', emissive: '#0a78ff', emissiveIntensity: 0, fog: false }));
// Neon halo: two soft shells around the ring
const halo = [[.29, .4], [.42, .22], [.6, .1]].map(([w, a]) => { const o = new T.Mesh(new T.TorusGeometry(.62, w, 10, 26).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: '#1f7dff', transparent: true, opacity: a, depthWrite: false, fog: false })); o.userData.a = a; torus.add(o); return o; });
const tube = new T.Mesh(new T.TorusGeometry(.62, .085, 8, 26).rotateX(Math.PI / 2), new T.MeshBasicMaterial({ color: '#b8f3ff', transparent: true, depthWrite: false, fog: false })); tube.position.y = .16; tube.renderOrder = 3; torus.add(tube);
const legs = new T.Group(); scene.add(legs); const hips = part(MP.hips, legs);
const feet = [-1, 1].map(s => ({ s, x: 0, y: 0, z: 0, t: 1, yaw: 0, thigh: part(MP.thigh, legs), shin: part(MP.shin, legs), foot: part(MP.foot, legs) }));
const chargeCol = new T.Color('#ff3d6e'), coolCol = new T.Color('#ff8a3c');
function mechDetail(dt) {
  radar.rotation.y += dt * 1.6; hotMetal.emissiveIntensity = lerp(hotMetal.emissiveIntensity, clamp((pl.heat - .3) * 1.15, 0, .85), Math.min(1, dt * 6));
  const left = pl.salvo ? pl.salvo : pl.rk >= TUNE.rockets ? TUNE.rockets : Math.floor(pl.rk); racks.forEach((m, i) => { const on = pl.salvo ? i >= TUNE.rockets - pl.salvo : i < left; m.visible = on || m.position.z < .84 && m.visible; m.position.z = lerp(m.position.z, on ? .86 : .3, on ? Math.min(1, dt * 5) : 1); });
  const lvl = pl.beam > 0 ? 6 : pl.charge * 6; coils.forEach((c, i) => c.material.color.copy(coilOff).lerp(pl.cool > 0 && pl.beam <= 0 ? coolCol : chargeCol, pl.beam > 0 ? .8 + Math.sin(G.t * 60 + i) * .2 : pl.cool > 0 ? pl.cool / TUNE.laserCool * .75 : clamp(lvl - i, .12, 1)));
  const open = pl.cool > 0 || pl.jam ? 1 : 0; flaps.forEach(f => f.rotation.x = lerp(f.rotation.x, open * .95, Math.min(1, dt * 4)));
  const blink = G.t % 1.6 < .14; beacons.forEach(b => b.material.color.set(blink ? '#ff5a44' : '#5a1a1a')); stacks.forEach((o, i) => o.material.color.setRGB(1, .28 + Math.sin(G.t * 13 + i) * .1, .06)); spot.visible = pl.air; if (pl.air) { spot.position.set(pl.x, .1, pl.z); const q = 2.9 - pl.y * .1; spot.scale.set(q, 1, q); } jets.forEach(j => { j.visible = pl.thrust; j.scale.set(1.35, rnd(1.2, 1.9), 1.35); });
  if (G.mode === 'pause') return; const sp = Math.hypot(pl.vx, pl.vz);
  const from = (x, y, z) => torso.localToWorld(new T.Vector3(x, y, z));
  if (Math.random() < dt * (3 + sp * 1.6)) { const p = from(Math.random() < .5 ? .55 : -.55, 2.9, -1.6); puff.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-.3, .8), vy: rnd(2, 3.4), vz: rnd(-.4, .4), life: rnd(.7, 1.2), s: rnd(.18, .34), c: Cc.smoke2, c2: Cc.snow2, grow: 1 }); }
  if (open && pl.cool > TUNE.laserCool - 14 && Math.random() < dt * 14) { const p = from(rnd(-.8, .8), 2.35, -.3); puff.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-.5, .5), vy: rnd(3, 5), vz: rnd(-.5, .5), life: .8, s: .32, c: Cc.snow, c2: Cc.snow2, grow: 1 }); }
  // Battle damage shows as smoke, then fire and sparks
  const hurt = 1 - pl.hp / TUNE.hull; if (hurt > .45 && Math.random() < dt * (hurt - .3) * 22) { const p = from(rnd(-1.2, 1.2), 2.1, rnd(-1.5, .3)); puff.add({ x: p.x, y: p.y, z: p.z, vx: rnd(1), vy: rnd(2, 4), vz: 0, life: 1.3, s: rnd(.4, .7), c: Cc.smoke, c2: Cc.smoke2, grow: 1 }); if (hurt > .7) for (let i = 0; i < 4; i++) glow.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-6, 6), vy: rnd(2, 8), vz: rnd(-6, 6), life: rnd(.2, .5), s: .13, c: Cc.hot, c2: Cc.ember, g: 22 }); }
}
const beamA = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 10, 1, true).rotateX(Math.PI / 2).translate(0, 0, .5), new T.MeshBasicMaterial({ color: '#fff3f0', fog: false })), beamB = new T.Mesh(beamA.geometry, new T.MeshBasicMaterial({ color: '#ff3d6e', transparent: true, opacity: .5, fog: false, depthWrite: false, side: T.DoubleSide }));
const chargeOrb = new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ff3d6e', transparent: true, opacity: .4, fog: false, depthWrite: false })); scene.add(beamA, beamB, chargeOrb);
const A1 = 2.3, A2 = 2.5, hipV = new T.Vector3(), ankV = new T.Vector3(), knee = new T.Vector3(), bend = new T.Vector3(), u = new T.Vector3();

// Wrecks underfoot: the first step crushes the hull flat, the next one (or a moment later) breaks it into pieces that vanish
const shardsOf = new WeakMap();
function shards(geo) {
  if (shardsOf.has(geo)) return shardsOf.get(geo); const g = geo.index ? geo.toNonIndexed() : geo, P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color?.array, bins = new Map(); g.computeBoundingBox(); const { min, max } = g.boundingBox, nx = 2, nz = 4, sx = (max.x - min.x) / nx || 1, sz = (max.z - min.z) / nz || 1;
  for (let i = 0; i < P.length; i += 9) { const x = (P[i] + P[i + 3] + P[i + 6]) / 3, z = (P[i + 2] + P[i + 5] + P[i + 8]) / 3, k = clamp(Math.floor((x - min.x) / sx), 0, nx - 1) + clamp(Math.floor((z - min.z) / sz + Math.sin(x * 3) * .25), 0, nz - 1) * nx; if (!bins.has(k)) bins.set(k, []); bins.get(k).push(i); }
  const list = [...bins].map(([k, tris]) => { const c = new T.Vector3(min.x + (k % nx + .5) * sx, (min.y + max.y) / 2, min.z + (Math.floor(k / nx) + .5) * sz), p = new Float32Array(tris.length * 9), n = new Float32Array(tris.length * 9), q = new Float32Array(tris.length * 9); tris.forEach((t, j) => { for (let i = 0; i < 9; i++) { p[j * 9 + i] = P[t + i] - [c.x, c.y, c.z][i % 3]; n[j * 9 + i] = N[t + i]; q[j * 9 + i] = C ? C[t + i] : .3; } }); const o = new T.BufferGeometry(); o.setAttribute('position', new T.BufferAttribute(p, 3)); o.setAttribute('normal', new T.BufferAttribute(n, 3)); o.setAttribute('color', new T.BufferAttribute(q, 3)); return { g: o, c }; });
  shardsOf.set(geo, list); return list;
}
function grind(w, n) { for (let i = 0; i < n; i++) { const a = rnd(TAU), v = rnd(5, 15); glow.add({ x: w.x + Math.cos(a) * 1.6, y: rnd(.3, 1.4), z: w.z + Math.sin(a) * 1.6, vx: Math.cos(a) * v, vy: rnd(1, 8), vz: Math.sin(a) * v, life: rnd(.2, .5), s: rnd(.1, .24), c: Cc.hot, c2: Cc.fire, g: 26 }); } chips(w.x, .8, w.z, n >> 1, Cc.metal, 12); snowPuff(w.x, w.z, 10, .8, 7); }
function crush(w, hard) {
  w.steps = (w.steps || 0) + (hard ? 9 : 1); if (w.steps >= (w.big ? 3 : 2)) return shatter(w); shake = Math.max(shake, .3); Sound.crumble(2, 0); grind(w, 16); if (!w.big) w.squash = 1.1; w.flat = w.big ? .72 : .45;
}
function shatter(w) {
  wrecks.splice(wrecks.indexOf(w), 1); grind(w, 26); burst(w.x, .8, w.z, w.big ? 2.4 : 1); if (w.big) plume(w.x, 1, w.z, 2.4); else for (let i = 0; i < 4; i++) plumePuff(w.x, .6, w.z, 1, 4, false); Sound.crumble(3, 0); shake = Math.max(shake, w.big ? .7 : .42);
  w.g.updateMatrixWorld(true); w.g.traverse(o => { if (!o.isMesh || !o.visible) return; for (const s of shards(o.geometry)) { const m = new T.Mesh(s.g, matDark); m.castShadow = true; V.copy(s.c).applyMatrix4(o.matrixWorld); o.matrixWorld.decompose(m.position, m.quaternion, m.scale); m.position.copy(V); m.position.y = Math.max(.35, V.y); const a = Math.atan2(V.x - w.x, V.z - w.z) + rnd(-.5, .5), v = rnd(2.5, 6.5); toss(m, rnd(4, 7.6), rnd(1.3, 1.9)); Object.assign(tossed[tossed.length - 1], { vx: Math.sin(a) * v, vz: Math.cos(a) * v }); } }); w.g.removeFromParent();
}
function tickWrecks(dt) { for (const w of wrecks.slice()) { if (!w.g || !w.flat) continue; if (w.g.position.x || w.g.position.z) { w.g.scale.y = lerp(w.g.scale.y, w.flat, 1 - Math.exp(-dt * 22)); w.g.scale.x = w.g.scale.z = lerp(w.g.scale.x, 1.08, 1 - Math.exp(-dt * 22)); } if (w.squash > 0 && (w.squash -= dt) <= 0) shatter(w); } }
const underfoot = (x, z, reach, hard) => { for (const w of wrecks.slice()) if (w.g && Math.hypot(w.x - x, w.z - z) < reach + (w.big ? 3 : 0)) crush(w, hard); };

const gait = { wait: 0, next: 0, dip: 0, dipV: 0, sway: 0, push: 1, cam: 0, air: false };
function stomp(f, power) {
  f.y = 0; mark(f.x, f.z, 1, 1.45, f.yaw); snowPuff(f.x, f.z, 9, .75, 6); gait.dipV -= 3.4 * power;
  if (G.mode !== 'play') return;
  if (!pl.dead) underfoot(f.x, f.z, 2.9, power > 1.4); Sound.step(power); shake = Math.max(shake, .13 * power); gait.cam = Math.max(gait.cam, .42 * power);
  for (const o of foes.slice()) if (o.kind === 'soldier' && Math.hypot(o.x - f.x, o.z - f.z) < 2.1) hurtFoe(o, 99, 0, 0, 'crush');
}
// Two-bone legs from the hips at (hx, hy, hz) down to wherever the feet are
function solveLegs(hx, hy, hz, fx, fz) {
  for (const f of feet) {
    hipV.set(hx + fz * f.s * 1.35, hy, hz - fx * f.s * 1.35); ankV.set(f.x, f.y + .5, f.z); u.subVectors(ankV, hipV); let d = u.length(); u.divideScalar(d); if (d > A1 + A2 - .05) { d = A1 + A2 - .05; ankV.copy(hipV).addScaledVector(u, d); }
    const c = clamp((A1 * A1 + d * d - A2 * A2) / (2 * A1 * d), -1, 1); bend.set(-fx, .15, -fz).addScaledVector(u, -(-fx * u.x + .15 * u.y - fz * u.z)).normalize();
    knee.copy(hipV).addScaledVector(u, A1 * c).addScaledVector(bend, A1 * Math.sqrt(1 - c * c));
    f.thigh.up.set(fx, 0, fz); f.shin.up.set(fx, 0, fz); f.thigh.position.copy(hipV); f.thigh.lookAt(knee); f.shin.position.copy(knee); f.shin.lookAt(ankV); f.foot.position.set(ankV.x, ankV.y - .5, ankV.z); f.foot.rotation.set(f.t < 1 ? Math.sin(f.t * Math.PI) * .35 : f.pitch || 0, f.yaw, 0, 'YXZ');
  }
}
function walkLegs(dt) {
  const sp = Math.hypot(pl.vx, pl.vz), fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw), dash = pl.air, SW = pl.stagger > 0 ? .5 : TUNE.swing, cycle = SW + TUNE.plant, lead = (cycle * 2 - SW) / 2; gait.wait -= dt;
  if (gait.air && !dash) { gait.air = false; feet.forEach(f => { f.x = pl.x + fz * f.s * 1.35 + pl.vx * .05; f.z = pl.z - fx * f.s * 1.35 + pl.vz * .05; f.t = 1; stomp(f, 1.6); }); gait.dipV = -11; gait.wait = .5; }
  let swing = 0;
  feet.forEach((f, i) => {
    const hx = pl.x + fz * f.s * 1.35, hz = pl.z - fx * f.s * 1.35, o = feet[1 - i];
    if (dash) {
      // Legs trail under thrust, then swing forward and reach for the ground
      const up = pl.thrust || pl.vy > 2, back = (up ? -1.5 : .55) + f.s * .28, k = 1 - Math.exp(-dt * 8), v = Math.hypot(pl.bx, pl.bz) || 1; if (!gait.air) f.rel = 0; f.rel = lerp(f.rel, up ? .1 + f.s * .22 : -.45, k);
      f.x = lerp(f.x + pl.vx * dt, hx + pl.bx / v * back, k); f.z = lerp(f.z + pl.vz * dt, hz + pl.bz / v * back, k); f.y = Math.max(0, pl.y + f.rel); f.pitch = lerp(f.pitch || 0, up ? .55 : -.2, k); f.t = 1; f.yaw = turn(f.yaw, pl.yaw, dt * 4); if (i) gait.air = true; return;
    }
    f.pitch = 0;
    if (f.t >= 1) {
      f.y = 0; const off = Math.hypot(f.x - hx, f.z - hz), walking = sp > .55;
      if (o.t >= 1 && gait.wait <= 0 && (walking ? gait.next === i || off > 3 : off > .7)) { f.t = 0; f.ox = f.x; f.oz = f.z; f.oy = f.yaw; if (G.mode === 'play') Sound.servo(); }
    } else {
      f.t = Math.min(1, f.t + dt / SW); const left = (1 - f.t) * SW, ix = hx + pl.vx * (left + lead), iz = hz + pl.vz * (left + lead);
      // Lift slowly, carry the leg over, then drop it hard
      const u = f.t, e = u < .85 ? (u / .85) ** 1.6 : 1; f.x = lerp(f.ox, ix, e); f.z = lerp(f.oz, iz, e); f.y = u < .72 ? Math.sin(u / .72 * Math.PI / 2) * 1.55 : 1.55 * (1 - ((u - .72) / .28) ** 2); f.yaw = turn(f.oy, pl.yaw, 9 * e); swing = f.s * Math.sin(u * Math.PI);
      if (u >= 1) { stomp(f, clamp(sp / TUNE.walk, .45, 1)); gait.wait = TUNE.plant; gait.next = 1 - i; }
    }
  });
  // The hull sinks onto each footfall, leans over the standing leg and surges forward mid-stride
  gait.dipV += (-gait.dip * 95 - gait.dipV * 11) * dt; gait.dip += gait.dipV * dt; gait.sway = lerp(gait.sway, -swing, 1 - Math.exp(-dt * 8)); gait.push = lerp(gait.push, swing ? 1.16 : .72, 1 - Math.exp(-dt * 9));
  pl.bob = gait.dip + Math.abs(gait.sway) * .2 - Math.min(sp, 6) * .035; gait.squat = lerp(gait.squat || 0, pl.crouch > 0 ? 1.05 : 0, 1 - Math.exp(-dt * (pl.crouch > 0 ? 13 : 9))); const hy = 3.55 + pl.bob + pl.y - gait.squat;
  hips.position.set(pl.x, hy, pl.z); hips.rotation.set(0, pl.yaw, gait.sway * .07, 'YXZ');
  solveLegs(pl.x, hy, pl.z, fx, fz);
  torso.position.set(pl.x, hy + .45, pl.z); gait.pitch = lerp(gait.pitch || 0, pl.air ? (pl.thrust ? .2 : -.08) : 0, 1 - Math.exp(-dt * 6)); torso.rotation.set((pl.air ? 0 : clamp(sp * .006, 0, .1)) + gait.pitch * Math.cos(pl.aim - pl.yaw) - pl.recoil - gait.dip * .16, pl.aim, 0, 'YXZ'); torso.rotation.z = gait.sway * .055 * Math.cos(pl.aim - pl.yaw); if (pl.leaning) { pl.leanT += dt; const a = Math.exp(-pl.leanT * 3.4) * Math.cos(pl.leanT * 9) * .3; if (pl.leanT > 1.4) pl.leaning = 0; const c = Math.cos(pl.aim), q = Math.sin(pl.aim); torso.rotation.x += (pl.lean[0] * q + pl.lean[1] * c) * a; torso.rotation.z -= (pl.lean[0] * c - pl.lean[1] * q) * a; torso.position.x += pl.lean[0] * a * 1.6; torso.position.z += pl.lean[1] * a * 1.6; } torso.position.x += fz * gait.sway * .28; torso.position.z -= fx * gait.sway * .28; pl.recoil *= Math.exp(-dt * 9);
  guns.forEach((b, i) => { pl.kick[i] *= Math.exp(-dt * 22); b.position.z = 1.35 - pl.kick[i] * .5; }); guns[0].rotation.z += pl.spin * dt * 26; guns[1].rotation.z -= pl.spin * dt * 26; torso.updateMatrixWorld();
}

/* ---------- Input ---------- */
const keys = {}, ptr = { x: 0, y: 0, l: false, r: false }, touch = { on: false, mx: 0, my: 0, ax: 0, ay: 0, laser: false, rk: false };
const aim = { x: 0, y: 1, z: -20, foe: null };
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey) return; if (G.mode === 'play' && ['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab'].includes(e.code)) e.preventDefault(); keys[e.code] = true; if (e.repeat) return; if (G.intro && ['Space', 'Enter', 'Escape'].includes(e.code)) { e.preventDefault(); endIntro(true); keys[e.code] = false; return; } if (G.intro && e.code === 'KeyP') return; if (pl.dead && G.mode === 'play' && DIE.t > 1 && (e.code === 'Space' || e.code === 'Enter')) { G.endT = 0; return; }
  if (e.code === 'KeyP' || e.code === 'Escape') { if (G.mode === 'play') pause(); else if (G.mode === 'pause') resume(); }
  if (e.code === 'KeyF' && !e.repeat && !e.ctrlKey && !e.metaKey) fullUi(); if (e.code === 'KeyM') muteUi(); if (e.code === 'KeyN') musicUi();
});
addEventListener('keyup', e => keys[e.code] = false);
addEventListener('pointermove', e => { if (e.pointerType !== 'touch') { ptr.x = e.clientX; ptr.y = e.clientY; } });
const btn = e => { if (e.pointerType === 'touch') return; ptr.x = e.clientX; ptr.y = e.clientY; ptr.l = !!(e.buttons & 1); ptr.r = !!(e.buttons & 2); };
$('view').addEventListener('mousedown', btn); addEventListener('mouseup', btn);
addEventListener('contextmenu', e => e.preventDefault());
const letGo = () => { for (const k in keys) keys[k] = false; ptr.l = ptr.r = false; touch.mx = touch.my = touch.ax = touch.ay = 0; touch.laser = touch.rk = touch.zap = touch.shield = false; };
addEventListener('blur', () => { letGo(); if (G.mode === 'play' && !G.intro) pause(); });
document.addEventListener('visibilitychange', () => { if (G.intro) Sound.hold(document.hidden); else if (document.hidden && G.mode === 'play') pause(); });
const stick = (el, a, b) => {
  const k = el.firstElementChild; let id = null;
  const mv = e => { if (e.pointerId !== id) return; const r = el.getBoundingClientRect(); let x = (e.clientX - r.left) / r.width * 2 - 1, y = (e.clientY - r.top) / r.height * 2 - 1; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } touch[a] = x; touch[b] = y; k.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  const up = e => { if (e.pointerId !== id) return; id = null; touch[a] = touch[b] = 0; k.style.transform = ''; };
  el.addEventListener('pointerdown', e => { id = e.pointerId; try { el.setPointerCapture(id); } catch {} mv(e); }); el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
};
stick($('pm'), 'mx', 'my'); stick($('pa'), 'ax', 'ay');
const hold = (el, f) => { el.addEventListener('pointerdown', () => f(true)); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(n, () => f(false)); };
hold($('bl'), v => touch.laser = v); hold($('br'), v => touch.rk = v); hold($('bd'), v => keys.ShiftLeft = v); hold($('bt'), v => touch.zap = v); hold($('bs'), v => touch.shield = v);
const useTouch = v => { if (touch.on === v) return; touch.on = v; document.body.classList.toggle('touch', v); $('pads').hidden = !v || G.mode !== 'play'; };
addEventListener('pointerdown', e => useTouch(e.pointerType === 'touch'), true);

const S2 = Math.SQRT1_2, toScreen = (x, y, z) => { V.set(x, y, z).project(cam); return [(V.x + 1) / 2 * W, (1 - V.y) / 2 * Hh]; };
const ray = new T.Raycaster(), ground = new T.Plane(new T.Vector3(0, 1, 0), -.8);
function findAim() {
  aim.foe = null;
  if (touch.on) {
    const l = Math.hypot(touch.ax, touch.ay); let dx = Math.sin(pl.aim), dz = Math.cos(pl.aim);
    if (l > .2) { const sx = touch.ax / l, sy = touch.ay / l; dx = (sx + sy) * S2; dz = (-sx + sy) * S2; }
    let best = 7; for (const f of foes) { const ax = f.x - pl.x, az = f.z - pl.z, t = ax * dx + az * dz, o = Math.abs(ax * dz - az * dx); if (t > 0 && t < 42 && o + t * .08 < best) { best = o + t * .08; aim.foe = f; } }
    aim.x = pl.x + dx * 22; aim.z = pl.z + dz * 22; aim.y = 1;
  } else {
    let best = 1e9; const px = Hh / (zoom * 2);
    for (const f of foes) { if (Math.abs(f.z - pl.z) > 60) continue; const [x, y] = toScreen(f.x, f.y + f.k.top * .5, f.z), d = Math.hypot(x - ptr.x, y - ptr.y) - f.r * px; if (d < 16 && d < best) { best = d; aim.foe = f; } }
    ray.setFromCamera(V2.set(ptr.x / W * 2 - 1, 1 - ptr.y / Hh * 2, 0), cam); if (ray.ray.intersectPlane(ground, V)) { aim.x = V.x; aim.y = .8; aim.z = V.z; }
  }
  if (aim.foe) { aim.x = aim.foe.x; aim.z = aim.foe.z; aim.y = aim.foe.y + aim.foe.k.top * .45; }
  const dx = aim.x - pl.x, dz = aim.z - pl.z, d = Math.hypot(dx, dz) || 1; if (d < 6) { aim.x = pl.x + dx / d * 6; aim.z = pl.z + dz / d * 6; }
}

/* ---------- Damage ---------- */
const segDist = (px, pz, ax, az, bx, bz) => { const dx = bx - ax, dz = bz - az, t = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(px - ax - dx * t, pz - az - dz * t); };
function deflect(s, f) {
  // Bounce the round off the plate: sparks and a ping, no damage
  f.awake = true; f.plink = .5; const l = Math.hypot(s.vx, s.vz) || 1;
  for (let i = 0; i < 3; i++) glow.add({ x: s.x, y: f.y + 1.6, z: s.z, vx: -s.vx / l * rnd(4, 14) + rnd(-9, 9), vy: rnd(5, 15), vz: -s.vz / l * rnd(4, 14) + rnd(-9, 9), life: rnd(.15, .35), s: .17, c: Cc.hot, c2: Cc.fire, g: 30 }); Sound.ping();
}
function hurtFoe(f, d, kx = 0, kz = 0, how = '') {
  if (G.intro) d *= .12; // the line is barely holding until the mech lands
  if (f.hp <= 0) return; f.hp -= d; f.hit = heavy(f) ? .02 : .07; f.awake = true;
  if (f.hp > 0) return;
  G.kills++; f.g.removeFromParent(); const { x, y, z } = f;
  if (f.kind === 'soldier') { Sound.die(Math.hypot(x - pl.x, z - pl.z), how, Math.hypot(kx, kz)); dropBody(f, kx, kz, how); return; }
  boom(x, y + 1, z, heavy(f) ? 7 : 3.2, 0); chips(x, y + 1.4, z, 22, Cc.metal, 17); chips(x, y + 1.4, z, 12, Cc.red, 17); if (G.stopGap <= 0) { G.stop = .06; G.stopGap = .5; }
  if (f.kind === 'emech') { beamC.visible = beamD.visible = false; Sound.jets(false); toss(f.torso, 15, 9, f); f.g.position.set(0, 0, 0); f.g.traverse(m => { if (m.isMesh) m.material = matDark; }); world.add(f.g); wrecks.push({ g: f.g, x, z, t: 0, big: true }); }
  else if (f.t) { toss(f.t, 19, 5, f, kx * .3, kz * .3); }
  if (f.kind === 'heli') { toss(f.g, 3, 5); }
  else if (f.kind !== 'emech') { f.g.position.set(x, f.kind === 'crawler' ? -.5 : -.12, z); f.g.traverse(m => { if (m.isMesh) m.material = matDark; }); world.add(f.g); wrecks.push({ g: f.g, x, z, t: 0, big: f.kind === 'crawler' }); }
  if (f.kind === 'truck' || (f.kind === 'tank' && Math.random() < .4)) crate(x + rnd(-2, 2), z + rnd(-2, 2));
  if (f === boss) { boss = null; pl.safe = 4; crate(x - 9, z + 5); crate(x + 9, z + 5); for (let i = 0; i < 14; i++) strikes.push({ fx: 1, T: i * .16, t: 0, x: x + rnd(-6, 6), z: z + rnd(-7, 7), y: rnd(1, 7) }); say(G.endless ? 'Crawler destroyed' : MAPS[G.map].down, G.endless ? 'Finish off the rest of the wave.' : G.sand ? 'The road out of the desert is open. Walk through the markers.' : 'The way to the far ridge is open. Walk through the markers.'); }
}
const tossed = [];
function toss(m, vy, life, f, kx = 0, kz = 0) { if (f) { V.setFromMatrixPosition(m.matrixWorld); const y = f.g.rotation.y + m.rotation.y; m.removeFromParent(); m.position.copy(V); m.rotation.set(0, y, 0); } world.add(m); m.traverse(o => { if (o.isMesh) o.material = matDark; }); tossed.push({ m, vx: rnd(-4, 4) + kx, vy, vz: rnd(-4, 4) + kz, rx: rnd(-6, 6), rz: rnd(-6, 6), t: 0, life }); }
// Move a building to its next damaged state: pieces fly off, dust pours out, the model changes
function breakUp(b, st) {
  b.stage = st; b.m.geometry = b.stages[st]; if (st > 1) clearHoles(b); const c = b.kind === 'house' ? [Cc.bark, Cc.smoke2] : b.kind === 'wall' ? [Cc.smoke2, Cc.snow2] : [Cc.metal, Cc.yel], w = b.hw * .8, h = b.hd * .8;
  for (let i = 0; i < 4 + st * 2; i++) chips(b.x + rnd(-w, w), rnd(1, b.h), b.z + rnd(-h, h) + (b.kind === 'house' ? 0 : Math.sign(pl.z - b.z)), 3, c[i % 2], 7 + st, 1.2); for (let i = 0; i < 8 + st * 4; i++) puff.add({ x: b.x + rnd(-w, w), y: rnd(.5, b.h), z: b.z + rnd(-h, h) + rnd(-1, 1), vx: rnd(-3, 3), vy: rnd(-1, 3), vz: rnd(-3, 3), life: rnd(.8, 1.7), s: rnd(.6, 1.3), c: Cc.snow2, c2: Cc.smoke2, drag: 2, grow: 1 });
  snowPuff(b.x, b.z, 12, 1, 7); Sound.crumble(st, Math.hypot(b.x - pl.x, b.z - pl.z)); b.jolt = 1;
}
function tickBlocks(dt) {
  for (const b of blocks) {
    if (!b.stages || Math.abs(b.z - pl.z) > 55) continue; b.hurtT += dt; if (b.jolt > 0) { b.jolt = Math.max(0, b.jolt - dt * 3.5); const j = calm ? 0 : b.jolt ** 2 * .13; b.m.position.set(b.x + rnd(-j, j), 0, b.z + rnd(-j, j)); }
    const mt = b.hurtT < .05 ? matSting : mat; if (b.m.material !== mt) b.m.material = mt; if (b.stage < 2) { if (b.stage && Math.random() < dt * 1.2) puff.add({ x: b.x + rnd(-1, 1) * b.hw, y: b.h * .8, z: b.z + rnd(-1, 1) * b.hd, vx: .4, vy: 1.4, vz: -.3, life: 1.6, s: rnd(.3, .6), c: Cc.smoke2, c2: Cc.snow2, grow: 1 }); continue; }
    // Badly hit buildings smoke, then burn
    const hot = b.stage > 2, wood = b.kind === 'house', x = wood ? b.x + rnd(.2, 1.8) : b.x + rnd(-1, 2), z = wood ? b.z + rnd(-.6, 2.2) : b.z + rnd(-.8, .8), y = wood ? rnd(2.6, 3.8) : hot ? 1.4 : 2.6;
    if (Math.random() < dt * (wood ? 3.5 : 2) * (hot ? 1.8 : 1)) plumePuff(x, y + .6, z, wood && hot ? 1.8 : 1.1, 3.4, false); if (wood || hot) for (let i = 0; i < (wood && hot ? 2 : 1); i++) if (Math.random() < dt * (wood ? 26 : 8)) glow.add({ x: x + rnd(-.7, .7), y: y - .2, z: z + rnd(-.7, .7), vx: rnd(-.3, .3), vy: rnd(1.6, 3.6), vz: rnd(-.3, .3), life: rnd(.3, .65), s: rnd(.25, .6) * (hot ? 1.2 : .8), c: Cc.hot, c2: Cc.ember });
  }
}
function hurtBlock(b, d) {
  if (b.kind === 'rock' || b.hp <= 0) return; b.hp -= d; b.hurtT = 0; b.jolt = Math.min(1, b.jolt + d / 60);
  if (b.hp > 0) { const q = b.hp / b.max, st = q < .28 ? 3 : q < .55 ? 2 : q < .8 ? 1 : 0; if (st > b.stage && b.stages) breakUp(b, st); return; }
  blocks.splice(blocks.indexOf(b), 1); clearHoles(b); world.remove(b.m); const m = mesh(G.sand ? dk.rubble : M.rubble); m.position.set(b.x, 0, b.z); m.rotation.y = rnd(TAU); m.scale.set(b.kind === 'house' ? 1.2 : 1.1, b.kind === 'house' ? 1 : .55, b.kind === 'house' ? 1.2 : .7); world.add(m);
  burst(b.x, 2, b.z, 2.4); plume(b.x, 1, b.z, 2.6); chips(b.x, 2.5, b.z, 24, b.kind === 'house' ? Cc.smoke2 : Cc.metal, 11); scorch(b.x, b.z, 6, 9); shake = Math.max(shake, .5); Sound.boom(2.5);
  if (b.kind === 'fuel') { boom(b.x, 1.4, b.z, 3.4, 75, 9); if (Math.hypot(b.x - pl.x, b.z - pl.z) < 8) hurtPlayer(16, b.x, b.z); }
  if ((b.kind === 'wall' || b.kind === 'gate') && !G.endless) { if (!G.breach) say('Wall breached', 'Push through the gap.'); G.breach = true; }
}
function hurtPlayer(d, x, z) {
  if (pl.dead || pl.safe > 0 || G.mode !== 'play') return; d *= TUNE.damageTaken * (G.endless ? 1 + Math.max(0, wave.n - 4) * .1 : 1); const up = pl.shield > 0; if (up) { d *= 1 - TUNE.shieldCut; shieldHit(d, x ?? pl.x, z ?? pl.z); } pl.hp -= d; pl.hurt = Math.min(1, pl.hurt + d * .06); if (d > 2) { shake = Math.max(shake, .2 + d * .03); if (!up) Sound.hit(); }
  if (pl.hp <= 0) { pl.hp = 0; pl.dead = true; G.endT = 6.4; pl.charge = pl.beam = 0; startDeath(x, z); }
}
function boom(x, y, z, size, dmg, splash = 0, foe = false) {
  if (splash && y < 3.4 && size > .7) { blast(x, z, .5 + size * .62); chips(x, .5, z, 7, Cc.smoke, 11 + size * 2); }
  if (size > .6) plume(x, Math.max(.4, y), z, size * (foe ? .75 : 1));
  burst(x, y, z, size); if (y < 3) { scorch(x, z, 1.15 + Math.min(size, 5) * 1.25, size > .7 ? 2 + Math.min(size, 5) * 1.8 : 0); snowPuff(x, z, 5, .7, 7); } flash(x, y + 2, z, Math.min(330, 200 * size), '#ff9a3c', 4.5); Sound.boom(size, Math.hypot(x - pl.x, z - pl.z)); if (size > .8) { ring(x, z, 2.5 + size * 2.6, .3 + size * .05, y); chips(x, y + .3, z, Math.round(size * 3), y < 3 ? Cc.snow2 : Cc.metal, 9 + size * 2); }
  const dp = Math.hypot(x - pl.x, z - pl.z); shake = Math.max(shake, clamp(size * .3 - dp * .011, 0, 1.3)); if (dp < 45) G.punch = Math.max(G.punch || 0, Math.min(.05, size * .011));
  if (!splash) return;
  if (foe) { for (const p of pals.slice()) { const d = Math.hypot(p.x - x, p.z - z); if (d < splash + p.r && y < p.k.top + 2) hurtPal(p, dmg * 1.5 * clamp(1.2 - d / (splash + p.r), .3, 1), (p.x - x) / (d || 1) * 12, (p.z - z) / (d || 1) * 12); }
    if (dp < splash + 1.2 && Math.abs(y - pl.y - 2) < splash + 2.4) hurtPlayer(dmg * clamp(1.25 - dp / (splash + 1.5), .3, 1), x, z); }
  else for (const f of foes.slice()) { const d = Math.hypot(f.x - x, f.z - z) - f.r; if (d < splash && (!f.k.air || y > 3)) { const q = Math.hypot(f.x - x, f.z - z) || 1, kx = (f.x - x) / q, kz = (f.z - z) / q; if (f.k.speed) { const w = heavy(f) ? 0 : 7; f.vx += kx * w; f.vz += kz * w; } hurtFoe(f, dmg * clamp(1 - d / splash, .35, 1), kx * 13, kz * 13); } }
  for (const b of blocks.slice()) if (Math.abs(b.x - x) < b.hw + splash * .6 && Math.abs(b.z - z) < b.hd + splash * .6) hurtBlock(b, dmg);
  for (const t of trees) if (t.live) { const q = Math.hypot(t.x - x, t.z - z); if (q < splash * 1.9) singe(t, q < splash ? .3 : .55); if (!t.f && q < splash) fell(t, x, z); }
}

// A direct shell hit rocks the hull and shoves the mech back a full step
function shellHit(s) {
  const l = Math.hypot(s.vx, s.vz) || 1, dx = s.vx / l, dz = s.vz / l, x = pl.x - dx * 1.6, z = pl.z - dz * 1.6; if (pl.safe > 0) return; const hy = pl.y + 3.6;
  Sound.slam(); shake = Math.max(shake, 1.1); ring(x, z, 6, .3, hy); G.punch = .05; if (G.stopGap <= 0) { G.stop = .07; G.stopGap = .6; }
  chips(x, hy, z, 14, Cc.yel, 13); chips(x, hy, z, 10, Cc.metal, 13); for (let i = 0; i < 16; i++) glow.add({ x, y: hy, z, vx: -dx * rnd(2, 14) + rnd(-8, 8), vy: rnd(1, 12), vz: -dz * rnd(2, 14) + rnd(-8, 8), life: rnd(.2, .55), s: rnd(.12, .26), c: Cc.hot, c2: Cc.ember, g: 24 });
  const k = pl.shield > 0 ? .2 : pl.steady > 0 || pl.air ? .3 : 1; // the shield soaks up the shove, and a second hit straight after can't pin you in place
  pl.lean = [dx * k, dz * k]; pl.leanT = 0; pl.leaning = 1; if (k < 1) return;
  pl.vx = dx * TUNE.shellKnock; pl.vz = dz * TUNE.shellKnock; pl.stagger = .6; pl.steady = 4; gait.dipV -= 2.6; gait.wait = 0;
  // Throw back whichever foot is already further back
  const b = feet.map(f => (f.x - pl.x) * dx + (f.z - pl.z) * dz); gait.next = b[0] < b[1] ? 0 : 1;
}

/* ---------- The mech's death: systems fail, the legs buckle, the reactor goes ---------- */
const burnt = new T.MeshPhongMaterial({ vertexColors: true, color: '#5b5350', shininess: 12, specular: '#222' }), reactor = new T.Mesh(new T.IcosahedronGeometry(1, 2), new T.MeshBasicMaterial({ color: '#fff3d0', transparent: true, opacity: .9, fog: false, depthWrite: false })); reactor.visible = false; scene.add(reactor);
const DIE = { t: 0, hip: 3.55, fall: 0, v: 0, pitch: 0, roll: 0, side: 1, at: 0, down: false, blown: false };
// Put every part back on the mech with its own paint
function rebuildMech() { for (const g of [mech, legs]) { g.visible = true; g.traverse(o => { if (o.userData.off) { o.visible = true; o.userData.off = false; } if (o.userData.paint) { o.material = o.userData.paint; o.userData.paint = null; } }); } torso.visible = true; reactor.visible = false; G.slow = 0; }
const char = g => g.traverse(o => { if (o.isMesh && !o.userData.paint && o.geometry.attributes.color) { o.userData.paint = o.material; o.material = burnt; } });
// Tear a part off: a loose copy flies away and the original is hidden
function shed(o, vx, vy, vz, spin = 6) { if (!o.visible) return; o.updateWorldMatrix(true, true); const c = o.clone(); o.matrixWorld.decompose(c.position, c.quaternion, c.scale); o.visible = false; o.userData.off = true; toss(c, vy, 60); Object.assign(tossed[tossed.length - 1], { vx, vz, rx: rnd(-spin, spin), rz: rnd(-spin, spin) }); }
const pop = (x, y, z, s) => { const p = muzzle(x, y, z); burst(p.x, p.y, p.z, s); flash(p.x, p.y + 1, p.z, 150 * s, '#ff9a3c', 7); chips(p.x, p.y, p.z, 5, Cc.yel, 11, .8); chips(p.x, p.y, p.z, 5, Cc.metal, 12, .8); Sound.boom(s, 6); shake = Math.max(shake, .3 + s * .2); for (let i = 0; i < 4; i++) plumePuff(p.x, p.y, p.z, s * .8, 4, true); };
function startDeath(x, z) {
  bubble.visible = false; pl.shield = 0;
  const c = Math.cos(pl.aim), q = Math.sin(pl.aim), dx = pl.x - (x ?? pl.x), dz = pl.z - (z ?? pl.z); Object.assign(DIE, { t: 0, hip: hips.position.y - pl.y, v: 0, fall: 0, pitch: 0, roll: 0, side: dx * c - dz * q > 0 ? 1 : -1, at: 0, down: false, blown: false, vy: pl.vy, crash: false });
  G.slow = .7; beamA.visible = beamB.visible = beamC.visible = beamD.visible = chargeOrb.visible = spot.visible = false; jets.forEach(j => j.visible = false); if (boss?.act === 'beam') boss.act = ''; Sound.jets(false); Sound.motor(0); Sound.laser(0); Sound.dying(); pl.thrust = false; pop(rnd(-1, 1), 1.6, .6, 1.6); G.flash = .5; ring(pl.x, pl.z, 9, .4, pl.y + 3); say('Critical damage', 'Reactor failing');
}
// What goes wrong, and when: seconds, then what
const SCRIPT = [
  [.3, () => pop(1.6, 1.2, 1, .9)], [.55, () => pop(-1.4, 2.2, -.8, 1)], [.8, () => pop(DIE.side * -2.3, 3, 0, 1.1)],
  // One gun arm is blown clean off
  [1.05, () => { const s = -DIE.side, c = Math.cos(pl.aim), q = Math.sin(pl.aim); pop(s * 2.6, .2, 1.4, 1.5); shed(guns[s < 0 ? 0 : 1], c * s * 7, 13, -q * s * 7, 9); G.slow = Math.max(G.slow || 0, .25); }],
  [1.3, () => pop(.6, .4, -1.8, .9)],
  [2.5, () => pop(rnd(-2, 2), 1.4, 0, .8)],
  // Rockets left in the racks cook off in all directions
  [2.7, () => cook(0)], [2.86, () => cook(3)], [3.02, () => cook(6)], [3.1, () => { Sound.overload(); }], [3.2, () => cook(1)], [3.34, () => cook(4)],
  [4.35, meltdown]
];
function cook(i) { const m = racks[i], p = muzzle(m.position.x, m.position.y, 1.2), a = rnd(TAU); if (!m.visible) { pop(m.position.x, 2.6, .4, .7); return; } m.visible = false; m.userData.off = true; fire('hvar', p.x, p.y, p.z, p.x + Math.cos(a) * 9, p.y + rnd(4, 9), p.z + Math.sin(a) * 9, 17, { ghost: 1, big: 1.1, life: rnd(.6, 1), splash: 1, size: .9, dmg: 0 }); glow.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 2, vz: 0, life: .14, s: 1.4, c: Cc.hot, c2: Cc.fire }); flash(p.x, p.y, p.z, 180, '#ffb35a', 10); Sound.heliRocket(6); shake = Math.max(shake, .3); }
function meltdown() {
  const p = torso.position, x = p.x, y = Math.max(1.4, p.y), z = p.z; DIE.blown = true; reactor.visible = false; G.flash = 1; G.slow = .55; shake = Math.max(shake, 2.1); G.punch = .07; Sound.meltdown();
  boom(x, y, z, 5.5, 70, 8); blast(x, z, 5); for (const [R, l, h] of [[13, .45, 0], [21, .8, 0], [9, .5, 4.5]]) ring(x, z, R, l, h); lamps[2].position.set(x, 6, z); lamps[2].color.set('#ffb45a'); lamps[2].intensity = 1500; lamps[2].fade = 2.6;
  for (let i = 0; i < 60; i++) { const a = rnd(TAU), v = rnd(9, 27); glow.add({ x, y, z, vx: Math.cos(a) * v, vy: rnd(4, 22), vz: Math.sin(a) * v, life: rnd(.5, 1.5), s: rnd(.16, .5), c: Cc.hot, c2: Cc.ember, g: 22 }); } chips(x, y, z, 26, Cc.yel, 20, 1.3); chips(x, y, z, 26, Cc.metal, 20, 1.3); snowPuff(x, z, 40, 1.4, 20);
  // The hull is thrown clear, the turret pieces scatter and the legs stay behind, burning
  const out = o => { V.setFromMatrixPosition(o.matrixWorld); const a = Math.atan2(V.x - x, V.z - z) + rnd(-.4, .4), v = rnd(6, 11); return [Math.sin(a) * v, rnd(13, 20), Math.cos(a) * v]; };
  char(mech); char(legs); for (const g of guns) shed(g, ...out(g), 9); shed(radar, ...out(radar), 9); halo.forEach(h => h.visible = false); tube.visible = false; if (tesla.visible) shed(tesla, ...out(tesla), 7); const f = feet[DIE.side > 0 ? 0 : 1]; shed(f.shin, ...out(f.shin), 7); shed(f.foot, ...out(f.foot), 8); shed(torso, Math.sin(pl.aim) * 3, 14, Math.cos(pl.aim) * 3, 2.6);
  wrecks.push({ x, z, t: 0, big: true });
}
function tickDeath(dt) {
  const fx = Math.sin(pl.yaw), fz = Math.cos(pl.yaw); pl.arc = false; pl.volt = 0; tickTesla(dt, false); if (DIE.blown) return;
  // Shot down in mid-air: drop first, the rest waits for the ground
  if (pl.y > 0) { DIE.vy -= TUNE.gravity * dt; pl.y = Math.max(0, pl.y + DIE.vy * dt); pl.x += pl.vx * dt; pl.z += pl.vz * dt; feet.forEach(f => { f.x += pl.vx * dt; f.z += pl.vz * dt; f.y = pl.y; f.t = 1; }); if (pl.y <= 0) { DIE.t = Math.max(DIE.t, 1.3); DIE.v = 9; for (const b of blocks.slice()) if (b.kind !== 'rock' && Math.abs(b.x - pl.x) < b.hw + 2 && Math.abs(b.z - pl.z) < b.hd + 2) hurtBlock(b, 2000); Sound.land(); ring(pl.x, pl.z, 11, .45); snowPuff(pl.x, pl.z, 30, 1.1, 15); shake = Math.max(shake, 1.1); } }
  else { pl.vx *= Math.exp(-dt * 3); pl.vz *= Math.exp(-dt * 3); pl.x += pl.vx * dt; pl.z += pl.vz * dt; feet.forEach(f => { f.y = Math.max(0, f.y - dt * 6); f.t = 1; }); }
  const t = DIE.t += dt; while (DIE.at < SCRIPT.length && t >= SCRIPT[DIE.at][0]) { SCRIPT[DIE.at++][1](); if (DIE.blown) return; }
  // Stagger, then the knees go and it crashes down onto them
  const jerk = calm ? 0 : Math.exp(-((t * 3.1) % 1) * 5) * (t < 1.5 ? .11 : .03); if (t > 1.35 && !DIE.down) { DIE.v += 17 * dt; DIE.hip -= DIE.v * dt; if (DIE.hip <= 1.35) { DIE.hip = 1.35; DIE.down = true; DIE.v = 0; DIE.dip = -4; const w = 1.6; for (const s of [-1, 1]) snowPuff(pl.x + fz * s * w, pl.z - fx * s * w, 18, 1.1, 11); ring(pl.x, pl.z, 10, .4); chips(pl.x, .4, pl.z, 14, Cc.snow2, 12); Sound.land(); Sound.crumble(3, 0); shake = Math.max(shake, 1.2); G.punch = .04; blast(pl.x, pl.z, 1.8, .4); } }
  // The torso slumps forward and to one side until the guns dig in
  if (DIE.down) { const goal = .62, was = DIE.pitch; DIE.fall += dt * 5.5; DIE.pitch = Math.min(goal, DIE.pitch + DIE.fall * dt * .55); if (was < goal && DIE.pitch >= goal) { const n = muzzle(DIE.side * 2.5, 0, 3); snowPuff(n.x, n.z, 20, 1, 9); chips(n.x, .3, n.z, 12, Cc.snow2, 10); Sound.slam(); shake = Math.max(shake, .8); } } DIE.roll = lerp(DIE.roll, DIE.down ? .3 : t > .8 ? .13 : 0, 1 - Math.exp(-dt * 5));
  const hy = DIE.hip + pl.y, sag = Math.min(1, t / 1.3) * .14; hips.position.set(pl.x, hy, pl.z); hips.rotation.set(DIE.pitch * .3, pl.yaw, -DIE.roll * DIE.side * .4, 'YXZ'); solveLegs(pl.x, hy, pl.z, fx, fz);
  torso.position.set(pl.x + rnd(-1, 1) * jerk, hy + .45, pl.z + rnd(-1, 1) * jerk); torso.rotation.set(sag + DIE.pitch + jerk, pl.aim + Math.sin(t * 9) * jerk, -DIE.roll * DIE.side, 'YXZ'); torso.updateMatrixWorld();
  // Lights stutter, sparks pour out, smoke thickens
  const lit2 = t < 2.6 && Math.random() < .55; heads.forEach(h => h.visible = lit2); lens.scale.setScalar(lit2 ? .3 : .12); hotMetal.emissiveIntensity *= Math.exp(-dt);
  if (Math.random() < dt * 30) { const p = muzzle(rnd(-2.6, 2.6), rnd(.3, 2.6), rnd(-1.6, 1.4)); for (let i = 0; i < 6; i++) glow.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-7, 7), vy: rnd(2, 10), vz: rnd(-7, 7), life: rnd(.2, .6), s: rnd(.07, .16), c: i % 2 ? Cc.volt : Cc.hot, c2: i % 2 ? Cc.volt2 : Cc.ember, g: 24 }); }
  if (Math.random() < dt * 8) { const p = muzzle(rnd(-1.5, 1.5), 2, rnd(-1.5, .6)); plumePuff(p.x, p.y, p.z, 1.3, 4, Math.random() < .3); glow.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 3, vz: 0, life: .4, s: rnd(.3, .7), c: Cc.fire, c2: Cc.ember }); }
  // The core glows through the hull as it overloads
  const k = clamp((t - 3.1) / 1.25, 0, 1); reactor.visible = k > 0; if (k > 0) { const p = muzzle(0, 1.1, -.2); reactor.position.copy(p); reactor.scale.setScalar(.5 + k * k * 2.7 + Math.sin(t * 55) * .14 * k); reactor.material.opacity = .35 + k * .6; lamps[2].position.set(p.x, p.y + 2, p.z); lamps[2].color.set('#ffd08a'); lamps[2].intensity = k * k * 700; lamps[2].fade = 9; shake = Math.max(shake, k * .35); for (let i = 0; i < 2; i++) { const a = rnd(TAU), R = rnd(4, 7); glow.add({ x: p.x + Math.cos(a) * R, y: p.y + rnd(-1, 4), z: p.z + Math.sin(a) * R, vx: -Math.cos(a) * R * 3, vy: 0, vz: -Math.sin(a) * R * 3, life: .3, s: .12 + k * .2, c: Cc.hot, c2: Cc.fire }); } }
}

/* ---------- Shots ---------- */
const SHOT = { tracer: ['#ffe98a', .12, 1.3], gun: ['#ffd23d', .11, 1.7], rocket: ['#eef1f6', .45, 1.7], rifle: ['#c5203a', .13, 1.1], shell: ['#ff5a2e', .5, 1.2], missile: ['#c5203a', .3, 1.1], hvar: ['#c5203a', .3, 1.1] }; for (const k in SHOT) SHOT[k][0] = new T.Color(SHOT[k][0]);
function fire(kind, x, y, z, tx, ty, tz, speed, o) { V.set(tx - x, ty - y, tz - z).normalize(); shots.push({ kind, x, y, z, vx: V.x * speed, vy: V.y * speed, vz: V.z * speed, t: 0, life: 2, ...o }); if (shots.length > 480) shots.shift(); }
function tickShots(dt) {
  let k = 0, n = 0; for (const a in ammo) ammo[a].count = 0;
  for (const s of shots) {
    s.t += dt; let dead = s.t > s.life, hitY = null; const ox = s.x, oz = s.z;
    if (s.kind === 'rocket') {
      if (s.to && s.to.hp <= 0) { s.gx = s.to.x; s.gz = s.to.z; s.to = null; } const gx = s.to ? s.to.x : s.gx, gz = s.to ? s.to.z : s.gz, gy = s.to ? s.to.y + s.to.k.top * .5 : .3, sp = lerp(17, 46, clamp(s.t / .7, 0, 1)), k = clamp((s.t - .16) * 16, 0, 13) * dt;
      V.set(gx - s.x, gy - s.y, gz - s.z); const d = V.length(); V.divideScalar(d || 1); V2.set(s.vx, s.vy, s.vz).normalize().lerp(V, clamp(k, 0, 1)).normalize(); s.vx = V2.x * sp; s.vy = V2.y * sp; s.vz = V2.z * sp; if (d < 1.4) dead = true;
      exhaust(s, 1.1, dt);
    }
    if (s.kind === 'missile') exhaust(s, .75, dt);
    // Helicopter rockets drop off the rail, then the motor kicks in
    if (s.kind === 'hvar') { const v = Math.hypot(s.vx, s.vy, s.vz), q = lerp(15, 54, clamp((s.t - .08) / .4, 0, 1)) / v; s.vx *= q; s.vy *= q; s.vz *= q; exhaust(s, 1.15, dt); }
    s.x += s.vx * dt; s.y += s.vy * dt; s.z += s.vz * dt; if (s.y < .15) { s.y = .15; dead = true; }
    if (s.mine) { for (const f of foes) { if (segDist(f.x, f.z, ox, oz, s.x, s.z) < f.r + .3 && (f.k.air ? Math.abs(s.y - f.y) < 2.6 : s.y < f.k.top + 3.4)) { dead = true; if (s.kind === 'gun' && f.k.armoured) deflect(s, f); else if (s.kind === 'tracer') { if (!f.k.armoured) hurtFoe(f, s.dmg, s.vx * .08, s.vz * .08); } else if (s.kind === 'gun') { hurtFoe(f, s.dmg, s.vx * .1, s.vz * .1); if (f.kind !== 'soldier') { chips(s.x, s.y, s.z, 2, Cc.metal, 8, .55); Sound.thunk(); } glow.add({ x: s.x, y: s.y, z: s.z, vx: rnd(-4, 4), vy: rnd(1, 5), vz: rnd(-4, 4), life: .12, s: .18, c: Cc.hot, c2: Cc.fire }); }
      if (s.kind === 'gun' && !f.k.air && Math.random() < .7) { const l = Math.hypot(s.vx, s.vz) || 1, k = f.r + rnd(-.4, 2.2), w = rnd(-1.1, 1.1) * f.r; tearSnow(f.x + s.vx / l * k + s.vz / l * w, f.z + s.vz / l * k - s.vx / l * w, .45); } break; } }
      if (!dead && s.kind === 'gun') for (let i = 0; i < trees.length; i++) { const t = trees[i]; if (t.live && !t.f && Math.abs(t.z - s.z) < 3 && s.y < 4.6 * t.s && segDist(t.x, t.z, ox, oz, s.x, s.z) < .75 * t.s) { dead = true; s.hit = 1; shootTree(t, i, s); break; } } }
    else if (!s.ghost && struckPal(s, ox, oz)) dead = true;
    else if (!pl.dead && !s.ghost && s.y > pl.y - .8 && s.y < pl.y + 8.5 && segDist(pl.x, pl.z, ox, oz, s.x, s.z) < 1.9) { dead = true; if (!s.splash) hurtPlayer(s.dmg, ox, oz); if (s.kind === 'shell' || s.kind === 'hvar') shellHit(s); glow.add({ x: s.x, y: s.y, z: s.z, vx: 0, vy: 2, vz: 0, life: .12, s: .4, c: Cc.hot, c2: Cc.ember }); }
    if (!dead) for (const b of blocks) if (s.y < b.h && Math.abs(s.x - b.x) < b.hw && Math.abs(s.z - b.z) < b.hd && s.src !== b) { dead = true; if (!s.splash) { hurtBlock(b, s.mine ? s.dmg : s.dmg * .5); s.hit = 1; pock(b, ox, s.y, oz); chips(ox, s.y, oz, s.mine ? 3 : 1, b.kind === 'house' ? Cc.bark : Cc.smoke2, 6, .55); if (s.mine) puff.add({ x: ox, y: s.y, z: oz, vx: 0, vy: 1.5, vz: 0, life: .4, s: .2, c: Cc.smoke2, c2: Cc.snow2, grow: 1 }); } break; }
    if (dead) { if (s.splash) boom(s.x, s.y, s.z, s.size, s.dmg, s.splash, !s.mine); else if (s.y < .3 && !s.hit) { if (s.kind === 'gun') tearSnow(s.x, s.z, .45); else if (Math.random() < .4) tearSnow(s.x, s.z, .32); else snowPuff(s.x, s.z, 1, .4, 1); } continue; }
    const [c, w, l] = SHOT[s.kind]; D.position.set(s.x, s.y, s.z); D.up.set(0, 1, 0); D.lookAt(s.x + s.vx, s.y + s.vy, s.z + s.vz); shots[k++] = s;
    const am = ammo[s.kind]; if (am && am.count < am.max) {
      D.rotateZ(s.t * am.spin); D.scale.setScalar(s.big || 1); D.updateMatrix(); am.setMatrixAt(am.count++, D.matrix); if (s.kind !== 'shell') continue; const v = Math.hypot(s.vx, s.vy, s.vz), bx = s.vx / v, bz = s.vz / v;
      glow.add({ x: s.x - bx * .9, y: s.y, z: s.z - bz * .9, vx: 0, vy: 0, vz: 0, life: .09, s: .34, c: Cc.hot, c2: Cc.ember }); for (let i = 0; i < 2; i++) { const q = rnd(1.2, 2.4); puff.add({ x: s.x - bx * q, y: s.y, z: s.z - bz * q, vx: rnd(-.4, .4), vy: rnd(.6), vz: rnd(-.4, .4), life: rnd(.35, .7), s: rnd(.14, .26), c: Cc.smoke2, c2: Cc.snow2 }); }
      if (Math.random() < dt * 30) snowPuff(s.x, s.z, 1, .5, 2);
    } else { D.scale.set(w, w, l); D.updateMatrix(); shotMesh.setMatrixAt(n, D.matrix); shotMesh.setColorAt(n++, c); }
  }
  shots.length = k; shotMesh.count = n; for (const a in ammo) ammo[a].instanceMatrix.needsUpdate = true; shotMesh.instanceMatrix.needsUpdate = true; shotMesh.instanceColor.needsUpdate = true;
}

/* ---------- Player ---------- */
const muzzle = (x, y, z) => torso.localToWorld(new T.Vector3(x, y, z));
function pushOut(o, r, cb) { for (const b of blocks) { if (o.y > b.h - .4) continue; if (b.kind === 'rock') { const ax = o.x - b.x, az = o.z - b.z, q = Math.hypot(ax, az) || .01, w = r + b.hw - q; if (w > 0) { o.x += (ax / q + az / q * .35) * w; o.z += (az / q - ax / q * .35) * w; cb?.(b); } continue; } const dx = o.x - clamp(o.x, b.x - b.hw, b.x + b.hw), dz = o.z - clamp(o.z, b.z - b.hd, b.z + b.hd), d = Math.hypot(dx, dz); if (d >= r) continue; if (d > .001) { o.x += dx / d * (r - d); o.z += dz / d * (r - d); } else { const px = b.hw + r - Math.abs(o.x - b.x), pz = b.hd + r - Math.abs(o.z - b.z); if (px < pz) o.x += Math.sign(o.x - b.x || 1) * px; else o.z += Math.sign(o.z - b.z || 1) * pz; } cb?.(b); } }
// Jump jets: crouch, blast off, ride the burn forward, then drop and hit hard
const nozzles = [[-.55, -.5, -2.7], [.55, -.5, -2.7]], spot = new T.Mesh(circle, new T.MeshBasicMaterial({ color: '#1c2740', transparent: true, opacity: .32, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5 })); spot.renderOrder = 2; spot.visible = false; scene.add(spot);
function downwash(n, r, v) { for (let i = 0; i < n; i++) { const a = rnd(TAU), c = Math.cos(a), q = Math.sin(a); puff.add({ x: pl.x + c * r, y: .4, z: pl.z + q * r, vx: c * v * rnd(.6, 1.2), vy: rnd(.6, 3), vz: q * v * rnd(.6, 1.2), life: rnd(.7, 1.4), s: rnd(.5, 1.1), c: Cc.snow, c2: Cc.snow2, drag: 2.6, grow: 1 }); } }
function liftOff() {
  pl.crouch = 0; pl.air = true; pl.y = .01; pl.vy = TUNE.jetUp; pl.fuel = TUNE.jetFuel; Sound.jets(true); shake = Math.max(shake, .5); ring(pl.x, pl.z, 9, .4); downwash(30, 1.6, 15); plume(pl.x - pl.bx * 1.5, .5, pl.z - pl.bz * 1.5, 1.1); scorch(pl.x, pl.z, 3.6, 2.5); flash(pl.x, 2, pl.z, 260, '#ffb45a', 6);
  for (let i = 0; i < 18; i++) glow.add({ x: pl.x + rnd(-1.4, 1.4), y: rnd(.4, 2), z: pl.z + rnd(-1.4, 1.4), vx: rnd(-12, 12), vy: rnd(-1, 4), vz: rnd(-12, 12), life: rnd(.12, .3), s: rnd(.5, 1), c: Cc.hot, c2: Cc.ember });
}
function fly(dt, held, dx, dz, m) {
  const burn = pl.fuel > 0 && (held || pl.fuel > TUNE.jetFuel - .4); if (pl.thrust && !burn) Sound.jets(false); pl.thrust = burn;
  if (burn) { pl.fuel -= dt; pl.vy = lerp(pl.vy, clamp((TUNE.jetHeight - pl.y) * 3, -1, TUNE.jetClimb), 1 - Math.exp(-dt * 5)); } else { pl.fuel = 0; pl.vy -= TUNE.gravity * dt; }
  // A little steering in the air
  if (m > .2) { pl.bx += dx * dt * 1.6; pl.bz += dz * dt * 1.6; const q = Math.hypot(pl.bx, pl.bz) || 1; pl.bx /= q; pl.bz /= q; }
  const v = 1 - Math.exp(-dt * (burn ? 4.5 : 1)), sp = burn ? TUNE.jetSpeed : TUNE.jetSpeed * .8; pl.vx = lerp(pl.vx, pl.bx * sp, v); pl.vz = lerp(pl.vz, pl.bz * sp, v); pl.y += pl.vy * dt;
  if (burn) {
    const out = nozzles.map(n => muzzle(...n)).concat(feet.map(f => new T.Vector3(f.x, f.y + .1, f.z)));
    for (const [i, p] of out.entries()) { for (let n = 0; n < 2; n++) glow.add({ x: p.x + rnd(-.15, .15), y: p.y - n * .5, z: p.z + rnd(-.15, .15), vx: pl.vx * .4 - pl.bx * 5, vy: -17 - rnd(6), vz: pl.vz * .4 - pl.bz * 5, life: rnd(.08, .17), s: i < 2 ? .62 : .42, c: Cc.hot, c2: Cc.ember }); if (Math.random() < .55) smoke.add({ x: p.x, y: p.y - 1.4, z: p.z, vx: -pl.bx * 3 + rnd(-1, 1), vy: rnd(-7, -2), vz: -pl.bz * 3 + rnd(-1, 1), life: rnd(1, 1.8), s: rnd(.45, .85), c: Cc.snow, c2: Cc.smoke2, drag: 1.6, grow: 1 }); }
    if (pl.y < 10) downwash(1, 1.5, 11); lamps[2].position.set(pl.x, Math.max(1.5, pl.y - .5), pl.z); lamps[2].color.set('#ffab4a'); lamps[2].intensity = 260; lamps[2].fade = 9; shake = Math.max(shake, .1);
  }
  // Come down through whatever is underneath
  if (pl.vy < 0) for (const b of blocks.slice()) if (b.kind !== 'rock' && pl.y < b.h - .4 && Math.abs(b.x - pl.x) < b.hw + 1 && Math.abs(b.z - pl.z) < b.hd + 1) { hurtBlock(b, 600); pl.vy *= .5; }
  if (pl.vy < 0) for (const f of foes.slice()) if ((f.kind === 'tank' || f.kind === 'truck') && pl.y < f.k.top && Math.hypot(f.x - pl.x, f.z - pl.z) < f.r + 1.4) flatten(f);
  if (pl.y <= 0) touchDown();
}
// Coming down on a vehicle flattens it
function flatten(f) {
  const { x, z } = f; f.g.scale.set(1.12, .5, 1.12); hurtFoe(f, 1e4, 0, 0, 'crush'); pl.vy *= .7; shake = Math.max(shake, .9); Sound.land(); Sound.crumble(3, 0);
  for (let i = 0; i < 26; i++) { const a = rnd(TAU), v = rnd(8, 20); glow.add({ x: x + Math.cos(a) * 2, y: rnd(.4, 1.6), z: z + Math.sin(a) * 2, vx: Math.cos(a) * v, vy: rnd(1, 9), vz: Math.sin(a) * v, life: rnd(.2, .5), s: rnd(.15, .4), c: Cc.hot, c2: Cc.fire, g: 26 }); } chips(x, 1, z, 24, Cc.metal, 19);
}
function touchDown() {
  const v = Math.min(1.3, -pl.vy / 17); if (pl.thrust) Sound.jets(false); pl.y = 0; pl.vy = 0; pl.air = pl.thrust = false; pl.fuel = 0; pl.landT = .5; pl.boostCd = TUNE.jetCool; pl.vx *= .2; pl.vz *= .2;
  Sound.land(); shake = Math.max(shake, 1.1 * v); G.punch = .035; ring(pl.x, pl.z, 11, .45); downwash(34, 2, 17); chips(pl.x, .5, pl.z, 22, Cc.snow2, 13); blast(pl.x, pl.z, 1.5, .55);
  for (const t of trees) if (t.live && !t.f && Math.hypot(t.x - pl.x, t.z - pl.z) < 5) fell(t, pl.x, pl.z);
  for (const f of foes.slice()) { if (f.k.air) continue; const x = f.x - pl.x, z = f.z - pl.z, q = Math.hypot(x, z) || 1, d = q - f.r * .6; if (d > 6) continue; if (f.kind === 'soldier') hurtFoe(f, 99, x / q * 13, z / q * 13, q < 2.6 ? 'crush' : ''); else { if (f.k.speed && !heavy(f)) { f.vx += x / q * 7; f.vz += z / q * 7; } hurtFoe(f, 95 * clamp(1.2 - d / 6, .3, 1), x / q * 4, z / q * 4); } }
}
function tickPlayer(dt) {
  if (pl.dead) return; if (G.intro) { flyIn(dt); return; } const play = G.mode === 'play';
  let sx = 0, sy = 0; if (play) { sx = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + touch.mx; sy = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + touch.my; }
  const l = Math.hypot(sx, sy); if (l > 1) { sx /= l; sy /= l; } let dx = (sx + sy) * S2, dz = (-sx + sy) * S2; const m = Math.min(1, l);
  pl.boostCd -= dt; pl.safe -= dt; pl.landT -= dt; const jump = play && (keys.ShiftLeft || keys.ShiftRight);
  if (jump && !pl.air && pl.crouch <= 0 && pl.boostCd <= 0 && pl.stagger <= 0 && pl.beam <= 0) { pl.crouch = TUNE.jetCrouch; pl.bx = m > .2 ? dx / m : Math.sin(pl.yaw); pl.bz = m > .2 ? dz / m : Math.cos(pl.yaw); Sound.servo(); }
  pl.stagger -= dt; pl.steady -= dt; if (pl.stagger > 0 || pl.landT > 0) { dx = dz = 0; }
  const slow = pl.beam > 0 ? .35 : pl.charge > 0 ? .6 : 1, k = 1 - Math.exp(-dt * (pl.stagger > 0 ? 3 : m > .1 ? TUNE.accel : 3.2)), w = TUNE.walk * slow * gait.push;
  if (pl.crouch > 0) { pl.vx *= 1 - Math.min(1, dt * 6); pl.vz *= 1 - Math.min(1, dt * 6); pl.yaw = turn(pl.yaw, Math.atan2(pl.bx, pl.bz), dt * 5); pl.crouch -= dt; if (pl.crouch <= 0) liftOff(); }
  else if (pl.air) fly(dt, jump, dx, dz, m);
  else { pl.vx = lerp(pl.vx, dx * w, k); pl.vz = lerp(pl.vz, dz * w, k); }
  pl.x += pl.vx * dt; pl.z += pl.vz * dt; if (m > .1 && pl.stagger <= 0 && pl.crouch <= 0) pl.yaw = turn(pl.yaw, Math.atan2(dx, dz), dt * TUNE.legTurn);
  if (G.endless) { const l = Math.hypot(pl.x, pl.z); if (l > LAKE) { pl.x *= LAKE / l; pl.z *= LAKE / l; } } else { pl.x = clamp(pl.x, -HALF + 1, HALF + 1); pl.z = clamp(pl.z, -END - 20, 12); }
  pushOut(pl, 1.8, b => { if (b.kind === 'house') hurtBlock(b, 260 * dt); });
  if (pl.y < 3) for (const t of trees) if (t.live && !t.f && Math.abs(t.x - pl.x) < 1.7 && Math.abs(t.z - pl.z) < 1.7) fell(t, pl.x, pl.z);
  if (play) {
    findAim(); pl.aim = turn(pl.aim, Math.atan2(aim.x - pl.x, aim.z - pl.z), dt * (pl.beam > 0 ? .75 : TUNE.torsoTurn));
    // Guns shoot where the torso points, which lags behind the cursor
    { const d = Math.hypot(aim.x - pl.x, aim.z - pl.z); aim.gx = pl.x + Math.sin(pl.aim) * d; aim.gz = pl.z + Math.cos(pl.aim) * d; }
    // Chainguns
    const trig = (ptr.l || (touch.on && Math.hypot(touch.ax, touch.ay) > .35)) && !pl.jam && pl.beam <= 0; pl.spin = clamp(pl.spin + (trig ? dt / TUNE.gunSpin : -dt / 1.3), 0, 1); pl.gunT -= dt; const rate = lerp(TUNE.gunSlow, TUNE.gunRate, pl.spin ** 1.5); Sound.motor(pl.spin, trig);
    if (trig && pl.spin > .1) { while (pl.gunT <= 0) {
      pl.gunT += 1 / rate; pl.gunSide ^= 1; pl.heat += TUNE.gunHeat; const p = muzzle(pl.gunSide ? 2.5 : -2.5, 0, 3), d = Math.hypot(aim.gx - p.x, aim.gz - p.z), j = d * .02;
      fire('gun', p.x, p.y, p.z, aim.gx + rnd(-j, j), aim.y, aim.gz + rnd(-j, j), 105, { mine: 1, dmg: TUNE.gunDmg, life: .7 }); const fx = Math.sin(pl.aim), fz = Math.cos(pl.aim), sd = pl.gunSide ? 1 : -1;
      for (let i = 0; i < 4; i++) glow.add({ x: p.x + fx * i * .75, y: p.y, z: p.z + fz * i * .75, vx: fx * 9, vy: 0, vz: fz * 9, life: .05 + rnd(.04), s: 1.05 - i * .23, c: Cc.hot, c2: Cc.fire }); if (Math.random() < .5) puff.add({ x: p.x, y: p.y + .2, z: p.z, vx: fx * 3, vy: 2, vz: fz * 3, life: .5, s: .4, c: Cc.smoke2, c2: Cc.snow2, drag: 2 });
      const q = muzzle(sd * 2.9, .3, .6); chip.add({ x: q.x, y: q.y, z: q.z, vx: fz * sd * rnd(4, 7), vy: rnd(5, 8), vz: -fx * sd * rnd(4, 7), life: 1.1, s: .24, c: Cc.yel, g: 26, spin: 20 }); pl.recoil = Math.min(.05, pl.recoil + .018); pl.kick[pl.gunSide] = 1; flash(p.x, p.y, p.z, 60, '#ffcf6a', 22); Sound.gun(rate);
      if (pl.heat >= 1) { pl.jam = true; Sound.overheat(); for (const q of [-2.5, 2.5]) { const v = muzzle(q, .1, 2.2); for (let i = 0; i < 9; i++) puff.add({ x: v.x + rnd(-.3, .3), y: v.y, z: v.z + rnd(-.3, .3), vx: rnd(-3, 3), vy: rnd(2, 7), vz: rnd(-3, 3), life: rnd(.7, 1.3), s: rnd(.35, .65), c: Cc.snow, c2: Cc.snow2, drag: 2, grow: 1 }); } break; } } }
    else { pl.gunT = Math.max(pl.gunT, 0); pl.heat = Math.max(0, pl.heat - TUNE.gunCool * dt); if (pl.jam && pl.heat < .25) pl.jam = false; }
    if (pl.jam && Math.random() < .3) { const p = muzzle(rnd() < .5 ? 2.5 : -2.5, .2, 2.6); puff.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 3, vz: 0, life: .7, s: .35, c: Cc.snow, c2: Cc.smoke2 }); }
    // Rockets: each one locks a different target near the aim point
    if ((ptr.r || keys.KeyE || touch.rk) && pl.rk >= TUNE.rockets && !pl.salvo) { pl.salvo = TUNE.rockets; pl.salvoT = 0; pl.locks = []; }
    if (pl.salvo) { pl.salvoT -= dt; if (pl.salvoT <= 0) { pl.salvoT = TUNE.rocketGap; pl.locks = pl.locks.filter(f => f.hp > 0);
      if (!pl.locks.length) pl.locks = foes.filter(f => Math.hypot(f.x - aim.x, f.z - aim.z) < 12 && Math.hypot(f.x - pl.x, f.z - pl.z) < 48).sort((a, b) => (b === aim.foe) - (a === aim.foe) || !!b.k.armoured - !!a.k.armoured || b.k.hp - a.k.hp).slice(0, 6).flatMap(f => Array(clamp(Math.ceil(f.hp / TUNE.rocketDmg), 1, 8)).fill(f));
      const i = TUNE.rockets - pl.salvo--, s = i % 2 ? 1 : -1, p = muzzle(s * 2.25 + (i % 4 < 2 ? .3 : -.3), 2.7, .9), q = muzzle(s * (2.6 + i * .12), 5.4, 5), to = pl.locks.shift() || null;
      fire('rocket', p.x, p.y, p.z, q.x, q.y, q.z, 17, { mine: 1, dmg: TUNE.rocketDmg, splash: TUNE.rocketSplash, size: 1.9, big: 1.1, life: 3, to, gx: aim.x + rnd(-3, 3), gz: aim.z + rnd(-3, 3) }); pl.rk--; pl.recoil = .11; { const b = muzzle(s * 2.25, 2.7, -1.4), bx = Math.sin(pl.aim), bz = Math.cos(pl.aim); for (let n = 0; n < 5; n++) puff.add({ x: b.x, y: b.y, z: b.z, vx: -bx * rnd(4, 11) + rnd(-2, 2), vy: rnd(-1, 3), vz: -bz * rnd(4, 11) + rnd(-2, 2), life: rnd(.5, 1), s: rnd(.5, .9), c: Cc.snow, c2: Cc.smoke2, drag: 3, grow: 1 }); glow.add({ x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 0, life: .1, s: 1.3, c: Cc.hot, c2: Cc.fire }); flash(p.x, p.y, p.z, 130, '#ffb35a', 14); } Sound.rocket(); if (!pl.salvo) { pl.rk = 0; pl.rkT = 0; } } }
    else if (pl.rk < TUNE.rockets) { pl.rkT += dt; pl.rk = pl.rkT / TUNE.rocketReload * TUNE.rockets; if (pl.rk >= TUNE.rockets) pl.rk = TUNE.rockets; }
    // Laser: hold to charge, release at full to fire
    const want = keys.Space || touch.laser; pl.cool = Math.max(0, pl.cool - dt);
    if (pl.beam <= 0) {
      if (want && pl.cool <= 0) { const was = pl.charge; pl.charge = Math.min(1, pl.charge + dt / TUNE.laserCharge); shake = Math.max(shake, pl.charge * .12); if (was < 1 && pl.charge >= 1) Sound.good(); const p = muzzle(0, .5, MP.laserTip + .1), a = rnd(TAU), b = rnd(-1, 1), r = 2 + pl.charge; glow.add({ x: p.x + Math.cos(a) * r, y: p.y + b * 1.5, z: p.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 3.4, vy: -b * 5, vz: -Math.sin(a) * r * 3.4, life: .28, s: .2 + pl.charge * .1, c: Cc.laser }); }
      else if (pl.charge >= 1 && pl.air) { /* the laser waits for both feet on the ground */ }
      else if (pl.charge >= 1) { pl.beam = TUNE.laserTime; pl.charge = 0; pl.recoil = .34; pl.vx -= Math.sin(pl.aim) * 9; pl.vz -= Math.cos(pl.aim) * 9; shake = Math.max(shake, 1.3); G.flash = 1; G.stop = .07; ring(pl.x, pl.z, 15, .5); snowPuff(pl.x, pl.z, 26, 1.1, 15); Sound.blast(); } else pl.charge = Math.max(0, pl.charge - dt * 1.5);
    }
  }
  tickTesla(dt, play && (keys.KeyQ || touch.zap)); tickShield(play || pl.shield > 0 ? dt : 0, play && (keys.KeyR || touch.shield));
  if (pl.beam > 0) { pl.beam -= dt; fireBeam(dt); if (pl.beam <= 0) pl.cool = TUNE.laserCool; } else beamA.visible = beamB.visible = false;
  Sound.laser(!play ? 0 : pl.beam > 0 ? 2 : pl.charge);
  chargeOrb.visible = pl.charge > .03; if (chargeOrb.visible) { chargeOrb.position.copy(muzzle(0, .5, MP.laserTip + .2)); chargeOrb.scale.setScalar(.25 + pl.charge * .75 + (pl.charge >= 1 ? Math.sin(G.t * 40) * .14 : 0)); lamps[2].position.copy(chargeOrb.position); lamps[2].color.copy(Cc.laser); lamps[2].intensity = pl.charge * 90; lamps[2].fade = 9; }
  lens.scale.setScalar(pl.cool > 0 ? .16 : .3 + pl.charge * .25);
}
/* ---------- Energy shield: a hexagon-panelled bubble that soaks up most of the damage ---------- */
const bubble = (() => {
  const g = new T.IcosahedronGeometry(1, 6), n = g.attributes.position.count, bary = new Float32Array(n * 3); for (let i = 0; i < n; i++) bary[i * 3 + i % 3] = 1; g.setAttribute('bary', new T.BufferAttribute(bary, 3));
  const m = new T.Mesh(g, new T.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { col: { value: new T.Color('#6ccbff') }, lit: { value: new T.Color('#e6f9ff') }, a: { value: 1 }, t: { value: 0 }, hits: { value: [...Array(6)].map(() => new T.Vector4(0, 1, 0, 9)) } },
    vertexShader: 'attribute vec3 bary; varying vec3 vB, vP, vN; void main() { vB = bary; vP = normalize(position); vN = normalize(normalMatrix * vP); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform vec3 col, lit; uniform float a, t; uniform vec4 hits[6]; varying vec3 vB, vP, vN;
      void main() {
        float hi = max(vB.x, max(vB.y, vB.z)), lo = min(vB.x, min(vB.y, vB.z)), gap = hi - (1. - hi - lo);
        float edge = 1. - smoothstep(.0, .11, gap), rim = pow(1. - abs(normalize(vN).z), 2.2);
        float sweep = smoothstep(.86, 1., sin(vP.y * 5. - t * 3.2)), wave = 0.;
        for (int i = 0; i < 6; i++) { float d = acos(clamp(dot(vP, hits[i].xyz), -1., 1.)), k = hits[i].w; float f = max(0., 1. - k / .55); wave += f * (exp(-pow((d - k * 2.6) * 7., 2.)) + .8 * exp(-d * d * 9.) * f); }
        wave = min(wave, 1.3);
        float o = .21 + rim * .72 + edge * (.17 + sweep * .3 + wave * .5) + sweep * .05 + wave * .5;
        gl_FragColor = vec4(mix(col, lit, clamp(rim * .45 + edge * .35 + wave * .8, 0., 1.)), min(.95, o) * a);
        #include <colorspace_fragment>
      }` })); m.visible = false; m.renderOrder = 6; m.frustumCulled = false; scene.add(m); return m;
})(), SHR = 6.6, sheltered = p => pl.shield > 0 && !pl.dead && Math.hypot(p.x - pl.x, p.z - pl.z, pl.y + 2.5) < SHR; let hitN = 0, hitT = 0;
function shieldHit(d, x, z) {
  if (hitT > 0 && d < 3) return; hitT = .07; const dx = x - pl.x, dz = z - pl.z, l = Math.hypot(dx, dz), a = l > .1 ? Math.atan2(dx, dz) : rnd(TAU), y = rnd(-.15, .6), h = Math.sqrt(1 - y * y), nx = Math.sin(a) * h, nz = Math.cos(a) * h; bubble.material.uniforms.hits.value[hitN++ % 6].set(nx, y, nz, 0);
  const c = bubble.position; for (let i = 0; i < (d > 2 ? 14 : 4); i++) glow.add({ x: c.x + nx * SHR, y: c.y + y * SHR, z: c.z + nz * SHR, vx: nx * rnd(2, 9) + rnd(-5, 5), vy: rnd(0, 7), vz: nz * rnd(2, 9) + rnd(-5, 5), life: rnd(.15, .45), s: rnd(.08, .2), c: Cc.volt, c2: Cc.volt2, g: 16 }); Sound.shieldHit(d);
}
const shieldBurst = (n, v) => { const c = bubble.position; for (let i = 0; i < n; i++) { const y = rnd(-.5, 1), a = rnd(TAU), h = Math.sqrt(1 - y * y), nx = Math.cos(a) * h, nz = Math.sin(a) * h; glow.add({ x: c.x + nx * SHR, y: c.y + y * SHR, z: c.z + nz * SHR, vx: nx * v, vy: y * v + 1, vz: nz * v, life: rnd(.25, .6), s: rnd(.1, .24), c: Cc.volt, c2: Cc.volt2, g: 7 }); } };
function tickShield(dt, want) {
  const u = bubble.material.uniforms; hitT -= dt;
  if (want && !pl.dead && pl.shield <= 0 && pl.shieldCool <= 0) { pl.shield = TUNE.shieldTime; bubble.position.set(pl.x, pl.y + 3.5, pl.z); shieldBurst(40, 5); ring(pl.x, pl.z, 10, .45, pl.y); flash(pl.x, pl.y + 5, pl.z, 170, '#7fd4ff', 4); shake = Math.max(shake, .15); Sound.shield(true); }
  if (pl.shield > 0) { pl.shield = Math.max(0, pl.shield - dt); if (pl.shield <= 0) { pl.shieldCool = TUNE.shieldCool; shieldBurst(60, 8); Sound.shield(false); } } else pl.shieldCool = Math.max(0, pl.shieldCool - dt);
  const on = pl.shield > 0 && !pl.dead; if (on) { const age = TUNE.shieldTime - pl.shield, k = Math.min(1, age / .28), pop = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; bubble.position.set(pl.x, pl.y + 3.5, pl.z); bubble.scale.setScalar(SHR * Math.max(.05, pop)); u.a.value = pl.shield < 1 ? .55 + .45 * Math.sign(Math.sin(pl.shield * 34)) * (1 - pl.shield) + .45 * pl.shield : 1; }
  bubble.visible = on; u.t.value = G.t; for (const h of u.hits.value) h.w += dt;
}

/* ---------- Tesla coil: lightning that jumps from enemy to enemy ---------- */
const boltIn = new T.InstancedMesh(box, new T.MeshBasicMaterial({ color: '#d8f6ff', transparent: true, fog: false }), 900), boltOut = new T.InstancedMesh(box, new T.MeshBasicMaterial({ color: '#1a62ff', transparent: true, opacity: .55, depthWrite: false, fog: false }), 900); boltIn.frustumCulled = boltOut.frustumCulled = false; boltIn.count = boltOut.count = 0; boltOut.renderOrder = 4; boltIn.renderOrder = 5; scene.add(boltIn, boltOut);
Cc.volt = new T.Color('#e6fbff'); Cc.volt2 = new T.Color('#2f8dff'); let dim = 0, arcT = 0, arcN = 0; const JA = new T.Vector3(), JB = new T.Vector3();
function boltSeg(a, b, w) { if (arcN >= 900) return; D.position.copy(a).add(b).multiplyScalar(.5); D.up.set(0, 1, 0); D.lookAt(b); const l = a.distanceTo(b) + w * .6; D.scale.set(w, w, l); D.updateMatrix(); boltIn.setMatrixAt(arcN, D.matrix); D.scale.set(w * 3.6, w * 3.6, l); D.updateMatrix(); boltOut.setMatrixAt(arcN++, D.matrix); }
// A jagged bolt that bows upward, with forks that peter out
function bolt(a, b, w, forks = 1) {
  const len = a.distanceTo(b), n = clamp(Math.ceil(len / .8), 3, 26), amp = Math.min(1.15, .22 + len * .06), p = a.clone(), q = new T.Vector3(); let ox = 0, oy = 0, oz = 0;
  for (let i = 1; i <= n; i++) { const t = i / n, k = i === n ? 0 : 1; ox = ox * .55 + rnd(-amp, amp); oy = oy * .55 + rnd(-amp, amp); oz = oz * .55 + rnd(-amp, amp); q.lerpVectors(a, b, t); q.x += ox * k; q.z += oz * k; q.y = Math.max(.15, q.y + oy * k + Math.sin(t * Math.PI) * len * .06); boltSeg(p, q, w * rnd(.7, 1.2)); if (forks && k && Math.random() < .2) { JB.set(q.x + rnd(-2, 2), Math.max(.1, q.y + rnd(-2.2, .8)), q.z + rnd(-2, 2)); bolt(q.clone(), JB.clone(), w * .5, 0); } p.copy(q); }
}
function tickTesla(dt, want) {
  const on = G.sand && want && !pl.dead && (pl.arc ? pl.volt > 0 : pl.volt > .2); if (on !== pl.arc) { pl.arc = on; Sound.tesla(on); if (on) { shake = Math.max(shake, .3); arcT = 0; } }
  // The daylight dips while the coil fires, so the arcs stand out
  if (G.sand) { dim = lerp(dim, on && !calm ? 1 : 0, 1 - Math.exp(-dt * (on ? 14 : 5))); sun.intensity = air.li * (1 - dim * .5); sky.intensity = air.si * (1 - dim * .32); } else dim = 0;
  const glowUp = on ? 1.35 : pl.volt * (pl.volt > .2 ? 1 : .5); halo.forEach(h => { h.material.opacity = Math.min(.6, h.userData.a * glowUp * (1 + Math.sin(G.t * (on ? 60 : 5)) * .18)); h.visible = glowUp > .02; });
  tube.visible = glowUp > .02; tube.material.color.setRGB(.02 + glowUp * .3, .12 + glowUp * .72, .3 + glowUp * .75);
  // At rest, little arcs crawl round the ring and drip blue sparks
  if (!on) {
    pl.volt = Math.min(1, pl.volt + dt / TUNE.teslaLoad); torus.material.emissiveIntensity = pl.volt * (1.15 + Math.sin(G.t * 5) * .12) + (Math.random() < .06 ? .5 : 0); arcT -= dt; if (!G.sand || pl.volt < .15) { boltIn.count = boltOut.count = 0; return; } if (arcT > 0) return;
    arcT = .05; arcN = 0; const ringAt = (a, k, y) => torus.localToWorld(new T.Vector3(Math.cos(a) * k, y, Math.sin(a) * k));
    for (let i = 0; i < 3; i++) if (Math.random() < .35 + pl.volt * .4) { const a = rnd(TAU), b = a + rnd(.5, 1.5) * (i % 2 ? 1 : -1), p = ringAt(a, .84, rnd(-.05, .2)), q = i ? ringAt(b, .86, rnd(-.1, .3)) : ringAt(b, rnd(.3, .5), -rnd(.5, .95)), mid = p.clone().lerp(q, .5); mid.x += rnd(-.28, .28); mid.y += rnd(0, .4); mid.z += rnd(-.28, .28); boltSeg(p, mid, .055); boltSeg(mid, q, .045);
      for (let n = 0; n < 3; n++) if (Math.random() < .8) glow.add({ x: q.x, y: q.y, z: q.z, vx: Math.cos(b) * rnd(1, 4.5), vy: rnd(1, 5), vz: Math.sin(b) * rnd(1, 4.5), life: rnd(.3, .7), s: rnd(.09, .19), c: Cc.volt, c2: Cc.volt2, g: 15 }); }
    boltIn.count = boltOut.count = arcN; boltIn.instanceMatrix.needsUpdate = boltOut.instanceMatrix.needsUpdate = true; return;
  }
  pl.volt = Math.max(0, pl.volt - dt / TUNE.teslaTime); torus.material.emissiveIntensity = 1.7 + Math.sin(G.t * 90) * .5;
  // First the enemy nearest the crosshair, then whoever is closest to the last one hit. Tanks are insulated: the lightning ignores them
  const chain = [], R = TUNE.teslaReach, far = f => Math.hypot(f.x - pl.x, f.z - pl.z) - f.r; let at = null, best = 1e9;
  for (const f of foes) { if (f.hp <= 0 || f.kind === 'tank' || far(f) > R) continue; const w = f === aim.foe ? -1 : Math.hypot(f.x - aim.x, f.z - aim.z); if (w < best && w < 11) { best = w; at = f; } }
  while (at && chain.length < TUNE.teslaHops) { chain.push(at); const o = at; at = null; best = TUNE.teslaJump; for (const f of foes) { if (f.hp <= 0 || f.kind === 'tank' || chain.includes(f)) continue; const w = Math.hypot(f.x - o.x, f.z - o.z) - f.r * .7; if (w < best) { best = w; at = f; } } }
  torus.getWorldPosition(JA); const pts = [JA.clone()], mid = f => new T.Vector3(f.x, f.y + Math.min(f.k.top * .6, 4.4), f.z);
  if (chain.length) chain.forEach(f => pts.push(mid(f))); else { const d = Math.hypot(aim.x - pl.x, aim.z - pl.z) || 1, k = Math.min(1, 15 / d), x = pl.x + (aim.x - pl.x) * k, z = pl.z + (aim.z - pl.z) * k, b = blocks.find(b => b.kind !== 'rock' && Math.abs(b.x - x) < b.hw + 1 && Math.abs(b.z - z) < b.hd + 1); pts.push(new T.Vector3(x, b ? b.h * .6 : .1, z)); if (b) hurtBlock(b, TUNE.teslaDps * .5 * dt); }
  arcT -= dt; if (arcT <= 0) {
    arcT = .038; arcN = 0; for (let i = 1; i < pts.length; i++) { const w = .1 * .95 ** i; bolt(pts[i - 1], pts[i], w); if (i === 1) bolt(pts[0], pts[1], w * .6, 0); }
    // Loose arcs crawl over the coil and the struck machines
    for (let i = 0; i < 2; i++) { const a = rnd(TAU); JB.set(JA.x + Math.cos(a) * rnd(1, 2), JA.y - rnd(.3, 2.2), JA.z + Math.sin(a) * rnd(1, 2)); bolt(JA, JB, .05, 0); } for (const f of chain) if (f.kind !== 'soldier') for (let i = 0; i < 2; i++) { const a = rnd(TAU), b = a + rnd(1, 2.4), h = f.y + rnd(.6, f.k.top); JB.set(f.x + Math.cos(b) * f.r * .9, Math.max(.2, h + rnd(-1, .8)), f.z + Math.sin(b) * f.r * .9); bolt(new T.Vector3(f.x + Math.cos(a) * f.r * .9, h, f.z + Math.sin(a) * f.r * .9), JB, .06, 0); }
    boltIn.count = boltOut.count = arcN; boltIn.instanceMatrix.needsUpdate = boltOut.instanceMatrix.needsUpdate = true;
    const e = pts[1 + Math.floor(rnd(pts.length - 1))]; flash(e.x, e.y + 1.5, e.z, 70, '#4aa0ff', 14); lamps[2].position.copy(JA); lamps[2].color.set('#6cc4ff'); lamps[2].intensity = rnd(30, 90); lamps[2].fade = 12; const g = pts[pts.length - 1]; if (Math.random() < .3) scorch(g.x + rnd(-1, 1), g.z + rnd(-1, 1), rnd(.5, 1), 1.5);
  }
  chain.forEach((f, i) => { const p = pts[i + 1]; f.shock = Math.max(f.shock || 0, f.kind === 'soldier' ? .5 : .9); f.awake = true; for (let n = 0; n < 2; n++) if (Math.random() < dt * 40) glow.add({ x: p.x + rnd(-.6, .6), y: p.y + rnd(-.5, .5), z: p.z + rnd(-.6, .6), vx: rnd(-7, 7), vy: rnd(1, 8), vz: rnd(-7, 7), life: rnd(.12, .35), s: rnd(.08, .2), c: Cc.volt, c2: Cc.volt2, g: 22 });
    const k = heavy(f) ? .7 : f.kind === 'soldier' ? .4 : f.k.armoured ? .8 : 1; hurtFoe(f, TUNE.teslaDps * k * .92 ** i * dt, 0, 0, 'burn'); if (f.hp <= 0) Sound.zap(far(f)); });
  shake = Math.max(shake, .07);
}

/* ---------- The enemy mech ---------- */
const beamC = new T.Mesh(beamA.geometry, new T.MeshBasicMaterial({ color: '#fff0e0', fog: false })), beamD = new T.Mesh(beamA.geometry, new T.MeshBasicMaterial({ color: '#ff5a1e', transparent: true, opacity: .5, fog: false, depthWrite: false, side: T.DoubleSide })); beamC.visible = beamD.visible = false; scene.add(beamC, beamD);
const BIG = 1.16, foeKit = (() => { const dye = g => { const o = g.clone(), c = o.attributes.color = g.attributes.color.clone(), a = c.array; for (let i = 0; i < a.length; i += 3) { const [r, q, b] = [a[i], a[i + 1], a[i + 2]]; if (r > b * 3 && q > r * .3 && r > .2) { a[i] = r * .36; a[i + 1] = r * .022; a[i + 2] = r * .026; } else if (b > r && r < .4) { a[i] = r * .62; a[i + 1] = q * .56; a[i + 2] = b * .55; } } return o; }; const o = {}; for (const k of ['torso', 'barrels', 'hips', 'thigh', 'shin', 'foot', 'missile']) o[k] = dye(MP[k]);
  // Its own silhouette: swept horns, shoulder spikes and a jagged brow
  const { P } = MP.kit, sp = (x, y, z, l, rx, rz, c = '#d9d2c4') => M.C(.02, .17, l, 7, x, y, z, c, rx, 0, rz); o.crown = M.merge([...[-1, 1].flatMap(s => [sp(s * .95, 3.05, .5, 1.7, .75, -s * .5), sp(s * 1.25, 2.6, .9, .9, 1.1, -s * .7), ...[0, 1, 2].map(i => sp(s * (3.25 + i * .02), 3.1 - i * .55, -.3, .9, 0, -s * 1.15)), P(.16, 1.7, .9, s * 1.55, 3.3, -1.1, '#5c1210', { b: .03, r: [-.4, 0, -s * .25], td: .3 })]), P(1.7, .2, .5, 0, 2.28, 1.25, '#241a20', { b: .04, r: [.5, 0, 0] })]); return o; })();
function assemble(f) {
  const add = (g, to, x = 0, y = 0, z = 0) => part(g, to, x, y, z, plate); f.g.scale.setScalar(BIG); f.torso = add(foeKit.torso, f.g); add(foeKit.crown, f.torso); f.guns = [-1, 1].map(s => add(foeKit.barrels, f.torso, s * 2.5, 0, 1.35)); f.racks = [...Array(8).keys()].map(i => add(foeKit.missile, f.torso, (i % 2 ? 1 : -1) * 2.3 + (i % 4 < 2 ? .3 : -.3), 2.76 + (i < 4 ? .23 : -.23), .86));
  f.lens = lit(ico, f.torso, 0, .5, MP.laserTip, '#ff5a1e'); f.lens.scale.setScalar(.3); for (const s of [-1, 1]) lit(bulb, f.torso, s * .36, 1.78, 1.62, '#ff2a12').scale.set(.24, .1, .08); f.hips = add(foeKit.hips, f.g);
  f.feet = [-1, 1].map(s => ({ s, x: f.x - s * 1.3 * BIG, y: 0, z: f.z, t: 1, yaw: 0, thigh: add(foeKit.thigh, f.g), shin: add(foeKit.shin, f.g), foot: add(foeKit.foot, f.g) })); Object.assign(f, { wait: 0, next: 0, dip: 0, dipV: 0, sway: 0, spin: 0, act: '', at: 0, turnN: 0, cd: 2, kick: 0 });
}
const from2 = (f, x, y, z) => f.torso.localToWorld(new T.Vector3(x, y, z));
// It fights with your own weapons: chainguns, rocket salvo, jump attack and, once hurt, the laser
function duel(f, d, dx, dz, to, dt) {
  const ux = dx / d, uz = dz / d, rage = f.hp < f.k.hp * .5, side = Math.sin(G.t * .23 + f.off) > 0 ? 1 : -1; f.at -= dt; f.run = 1;
  if (f.act !== 'jump') { f.x = clamp(f.x, -22, 22); f.z = Math.min(f.z, -(WALL + 14)); }
  const track = f.act === 'beam' ? .42 : f.act === 'charge' ? .9 : f.act === 'guns' ? 1 : 2.2; f.tyaw = turn(f.tyaw, to, dt * track); const sx = Math.sin(f.tyaw), sz = Math.cos(f.tyaw);
  if (!f.act) {
    if (rage && !f.rage) { f.rage = true; f.turnN = 2; f.cd = Math.min(f.cd, .5); say('Its laser is charging', 'Walk across the beam, not along it.'); Sound.roar(); }
    if (f.cd < 0) { f.turnN++; const n = f.turnN % (rage ? 4 : 3); f.act = n === 1 ? 'guns' : n === 2 ? 'rockets' : n === 0 ? 'jump' : 'charge'; if (f.act === 'jump' && d > 32) f.act = 'rockets';
      if (f.act === 'guns') { f.at = rage ? 3.6 : 3; f.bt = .9; Sound.servo(); } if (f.act === 'rockets') { f.at = 3; f.bt = .8; f.left = rage ? 8 : 6; } if (f.act === 'charge') { f.at = 1.9; Sound.warn(); }
      if (f.act === 'jump') { f.at = 0; f.sx = f.x; f.sz = f.z; const k = Math.max(0, d - 1) / d; f.lx = clamp(f.x + dx * k + pl.vx * .8, -22, 22); f.lz = Math.min(f.z + dz * k + pl.vz * .8, -(WALL + 12)); strike(f.lx, f.lz, 6.2, 26, 1.75); strikes[strikes.length - 1].fell = 1; Sound.jets(true); snowPuff(f.x, f.z, 26, 1.1, 14); ring(f.x, f.z, 9, .4); plume(f.x, .5, f.z, 1.2); } }
    if (d > 17) return [ux, uz]; if (d < 11) return [-ux, -uz]; return [uz * side * .8, -ux * side * .8];
  }
  if (f.act === 'guns') {
    f.bt -= dt; f.spin = Math.min(1, f.spin + dt / .9); if (f.bt < 0) { f.bt = .062; f.gs = f.gs ? 0 : 1; const p = from2(f, f.gs ? 2.5 : -2.5, 0, 3); for (let i = 0; i < 3; i++) glow.add({ x: p.x + sx * i * .7, y: p.y, z: p.z + sz * i * .7, vx: sx * 8, vy: 0, vz: sz * 8, life: .06, s: 1 - i * .24, c: Cc.hot, c2: Cc.fire }); flash(p.x, p.y, p.z, 60, '#ffb06a', 22); chip.add({ x: p.x - sx * 2, y: p.y, z: p.z - sz * 2, vx: rnd(-6, 6), vy: rnd(4, 7), vz: rnd(-6, 6), life: 1, s: .24, c: Cc.yel, g: 26, spin: 20 }); const j = d * .045; fire('rifle', p.x, p.y, p.z, f.x + sx * d + rnd(-j, j), 2.8 + pl.y * .6, f.z + sz * d + rnd(-j, j), 58, { dmg: .85, life: .8 }); Sound.gun(16, 'foe', .6 * Math.max(.3, 1 - d / 70)); }
    if (f.at < 0) { f.act = ''; f.cd = rage ? .9 : 1.5; } return [uz * side * .45, -ux * side * .45];
  }
  if (f.act === 'rockets') {
    f.bt -= dt; if (f.bt < 0 && f.left > 0) { f.bt = .2; const i = --f.left, s = i % 2 ? 1 : -1, p = from2(f, s * 2.3, 2.8, 1.4), t = d / 42 * .6, j = 1.2 + i * .3; f.racks[i].visible = false; fire('hvar', p.x, p.y, p.z, pl.x + pl.vx * t + rnd(-j, j), 2.4 + pl.y * .7, pl.z + pl.vz * t + rnd(-j, j), 17, { dmg: 9, splash: 2.4, size: 1.4, big: 1.2, life: 2.4 }); f.kick = .5; flash(p.x, p.y, p.z, 170, '#ffb45a', 9); Sound.heliRocket(d); for (let n = 0; n < 8; n++) puff.add({ x: p.x - sx * 2.6, y: p.y, z: p.z - sz * 2.6, vx: -sx * rnd(4, 13) + rnd(-2, 2), vy: rnd(-1, 2), vz: -sz * rnd(4, 13) + rnd(-2, 2), life: rnd(.6, 1.2), s: rnd(.5, .9), c: Cc.snow, c2: Cc.smoke2, drag: 3, grow: 1 }); }
    if (f.at < 0) { f.act = ''; f.cd = rage ? 1 : 1.6; f.racks.forEach(r => r.visible = true); } return [0, 0];
  }
  if (f.act === 'jump') {
    // Up, across and down onto the marked circle
    f.jt = (f.jt || 0) + dt / 1.75; const q = Math.min(1, f.jt), e = q * q * (3 - 2 * q); f.x = lerp(f.sx, f.lx, e); f.z = lerp(f.sz, f.lz, e); f.y = Math.max(.01, Math.sin(Math.min(1, q ** .8) * Math.PI) * 11); f.vx = f.vz = 0; if (q < .6) for (const s of [-.55, .55]) { const p = from2(f, s, -.6, -2.7); for (let n = 0; n < 2; n++) glow.add({ x: p.x, y: p.y - n * .5, z: p.z, vx: rnd(-1, 1), vy: -18, vz: rnd(-1, 1), life: rnd(.08, .17), s: .75, c: Cc.hot, c2: Cc.ember }); if (Math.random() < .6) smoke.add({ x: p.x, y: p.y - 1.4, z: p.z, vx: rnd(-1, 1), vy: rnd(-6, -2), vz: rnd(-1, 1), life: rnd(1, 1.8), s: rnd(.5, .9), c: Cc.snow, c2: Cc.smoke2, drag: 1.6, grow: 1 }); } else if (!f.cut) { f.cut = 1; Sound.jets(false); }
    if (q >= 1) { f.y = 0; f.jt = 0; f.cut = 0; f.act = ''; f.cd = rage ? 1.3 : 2; f.dipV = -12; f.feet.forEach(o => { o.x = f.x + Math.cos(f.yaw) * o.s * 1.35 * BIG; o.z = f.z - Math.sin(f.yaw) * o.s * 1.35 * BIG; o.t = 1; o.y = 0; }); f.wait = .6; Sound.land(); shake = Math.max(shake, 1.2); ring(f.x, f.z, 13, .5); snowPuff(f.x, f.z, 34, 1.2, 17); for (const p of pals.slice()) { const q2 = Math.hypot(p.x - f.x, p.z - f.z); if (q2 < 5) hurtPal(p, p.kind === 'tank' ? 90 : 99, (p.x - f.x) * 3, (p.z - f.z) * 3); } } return [0, 0];
  }
  if (f.act === 'charge') { const p = from2(f, 0, .5, MP.laserTip + .1), a = rnd(TAU), r = 2.6; glow.add({ x: p.x + Math.cos(a) * r, y: p.y + rnd(-1.5, 1.5), z: p.z + Math.sin(a) * r, vx: -Math.cos(a) * r * 3.4, vy: 0, vz: -Math.sin(a) * r * 3.4, life: .28, s: .3, c: Cc.fire }); f.lens.scale.setScalar(.3 + (1.9 - f.at) * .45); if (f.at < 0) { f.act = 'beam'; f.at = 1.9; Sound.blast(); G.flash = .5; ring(f.x, f.z, 13, .4); shake = Math.max(shake, .9); f.kick = 1; } return [0, 0]; }
  // The beam sweeps after you slower than you can walk out of it
  const p = from2(f, 0, .5, MP.laserTip), L = 46, ex = f.x + sx * L, ez = f.z + sz * L, w = .8 * Math.min(1, f.at * 3) * (1 + Math.sin(G.t * 70) * .16); V.set(ex, 1, ez); const len = p.distanceTo(V); for (const [b, k] of [[beamC, 1], [beamD, 2.5]]) { b.visible = true; b.position.copy(p); b.lookAt(V); b.scale.set(w * k, w * k, len); }
  if (segDist(pl.x, pl.z, f.x, f.z, ex, ez) < 2.3 && pl.y < 5) { hurtPlayer(34 * dt, f.x, f.z); shake = Math.max(shake, .5); glow.add({ x: pl.x + rnd(-1, 1), y: rnd(2, 5), z: pl.z + rnd(-1, 1), vx: rnd(-8, 8), vy: rnd(2, 9), vz: rnd(-8, 8), life: .3, s: .4, c: Cc.hot, c2: Cc.ember }); } for (const q of pals.slice()) if (segDist(q.x, q.z, f.x, f.z, ex, ez) < q.r + 1) hurtPal(q, 160 * dt, sx * 9, sz * 9);
  for (let i = 0; i < 6; i++) { const r = rnd(5, L), x = f.x + sx * r, z = f.z + sz * r; glow.add({ x: x + rnd(-.5, .5), y: .3, z: z + rnd(-.5, .5), vx: rnd(-2, 2), vy: rnd(2, 8), vz: rnd(-2, 2), life: rnd(.2, .5), s: rnd(.3, .7), c: Cc.hot, c2: Cc.ember }); if (!i && Math.random() < dt * 20) scorch(x, z, 1.9, 5, 1.6, f.tyaw); }
  if (f.at < 0) { f.act = ''; f.cd = 2.2; beamC.visible = beamD.visible = false; f.lens.scale.setScalar(.3); } return [0, 0];
}
function thud(f, o) { o.y = 0; mark(o.x, o.z, 1.15, 1.65, o.yaw); snowPuff(o.x, o.z, 9, .8, 6); f.dipV -= 3.4; const d = Math.hypot(f.x - pl.x, f.z - pl.z); if (d < 40 && G.mode === 'play') { Sound.step(clamp(1 - d / 45, .2, .8)); shake = Math.max(shake, .1); } for (const p of pals.slice()) if (p.kind === 'soldier' && Math.hypot(p.x - o.x, p.z - o.z) < 2.2) hurtPal(p, 99); }
// Same two-bone walk as the player's mech, worked out at the enemy's own scale
function march(f, dt) {
  const S = BIG, SW = .8, PL = .28, fx = Math.sin(f.yaw), fz = Math.cos(f.yaw), sp = Math.hypot(f.vx, f.vz), lead = SW / 2 + PL, w = 1.35 * S; let swing = 0; f.wait -= dt;
  f.feet.forEach((o, i) => { const hx = f.x + fz * o.s * w, hz = f.z - fx * o.s * w, b = f.feet[1 - i];
    if (f.y > 0) { const k = 1 - Math.exp(-dt * 8); o.x = lerp(o.x, hx - fx * (.8 + o.s * .3), k); o.z = lerp(o.z, hz - fz * (.8 + o.s * .3), k); o.y = Math.max(0, f.y + o.s * .3); o.t = 1; o.yaw = f.yaw; return; }
    if (o.t >= 1) { o.y = 0; const off = Math.hypot(o.x - hx, o.z - hz); if (b.t >= 1 && f.wait <= 0 && (sp > .5 ? f.next === i || off > 3.4 : off > .7)) { o.t = 0; o.ox = o.x; o.oz = o.z; o.oy = o.yaw; } }
    else { o.t = Math.min(1, o.t + dt / SW); const u = o.t, l = (1 - u) * SW + lead, e = u < .85 ? (u / .85) ** 1.6 : 1; o.x = lerp(o.ox, hx + f.vx * l, e); o.z = lerp(o.oz, hz + f.vz * l, e); o.y = (u < .72 ? Math.sin(u / .72 * Math.PI / 2) : 1 - ((u - .72) / .28) ** 2) * 1.7; o.yaw = turn(o.oy, f.yaw, 9 * e); swing = o.s * Math.sin(u * Math.PI); if (u >= 1) { thud(f, o); f.wait = PL; f.next = 1 - i; } } });
  f.dipV += (-f.dip * 95 - f.dipV * 11) * dt; f.dip += f.dipV * dt; f.sway = lerp(f.sway, -swing, 1 - Math.exp(-dt * 8)); f.kick *= Math.exp(-dt * 7); f.spin = Math.max(0, f.spin - dt * .5);
  const X = f.x / S, Z = f.z / S, hy = 3.5 + f.dip + Math.abs(f.sway) * .2 + f.y / S; f.hips.position.set(X, hy, Z); f.hips.rotation.set(0, f.yaw, f.sway * .07, 'YXZ');
  for (const o of f.feet) { hipV.set(X + fz * o.s * 1.35, hy, Z - fx * o.s * 1.35); ankV.set(o.x / S, o.y / S + .5, o.z / S); u.subVectors(ankV, hipV); let d = u.length(); u.divideScalar(d); if (d > A1 + A2 - .05) { d = A1 + A2 - .05; ankV.copy(hipV).addScaledVector(u, d); } const c = clamp((A1 * A1 + d * d - A2 * A2) / (2 * A1 * d), -1, 1); bend.set(-fx, .15, -fz).addScaledVector(u, -(-fx * u.x + .15 * u.y - fz * u.z)).normalize(); knee.copy(hipV).addScaledVector(u, A1 * c).addScaledVector(bend, A1 * Math.sqrt(1 - c * c));
    // lookAt works in world space, so place each limb by its own direction instead
    const aimAt = (m, a, b) => { m.position.copy(a); D.position.set(0, 0, 0); D.up.set(fx, 0, fz); D.lookAt(V2.subVectors(b, a)); m.quaternion.copy(D.quaternion); }; aimAt(o.thigh, hipV, knee); aimAt(o.shin, knee, ankV); o.foot.position.set(ankV.x, ankV.y - .5, ankV.z); o.foot.rotation.set(o.t < 1 ? Math.sin(o.t * Math.PI) * .35 : f.y > 0 ? .5 : 0, o.yaw, 0, 'YXZ'); } D.up.set(0, 1, 0);
  f.torso.position.set(X + fz * f.sway * .28, hy + .45, Z - fx * f.sway * .28); f.torso.rotation.set(-f.kick * .3 - f.dip * .16 + (f.y > 0 ? .16 : 0) + (f.shock > 0 ? rnd(-.02, .02) : 0), f.tyaw, f.sway * .05, 'YXZ'); f.guns[0].rotation.z += f.spin * dt * 26; f.guns[1].rotation.z -= f.spin * dt * 26; f.g.updateMatrixWorld(true);
  if (Math.random() < dt * 5) { const p = from2(f, rnd(-.6, .6), 2.9, -1.6); puff.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-.3, .8), vy: rnd(2, 3.4), vz: rnd(-.4, .4), life: rnd(.8, 1.4), s: rnd(.25, .45), c: Cc.smoke, c2: Cc.smoke2, grow: 1 }); }
  const hurt = 1 - f.hp / f.k.hp; if (hurt > .45 && Math.random() < dt * hurt * 18) { const p = from2(f, rnd(-1.2, 1.2), 2.1, rnd(-1.5, .3)); puff.add({ x: p.x, y: p.y, z: p.z, vx: rnd(1), vy: rnd(2, 4), vz: 0, life: 1.4, s: rnd(.5, .8), c: Cc.smoke, c2: Cc.smoke2, grow: 1 }); glow.add({ x: p.x, y: p.y, z: p.z, vx: rnd(-6, 6), vy: rnd(2, 8), vz: rnd(-6, 6), life: rnd(.2, .5), s: .16, c: Cc.hot, c2: Cc.ember, g: 22 }); }
}
function fireBeam(dt) {
  const p = muzzle(0, .5, MP.laserTip), dx = Math.sin(pl.aim), dz = Math.cos(pl.aim), R = TUNE.laserRange, ex = pl.x + dx * R, ez = pl.z + dz * R, air = aim.foe?.k.air, w = .95 * Math.min(1, pl.beam * 3) * (1 + Math.sin(G.t * 70) * .16);
  V.set(ex, air ? aim.y : .7, ez); const len = p.distanceTo(V); for (const [b, s] of [[beamA, 1], [beamB, 2.5]]) { b.visible = true; b.position.copy(p); b.lookAt(V); b.scale.set(w * s, w * s, len); }
  for (const f of foes.slice()) if (segDist(f.x, f.z, pl.x + dx * 2, pl.z + dz * 2, ex, ez) < f.r + TUNE.laserWidth) { hurtFoe(f, TUNE.laserDps * dt * (heavy(f) ? TUNE.laserVsCrawler : 1), dx * 16, dz * 16, "burn"); glow.add({ x: f.x + rnd(-1, 1), y: f.y + rnd(.5, 2.5), z: f.z + rnd(-1, 1), vx: rnd(-6, 6), vy: rnd(2, 9), vz: rnd(-6, 6), life: .3, s: .4, c: Cc.hot, c2: Cc.laser }); }
  for (const b of blocks.slice()) if (segDist(b.x, b.z, pl.x, pl.z, ex, ez) < Math.min(b.hw, b.hd) + TUNE.laserWidth) hurtBlock(b, TUNE.laserDps * dt);
  for (const t of trees) if (t.live && !t.f && segDist(t.x, t.z, pl.x, pl.z, ex, ez) < 4.5) fell(t, pl.x, pl.z);
  // The ground erupts along the line as the beam passes
  pl.erupt = (pl.erupt || 0) - dt; if (pl.erupt < 0) { pl.erupt = .13; const d = rnd(9, R * .75), x = pl.x + dx * d, z = pl.z + dz * d; burst(x, .5, z, 1.5); plume(x, .4, z, 1); ring(x, z, 5, .3); chips(x, .5, z, 6, Cc.snow2, 13); scorch(x, z, 3.2, 6); Sound.boom(1); }
  for (let i = 0; i < 9; i++) { const d = rnd(5, R), x = pl.x + dx * d, z = pl.z + dz * d; glow.add({ x: x + rnd(-.5, .5), y: .3, z: z + rnd(-.5, .5), vx: rnd(-2, 2), vy: rnd(2, 8), vz: rnd(-2, 2), life: rnd(.2, .5), s: rnd(.3, .8), c: Cc.hot, c2: Cc.laser }); if (i < 1 && Math.random() < dt * 22) scorch(x, z, 2.3, 7, 1.7, pl.aim); if (i < 1) puff.add({ x, y: .4, z, vx: 0, vy: 3, vz: 0, life: .9, s: .8, c: Cc.snow, c2: Cc.snow2, grow: 1 }); }
  lamps[2].position.set(pl.x + dx * 11, 4, pl.z + dz * 11); lamps[2].color.copy(Cc.laser); lamps[2].intensity = 750; lamps[2].fade = 9; shake = Math.max(shake, .42); pl.vx -= dx * dt * 5; pl.vz -= dz * dt * 5;
}

/* ---------- Enemies ---------- */
const strike = (x, z, r, dmg, T2) => { const m = new T.Mesh(ringGeo, new T.MeshBasicMaterial({ color: '#d8402b', transparent: true, opacity: .9, depthWrite: false, fog: false })), d = new T.Mesh(circle, new T.MeshBasicMaterial({ color: '#d8402b', transparent: true, opacity: .35, depthWrite: false, fog: false })); m.add(d); m.position.set(x, .09, z); m.scale.set(r, 1, r); m.renderOrder = d.renderOrder = 2; scene.add(m); strikes.push({ x, z, r, dmg, T: T2, t: 0, m, d }); };
const ringGeo = new T.RingGeometry(.9, 1, 28).rotateX(-Math.PI / 2);
// Flash, side jets from the muzzle brake, rolling smoke and snow blown off the ground
function muzzleBlast(x, y, z, sx, sz, s) {
  for (let i = 0; i < 9; i++) glow.add({ x: x + sx * i * .34 * s, y, z: z + sz * i * .34 * s, vx: sx * rnd(6, 16), vy: rnd(-1, 1), vz: sz * rnd(6, 16), life: rnd(.08, .17), s: (1.25 - i * .1) * s, c: Cc.hot, c2: Cc.fire });
  for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const v = rnd(5, 13) * s; puff.add({ x, y, z, vx: sz * q * v + sx * rnd(1, 4), vy: rnd(-.3, 1.4), vz: -sx * q * v + sz * rnd(1, 4), life: rnd(.7, 1.3), s: rnd(.4, .85) * s, c: Cc.snow2, c2: Cc.smoke2, drag: 3.6, grow: 1 }); }
  for (let i = 0; i < 9; i++) puff.add({ x, y, z, vx: sx * rnd(5, 17) + rnd(-1.5, 1.5), vy: rnd(0, 1.8), vz: sz * rnd(5, 17) + rnd(-1.5, 1.5), life: rnd(.8, 1.7), s: rnd(.5, 1.05) * s, c: Cc.smoke2, c2: Cc.snow2, drag: 3, grow: 1 });
  snowPuff(x, z, 12, .8 * s, 9); ring(x, z, 4.2 * s, .28); flash(x, y + 1, z, 260 * s, '#ffb45a', 9);
}
function tickStrikes(dt) {
  strikes = strikes.filter(s => { s.t += dt; if (s.fx) { if (s.t < s.T) return true; boom(s.x, s.y, s.z, 2.6, 0); return false; }
    s.d.scale.setScalar(Math.max(.01, s.t / s.T)); if (s.T - s.t < .5 && !s.fell) { s.fell = 1; fire('hvar', s.x - 5, 15.5, s.z - 5, s.x, 0, s.z, 15, { ghost: 1, big: 1.2, life: .5 }); } if (s.t < s.T) return true; scene.remove(s.m); boom(s.x, .3, s.z, 1.8, s.dmg, s.r, true); return false; });
}
// Infantry tactics. Returns the direction to move; sets f.run (pace) and f.ready (in position to shoot).
const swingTo = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));
function findCover(f) {
  // Stand behind something solid, on the far side from the mech
  let best = 13, spot = null; const look = (x, z, r) => { const ax = x - tg.x, az = z - tg.z, q = Math.hypot(ax, az) || 1; if (q < 8 || q > f.k.range - 1) return; const cx = x + ax / q * (r + 1.1), cz = z + az / q * (r + 1.1), w = Math.hypot(cx - f.x, cz - f.z); if (w < best && Math.abs(cx) < edge && !f.sq.men.some(o => o !== f && o.hp > 0 && o.cover && Math.hypot(o.cover.x - cx, o.cover.z - cz) < 1.6)) { best = w; spot = { x: cx, z: cz, sx: az / q * (r + 1), sz: -ax / q * (r + 1) }; } };
  for (const b of blocks) if (Math.abs(b.z - f.z) < 16) look(b.x, b.z, Math.max(b.hw, b.hd)); for (const w of wrecks) if (!w.big && Math.abs(w.z - f.z) < 16) look(w.x, w.z, 2.4); return spot;
}
function think(f, d, dx, dz, dt) {
  const ux = -dx / d, uz = -dz / d, k = f.k; f.think -= dt; f.dodge -= dt; f.dodgeCd -= dt; f.run = 1; f.ready = false;
  // Chainguns trained on them: throw themselves sideways out of the line of fire
  if (tg === pl && ptr.l && pl.spin > .1 && f.dodgeCd < 0 && d < 34) { const ax = Math.sin(pl.aim), az = Math.cos(pl.aim), t = ux * ax + uz * az, o = (ux * az - uz * ax) * d; if (t > .8 && Math.abs(o) < 1.8) { f.dodge = rnd(.45, .75); f.dodgeCd = rnd(2.2, 3.6); const s = Math.abs(o) > .3 ? Math.sign(o) : Math.random() < .5 ? 1 : -1; f.dx = az * s; f.dz = -ax * s; f.cover = null; } }
  if (f.dodge > 0) { f.run = 1.7; return [f.dx, f.dz]; }
  if (d < 8.5) { f.run = 1.35; f.cover = null; const s = f.off > Math.PI ? .5 : -.5, x = ux + uz * s, z = uz - ux * s, q = Math.hypot(x, z); return [x / q, z / q]; }
  const go = (x, z, near) => { const ax = clamp(x, -edge + 1, edge) - f.x, az = z - f.z, q = Math.hypot(ax, az); return q < near ? null : [ax / q, az / q]; };
  if (f.side && !f.stuck) {
    // Flankers run wide round the mech, then close in from the side and rear
    let cx = 0, cz = 0, n = 0; for (const o of f.sq.men) if (o.hp > 0 && !o.side) { cx += o.x; cz += o.z; n++; }
    f.axis = n ? Math.atan2(cx / n - tg.x, cz / n - tg.z) : f.axis ?? Math.atan2(-dx, -dz); const here = Math.atan2(-dx, -dz), goal = f.axis + f.side * (1.75 + (f.off % 1) * .5), left = swingTo(here, goal), R = 13 + (f.off % 1.7) * 2.4;
    if (Math.abs(left) > .3 && !(f.hold > 0)) {
      const a = here + Math.sign(Math.abs(left) > 2.6 ? f.side : left) * Math.min(.5, Math.abs(left)), wide = Math.max(R, Math.min(d, 19)), m = go(tg.x + Math.sin(a) * wide, tg.z + Math.cos(a) * wide, .6); f.run = 1.45;
      f.slow = Math.hypot(f.vx, f.vz) < 1 ? (f.slow || 0) + dt : 0; if (f.slow > 1.4) { f.slow = 0; if (f.turned) f.stuck = true; else { f.side = -f.side; f.turned = true; } } // blocked: try the other way, then join the firing line
      return m || [0, 0];
    }
    if (!(f.hold > 0)) f.hold = rnd(3, 5); f.hold -= dt; f.ready = true; if (d > k.range - 2) return [-ux, -uz]; return [0, 0];
  }
  // Firing line: work from cover to cover, leaning out to shoot
  if (d > k.range - 1) { f.cover = null; f.run = 1.15; const s = Math.sin(f.off * 3) * .35; return [-ux + uz * s, -uz - ux * s]; }
  if (f.think < 0) { f.think = rnd(2.4, 4); f.cover = findCover(f); f.peek = Math.random() < .5 ? 1 : -1; f.tx = f.x + uz * rnd(-5, 5); f.tz = f.z - ux * rnd(-5, 5); }
  if (f.cover) { const out = f.think < 1.7, m = go(f.cover.x + (out ? f.cover.sx * f.peek : 0), f.cover.z + (out ? f.cover.sz * f.peek : 0), .7); f.run = 1.25; f.ready = out && !m; return m || [0, 0]; }
  const m = f.think > 1.6 ? go(f.tx ?? f.x, f.tz ?? f.z, .7) : null; f.ready = !m; return m || [0, 0];
}
function tickFoes(dt) {
  for (const f of foes) {
    if (f.hp <= 0) continue; tg = pickTarget(f, dt); const k = f.k, dx = tg.x - f.x, dz = tg.z - f.z, d = Math.hypot(dx, dz) || 1, to = Math.atan2(dx, dz); f.hit -= dt;
    if (!f.awake) { if (d < (f.kind === 'emech' ? 36 : f.kind === 'crawler' ? 40 : 42) && G.mode === 'play') { f.awake = true; for (const o of foes) if ((f.sq && o.sq === f.sq) || Math.hypot(o.x - f.x, o.z - f.z) < 9) o.awake = true; if (f === boss) { say(MAPS[G.map].boss, MAPS[G.map].wake); Sound.warn(); if (f.kind === 'emech') Sound.roar(); } } }
    f.shock = Math.max(0, (f.shock || 0) - dt); const on = f.awake && (!pl.dead || f.act === 'jump') && !(f.shock > 0 && !heavy(f)); let mx = 0, mz = 0; f.cd -= dt; if (f.shock > 0 && !heavy(f)) { f.vx *= .8; f.vz *= .8; f.burst = 0; f.aim = 0; }
    if (on) {
      if (f.kind === 'soldier') {
        [mx, mz] = think(f, d, dx, dz, dt);
        if (f.rpg) {
          // Stop, shoulder the launcher for a moment, then fire one slow rocket
          if (f.aim > 0) { mx = mz = 0; f.vx *= .8; f.vz *= .8; f.aim -= dt; if (f.aim <= 0) { const sx = dx / d, sz = dz / d; fire('missile', f.x + sx * 1.2, 1.6, f.z + sz * 1.2, tg.x + tg.vx * d / 30 + rnd(-1, 1), tg === pl ? 2.6 : 1.1, tg.z + tg.vz * d / 30 + rnd(-1, 1), 20, { dmg: 8, splash: 2.2, size: 1, big: .75, life: 2.6 }); for (let i = 0; i < 5; i++) puff.add({ x: f.x - sx, y: 1.6, z: f.z - sz, vx: -sx * rnd(3, 9) + rnd(-1, 1), vy: rnd(-.5, 1.5), vz: -sz * rnd(3, 9) + rnd(-1, 1), life: rnd(.5, .9), s: rnd(.3, .6), c: Cc.snow, c2: Cc.smoke2, drag: 3, grow: 1 }); Sound.launcher(d); f.cd = rnd(7, 11); } }
          else if (d < k.range && f.cd < 0 && f.ready) f.aim = .85;
        } else if (d < k.range + 2 && f.cd < 0 && f.ready) { f.burst = 3; f.bt = 0; f.cd = rnd(1.5, 3); } if (f.burst) { f.bt -= dt; if (f.bt < 0) { f.bt = .13; f.burst--; const gx = f.x + dx / d * .9, gz = f.z + dz / d * .9; glow.add({ x: gx, y: 1.3, z: gz, vx: dx / d * 3, vy: 0, vz: dz / d * 3, life: .06, s: .2, c: Cc.hot, c2: Cc.fire }); fire('rifle', gx, 1.25, gz, tg.x + rnd(-1.6, 1.6), tg === pl ? 3 + pl.y : 1.2, tg.z + rnd(-1.6, 1.6), 34, { dmg: .42, life: .9 }); Sound.foe(); } }
        if (pl.y < .5 && Math.hypot(f.x - pl.x, f.z - pl.z) < 1.7 && Math.hypot(pl.vx, pl.vz) > 1.2) { hurtFoe(f, 99, pl.vx, pl.vz, 'crush'); continue; }
      }
      if (f.kind === 'tank') {
        if (d > k.range * .8) { mx = dx / d; mz = dz / d; } else if (d < 11) { mx = -dx / d; mz = -dz / d; } else { const s = Math.sin(G.t * .3 + f.off) > 0 ? 1 : -1; mx = dz / d * s * .7; mz = -dx / d * s * .7; }
        // Halt, lay the gun for a second, then fire one fast heavy shell
        const t = d / 44 * .7, lay = Math.atan2(dx + tg.vx * t, dz + tg.vz * t); f.tyaw = turn(f.tyaw, lay, dt * (f.aim > 0 ? .55 : 1.1));
        if (f.aim > 0) { mx = mz = 0; f.aim -= dt; if (f.aim <= 0) { f.cd = rnd(3.4, 5); const sx = Math.sin(f.tyaw), sz = Math.cos(f.tyaw), x = f.x + sx * 4.4, z = f.z + sz * 4.4; fire('shell', x, 1.9, z, f.x + sx * (d + 1), tg === pl ? 2.9 : 1, f.z + sz * (d + 1), 44, { dmg: 14, splash: 2.2, size: 1.3, big: 1.25, life: 1.3 }); f.kick = 1; muzzleBlast(x, 1.9, z, sx, sz, 1); Sound.tank(d); } }
        else if (d < k.range + 3 && f.cd < 0 && Math.abs(turn(0, lay - f.tyaw, 9)) < .12) f.aim = 1;
      }
      if (f.kind === 'truck') {
        if (d > k.range * .85) { mx = dx / d; mz = dz / d; } else if (d < 17) { mx = -dx / d; mz = -dz / d; } f.tyaw = turn(f.tyaw, to, dt * 2);
        if (d < k.range + 6 && f.cd < 0) { f.cd = rnd(3.6, 5); f.rip = 3; f.bt = 0; for (let i = 0; i < 3; i++) strike(tg.x + tg.vx * .7 + rnd(-4, 4), tg.z + tg.vz * .7 + rnd(-4, 4), 3.2, 9, 2.7 + i * .3); }
        if (f.rip > 0) { f.bt -= dt; if (f.bt < 0) { f.bt = .26; const i = f.rip--, sx = Math.sin(f.tyaw), sz = Math.cos(f.tyaw), o = (i - 2) * .4, bx = f.x - Math.sin(f.yaw) * .9, bz = f.z - Math.cos(f.yaw) * .9, x = bx + sx * 1.5 + sz * o, z = bz + sz * 1.5 - sx * o; fire('hvar', x, 3.7, z, x + sx * 10, 11.5, z + sz * 10, 15, { ghost: 1, big: 1.05, life: .95 }); f.kick = 1; flash(x, 4, z, 170, '#ffb45a', 9); Sound.heliRocket(d);
          for (let n = 0; n < 11; n++) puff.add({ x: bx - sx * 1.4 + sz * o, y: 2.1, z: bz - sz * 1.4 - sx * o, vx: -sx * rnd(4, 14) + rnd(-2, 2), vy: rnd(-3, 1), vz: -sz * rnd(4, 14) + rnd(-2, 2), life: rnd(.8, 1.5), s: rnd(.45, .95), c: Cc.snow, c2: Cc.smoke2, drag: 3, grow: 1 }); } }
      }
      if (f.kind === 'heli') {
        const a = f.off + G.t * .45, gx = tg.x + Math.cos(a) * k.range, gz = tg.z + Math.sin(a) * k.range * .8 - 6; let ax = gx - f.x, az = gz - f.z; const l = Math.hypot(ax, az) || 1, q = Math.min(1, l / 7); mx = ax / l * q; mz = az / l * q; f.yaw = turn(f.yaw, to, dt * 2.4);
        // Hold steady and mark the target, then ripple two heavy rockets
        if (f.aim > 0) { mx *= .25; mz *= .25; f.aim -= dt; if (f.aim > .25) { const t = d / 42 * .7; f.tx = tg.x + tg.vx * t; f.tz = tg.z + tg.vz * t; } if (f.aim <= 0) { f.burst = 2; f.bt = 0; f.cd = rnd(4.5, 6.5); } }
        else if (d < 30 && f.cd < 0 && !f.burst) { f.aim = .9; f.tx = tg.x; f.tz = tg.z; }
        if (f.burst) { f.bt -= dt; if (f.bt < 0) { f.bt = .38; const s = f.burst-- % 2 ? 1.5 : -1.5, x = f.x + Math.cos(f.yaw) * s, z = f.z - Math.sin(f.yaw) * s, y = f.y - .4, j = f.burst ? .3 : 1.6, sx = Math.sin(f.yaw), sz = Math.cos(f.yaw);
          fire('hvar', x + sx, y, z + sz, f.tx + rnd(-j, j), tg === pl ? 2.6 + pl.y * .8 : 1, f.tz + rnd(-j, j), 15, { dmg: 11, splash: 2.2, size: 1.3, big: 1.15, life: 2.4 }); f.kick = 1; flash(x, y, z, 200, '#ffb45a', 9); Sound.heliRocket(d);
          for (let i = 0; i < 5; i++) glow.add({ x: x - sx * i * .4, y, z: z - sz * i * .4, vx: -sx * 8, vy: 0, vz: -sz * 8, life: rnd(.08, .16), s: .9 - i * .13, c: Cc.hot, c2: Cc.fire }); for (let i = 0; i < 12; i++) puff.add({ x: x - sx, y, z: z - sz, vx: -sx * rnd(4, 15) + rnd(-2, 2), vy: rnd(-1.5, 1.5), vz: -sz * rnd(4, 15) + rnd(-2, 2), life: rnd(.7, 1.4), s: rnd(.45, .9), c: Cc.snow, c2: Cc.smoke2, drag: 3, grow: 1 }); } }
      }
      if (f.kind === 'bunker') { f.tyaw = turn(f.tyaw, to, dt * 1.5); if (d < k.range && f.cd < 0) { f.burst = 12; f.bt = 0; f.cd = rnd(3.2, 4.2); } if (f.burst) { f.bt -= dt; if (f.bt < 0) { f.bt = .09; f.burst--; const sx = Math.sin(f.tyaw), sz = Math.cos(f.tyaw); const o = f.burst % 2 ? .28 : -.28, gx = f.x + sx * 2.9 + sz * o, gz = f.z + sz * 2.9 - sx * o; f.kick = 1; for (let i = 0; i < 3; i++) glow.add({ x: gx + sx * i * .3, y: 2.58, z: gz + sz * i * .3, vx: sx * 5, vy: 0, vz: sz * 5, life: .06, s: .42 - i * .1, c: Cc.hot, c2: Cc.fire }); chip.add({ x: f.x + sz * o * 3, y: 2.7, z: f.z - sx * o * 3, vx: sz * o * 14, vy: rnd(3, 5), vz: -sx * o * 14, life: .9, s: .14, c: Cc.yel, g: 26, spin: 20 }); fire('rifle', gx, 2.58, gz, f.x + sx * 25 + rnd(-1.6, 1.6), 2.6, f.z + sz * 25 + rnd(-1.6, 1.6), 36, { dmg: 1.5, life: 1 }); Sound.foe(); } } }
      if (f.kind === 'emech') [mx, mz] = duel(f, d, dx, dz, to, dt);
      if (f.kind === 'crawler') {
        if (d > 23) { mx = dx / d; mz = dz / d; } else if (d < 15) { mx = -dx / d; mz = -dz / d; } if (!G.endless) { f.x = clamp(f.x, -17, 17); if (f.z > -(WALL + 22)) mz = Math.min(0, mz); }
        f.tyaw = turn(f.tyaw, to, dt * 1.3); const rage = f.hp < k.hp * .45, sx = Math.sin(f.tyaw), sz = Math.cos(f.tyaw);
        if (f.cd < 0) { f.n = (f.n || 0) + 1; f.cd = rage ? 1.7 : 2.4;
          if (f.n % 3) { const n = rage ? 5 : 3; V2.set(0, 4.5, 4.4).applyMatrix4(f.g.matrixWorld); const bx = V2.x + sx * 4, bz = V2.z + sz * 4, a0 = Math.atan2(tg.x - bx, tg.z - bz); for (let i = 0; i < n; i++) { const a = a0 + (i - (n - 1) / 2) * .17; fire('shell', bx, 4.4, bz, bx + Math.sin(a) * d, 1.8, bz + Math.cos(a) * d, 26, { dmg: 7, splash: 2.2, size: 1.2, big: 1.35, life: 2.2 }); } f.kick = 1; muzzleBlast(bx, 4.4, bz, sx, sz, 1.4); Sound.tank(d); shake = Math.max(shake, .2); }
          else { for (let i = 0; i < (rage ? 7 : 5); i++) strike(tg.x + tg.vx * .6 + (i ? rnd(-9, 9) : 0), tg.z + tg.vz * .6 + (i ? rnd(-9, 9) : 0), 3.6, 12, 2.5 + i * .16); f.rip = rage ? 7 : 5; f.ript = 0; } }
        // Missiles leave the stern cells one after another
        if (f.rip > 0) { f.ript -= dt; if (f.ript < 0) { f.ript = .16; const i = f.rip-- % 6; V2.set(-.92 + (i % 3) * .92, 4.7, i < 3 ? -5.6 : -4.7).applyMatrix4(f.g.matrixWorld); const { x, y, z } = V2; fire('hvar', x, y, z, x + rnd(-2, 2), y + 10, z + rnd(-2, 2), 15, { ghost: 1, big: 1.25, life: .95 }); flash(x, y + 1, z, 200, '#ffb45a', 9); Sound.heliRocket(d); for (let n = 0; n < 10; n++) puff.add({ x, y, z, vx: rnd(-7, 7), vy: rnd(0, 3), vz: rnd(-7, 7), life: rnd(.8, 1.5), s: rnd(.5, 1), c: Cc.snow, c2: Cc.smoke2, drag: 3, grow: 1 }); } }
        f.bt -= dt; if (f.bt < 0) { f.bt = 14; muster = null; if (f.spawned && foes.length < 34) for (let i = 0; i < 8; i++) { const s = addFoe(i ? 'soldier' : 'rpg', f.x + rnd(-6, 6), 8 - f.z); s.awake = true; } f.spawned = true; }
      }
    }
    // Move, keep apart, slide round obstacles
    const s = k.speed * (f.run || 1); f.vx = lerp(f.vx, mx * s, 1 - Math.exp(-dt * 3)); f.vz = lerp(f.vz, mz * s, 1 - Math.exp(-dt * 3));
    if (s && f.awake) { f.x += f.vx * dt; f.z += f.vz * dt; for (const o of foes) if (o !== f && !o.k.air === !k.air) { const ax = f.x - o.x, az = f.z - o.z, r = f.r + o.r; if (Math.abs(ax) < r && Math.abs(az) < r) { const q = Math.hypot(ax, az) || .1; if (q < r) { const w = o.r / (f.r + o.r) * (r - q); f.x += ax / q * w; f.z += az / q * w; } } } if (!k.air) { if (f.kind === 'crawler') { for (const b of blocks.slice()) if (Math.hypot(b.x - f.x, b.z - f.z) < 8 && b.kind !== 'rock') hurtBlock(b, 999); } else if (f.kind === 'emech') { for (const b of blocks.slice()) if (b.kind !== 'rock' && f.y < 3 && Math.abs(b.x - f.x) < b.hw + 2.2 && Math.abs(b.z - f.z) < b.hd + 2.2) hurtBlock(b, 400 * dt); if (f.y < 1) pushOut(f, 1.8); } else pushOut(f, f.r * .8); f.x = clamp(f.x, -edge, edge + 1); if (f.kind !== 'soldier' && Math.random() < .12) for (const t of trees) if (t.live && !t.f && Math.abs(t.x - f.x) < f.r + .6 && Math.abs(t.z - f.z) < f.r + .6) fell(t, f.x - f.vx, f.z - f.vz); }
      const pd = Math.hypot(f.x - pl.x, f.z - pl.z), pr = f.r + 1.5; if (!k.air && f.kind !== 'soldier' && pd < pr && !pl.dead && pl.y < (heavy(f) ? 8 : 2.2) && f.y < 7 && (heavy(f) || !pl.air)) { const w = pr - pd; if (heavy(f)) { pl.x -= (f.x - pl.x) / pd * w; pl.z -= (f.z - pl.z) / pd * w; } else { f.x += (f.x - pl.x) / pd * w; f.z += (f.z - pl.z) / pd * w; } } }
    const mv = Math.hypot(f.vx, f.vz); if (!k.air && k.speed && mv > .3) f.yaw = turn(f.yaw, Math.atan2(f.vx, f.vz), dt * (f.kind === 'soldier' ? 9 : f.kind === 'crawler' ? .3 : f.kind === 'emech' ? 1.3 : 1.6));
    if (f.kind === 'soldier') {
      stride(f, mv, f.burst || f.aim > 0 || f.awake && mv < .7 ? to : f.yaw, dt, f.awake);
    }
    else if (f.kind === 'emech') march(f, dt);
    else if (k.air) { f.kick = Math.max(0, (f.kick || 0) - dt * 2); f.y = k.air + Math.sin(G.t * 1.7 + f.off) * .5; f.g.position.set(f.x, f.y, f.z); f.g.rotation.set(clamp((f.vx * Math.sin(f.yaw) + f.vz * Math.cos(f.yaw)) * .03, -.3, .3) - f.kick ** 2 * .22, f.yaw, 0, 'YXZ'); f.rot.rotation.y += dt * 26; f.tail.rotation.x += dt * 40; }
    else { f.g.position.set(f.x, 0, f.z); f.g.rotation.y = f.yaw; if (f.t) f.t.rotation.y = f.tyaw - f.yaw; if (f.t2) f.t2.rotation.y = f.tyaw - f.yaw; if (f.kind === 'tank') { f.kick = Math.max(0, (f.kick || 0) - dt * 1.8); { const a = f.tyaw - f.yaw, q = f.kick ** 2; f.t.position.set(-Math.sin(a) * q * .7, 1.42, .1 - Math.cos(a) * q * .7); f.g.rotation.set(-Math.cos(a) * q * .13, f.yaw, Math.sin(a) * q * .13, 'YXZ'); } } if (f.kind === 'crawler') {
        // Guns recoil on their mounts, the radar turns, the stacks smoke and the tracks print the snow
        f.kick = Math.max(0, (f.kick || 0) - dt * 1.4); const a = f.tyaw - f.yaw, q = f.kick ** 2; f.t.position.set(-Math.sin(a) * q * .8, 3.9, 4.4 - Math.cos(a) * q * .8); f.dish.rotation.y += dt * 1.3; const sn = Math.sin(f.yaw), cs = Math.cos(f.yaw);
        if (Math.random() < dt * (f.awake ? 9 : 3)) { const w = Math.random() < .5 ? 2.45 : -2.45; puff.add({ x: f.x + cs * w - sn * 5.2, y: 6.3, z: f.z - sn * w - cs * 5.2, vx: rnd(.2, 1.2), vy: rnd(2.5, 4), vz: rnd(-.4, .4), life: rnd(1, 1.7), s: rnd(.4, .75), c: Cc.smoke, c2: Cc.smoke2, grow: 1 }); }
        f.roll = (f.roll || 0) + mv * dt; if (f.roll > .55) { f.roll = 0; for (const w of [-4.4, 4.4]) { D.position.set(f.x + cs * w - sn * 5.4, .05, f.z - sn * w - cs * 5.4); D.rotation.set(0, f.yaw, 0); D.scale.set(3.3, 1, 1.5); treads.put(); snowPuff(D.position.x, D.position.z, 1, .7, 2); } }
      }
      if (f.kind === 'bunker') { f.kick = Math.max(0, (f.kick || 0) - dt * 9); const a = f.tyaw - f.yaw; f.t.position.set(-Math.sin(a) * f.kick * .14, 2.1, -Math.cos(a) * f.kick * .14); }
      if (f.kind === 'tank') { f.roll = (f.roll || 0) + mv * dt; if (f.roll > .4) { f.roll = 0; const a = Math.sin(f.yaw), b = Math.cos(f.yaw); for (const q of [-1.77, 1.77]) { D.position.set(f.x + b * q - a * 1.9, .05, f.z - a * q - b * 1.9); D.rotation.set(0, f.yaw, 0); D.scale.setScalar(1); treads.put(); } } } if (mv > 1 && Math.random() < dt * 5) snowPuff(f.x - Math.sin(f.yaw) * f.r, f.z - Math.cos(f.yaw) * f.r, 1, .6, 1); if (f.hp < k.hp * .4 && Math.random() < dt * 9) puff.add({ x: f.x + rnd(-1, 1), y: k.top, z: f.z + rnd(-1, 1), vx: .6, vy: 3, vz: 0, life: 1.2, s: .7, c: Cc.smoke, c2: Cc.smoke2, grow: 1 }); }
    const mt = f.hit > 0 ? matHit : matArmy; if (f.mt !== mt) { f.mt = mt; for (const c of f.g.children) c.material = f.kind === 'emech' && mt === matArmy ? plate : mt; }
    if (f.shock > 0 && !heavy(f)) { const j = .1; f.g.position.x += rnd(-j, j); f.g.position.z += rnd(-j, j); if (f.kind === 'soldier') f.body.rotation.x = rnd(-.35, .2); }
  }
  foes = foes.filter(f => f.hp > 0);
}

function stride(f, mv, face, dt, ready) {
  // Legs stride with ground speed; standing still they kneel to shoot
  const q = Math.min(1, mv / 3.4), kneel = ready && mv < .7 ? 1 : 0; f.step += mv * dt * 2.7; f.low = lerp(f.low, kneel, 1 - Math.exp(-dt * 9)); const w = Math.sin(f.step) * .72 * q, c = Math.cos(f.step), u = 1 - f.low;
  f.legs[0].rotation.x = (w - .12 * q) * u - 1.42 * f.low; f.legs[1].rotation.x = (-w - .12 * q) * u + .12 * f.low; f.knees[0].rotation.x = q * (.22 + 1.05 * Math.max(0, -c)) * u + 1.42 * f.low; f.knees[1].rotation.x = q * (.22 + 1.05 * Math.max(0, c)) * u + 1.45 * f.low;
  const y = Math.abs(Math.cos(f.step)) * .08 * q - f.low * .33; f.body.rotation.x = q * .16 + f.low * .05; f.body.rotation.y = Math.sin(f.step) * .1 * q; f.face = turn(f.face ?? f.yaw, face, dt * 11); f.g.position.set(f.x, y, f.z); f.g.rotation.set(0, f.face, 0);
  if (mv > 2 && Math.random() < dt * 5) snowPuff(f.x, f.z, 1, .22, 1);
}
/* ---------- Friendly army ---------- */
const PAL = { soldier: { hp: 15, r: .8, top: 1.7, speed: 4.4, range: 20 }, rpg: { hp: 15, r: .8, top: 1.7, speed: 4.1, range: 25 }, tank: { hp: 230, r: 2.3, top: 2.4, speed: 3.5, range: 27 } };
let palYaw = 0;
function addPal(kind, x, z) {
  muster = null; const p = addFoe(kind, x, -z); foes.pop(); muster = null; p.sq = null; p.pal = true; p.k = PAL[kind]; p.hp = p.k.hp; p.cd = rnd(.5, 2); p.awake = true; p.yaw = p.tyaw = pl.yaw; p.slot = 0; p.look = 0; p.t0 = null;
  if (p.kind === 'soldier') { p.body.part = 'a_' + (p.rpg ? 'rocketeer' : 'rifleman'); p.legs.forEach(l => l.part = 'a_thigh'); p.knees.forEach(l => l.part = 'a_shin'); } else { p.g.children[0].geometry = palTank[0]; p.g.children[1].geometry = palTank[1]; }
  pals.push(p); return p;
}
// Bring the escort up to strength. Fresh troops walk in from behind the mech.
function reinforce(men, tanks, near) {
  const bx = -Math.sin(near ? pl.yaw : pl.yaw), bz = -Math.cos(pl.yaw), n0 = pals.length; let i = 0; const spot = () => { const d = near ? rnd(5, 10) : rnd(33, 40), w = near ? rnd(-9, 9) : rnd(-7, 7); let x = pl.x + bx * d - bz * w, z = pl.z + bz * d + bx * w; if (!G.endless) { x = clamp(x, -HALF + 2, HALF - 2); if (!near) z = pl.z + rnd(33, 40); } return [x, z]; };
  for (let c = pals.filter(p => p.kind === 'soldier').length; c < men; c++) addPal(i++ % 4 === 3 ? 'rpg' : 'soldier', ...spot()); for (let c = pals.filter(p => p.kind === 'tank').length; c < tanks; c++) { const [x, z] = spot(); addPal('tank', near ? pl.x + bx * 7 - bz * (c % 2 ? 9 : -9) : x, near ? pl.z + bz * 7 + bx * (c % 2 ? 9 : -9) : z); }
  return pals.length - n0;
}
function hurtPal(p, d, kx = 0, kz = 0) {
  if (p.hp <= 0 || G.intro) return; if (sheltered(p)) { d *= 1 - TUNE.shieldCut; kx *= .3; kz *= .3; shieldHit(d * .1, p.x, p.z); } p.hp -= d; p.hit = .07; if (p.hp > 0) return; pals.splice(pals.indexOf(p), 1); p.g.removeFromParent();
  if (p.kind === 'soldier') { Sound.die(Math.hypot(p.x - pl.x, p.z - pl.z), '', Math.hypot(kx, kz)); dropBody(p, kx, kz, ''); return; }
  boom(p.x, 1, p.z, 3, 0); chips(p.x, 1.4, p.z, 20, Cc.metal, 16); toss(p.t, 17, 5, p); p.g.position.y = -.12; p.g.traverse(m => { if (m.isMesh) m.material = matDark; }); world.add(p.g); wrecks.push({ g: p.g, x: p.x, z: p.z, t: 0 });
}
function struckPal(s, ox, oz) { for (const p of pals) if (s.y < p.k.top + .9 && segDist(p.x, p.z, ox, oz, s.x, s.z) < p.r * .85) { if (!s.splash) hurtPal(p, p.kind === 'tank' ? s.dmg * .6 : 2.4, s.vx * .08, s.vz * .08); return true; } return false; }
// Enemies go for whoever is close, with a preference for the mech
function pickTarget(f, dt) {
  if (!pals.length || !f.awake || heavy(f)) return pl; f.tgT = (f.tgT ?? 0) - dt; if (f.tgT > 0 && f.tg && f.tg.hp > 0) return f.tg; if (f.aim > 0 && f.tg?.hp > 0) return f.tg;
  f.tgT = rnd(1.5, 3); let best = Math.hypot(pl.x - f.x, pl.z - f.z) * (f.kind === 'soldier' ? .8 : .55), t = pl; for (const p of pals) { const d = Math.hypot(p.x - f.x, p.z - f.z); if (d < best) { best = d; t = p; } } if (f.tg !== t) f.cover = null; return f.tg = t;
}
function tickPals(dt) {
  if (G.mode !== 'play') return; palYaw = turn(palYaw, pl.yaw, dt * .5); let mi = 0, ti = 0;
  for (const p of pals.slice()) {
    if (p.hp <= 0) continue; const k = p.k, tank = p.kind === 'tank', i = tank ? ti++ : mi++; p.hit -= dt; p.cd -= dt; p.look -= dt;
    const mx0 = p.x - pl.x, mz0 = p.z - pl.z, dm = Math.hypot(mx0, mz0) || 1;
    // Left behind by a wall or a long jump: rejoin from off screen
    if (dm > 48) { const a = palYaw + Math.PI + rnd(-.3, .3); p.x = pl.x + Math.sin(a) * 36; p.z = pl.z + Math.cos(a) * 36; if (!G.endless) { p.x = clamp(p.x, -HALF + 2, HALF - 2); p.z = pl.z + 36; } continue; }
    if (p.look < 0 || p.t0 && p.t0.hp <= 0) { p.look = rnd(.5, .9); p.t0 = null; let best = k.range + 9; for (const f of foes) { if (!f.awake || f.hp <= 0 || !tank && !p.rpg && f.k.armoured || tank && f.k.air) continue; const veh = f.kind !== 'soldier', d = Math.hypot(f.x - p.x, f.z - p.z), w = d * ((tank || p.rpg) === veh ? .7 : 1.15); if (d < k.range + 9 && w < best) { best = w; p.t0 = f; } } }
    const f = p.t0; let mx = 0, mz = 0, run = 1, to = p.yaw, d = 99, dx = 0, dz = 0; if (f) { dx = f.x - p.x; dz = f.z - p.z; d = Math.hypot(dx, dz) || 1; to = Math.atan2(dx, dz); }
    // Hold a loose formation: tanks on the flanks, infantry in an arc either side and behind
    const side = i % 2 ? 1 : -1, row = i >> 1, a = palYaw + side * (tank ? 1.75 + row * .6 : 1.05 + row * .42), R = tank ? 10 : 7.5 + (row % 3) * 2.2, gx = pl.x + Math.sin(a) * R - p.x, gz = pl.z + Math.cos(a) * R - p.z, gd = Math.hypot(gx, gz) || 1;
    // The shield is up: everyone close by crowds in under it
    const hx = pl.x + Math.sin(a) * (tank ? 5.3 : 4 + (row % 3) * .7) - p.x, hz = pl.z + Math.cos(a) * (tank ? 5.3 : 4 + (row % 3) * .7) - p.z, hd = Math.hypot(hx, hz) || 1;
    if (pl.shield > .4 && !pl.dead && pl.y < 3 && dm < 18) { if (hd > .7) { mx = hx / hd; mz = hz / hd; run = 1.5; } p.settled = false; }
    else if (f && dm < 19 && d > k.range * .78) { mx = dx / d; mz = dz / d; run = 1.1; } else if (f && d < (tank ? 9 : 7)) { mx = -dx / d; mz = -dz / d; } else if (gd > (f ? 9 : p.settled ? 3 : 1.2)) { mx = gx / gd; mz = gz / gd; run = gd > 9 ? 1.45 : Math.max(.6, Math.min(1, gd / 4)); p.settled = false; } else p.settled = true;
    if (p.aim > 0) mx = mz = 0;
    // Keep out from under the mech's feet
    const room = tank ? 4.6 : 3.1; if (dm < room && pl.y < 3) { mx = mx0 / dm + mz0 / dm * .4; mz = mz0 / dm - mx0 / dm * .4; run = 1.6; } if (tank && dm < 3.7 && pl.y < 2) { p.x += mx0 / dm * (3.7 - dm); p.z += mz0 / dm * (3.7 - dm); }
    const sp = k.speed * run, e = 1 - Math.exp(-dt * (tank ? 2 : 5)); p.vx = lerp(p.vx, mx * sp, e); p.vz = lerp(p.vz, mz * sp, e); p.x += p.vx * dt; p.z += p.vz * dt;
    for (const o of pals) if (o !== p) { const ax = p.x - o.x, az = p.z - o.z, rr = p.r + o.r; if (Math.abs(ax) < rr && Math.abs(az) < rr) { const q = Math.hypot(ax, az) || .1; if (q < rr) { const w = o.r / rr * (rr - q); p.x += ax / q * w; p.z += az / q * w; } } } pushOut(p, p.r * .8); if (!G.endless) p.x = clamp(p.x, -HALF + 1, HALF);
    if (tank && Math.random() < .12) for (const t of trees) if (t.live && !t.f && Math.abs(t.x - p.x) < 2.8 && Math.abs(t.z - p.z) < 2.8) fell(t, p.x - p.vx, p.z - p.vz);
    const mv = Math.hypot(p.vx, p.vz); if (mv > .3) p.yaw = turn(p.yaw, Math.atan2(p.vx, p.vz), dt * (tank ? 1.8 : 9));
    if (!tank) {
      if (p.rpg) { if (p.aim > 0) { p.aim -= dt; if (p.aim <= 0 && f) { const sx = dx / d, sz = dz / d; p.cd = rnd(5, 8); fire('missile', p.x + sx * 1.2, 1.6, p.z + sz * 1.2, f.x + f.vx * d / 30, f.y + f.k.top * .5, f.z + f.vz * d / 30, 30, { mine: 1, dmg: 32, splash: 2.4, size: 1, big: .75, life: 1.6 }); for (let n = 0; n < 5; n++) puff.add({ x: p.x - sx, y: 1.6, z: p.z - sz, vx: -sx * rnd(3, 9), vy: rnd(-.5, 1.5), vz: -sz * rnd(3, 9), life: rnd(.5, .9), s: rnd(.3, .6), c: Cc.snow, c2: Cc.smoke2, drag: 3, grow: 1 }); Sound.launcher(dm); } } else if (f && d < k.range && p.cd < 0) p.aim = .7; }
      else { if (f && d < k.range && p.cd < 0) { p.burst = 3; p.bt = 0; p.cd = rnd(1.1, 2.1); } if (p.burst) { p.bt -= dt; if (p.bt < 0) { p.bt = .12; p.burst--; if (f) { const x = p.x + dx / d * .9, z = p.z + dz / d * .9, j = d * .06; glow.add({ x, y: 1.3, z, vx: dx / d * 3, vy: 0, vz: dz / d * 3, life: .06, s: .2, c: Cc.hot, c2: Cc.fire }); fire('tracer', x, 1.25, z, f.x + rnd(-j, j), f.y + f.k.top * .5, f.z + rnd(-j, j), 44, { mine: 1, dmg: 2.2, life: .7 }); Sound.foe(); } } } }
      stride(p, mv, p.burst || p.aim > 0 || f && mv < .7 ? to : p.yaw, dt, !!f);
    } else {
      p.tyaw = turn(p.tyaw, f ? to : p.yaw, dt * 1.3);
      if (p.aim > 0) { p.aim -= dt; if (p.aim <= 0 && f) { p.cd = rnd(3.8, 5.4); const sx = Math.sin(p.tyaw), sz = Math.cos(p.tyaw), x = p.x + sx * 4.4, z = p.z + sz * 4.4; fire('shell', x, 1.9, z, p.x + sx * d, f.k.top * .5, p.z + sz * d, 46, { mine: 1, dmg: 48, splash: 3, size: 1.3, big: 1.25, life: 1.2 }); p.kick = 1; muzzleBlast(x, 1.9, z, sx, sz, 1); Sound.tank(dm + 12); } } else if (f && d < k.range && p.cd < 0 && Math.abs(turn(0, to - p.tyaw, 9)) < .1) p.aim = .6;
      p.kick = Math.max(0, (p.kick || 0) - dt * 1.8); const w = p.tyaw - p.yaw, q = p.kick ** 2; p.t.rotation.y = w; p.t.position.set(-Math.sin(w) * q * .7, 1.42, .1 - Math.cos(w) * q * .7); p.g.position.set(p.x, 0, p.z); p.g.rotation.set(-Math.cos(w) * q * .13, p.yaw, Math.sin(w) * q * .13, 'YXZ');
      p.roll = (p.roll || 0) + mv * dt; if (p.roll > .4) { p.roll = 0; const sa = Math.sin(p.yaw), ca = Math.cos(p.yaw); for (const o of [-1.77, 1.77]) { D.position.set(p.x + ca * o - sa * 1.9, .05, p.z - sa * o - ca * 1.9); D.rotation.set(0, p.yaw, 0); D.scale.setScalar(1); treads.put(); } } if (mv > 1 && Math.random() < dt * 5) snowPuff(p.x - Math.sin(p.yaw) * 2, p.z - Math.cos(p.yaw) * 2, 1, .6, 1);
      if (p.hp < k.hp * .4 && Math.random() < dt * 8) puff.add({ x: p.x + rnd(-1, 1), y: 2.4, z: p.z + rnd(-1, 1), vx: .6, vy: 3, vz: 0, life: 1.2, s: .7, c: Cc.smoke, c2: Cc.smoke2, grow: 1 }); const mt = p.hit > 0 ? matHit : matArmy; if (p.mt !== mt) { p.mt = mt; for (const c of p.g.children) c.material = mt; }
    }
  }
}

/* ---------- Everything else that moves ---------- */
function tickProps(dt) {
  M.props.wave(G.t); for (const p of pumps) p.o.rotation.x = Math.sin(G.t * 1.1 + p.a) * .26; tickBodies(dt); drawTroops(); tickBurns(dt); tickBlocks(dt); tickWrecks(dt); for (const g of groves) g.visible = Math.abs(g.mid - look.z) < 82;
  trees.forEach((t, i) => { if (t.jolt > 0 && !t.f) { t.jolt = Math.max(0, t.jolt - dt); treeAt(t, i); } if (t.f && t.f < 1) { t.v += dt * 5; t.f = Math.min(1, t.f + t.v * dt); if (t.f >= 1) snowPuff(t.x + -t.az * 3 * t.s, t.z + t.ax * 3 * t.s, 5, .6, 4); treeAt(t, i); } });
  for (let i = tossed.length; i--;) { const o = tossed[i], m = o.m; o.t += dt; o.vy -= 26 * dt; m.position.x += o.vx * dt; m.position.y += o.vy * dt; m.position.z += o.vz * dt; m.rotation.x += o.rx * dt; m.rotation.z += o.rz * dt; if (m.position.y < .3 && o.vy < 0) { if (o.vy < -8 && o.life > 2) { boom(m.position.x, .3, m.position.z, .8, 0); } m.position.y = .3; o.vy *= -.25; o.vx *= .4; o.vz *= .4; o.rx *= .2; o.rz *= .2; } if (o.t > o.life) { m.scale.multiplyScalar(1 - Math.min(1, dt * 5)); if (o.t > o.life + 1) { m.removeFromParent(); tossed.splice(i, 1); } } }
  for (const w of wrecks) { w.t += dt; if (w.t < (w.big ? 60 : 14) && Math.abs(w.z - pl.z) < 50 && Math.random() < dt * (w.big ? 9 : 4)) { plumePuff(w.x, w.big ? 4 : 1.2, w.z, w.big ? 3.4 : 1.4, w.big ? 5.5 : 4, false); glow.add({ x: w.x + rnd(-.8, .8), y: 1.2, z: w.z + rnd(-.8, .8), vx: 0, vy: 2.4, vz: 0, life: .4, s: .45, c: Cc.fire, c2: Cc.ember }); } }
  crates = crates.filter(c => { c.m.rotation.y += dt * 1.2; if (c.h > 0) { c.h -= dt * 15; c.m.position.y = Math.max(.2, c.h); if (c.h <= 0) snowPuff(c.x, c.z, 12, .7, 6); return true; } c.m.position.y = .25 + Math.sin(G.t * 3) * .15; if (pl.dead || Math.hypot(c.x - pl.x, c.z - pl.z) > 2.8 || pl.hp >= TUNE.hull) return true; pl.hp = Math.min(TUNE.hull, pl.hp + 30); world.remove(c.m); Sound.repair(); for (let i = 0; i < 16; i++) glow.add({ x: pl.x + rnd(-2, 2), y: rnd(1, 5), z: pl.z + rnd(-2, 2), vx: 0, vy: 5, vz: 0, life: .6, s: .25, c: Cc.heal }); return false; });
  for (const l of lamps) l.intensity *= Math.exp(-dt * l.fade);
  if (storm.g.visible) { storm.tick(dt); return; }
  const a = flakes.geometry.attributes.position, p = a.array; for (let i = 0; i < p.length; i += 3) { p[i + 1] -= dt * air.fall; p[i] += dt * air.drift; if (p[i + 1] < 0) p[i + 1] += 34; p[i] = ((p[i] - look.x + 50) % 100 + 100) % 100 - 50 + look.x; p[i + 2] = ((p[i + 2] - look.z + 50) % 100 + 100) % 100 - 50 + look.z; } a.needsUpdate = true;
}

/* ---------- Camera ---------- */
const mixz = (a, b, k) => a + (b - a) * k;
function tickCam(dt) {
  const title = G.mode === 'title', narrow = title && Hh <= 480 && W > Hh ? false : W < 760 || W < Hh; let tx = pl.x, tz = pl.z - 6, zm = Hh < 520 ? 16 : narrow ? 21 : 17.2;
  if (title) { zm = narrow ? 10 : 7.6; const o = narrow ? 0 : zm * W / Hh * .42, up0 = narrow ? -3.4 : 3.4; let up = up0; if (W <= 760 && Hh > 480) { const a = $('title').firstElementChild.getBoundingClientRect().bottom, b = ($('ebest').hidden ? $('go') : $('ebest')).getBoundingClientRect().top, c = $('cont').hidden ? b : Math.min(b, $('cont').getBoundingClientRect().top), px = clamp(Math.min((c - a) / 9.6, W * .94 / 9), 14, 60); zm = Hh / 2 / px; up = -((Hh - a - c) / 2 / px - 2.55) / .572; } tx = pl.x - o * S2 - up * S2; tz = pl.z + o * S2 - up * S2; }
  else if (pl.dead) { const e = Math.min(1, DIE.t / 1.6); zm *= DIE.blown ? .88 : 1 - .45 * e; tz = pl.z - 1.5; tx = pl.x - 1.5; }
  else if (!touch.on) { tx += clamp((aim.x - pl.x) * .16, -5, 5); tz += clamp((aim.z - pl.z) * .16, -6, 5); }
  let lft = pl.y * .45; if (G.intro) { zm = narrow ? 33 : mixz(27, 19, clamp((22 - pl.y) / 20, 0, 1)); tx = pl.x; tz = pl.z - 4; lft = pl.y * .8 + 3 * clamp(pl.y / 20, 0, 1); }
  const k = title ? 1 : 1 - Math.exp(-dt * 5); look.x = lerp(look.x, tx, k); look.z = lerp(look.z, tz, k); zoom = title ? zm : lerp(zoom, zm, 1 - Math.exp(-dt * (pl.dead ? DIE.blown ? 9 : 5 : 3))); shake *= Math.exp(-dt * 6); gait.cam *= Math.exp(-dt * 8); G.punch = (G.punch || 0) * Math.exp(-dt * 9);
  const s = calm ? 0 : shake; cam.position.set(look.x + CAM.x + rnd(-s, s), CAM.y + lft + rnd(-s, s) + (calm ? 0 : gait.cam), look.z + CAM.z + rnd(-s, s)); cam.up.set(0, 1, 0); cam.lookAt(cam.position.x - CAM.x, cam.position.y - CAM.y, cam.position.z - CAM.z);
  const asp = W / Hh, zz = zoom * (1 - (calm ? 0 : G.punch)); cam.left = -zz * asp; cam.right = zz * asp; cam.top = zz; cam.bottom = -zz; cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  const g = 104 / 2048 * 8, sx = Math.round(look.x / g) * g, sz = Math.round((look.z - 4) / g) * g; sun.position.set(sx - 62, 58, sz + 34); sun.target.position.set(sx, 0, sz);
}

/* ---------- HUD ---------- */
const put = (el, v) => { if (el.textContent !== v) el.textContent = v; }, cell = id => { const e = $(id); return { e, v: e.querySelector('span'), b: e.querySelector('i') }; }, ui = { hull: cell('a-hull'), gun: cell('a-gun'), rkt: cell('a-rkt'), las: cell('a-las'), jet: cell('a-jet'), tes: cell('a-tes'), shd: cell('a-shd') }, names = document.querySelector('#route .names');
const setMap = m => { G.map = m; SECTORS = MAPS[m].sectors; names.replaceChildren(...SECTORS.map(s => { const b = document.createElement('b'); b.textContent = s.name; return b; })); put($('bossname'), MAPS[m].boss); }; setMap('snow');
SECTORS.slice(1).forEach((s, i) => { const u = document.createElement('u'); u.style.left = (i + 1) * 25 + '%'; $('track').append(u); });
const routePct = p => { for (let i = SECTORS.length; i--;) if (p >= SECTORS[i].at) { const a = SECTORS[i].at, b = SECTORS[i + 1]?.at ?? END; return clamp((i + (p - a) / (b - a)) * 25, 0, 100); } return 0; };
const mmss = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
let toastT = 0; const say = (h, p = '') => { put($('toast').children[0], h); put($('toast').children[1], p); $('toast').classList.add('show'); toastT = 3.6; };
function hud(dt) {
  document.body.classList.toggle('dying', pl.dead && G.mode === 'play'); toastT -= dt; if (toastT < 0) $('toast').classList.remove('show'); pl.hurt = Math.max(0, pl.hurt - dt * 1.6); $('hurt').style.opacity = Math.max(pl.hurt * .8, pl.hp < 25 && G.mode === 'play' ? .25 + Math.sin(G.t * 5) * .12 : 0);
  const set = (c, txt, v, cls) => { put(c.v, txt); c.b.style.transform = `scaleX(${clamp(v, 0, 1)})`; const n = 'plate ' + cls; if (c.e.className !== n) c.e.className = n; };
  set(ui.hull, Math.ceil(pl.hp) + '%', pl.hp / TUNE.hull, pl.hp < 30 ? 'hot' : ''); set(ui.gun, pl.jam ? 'Jammed' : pl.heat > .7 ? 'Hot' : pl.spin > .02 && pl.spin < 1 && ptr.l ? `Spin ${Math.round(pl.spin * 100)}%` : pl.spin >= 1 ? 'Full spin' : 'Ready', 1 - pl.heat, pl.jam || pl.heat > .7 ? 'hot' : 'ready');
  const full = pl.rk >= TUNE.rockets && !pl.salvo; set(ui.rkt, full ? 'Ready' : pl.salvo ? 'Firing' : 'Loading', pl.rk / TUNE.rockets, full ? 'ready' : '');
  set(ui.jet, pl.air ? (pl.thrust ? 'Burning' : 'Falling') : pl.boostCd > 0 ? Math.ceil(pl.boostCd) + 's' : 'Ready', pl.air ? pl.fuel / TUNE.jetFuel : 1 - pl.boostCd / TUNE.jetCool, pl.thrust ? 'hot' : pl.boostCd > 0 || pl.air ? '' : 'ready');
  set(ui.las, pl.beam > 0 ? 'Firing' : pl.cool > 0 ? Math.ceil(pl.cool) + 's' : pl.charge >= 1 ? 'Release' : pl.charge > 0 ? Math.floor(pl.charge * 100) + '%' : 'Ready', pl.beam > 0 ? pl.beam / TUNE.laserTime : pl.cool > 0 ? 1 - pl.cool / TUNE.laserCool : pl.charge > 0 ? pl.charge : 1, pl.beam > 0 || pl.charge > 0 ? 'hot' : pl.cool > 0 ? '' : 'ready');
  set(ui.shd, pl.shield > 0 ? `On ${Math.ceil(pl.shield)}s` : pl.shieldCool > 0 ? Math.ceil(pl.shieldCool) + 's' : 'Ready', pl.shield > 0 ? pl.shield / TUNE.shieldTime : 1 - pl.shieldCool / TUNE.shieldCool, pl.shield > 0 ? 'on' : pl.shieldCool > 0 ? '' : 'ready');
  if (G.sand) set(ui.tes, pl.arc ? 'Firing' : pl.volt >= 1 ? 'Ready' : Math.floor(pl.volt * 100) + '%', pl.volt, pl.arc ? 'hot' : pl.volt > .2 ? 'ready' : '');
  if (G.endless) { const left = foes.length + wave.queue.reduce((s, q) => s + q.kinds.length, 0), rest = wave.lull > 0; put($('wn'), rest ? (wave.n ? `Wave ${wave.n} cleared` : 'Get ready') : `Wave ${wave.n}`); put($('wt'), rest ? `Wave ${wave.n + 1} in ${Math.ceil(wave.lull)}s` : `${left} ${left === 1 ? 'enemy' : 'enemies'} left`); $('wb').style.transform = `scaleX(${rest ? clamp(1 - wave.lull / 9, 0, 1) : clamp(left / (wave.total || 1), 0, 1)})`; }
  const pc = routePct(-pl.z); $('me').style.left = pc + '%'; $('track').firstElementChild.style.width = pc + '%'; [...names.children].forEach((b, i) => b.classList.toggle('on', i === G.sector)); put($('kills'), String(G.kills)); put($('pals'), String(pals.length)); put($('clock'), mmss(G.clock));
  const bs = boss && boss.awake; $('boss').hidden = !bs; if (bs) $('bossbar').style.transform = `scaleX(${boss.hp / boss.k.hp})`;
  // Overlay: enemy health, off-screen pointers, crosshair
  ctx.clearRect(0, 0, W, Hh); G.flash = Math.max(0, G.flash - dt * 3.2); if (G.mode !== 'play') return; if (G.flash > 0) { ctx.fillStyle = `rgba(255,236,240,${(calm ? .25 : .7) * G.flash})`; ctx.fillRect(0, 0, W, Hh); }
  for (const f of foes) {
    if (f === boss || !f.awake) continue; const [x, y] = toScreen(f.x, f.y + f.k.top + 1.2, f.z);
    if (f.rpg) { const up = f.aim > 0, k = up ? 9 : 6; ctx.fillStyle = '#1c2740'; ctx.beginPath(); ctx.moveTo(x - k - 3, y - k - 2); ctx.lineTo(x + k + 3, y - k - 2); ctx.lineTo(x, y + 4); ctx.fill(); ctx.fillStyle = up ? '#ff4a30' : '#ffcf4a'; ctx.beginPath(); ctx.moveTo(x - k, y - k); ctx.lineTo(x + k, y - k); ctx.lineTo(x, y); ctx.fill(); }
    if (f.kind === 'heli' && f.aim > 0) { const a = toScreen(f.x, f.y - .4, f.z), b = toScreen(f.tx, .2, f.tz), q = 1 - f.aim / .9; ctx.strokeStyle = `rgba(216,64,43,${.25 + q * .6})`; ctx.lineWidth = 1.5 + q * 1.5; ctx.setLineDash([10, 7]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([]); const R = 2.2 * Hh / (zoom * 2); ctx.beginPath(); ctx.ellipse(b[0], b[1], R * (1.8 - q * .8), R * (1.8 - q * .8) * .6, 0, 0, TAU); ctx.stroke(); }
    if (f.kind === 'tank' && f.aim > 0) { const sx = Math.sin(f.tyaw), sz = Math.cos(f.tyaw), a = toScreen(f.x + sx * 4.6, 1.9, f.z + sz * 4.6), b = toScreen(f.x + sx * 34, 2.6, f.z + sz * 34); ctx.strokeStyle = `rgba(216,64,43,${.25 + (1 - f.aim) * .6})`; ctx.lineWidth = 1.5 + (1 - f.aim) * 1.5; ctx.setLineDash([10, 7]); ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke(); ctx.setLineDash([]); }
    if (f.shock > 0) { ctx.fillStyle = '#7fe6ff'; ctx.fillRect(x - 3, y - 14, 6, 6); }
    if (f.hp < f.k.hp && f.kind !== 'soldier') { const w = f.r * 18; ctx.fillStyle = '#1c2740'; ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, 8); ctx.fillStyle = '#f2b51d'; ctx.fillRect(x - w / 2, y, w * f.hp / f.k.hp, 4); }
    if (!G.endless && f.kind !== 'soldier' && (x < 0 || x > W || y < 0 || y > Hh)) { const a = Math.atan2(y - Hh / 2, x - W / 2), ex = clamp(x, 22, W - 22), ey = clamp(y, 92, Hh - 110); ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = '#d8402b'; ctx.beginPath(); ctx.moveTo(11, 0); ctx.lineTo(-7, -9); ctx.lineTo(-7, 9); ctx.fill(); ctx.restore(); }
  }
  if (!pl.dead) for (const p of pals) { const [x, y] = toScreen(p.x, p.k.top + (p.kind === 'tank' ? 1.3 : .9), p.z); ctx.fillStyle = '#1c2740'; ctx.beginPath(); ctx.arc(x, y, 5.5, 0, TAU); ctx.fill(); ctx.fillStyle = '#5fd4ff'; ctx.beginPath(); ctx.arc(x, y, 3.5, 0, TAU); ctx.fill(); if (p.kind === 'tank' && p.hp < p.k.hp) { ctx.fillStyle = '#1c2740'; ctx.fillRect(x - 23, y + 8, 46, 8); ctx.fillStyle = '#5fd4ff'; ctx.fillRect(x - 21, y + 10, 42 * p.hp / p.k.hp, 4); } }
  for (const b of blocks) if (b.stages && b.hp < b.max && b.hurtT < 4) { const [x, y] = toScreen(b.x, b.h + 1.6, b.z), w = 74, q = b.hp / b.max; ctx.globalAlpha = Math.min(1, 4 - b.hurtT); ctx.fillStyle = '#1c2740'; ctx.fillRect(x - w / 2 - 2, y - 2, w + 4, 9); ctx.fillStyle = q < .28 ? '#ff4a30' : q < .55 ? '#ff9a3c' : '#e8ecf4'; ctx.fillRect(x - w / 2, y, w * q, 5); ctx.fillStyle = '#1c2740'; for (const n of [.28, .55, .8]) ctx.fillRect(x - w / 2 + w * n - 1, y, 2, 5); ctx.globalAlpha = 1; }
  // Endless: a marker on the screen edge for each group still on its way
  if (G.endless) for (const q of wave.fronts) { let x = 0, z = 0, n = 0; for (const f of q.men) if (f.hp > 0) { x += f.x; z += f.z; n++; } if (!n) continue; const [px, py] = toScreen(x / n, 1, z / n); if (px > 0 && px < W && py > 0 && py < Hh) continue;
    const dx = px - W / 2, dy = py - Hh / 2, a = Math.atan2(dy, dx), k = Math.min((W / 2 - 40) / Math.abs(dx || 1), (Hh / 2 - (Hh < 600 ? 90 : 135)) / Math.abs(dy || 1)), b = 1 + Math.sin(G.t * 6) * .08; ctx.save(); ctx.translate(W / 2 + dx * k, Hh / 2 + dy * k); ctx.save(); ctx.rotate(a); ctx.scale(b, b); ctx.fillStyle = '#1c2740'; ctx.beginPath(); ctx.moveTo(30, 0); ctx.lineTo(12, -15); ctx.lineTo(12, 15); ctx.fill(); ctx.fillStyle = '#f2b51d'; ctx.beginPath(); ctx.moveTo(26, 0); ctx.lineTo(14, -10); ctx.lineTo(14, 10); ctx.fill(); ctx.restore(); ctx.fillStyle = '#1c2740'; ctx.beginPath(); ctx.arc(0, 0, 14, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '700 15px "Saira Semi Condensed",Arial,sans-serif'; ctx.textAlign = 'center'; ctx.fillText(n, 0, 5); ctx.restore(); }
  if (pl.dead) return; if (aim.gx !== undefined && !touch.on) { const [x, y] = toScreen(aim.gx, aim.y, aim.gz); ctx.lineWidth = 4.5; ctx.strokeStyle = '#1c2740aa'; ctx.beginPath(); ctx.arc(x, y, 6, 0, TAU); ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = '#ffcf4a'; ctx.stroke(); }
  let [cx, cy] = touch.on ? toScreen(aim.x, aim.y, aim.z) : [ptr.x, ptr.y]; ctx.lineWidth = 5; ctx.strokeStyle = '#1c2740aa'; const cross = () => { ctx.beginPath(); for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { ctx.moveTo(cx + a * 8, cy + b * 8); ctx.lineTo(cx + a * 18, cy + b * 18); } ctx.stroke(); }; cross(); ctx.lineWidth = 2.5; ctx.strokeStyle = aim.foe ? '#ff4a30' : '#ffffff'; cross(); ctx.fillStyle = ctx.strokeStyle; ctx.fillRect(cx - 1.5, cy - 1.5, 3, 3);
  if (pl.charge > 0 || pl.beam > 0) { const v = pl.beam > 0 ? pl.beam / TUNE.laserTime : pl.charge; ctx.lineWidth = 7; ctx.strokeStyle = '#1c274088'; ctx.beginPath(); ctx.arc(cx, cy, 27, 0, TAU); ctx.stroke(); ctx.lineWidth = 4; ctx.strokeStyle = v >= 1 ? '#fff' : '#ff3d6e'; ctx.beginPath(); ctx.arc(cx, cy, 27, -Math.PI / 2, -Math.PI / 2 + v * TAU); ctx.stroke(); }
  if (aim.foe) { const f = aim.foe, [x, y] = toScreen(f.x, f.y + f.k.top * .5, f.z), r = f.r * 1.3 * Hh / (zoom * 2); ctx.lineWidth = 2.5; ctx.strokeStyle = '#ff4a30'; ctx.beginPath(); for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { ctx.moveTo(x + a * r, y + b * (r - 8)); ctx.lineTo(x + a * r, y + b * r); ctx.lineTo(x + a * (r - 8), y + b * r); } ctx.stroke(); if (f.k.armoured && (ptr.l || touch.on)) { const t = 'Armoured: use rockets or laser'; ctx.font = '700 15px "Saira Semi Condensed",Arial,sans-serif'; ctx.textAlign = 'center'; const w = ctx.measureText(t).width; ctx.fillStyle = '#1c2740'; ctx.fillRect(x - w / 2 - 8, y + r + 8, w + 16, 24); ctx.fillStyle = '#fff'; ctx.fillText(t, x, y + r + 25); } }
}

/* ---------- The opening: flown in by Chinook, dropped into the battle ---------- */
let lift = null; // the helicopter over the battlefield
function startIntro(map) {
  deploy(0, true, map); $('toast').classList.remove('show'); toastT = 0; const o = G.intro = { t: 0, sky: true, wait: 0, line: -1 }; pals.forEach(p => p.g.visible = false);
  // Pose the mech dangling from its slings and take a copy for the flight
  const at = { x: pl.x, z: pl.z }; o.x = at.x; o.z = at.z; G.after = 0; Object.assign(pl, { x: 0, z: 0, yaw: 0, aim: 0 }); hips.position.set(0, 3.55, 0); hips.rotation.set(0, 0, 0); feet.forEach(f => { f.x = f.s * 1.4; f.z = -.5 - f.s * .25; f.y = -.95 + f.s * .12; f.yaw = 0; f.pitch = .5; }); solveLegs(0, 3.55, 0, 0, 1); torso.position.set(0, 4, 0); torso.rotation.set(0, 0, 0);
  for (const j of [...jets, chargeOrb, beamA, beamB]) j.visible = false; mech.updateMatrixWorld(true); legs.updateMatrixWorld(true); Intro.open({ mat: matArmy, mech, legs, bubble, desert: G.sand, coil: torus.material }); $('veil').style.background = Intro.now.veil; place(at.x, at.z);
  document.body.classList.add('cine'); $('skip').hidden = false; $('veil').style.opacity = 1; mode('intro'); Sound.duck(false); o.cue = Sound.intro(Intro.now.voice, Intro.now.score); if (!touch.on) put($('skip'), 'Skip intro (Space)');
}
function introLine(t) { const o = G.intro, i = Intro.now.LINES.findIndex(l => t >= l[0] - .1 && t < l[1]); if (i === o.line) return; o.line = i; const c = $('comms'); c.classList.toggle('on', i >= 0); if (i >= 0) { put(c.children[0], Intro.now.LINES[i][2]); put(c.children[1], Intro.now.LINES[i][3]); } }
function tickIntro(dt) {
  const o = G.intro; if (!o.cue.ready && o.wait < 4) { o.wait += dt; Intro.tick(0, dt, W, Hh, calm, bubble); return; }
  o.t += dt; const a = Sound.introTime(); if (a != null) { if (a > o.t + .07) o.t = a; else if (a < o.t - .07) o.t -= dt; } const t = o.t; introLine(t);
  if (o.sky) {
    Intro.tick(t, dt, W, Hh, calm, bubble); $('veil').style.opacity = Math.max(1 - t / 1.4, clamp((t - Intro.now.CUT + .9) / .8, 0, 1)); if (G.sand) { const z = t > 29.6 && t < 34.9; if (z !== !!o.arc) { o.arc = z; Sound.tesla(z); } if (t > 33.9 && !o.pop) { o.pop = 1; Sound.zap(4); } } else if (t > 34.95 + Intro.X && !o.sh) { o.sh = 1; Sound.shield(true); } if (!G.sand && t > 37.1 + Intro.X && o.sh === 1) { o.sh = 2; Sound.shield(false); }
    if (t >= Intro.now.CUT) toDrop(); return;
  }
  $('veil').style.opacity = clamp(1 - (t - Intro.now.CUT) / .9, 0, 1);
}
// Out of the clouds: the real battlefield, with the Chinook coming in over it
function toDrop() {
  const o = G.intro; o.sky = false; Intro.close(); pals.forEach(p => p.g.visible = true); lift = Intro.lifter(matArmy); lift.rotation.y = Math.PI; lift.free = 0; scene.add(lift); mode('play'); pl.safe = 1e3; pl.air = true; pl.bx = 0; pl.bz = 0; pl.y = 25; pl.z = o.z + 34; look.set(pl.x, 0, pl.z); zoom = 27; tickCam(0);
}
function flyIn(dt) {
  const o = G.intro, u = clamp((o.t - Intro.now.CUT) / (Intro.now.DROP - .5 - Intro.now.CUT), 0, 1), e = 1 - (1 - u) ** 2.2; pl.yaw = pl.aim = Math.PI; pl.safe = 1e3;
  if (o.t < Intro.now.DROP) { pl.x = o.x + Math.sin(o.t * 1.1) * .4 * (1 - u); pl.z = o.z + 34 * (1 - e); pl.y = 25 - e * 2 + Math.sin(o.t * 1.6) * .3; pl.vy = 0; return; }
  if (!o.gone) { o.gone = 1; pl.vy = -1; Sound.release(); shake = Math.max(shake, .3); for (let i = 0; i < 26; i++) glow.add({ x: pl.x + rnd(-1.6, 1.6), y: pl.y + 7.4, z: pl.z + rnd(-1.6, 1.6), vx: rnd(-6, 6), vy: rnd(-2, 5), vz: rnd(-6, 6), life: rnd(.2, .5), s: rnd(.1, .22), c: Cc.hot, c2: Cc.ember, g: 20 }); lift.free = .01; }
  // Fall free, brake hard on the jets, then drop the last stretch
  if (pl.y > 12.5 && !o.jet) { pl.vy -= 15 * dt; pl.y += pl.vy * dt; } else { if (!o.jet) { o.jet = 1; pl.fuel = .42; Sound.jets(true); } fly(dt, true, 0, 0, 0); if (!pl.air) endIntro(false); }
}
// The helicopter turns away once its load is gone
function tickLift(dt) {
  const L = lift; if (!L.free) L.position.set(pl.x, pl.y, pl.z); else { L.free += dt; const f = L.free, v = Math.min(26, f * f * 5); L.position.y += dt * Math.min(9, 1 + f * 4); L.position.z -= Math.cos(L.rotation.y - Math.PI) * v * dt; L.position.x -= Math.sin(L.rotation.y - Math.PI) * v * dt; L.rotation.y -= dt * Math.min(.5, f * .3); L.body.rotation.x = Math.min(.24, .05 + f * .08); L.body.rotation.z = Math.min(.22, f * .1); if (f > 7) { scene.remove(L); lift = null; return; } }
  L.tick(dt, null, L.free); }
function endIntro(skip) {
  const o = G.intro; if (!o) return; G.intro = null; Intro.close(); introLineOff(); document.body.classList.remove('cine'); $('skip').hidden = true; $('veil').style.opacity = 0; const end = !skip && Intro.now.last; Sound.endIntro(skip ? .15 : 1, !!end); Sound.tesla(false);
  if (skip) { if (lift) { scene.remove(lift); lift = null; } Sound.jets(false); deploy(0, true); return; }
  for (const p of pals) p.hp = p.k.hp; pl.safe = 2.5; pl.boostCd = 1; G.clock = 0; letGo(); if (end) { say(end[1], end[2]); G.after = 5.6; } else opening();
}
const opening = () => say(SECTORS[0].name, G.sand ? `Head up and to the right. ${touch.on ? 'Hold Tesla' : 'Hold Q'} for the Tesla coil.` : 'Head up and to the right, along the road.');
const introLineOff = () => $('comms').classList.remove('on');
$('skip').onclick = () => endIntro(true);
const draw = () => { const S = G.intro?.sky && Intro.scene; if (S) Intro.draw(renderer); else renderer.render(scene, cam); };

/* ---------- Flow ---------- */
function mode(m) { G.mode = m; Sound.duck(m !== 'play'); for (const id of ['title', 'pause', 'end']) $(id).hidden = id !== m; $('hud').hidden = m === 'title' || m === 'end'; $('pads').hidden = !(touch.on && m === 'play'); document.body.classList.toggle('play', m === 'play'); if (m !== 'play') { letGo(); Sound.motor(0); Sound.laser(0); Sound.tesla(false); pl.arc = false; } else document.activeElement?.blur(); }
const kitUi = () => { $('a-tes').hidden = $('bt').hidden = !G.sand; $('arms').classList.toggle('seven', G.sand); put($('bossname'), G.endless ? 'Siege crawler' : MAPS[G.map].boss); };
function deploy(cp, fresh, map = G.map) { G.after = 0; if (map !== G.map) setMap(map); save.set({ map }); build(cp); kitUi(); $('route').hidden = false; $('wave').hidden = true; if (fresh) { G.clock = 0; G.kills = 0; G.breach = false; G.fromStart = cp === 0; } G.cp = cp; G.breach = false; ptr.x = ptr.x || W * .7; ptr.y = ptr.y || Hh * .3; Sound.start(); mode('play'); say(SECTORS[cp].name, cp ? 'Redeployed at this checkpoint.' : G.sand ? `Head up and to the right. ${touch.on ? 'Hold Tesla' : 'Hold Q'} for the Tesla coil.` : 'Head up and to the right, along the road.'); }
const pause = () => mode('pause'), resume = () => { Sound.start(); mode('play'); }, muteUi = () => { put($('mute'), Sound.toggle() ? 'Turn sound on' : 'Mute sound'); };
const stats = list => $('es').replaceChildren(...list.map(([k, v]) => { const d = document.createElement('div'), b = document.createElement('b'); b.textContent = v; d.append(b, k); return d; }));
function endless() { build(-1); kitUi(); G.clock = 0; G.kills = 0; $('route').hidden = true; $('wave').hidden = false; ptr.x = ptr.x || W * .7; ptr.y = ptr.y || Hh * .3; Sound.start(); mode('play'); say('Hold the station', 'Waves will come from every direction.'); }
function toTitle() { build(0); pals.forEach(p => p.g.removeFromParent()); pals = []; toastT = 0; $('toast').classList.remove('show'); pose(); tick(.016); mode('title'); titleUi(); }
// Full screen. Esc leaves it (the browser's own rule), so pause then rather than play on unseen
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement, fsBtns = [...document.querySelectorAll('.fs')]; let fsMine = false;
const fsLabel = t => ['fst', 'fsp'].forEach(i => put($(i), t));
const fullUi = async () => { const d = document, r = d.documentElement; fsMine = true; try { if (fsEl()) await (d.exitFullscreen || d.webkitExitFullscreen).call(d); else await (r.requestFullscreen || r.webkitRequestFullscreen).call(r); } catch { fsMine = false; fsLabel('Full screen not allowed here'); } };
for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { const on = !!fsEl(); fsLabel(on ? 'Exit full screen' : 'Full screen'); $('fsh').setAttribute('aria-label', on ? 'Exit full screen' : 'Full screen'); if (!on && !fsMine && G.mode === 'play' && !G.intro) pause(); fsMine = false; resize(); });
if (!(document.fullscreenEnabled || document.webkitFullscreenEnabled)) fsBtns.forEach(b => b.hidden = true); fsBtns.forEach(b => b.onclick = () => { b.blur(); fullUi(); });
const musicUi = () => { const on = Sound.toggleMusic(); save.set({ quiet: !on }); put($('tune'), on ? 'Turn music off' : 'Turn music on'); };
function finish(win) {
  if (G.endless) {
    mode('end'); const s = save.get(), n = Math.max(1, wave.n), held = wave.lull > 0 ? wave.n : wave.n - 1, best = Math.max(held, s.wave || 0), kills = Math.max(G.kills, s.ekills || 0); save.set({ wave: best, ekills: kills }); G.win = false;
    put($('et'), 'Station overrun'); put($('ep'), `You fell on wave ${n}.`); stats([['Waves cleared', held], ['Destroyed', G.kills], ['Time', mmss(G.clock)], ['Best, waves cleared', best], ['Best, destroyed', kills]]); put($('again'), 'Try again'); $('fresh').hidden = true; $('again').focus(); return;
  }
  mode('end'); const s = save.get(), Q = MAPS[G.map]; const first = win && !G.sand && !open2(); let best = s[Q.best]; if (win && G.fromStart && (!best || G.clock < best)) { best = G.clock; save.set({ [Q.best]: best }); } if (win) save.set({ [Q.cp]: 0, ...(G.sand ? {} : { won: 1 }) }); G.win = win;
  put($('et'), win ? Q.win : 'Mech down'); put($('ep'), win ? `You crossed the map and broke the army holding it.${first ? ' The desert campaign is now open.' : ''}` : `You fell in sector ${G.sector + 1} of 4. Your last checkpoint is ${SECTORS[G.cp].name}.`);
  stats([['Destroyed', G.kills], ['Time', mmss(G.clock)], ...(best ? [['Best full run', mmss(best)]] : [])]); put($('again'), win ? G.sand ? 'Play again' : 'On to the desert' : `Redeploy at ${SECTORS[G.cp].name}`); put($('fresh'), win ? 'Play again' : 'Start over'); $('fresh').hidden = win && G.sand; $('again').focus();
}
$('go').onclick = () => startIntro('snow'); $('desert').onclick = () => startIntro('desert'); $('desert').onpointerenter = () => Sound.fetchCue('comms_desert', 'music_intro_desert'); addEventListener('hashchange', titleUi); $('how').onclick = () => $('how').setAttribute('aria-expanded', $('title').classList.toggle('how')); Sound.fetchCue('comms', 'music_intro'); setTimeout(Clouds.warm, 900); $('cont').onclick = () => { const [m, cp] = kept(); deploy(cp, true, m); }; $('bp').onclick = pause; $('res').onclick = resume; $('mute').onclick = muteUi; $('tune').onclick = musicUi; $('quit').onclick = () => G.endless ? endless() : deploy(0, true); $('fresh').onclick = () => deploy(0, true); $('endless').onclick = endless; $('pmenu').onclick = $('emenu').onclick = toTitle; $('again').onclick = () => G.endless ? endless() : G.win ? G.sand ? deploy(0, true) : startIntro('desert') : deploy(G.cp, false);

function tick(dt) {
  if (G.intro) { tickIntro(dt); if (G.intro?.sky) return; }
  G.stopGap -= dt; if (G.stop > 0) { G.stop -= dt; dt *= .08; }
  // Slow motion for the killing blow and the reactor
  if (G.slow > 0) { G.slow -= dt; dt *= calm ? 1 : .32; }
  G.t += dt; if (G.mode === 'play') {
    if (G.after > 0 && (G.after -= dt) <= 0 && G.sector === 0 && !pl.dead) opening(); if (G.intro) G.clock = 0; else if (!pl.dead) G.clock += dt; else if ((G.endT -= dt) < 0) return finish(false);
    if (G.endless) tickWaves(dt); else {
    const p = -pl.z; for (let i = SECTORS.length; i--;) if (p >= SECTORS[i].at) { if (i > G.sector) { G.sector = i; G.cp = i; save.set({ [MAPS[G.map].cp]: i }); say(SECTORS[i].name, reinforce(...escort()) ? (i === 3 ? 'Reinforcements are joining you. Blast the gate open.' : 'Checkpoint reached. Reinforcements are joining you.') : i === 3 ? 'Checkpoint reached. Blast the gate open.' : 'Checkpoint reached.'); Sound.good(); } break; }
    if (p > END && !pl.dead) { if (boss) { pl.z = -END; if (toastT < 0) say(MAPS[G.map].still, 'Destroy it to finish the mission.'); } else return finish(true); } }
  }
  G.heat = foes.some(f => f.awake) ? 5 : (G.heat || 0) - dt; if (!G.intro) Sound.music(G.mode === 'play' && G.heat > 0 ? (G.endless ? 'night' : MAPS[G.map].tune) : 'calm');
  tickPlayer(dt); if (!pl.dead) { walkLegs(dt); mechDetail(dt); } else tickDeath(dt); tickFoes(dt); tickPals(dt); tickShots(dt); tickStrikes(dt); tickProps(dt); tickRings(dt); if (lift) tickLift(dt); glow.tick(dt); puff.tick(dt); tickPlumes(dt); smoke.tick(dt); chip.tick(dt); tickCam(dt); hud(dt);
}
let prev = 0, slow = 0, frames = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - prev) / 1000; prev = now; if (raw <= 0 || G.mode === 'pause') { if (G.mode === 'pause') draw(); return; }
  // Drop render resolution once or twice if this device can't keep up
  if (raw < .25) { slow += raw; if (++frames === 90) { if (slow / 90 > .024 && ratio > .8) { ratio = Math.max(.75, ratio * .72); resize(); } frames = 0; slow = 0; } }
  const dt = Math.min(raw, .05); if (G.manual) return; tick(dt / 2); if (G.mode !== 'pause') tick(dt / 2); draw();
}
function pose() { pl.yaw = pl.aim = .42; feet.forEach(f => { f.yaw = .5; f.x = pl.x + Math.cos(.5) * f.s * 1.35 + (f.s > 0 ? .6 : -.5); f.z = pl.z - Math.sin(.5) * f.s * 1.35 + (f.s > 0 ? 1 : -.8); }); }
// The run to continue: the map played last, or else the other one
function kept() { const s = save.get(); for (const m of s.map === 'desert' ? ['desert', 'snow'] : ['snow', 'desert']) { const cp = s[MAPS[m].cp]; if (cp > 0 && cp < 4) return [m, cp]; } return null; }
// The desert opens once the snow campaign is won. A link ending in #unlock opens it too, for testing.
function open2() { const s = save.get(); return !!(s.won || s.best || s.dbest || s.dcp > 0 || location.hash === '#unlock'); }
function titleUi() { const s = save.get(), k = kept(), o = open2(); $('desert').disabled = !o; put($('desert'), o ? 'Desert campaign' : 'Desert campaign (win the snow first)'); $('cont').hidden = !k; if (k) put($('cont'), `Continue from ${MAPS[k[0]].sectors[k[1]].name}`); $('ebest').hidden = !(s.wave > 0); if (s.wave > 0) put($('ebest'), `Best endless run: ${s.wave} ${s.wave === 1 ? 'wave' : 'waves'} cleared`); }
resize(); toTitle(); if (save.get().quiet) musicUi();
if (matchMedia('(pointer: coarse) and (hover: none)').matches) { $('keys').hidden = true; $('tkeys').hidden = false; }
$('go').disabled = false; put($('go'), 'Snow campaign'); $('endless').disabled = false; titleUi(); requestAnimationFrame(frame);
window.mecha = { drawTroops, tickBodies, matArmy, troop, repaint,  storm, DIE, torso, legs, addPal, hurtPal, MAPS, hurtPlayer, hurtFoe, get SECTORS() { return SECTORS; }, get pals() { return pals; }, wave, endless, startWave, addFoe, get trees() { return trees; }, get crates() { return crates; }, get wrecks() { return wrecks; }, hurtBlock, scene, cam, G, pl, TUNE, tick, Sound, keys, ptr, aim, deploy, touch, draw, startIntro, endIntro, open2, finish, get lift() { return lift; }, get foes() { return foes; }, get boss() { return boss; }, get blocks() { return blocks; }, stats: () => renderer.info.render, toScreen };
}
