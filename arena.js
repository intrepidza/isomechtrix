// The endless map: a moonlit frozen lake with a relay station on the island in the middle. Built on first use.
Models.arena = (() => {
  const T = THREE, { merge, B, C, W, I } = Models, { P, rod, row } = MechParts.kit, H = Math.PI / 2, SN = '#eef2fa', SN2 = '#d5def0';
  let sd = 77; const rn = (a = 1, b) => { sd = sd * 16807 % 2147483647; const r = sd / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const SHORE = 50, ISLE = 24, wob = (a, k) => Math.sin(a * 3 + k) * 1.6 + Math.sin(a * 7 + k * 2) * .9 + Math.sin(a * 13 + k) * .45;
  // Distance to the far ridge: hills rise behind the lake as seen from the camera, and the ground falls away in front
  const height = (x, z) => { const r = Math.hypot(x, z), f = -(x + z) / 1.414 / (r || 1), n = Math.sin(x * .11 + z * .07) * Math.cos(z * .09 - x * .05) + Math.sin(x * .27 + 2) * Math.sin(z * .23) * .5; if (r < 88) return 0; const d = r - 88; return f > .1 ? Math.min(30, d * (.3 + n * .16) * (f + .5)) : -Math.min(14, d * .3 * (.6 - f)); };
  function ground(mat) {
    const g = new T.Group(), pos = [], cs = [], a = new T.Color(), s1 = new T.Color('#c3cde8'), s2 = new T.Color('#b7c3e2'), rock = new T.Color('#6a7396'), P0 = [], N = 74, st = 4, u = new T.Vector3(), v = new T.Vector3();
    for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const x = (i - N / 2) * st, z = (j - N / 2) * st; P0.push([x + rn(-1.2, 1.2), height(x, z), z + rn(-1.2, 1.2)]); }
    const tri = (p, q, r) => { u.set(q[0] - p[0], q[1] - p[1], q[2] - p[2]).cross(v.set(r[0] - p[0], r[1] - p[1], r[2] - p[2])).normalize(); a.copy(s1).lerp(s2, rn()); if (u.y < .86) a.lerp(rock, Math.min(.9, (.86 - u.y) * 5)); for (const k of [p, q, r]) { pos.push(...k); cs.push(a.r, a.g, a.b); } };
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const k = j * (N + 1) + i, A = P0[k], Q = P0[k + 1], R = P0[k + N + 1], E = P0[k + N + 2]; tri(A, R, Q); tri(Q, R, E); }
    const add = (ps, cols, off, m) => { const o = new T.BufferGeometry(), n = ps.length / 3; o.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); if (off) o.setAttribute('normal', new T.Float32BufferAttribute(ps.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); else o.computeVertexNormals(); if (cols) o.setAttribute('color', new T.Float32BufferAttribute(cols, 3)); const e = new T.Mesh(o, m || mat); e.receiveShadow = true; g.add(e); return e; };
    add(pos, cs, 0);
    const flat = (color, off, o = {}) => new T.MeshLambertMaterial({ color, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -off, polygonOffsetUnits: -off, ...o });
    const disc = (R, k, amp, color, y, off, cx = 0, cz = 0) => { const p = [], n = 120, at = i => { const q = i % n / n * Math.PI * 2, r = R + wob(q, k) * amp; return [cx + Math.cos(q) * r, y, cz + Math.sin(q) * r]; }; for (let i = 0; i < n; i++) p.push(cx, y, cz, ...at(i + 1), ...at(i)); return add(p, null, off, flat(color, off)); };
    const strips = (list, color, y, off) => { const p = []; for (const [pts, w] of list) for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l, nz = (bx - ax) / l, w0 = w * (1 - .75 * i / pts.length), w1 = w * (1 - .75 * (i + 1) / pts.length), q = (x, z, s) => [x + nx * s, y, z + nz * s]; p.push(...q(ax, az, w0), ...q(bx, bz, w1), ...q(ax, az, -w0), ...q(ax, az, -w0), ...q(bx, bz, w1), ...q(bx, bz, -w1)); } add(p, null, off, flat(color, off)); };
    disc(SHORE + 2.2, 1, 1, '#dde6f8', .012, 1); disc(SHORE, 1, 1, '#6f9cc6', .016, 2);
    for (let i = 0; i < 9; i++) { const q = i * .7 + rn(.3), r = rn(31, 43); disc(rn(2.5, 5), i, .6, '#5f8cb9', .019, 3, Math.cos(q) * r, Math.sin(q) * r); }
    for (let i = 0; i < 12; i++) { const q = i * .52 + rn(.4), r = rn(29, 46); disc(rn(1.2, 3), i + 4, .45, '#cbd7ef', .022, 4, Math.cos(q) * r, Math.sin(q) * r); }
    // Cracks run and fork across the ice
    const cr = []; for (let i = 0; i < 26; i++) { let q = rn(6.28), r = rn(28, 44), x = Math.cos(q) * r, z = Math.sin(q) * r, d = rn(6.28); const pts = [[x, z]]; for (let s = 0; s < 8; s++) { d += rn(-.55, .55); const nx = x + Math.cos(d) * rn(1.2, 2.6), nz = z + Math.sin(d) * rn(1.2, 2.6), l = Math.hypot(nx, nz); if (l > SHORE - 3 || l < ISLE + 3) break; x = nx; z = nz; pts.push([x, z]); if (s === 3) { const e = d + (rn() < .5 ? 1 : -1); cr.push([[[x, z], [x + Math.cos(e) * 2, z + Math.sin(e) * 2], [x + Math.cos(e + .3) * 3.6, z + Math.sin(e + .3) * 3.6]], .1]); } } if (pts.length > 2) cr.push([pts, .17]); }
    strips(cr, '#c6def2', .026, 5);
    disc(ISLE + 1.6, 5, .7, '#e6edfa', .03, 6); disc(ISLE, 5, .7, '#c0cbe7', .034, 7);
    // Four tracks lead in across the ice from the edge of the map
    const road = (q, w, o) => { const pts = []; for (let r = 8; r < 118; r += 4) { const b = q + Math.sin(r * .06 + q) * .07, x = Math.cos(b) * r - Math.sin(b) * o, z = Math.sin(b) * r + Math.cos(b) * o; pts.push([x, z]); } const p = []; for (let i = 0; i < pts.length - 1; i++) { const [ax, az] = pts[i], [bx, bz] = pts[i + 1], l = Math.hypot(bx - ax, bz - az), nx = -(bz - az) / l * w, nz = (bx - ax) / l * w; p.push(ax + nx, .037, az + nz, bx + nx, .037, bz + nz, ax - nx, .037, az - nz, ax - nx, .037, az - nz, bx + nx, .037, bz + nz, bx - nx, .037, bz - nz); } return p; };
    for (let i = 0; i < 4; i++) { const q = i * H; add(road(q, 3.4, 0), null, 8, flat('#a3acca', 8)); for (const o of [-1.5, 1.5]) add(road(q, .45, o), null, 9, flat('#828aae', 9)); }
    for (let i = 0; i < 4; i++) { const q = i * H; g.add(Models.props.road(d => { const b = q + Math.sin(d * .06 + q) * .07; return [Math.cos(b) * d, Math.sin(b) * d]; }, 10, 116, 3.4, mat, { ruts: 1.5, bare: d => d < 24 })); }
    // Landing pad, painted
    const dk = (R, n, color, off, r0 = 0, from = 0, to = 6.2832) => { const p = []; for (let i = 0; i < n; i++) { const a0 = from + (to - from) * i / n, a1 = from + (to - from) * (i + 1) / n, q = (a, r) => [Math.cos(a) * r, .04, Math.sin(a) * r]; p.push(...q(a0, r0), ...q(a1, R), ...q(a0, R), ...q(a0, r0), ...q(a1, r0), ...q(a1, R)); } add(p, null, off, flat(color, off)); };
    dk(10, 12, '#5d6580', 10); dk(9.5, 12, '#8b93ad', 11); for (let i = 0; i < 12; i++) dk(9.5, 1, i % 2 ? '#8089a5' : '#959db6', 12, 5.9, i * .5236, (i + .97) * .5236); dk(5.8, 36, '#d9a62a', 13, 5.3); for (let i = 0; i < 6; i++) dk(8.8, 2, '#d9a62a', 13, 7.6, i * 1.0472 + .42, i * 1.0472 + .62);
    const bar = (x, z, w, d) => add([x - w, .04, z - d, x - w, .04, z + d, x + w, .04, z - d, x + w, .04, z - d, x - w, .04, z + d, x + w, .04, z + d], null, 13, flat('#e9edf6', 13)); bar(-1.7, 0, .42, 2.8); bar(1.7, 0, .42, 2.8); bar(0, 0, 1.3, .42);
    // Pools of lamplight, baked as soft glowing discs
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const cx = cv.getContext('2d'), gr = cx.createRadialGradient(64, 64, 2, 64, 64, 64); gr.addColorStop(0, 'rgba(255,186,110,.42)'); gr.addColorStop(.45, 'rgba(255,165,85,.18)'); gr.addColorStop(1, 'rgba(255,150,70,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    const lm = new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -30, polygonOffsetUnits: -30 }), lg = new T.PlaneGeometry(1, 1).rotateX(-H), bulb = new T.MeshBasicMaterial({ color: '#ffe2a8', fog: false });
    for (const [x, z] of LAMPS) { const k = Math.hypot(x, z), m = new T.Mesh(lg, lm); m.position.set(x - x / k * 3.5, .06, z - z / k * 3.5); m.scale.set(17, 1, 17); m.renderOrder = 1; const b = new T.Mesh(new T.BoxGeometry(1.1, .3, .12), bulb); b.position.set(x - x / k * .75, 6.02, z - z / k * .75); b.rotation.y = Math.atan2(-x, -z); g.add(m, b); }
    const dots = []; for (let i = 0; i < 12; i++) { const q = i * .5236; dots.push(B(.3, .22, .3, Math.cos(q) * 10.3, .1, Math.sin(q) * 10.3, '#fff')); } g.add(new T.Mesh(merge(dots), new T.MeshBasicMaterial({ color: '#ff6a4a', fog: false })));
    return g;
  }
  const LAMPS = [[13.5, -13.5], [-13.5, 13.5], [13.5, 13.5], [-19, -8], [8, -21], [-8, 21]];
  const G = '#7f88a3', D = '#4b5470', Y = '#d9a62a';
  const lamp = () => merge([P(.9, .3, .9, 0, .12, 0, D, { b: .05 }), rod([0, .2, 0], [0, 6.2, 0], .1, G, 7), rod([0, 5.6, 0], [0, 6.2, .8], .05, G), P(1.3, .5, .3, 0, 6.12, .55, '#39425c', { b: .05 }), P(.5, .7, .3, 0, 1.4, .14, Y, { b: .04 }), P(1.4, .1, .4, 0, 6.42, .55, SN, { b: .03 })]);
  // Relay tower: lattice legs, platforms, dishes and an antenna
  function tower() {
    const o = [P(4.6, .5, 4.6, 0, .2, 0, '#6b7390', { b: .08 }), P(4.2, .14, 4.2, 0, .48, 0, SN2, { b: .05 })], hw = y => 1.7 - y * .085, L = [.4, 3, 5.6, 8.2, 10.8];
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) o.push(rod([sx * hw(0), .4, sz * hw(0)], [sx * hw(12), 12, sz * hw(12)], .13, '#9aa3bd', 7), P(.7, .3, .7, sx * hw(0), .6, sz * hw(0), D, { b: .04 }));
    for (let i = 0; i < 4; i++) { const a = L[i], b = L[i + 1], p = hw(a), q = hw(b); for (const s of [-1, 1]) o.push(rod([-p, a, s * p], [q, b, s * q], .055, G), rod([p, a, s * p], [-q, b, s * q], .055, G), rod([s * p, a, -p], [s * q, b, q], .055, G), rod([s * p, a, p], [s * q, b, -q], .055, G), rod([-q, b, s * q], [q, b, s * q], .07, '#aab2c9'), rod([s * q, b, -q], [s * q, b, q], .07, '#aab2c9')); }
    for (const [y, w] of [[5.7, 3.4], [10.9, 2.6]]) { o.push(P(w, .16, w, 0, y, 0, D, { b: .03 }), P(w * .9, .07, w * .9, 0, y + .11, 0, SN, { b: .02 })); for (const s of [-1, 1]) for (const h of [.5, .95]) o.push(rod([-w / 2, y + h, s * w / 2], [w / 2, y + h, s * w / 2], .035, Y), rod([s * w / 2, y + h, -w / 2], [s * w / 2, y + h, w / 2], .035, Y)); for (const a of [-1, 1]) for (const b of [-1, 1]) o.push(rod([a * w / 2, y, b * w / 2], [a * w / 2, y + 1, b * w / 2], .04, Y)); }
    const dish = (x, y, z, r, ry) => { const q = [C(r, r * .35, r * .4, 16, 0, 0, 0, '#d4dae8', H), C(r * .9, r * .3, .06, 16, 0, 0, r * .19, '#aeb6cc', H), rod([0, 0, 0], [0, 0, r * .95], .04, D), B(.16, .16, .2, 0, 0, r, D)]; const m = new T.Matrix4().makeRotationY(ry).setPosition(x, y, z); q.forEach(k => o.push(k.applyMatrix4(m))); };
    dish(.9, 7.6, 1.5, 1.15, .5); dish(1.5, 9.6, -.3, .8, 1.5); dish(-1.2, 6.9, 1.2, .7, -.5); o.push(rod([0, 11, 0], [0, 16.5, 0], .07, '#c8cfdf', 6), rod([-.7, 14, 0], [.7, 14, 0], .04, G), rod([-.5, 15, 0], [.5, 15, 0], .04, G), rod([.6, 11, .4], [.6, 13.4, .4], .04, G), C(.14, .14, .24, 8, 0, 16.6, 0, '#ff5a3c'));
    for (let i = 0; i < 9; i++) o.push(rod([-.28, .8 + i * .55, 1.75 - i * .045], [.28, .8 + i * .55, 1.75 - i * .045], .03, Y)); o.push(P(1.5, 1.5, .9, 2.6, 1, 1, '#5c6886', { b: .06 }), P(1.55, .12, .95, 2.6, 1.8, 1, SN, { b: .04 }), P(.6, .9, .06, 2.4, 1, 1.47, '#39425c', { b: .02 }), B(.18, .1, .04, 2.95, 1.35, 1.47, '#ffb347'));
    return merge(o);
  }
  // Supply container in four states
  function box(c, st) {
    const o = [], dim = k => '#' + new T.Color(c).multiplyScalar(k).getHexString(), lost = (s, i) => st === 3 ? (i * 5 + s) % 3 === 0 : st === 2 ? (i * 5 + s) % 5 === 0 : false, bend = () => st ? rn(-.09, .09) * st : 0;
    o.push(B(2.2, 2.2, 5.6, 0, 1.35, 0, '#191621'), P(2.5, .2, 6, 0, .16, 0, dim(.6), { b: .03 })); for (const x of [-1.17, 1.17]) { for (let i = 0; i < 11; i++) if (!lost(x > 0 ? 1 : 2, i)) o.push(P(.13, 2.25, .44, x, 1.37, -2.65 + i * .53, dim(rn(.86, 1.06) * (1 - st * .1)), { b: .035, r: [0, bend(), bend()] })); o.push(P(.16, .16, 6, x, 2.56, 0, dim(.8), { b: .03 })); for (const z of [-2.95, 2.95]) o.push(P(.2, 2.6, .2, x, 1.35, z, dim(.72), { b: .03 })); }
    for (const x of [-.56, .56]) o.push(P(1.06, 2.2, .1, x, 1.37, 2.96, dim(1 - st * .1), { b: .03, r: [0, st > 1 && x > 0 ? .5 : 0, 0] }), rod([x * .5, .4, 3.05], [x * .5, 2.4, 3.05], .035, '#aab2c9'), P(1.06, 2.2, .1, x, 1.37, -2.96, dim(.85), { b: .03 }));
    o.push(P(2.3, .1, 5.9, 0, 2.6, 0, dim(.75), { b: .03 })); if (st < 2) o.push(P(2.3, .2, 5.8, 0, 2.7, 0, SN, { b: .08 })); else o.push(P(1.5, .16, 2.1, -.3, 2.7, -1.6, SN2, { b: .06 }), P(.9, .1, 1.4, .5, 2.68, 1.2, '#1c1822', { b: .03 }));
    return merge(o);
  }
  // Fuel tank on a cradle. It explodes when it goes.
  function fuel(st) {
    const o = [], R = st > 1 ? '#8f3f33' : '#c2492f', L = z => [C(1.14, 1.14, .16, 18, 0, 1.55, z, st > 1 ? '#6f6671' : '#dfe4ee', H)]; o.push(C(1.1, 1.1, 4.4, 18, 0, 1.55, 0, R, H), C(.7, 1.1, .4, 18, 0, 1.55, 2.4, R, H), C(1.1, .7, .4, 18, 0, 1.55, -2.4, R, H), ...L(-1.3), ...L(1.3), P(1.2, .16, 4.2, 0, 2.66, 0, SN, { b: .07 }), C(.3, .3, .3, 10, 0, 2.75, .2, D));
    for (const z of [-1.5, 1.5]) o.push(P(2.3, .9, .4, 0, .42, z, D, { b: .05 })); o.push(rod([1.2, .3, -2], [1.2, .3, 2], .09, '#e0b33a'), rod([1.2, .3, 0], [.9, 1.1, 0], .09, '#e0b33a'), P(.06, .7, .7, 1.12, 1.6, 0, '#e0b33a', { b: .02, r: [.785, 0, 0] })); for (let i = 0; i < st * 3; i++) o.push(I(rn(.12, .3), rn(.8, 1.1), rn(1.1, 2.2), rn(-2, 2), '#1c1822')); return merge(o);
  }
  // Anti-tank hedgehog
  const trap = () => merge([rod([-1, 0, -.7], [1, 1.9, .7], .15, '#6b5a5c'), rod([1, 0, -.7], [-1, 1.9, .7], .15, '#7a6663'), rod([0, .1, 1.1], [0, 1.8, -1.1], .15, '#5e5058'), P(.5, .4, .5, 0, .95, 0, '#4b434c', { b: .04 }), C(.5, 1.3, .16, 9, 0, .05, 0, SN2)]);
  const four = f => [0, 1, 2, 3].map(f); let kit = null;
  return { LAMPS, SHORE, height, ground, parts: () => kit ||= { lamp: lamp(), tower: tower(), box1: four(s => box('#3f7f8c', s)), box2: four(s => box('#c07a34', s)), fuel: four(fuel), trap: trap() } };
})();
