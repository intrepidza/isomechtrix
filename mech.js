// The player's mech. Bevelled plates with worn edges, merged per moving part. Forward is +z.
const MechParts = (() => {
  const T = THREE, { merge, B, C, W, I } = Models, H = Math.PI / 2, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1);
  const Y = '#f2b51d', Yl = '#ffcf52', Yd = '#c98a12', G = '#434b66', Gd = '#262c40', K = '#171b29', S = '#9aa3b8', L = '#e4e8f0', R = '#c2392c', BR = '#d9a441', SN = '#f1f5fc';
  let sd = 5; const jit = () => { sd = sd * 16807 % 2147483647; return sd / 2147483647; };

  // Chamfered, optionally tapered box. Chamfers are lighter, like paint worn to the primer.
  function P(w, h, d, x, y, z, c, { r: rot = [0, 0, 0], tw = 1, td = 1, b, edge } = {}) {
    b = Math.min(b ?? .07, w * .3, h * .3, d * .3); const X = w / 2, Yy = h / 2, Z = d / 2, v = {}, base = new T.Color(c), eg = new T.Color(edge || c); if (!edge) eg.lerp(new T.Color('#ffffff'), .32);
    for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) { const sx = j > 0 ? tw : 1, sz = j > 0 ? td : 1; v[[i, j, k]] = [[i * X, j * (Yy - b), k * (Z - b)], [i * (X - b), j * Yy, k * (Z - b)], [i * (X - b), j * (Yy - b), k * Z]].map(p => new T.Vector3(p[0] * sx, p[1], p[2] * sz)); }
    const pos = [], col = [], n = new T.Vector3(), a1 = new T.Vector3(), cc = new T.Color();
    const face = (pts, isEdge) => { n.subVectors(pts[1], pts[0]).cross(a1.subVectors(pts[2], pts[0])); const mid = pts.reduce((s, p) => s.add(p), new T.Vector3()); if (n.dot(mid) < 0) pts.reverse(); cc.copy(isEdge ? eg : base).multiplyScalar(isEdge ? .92 + jit() * .16 : .95 + jit() * .1); for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) { pos.push(p.x, p.y, p.z); col.push(cc.r, cc.g, cc.b); } };
    for (let ax = 0; ax < 3; ax++) for (const s of [-1, 1]) { const o = [0, 1, 2].filter(a => a !== ax), key = (p, r) => { const k = []; k[ax] = s; k[o[0]] = p; k[o[1]] = r; return v[k]; }; face([[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, r]) => key(p, r)[ax].clone())); }
    for (let ax = 0; ax < 3; ax++) { const o = [0, 1, 2].filter(a => a !== ax); for (const p of [-1, 1]) for (const r of [-1, 1]) { const key = s => { const k = []; k[ax] = s; k[o[0]] = p; k[o[1]] = r; return v[k]; }; face([key(-1)[o[0]].clone(), key(1)[o[0]].clone(), key(1)[o[1]].clone(), key(-1)[o[1]].clone()], true); } }
    for (const k in v) face(v[k].map(p => p.clone()), true);
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.applyMatrix4(m4.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(...rot)), one)); g.computeVertexNormals(); return g;
  }
  // Tube between two points: hoses, rails, piston rods.
  function rod(a, b, r, c, s = 6) { const A = new T.Vector3(...a), D = new T.Vector3(...b).sub(A), l = D.length(), g = new T.CylinderGeometry(r, r, l, s).toNonIndexed(); g.applyMatrix4(m4.compose(A.clone().addScaledVector(D, .5), q.setFromUnitVectors(new T.Vector3(0, 1, 0), D.normalize()), one)); g.computeVertexNormals(); const cc = new T.Color(c), n = g.attributes.position.count, col = new Float32Array(n * 3); for (let i = 0; i < n; i++) cc.toArray(col, i * 3); g.setAttribute('color', new T.BufferAttribute(col, 3)); return g; }
  const hose = (pts, r, c) => { const cv = new T.CatmullRomCurve3(pts.map(p => new T.Vector3(...p))), k = pts.length * 3, o = cv.getPoints(k); return o.slice(1).map((p, i) => rod(o[i].toArray(), p.toArray(), r, i % 2 ? c : Gd, 5)); };
  const piston = (a, b, r = .1) => { const A = new T.Vector3(...a), Bv = new T.Vector3(...b), m = A.clone().lerp(Bv, .55); return [rod(a, m.toArray(), r, Gd, 8), rod(m.toArray(), b, r * .55, L, 6), rod(m.toArray(), A.clone().lerp(Bv, .6).toArray(), r * 1.25, S, 8)]; };
  const bolts = (n, r, x, y, z, ax = 'x', c = S) => [...Array(n).keys()].map(i => { const a = i / n * Math.PI * 2, u = Math.cos(a) * r, w = Math.sin(a) * r; return ax === 'x' ? C(.045, .045, .08, 6, x, y + u, z + w, c, 0, 0, H) : ax === 'y' ? C(.045, .045, .08, 6, x + u, y, z + w, c) : C(.045, .045, .08, 6, x + u, y + w, z, c, H); });
  const both = f => [-1, 1].flatMap(f), row = (n, f) => [...Array(n).keys()].flatMap(f);
  // Black and yellow warning stripes across a plate
  const hazard = (w, h, d, x, y, z, r = [0, 0, 0]) => [P(w, h, d, x, y, z, Yl, { r, b: .01 }), ...row(Math.floor(w / .22), i => { const o = new T.Vector3((i + .5) * .22 - w / 2 + .02, 0, 0).applyEuler(e.set(...r)); return B(.1, h * 1.03, d * 1.03, x + o.x, y + o.y, z + o.z, K, r[0], r[1], r[2]); })];

  // The laser barrel comes in two lengths. The original long model is kept here: set LONG_LASER to true to bring it back.
  const LONG_LASER = false;
  const longLaser = () => [P(1.05, .8, 1.5, 0, .5, .95, L, { tw: .84, b: .09 }), P(.7, .1, 1.3, 0, .95, 1, G), ...both(s => [P(.13, .28, 2.2, s * .53, .5, 1.75, Yd), P(.1, .12, 2.5, s * .4, .84, 1.85, Gd), ...hose([[s * .6, .2, .4], [s * .75, .05, 1.1], [s * .5, .2, 1.9]], .06, '#7a2f2a')]), C(.33, .38, 2.1, 12, 0, .5, 2.4, Gd, H), C(.55, .55, .16, 12, 0, .5, 1.72, Yd, H), C(.5, .42, .3, 12, 0, .5, 3.35, L, H), C(.42, .42, .06, 12, 0, .5, 3.52, K, H), ...row(6, i => { const a = i * Math.PI / 3; return [P(.13, .13, .5, Math.cos(a) * .47, .5 + Math.sin(a) * .47, 3.45, Gd, { r: [0, 0, a], b: .03 })]; })];
  const shortLaser = () => [P(1.05, .8, 1.5, 0, .5, .95, L, { tw: .84, b: .09 }), P(.7, .1, 1.3, 0, .95, 1, G), ...both(s => [P(.13, .28, 1.3, s * .53, .5, 1.3, Yd), P(.1, .12, 1.55, s * .4, .84, 1.38, Gd), ...hose([[s * .6, .2, .4], [s * .75, .05, .95], [s * .5, .2, 1.6]], .06, '#7a2f2a')]), C(.33, .38, 1.15, 12, 0, .5, 1.93, Gd, H), C(.55, .55, .16, 12, 0, .5, 1.72, Yd, H), C(.5, .42, .3, 12, 0, .5, 2.4, L, H), C(.42, .42, .06, 12, 0, .5, 2.57, K, H), ...row(6, i => { const a = i * Math.PI / 3; return [P(.13, .13, .5, Math.cos(a) * .47, .5 + Math.sin(a) * .47, 2.5, Gd, { r: [0, 0, a], b: .03 })]; })];
  const laser = LONG_LASER ? longLaser() : shortLaser(), laserTip = LONG_LASER ? 3.6 : 2.65, laserCoils = LONG_LASER ? [1.55, 1.87, 2.19, 2.51, 2.83, 3.15] : [1.79, 1.885, 1.98, 2.075, 2.17, 2.265];
  const torso = merge([
    // Turntable, waist and frame
    C(1.15, 1.25, .28, 16, 0, -.18, 0, Gd), C(1.02, 1.02, .2, 16, 0, .02, 0, S), ...bolts(12, 1.08, 0, -.02, 0, 'y'), P(2.3, .7, 2, 0, .35, -.1, G),
    // Hull core with layered chest armour
    P(2.7, 1.5, 2.5, 0, 1.35, -.15, Gd, { tw: .86, td: .8 }),
    ...both(s => [P(.95, 1.35, 1.35, s * .98, 1.36, .62, Y, { tw: .78, td: .66, b: .1 }), P(.7, .5, .12, s * 1.02, 1.05, 1.31, Yd, { r: [-.06, 0, 0] }), ...row(4, i => [B(.52, .045, .06, s * 1.02, .9 + i * .1, 1.385, K)]),
      P(.14, 1, 1.9, s * 1.36, 1.35, -.2, Yd, { r: [0, 0, s * .12] }), P(.1, .5, .75, s * 1.43, 1.42, .1, Y, { r: [0, 0, s * .12] }), ...bolts(4, .17, s * 1.5, 1.42, .1),
      rod([s * 1.18, 2.12, .45], [s * 1.18, 2.12, -.75], .035, S), ...[.45, -.15, -.75].map(z => rod([s * 1.12, 1.95, z], [s * 1.18, 2.12, z], .035, S)),
      // Side intakes
      P(.3, .55, .8, s * 1.42, .72, -.35, G), ...row(5, i => [B(.05, .42, .06, s * 1.59, .72, -.63 + i * .14, K)])]),
    // Dorsal deck: hatch, rungs, panel seams, snow caught in the corners
    P(1.9, .16, 1.75, 0, 2.12, -.35, Y, { b: .05 }), B(1.92, .02, .03, 0, 2.21, -.05, K), B(1.92, .02, .03, 0, 2.21, -.78, K), B(.03, .02, 1.75, .42, 2.21, -.35, K), B(.03, .02, 1.75, -.42, 2.21, -.35, K),
    C(.34, .38, .1, 12, 0, 2.25, -.4, G), C(.24, .24, .06, 12, 0, 2.32, -.4, Yd), ...bolts(8, .3, 0, 2.31, -.4, 'y'), rod([-.13, 2.38, -.4], [.13, 2.38, -.4], .03, L), ...both(s => [P(.3, .07, .5, s * .7, 2.24, -.45, Yd), ...row(4, i => [B(.24, .03, .04, s * .7, 2.29, -.6 + i * .1, K)])]),
    P(.4, .1, .28, .72, 2.23, -1.02, SN, { b: .04 }), P(.55, .09, .22, -.6, 2.23, -1.06, SN, { b: .04 }),
    // Cockpit: armoured frame, brow, chin and sensor cluster
    P(1.75, .95, 1.35, 0, 1.75, .95, Yd, { tw: .74, td: .62, b: .09 }), P(1.42, .13, .75, 0, 2.2, .92, Y, { r: [.12, 0, 0] }), ...both(s => [rod([s * .57, 2.08, 1.32], [s * .78, 1.42, 1.66], .055, Gd), P(.16, .5, .7, s * .83, 1.62, 1.12, Y, { r: [0, 0, s * .18] }), C(.13, .13, .16, 10, s * .88, 1.3, 1.52, Gd, H), rod([s * .19, 2.13, 1.36], [s * .26, 1.42, 1.72], .035, Gd)]),
    rod([-.8, 1.42, 1.68], [.8, 1.42, 1.68], .055, Gd), P(1.35, .28, .35, 0, 1.24, 1.5, G), ...row(5, i => [B(.1, .14, .05, -.4 + i * .2, 1.24, 1.69, K)]), C(.09, .09, .22, 8, -.45, 2.32, 1.02, Gd, H), C(.06, .06, .1, 8, -.45, 2.32, 1.16, '#9fe4f2', H),
    // Engine block: radiator fins, tanks, stacks, cabling, boost nozzles
    P(2.15, 1.35, .9, 0, 1.25, -1.62, G), ...row(11, i => [B(.05, .85, .16, -.75 + i * .15, 1.3, -2.12, i % 2 ? S : Gd)]), P(1.75, .12, .22, 0, 1.8, -2.1, Yd), P(1.75, .12, .22, 0, .8, -2.1, Yd),
    ...both(s => [C(.25, .25, 1.15, 10, s * 1.2, 1.45, -1.55, L), C(.27, .27, .12, 10, s * 1.2, 1.75, -1.55, R), C(.27, .27, .12, 10, s * 1.2, 1.15, -1.55, Gd), C(.12, .2, .15, 8, s * 1.2, 2.1, -1.55, S),
      C(.25, .32, .95, 10, s * .55, 2.2, -1.6, G), C(.33, .33, .1, 10, s * .55, 1.92, -1.6, S), C(.31, .27, .16, 10, s * .55, 2.68, -1.6, Gd), C(.2, .2, .02, 10, s * .55, 2.75, -1.6, K), ...row(3, i => [C(.3, .3, .04, 10, s * .55, 2.1 + i * .16, -1.6, Gd)]),
      C(.24, .38, .55, 10, s * .55, .42, -1.95, Gd, .75), C(.4, .4, .06, 10, s * .55, .24, -2.14, S, .75),
      ...hose([[s * .95, 1.85, -1.9], [s * 1.35, 2.15, -1.45], [s * 1.6, 1.95, -.7], [s * 1.75, 1.8, -.3]], .06, '#5a637f'), ...hose([[s * .9, .75, -1.7], [s * 1.35, .45, -1.3], [s * 1.2, .3, -.5]], .055, '#7a2f2a')]),
    // Shoulder yoke
    P(4.9, .42, .62, 0, 1.52, -.15, Gd), P(4, .16, .75, 0, 1.78, -.15, G), ...both(s => [...piston([s * 1.2, .7, -.1], [s * 1.9, 1.35, .15], .1), ...piston([s * 1.2, .7, -.55], [s * 1.9, 1.35, -.5], .1)]),
    // Pauldrons: stacked plates, stripe, bolts
    ...both(s => [C(.55, .55, .5, 14, s * 1.85, 1.6, -.1, S, 0, 0, H), C(.4, .4, .56, 14, s * 1.85, 1.6, -.1, Gd, 0, 0, H),
      P(1.15, .95, 1.75, s * 2.38, 1.65, -.1, Y, { tw: .84, td: .84, b: .11 }), P(.14, .7, 1.35, s * 2.98, 1.55, -.1, Yd, { r: [0, 0, s * .08] }), P(1.2, .16, 1.5, s * 2.4, 1.12, -.1, G), P(1, .55, .13, s * 2.38, 1.6, .81, Yd), ...hazard(.84, .16, .04, s * 2.38, 1.42, .9), P(1, .5, .13, s * 2.38, 1.6, -1, G), ...row(4, i => [B(.7, .05, .05, s * 2.38, 1.43 + i * .11, -1.09, K)]),
      ...[-.6, .4].flatMap(z => [C(.05, .05, .06, 6, s * 3.07, 1.75, z, S, 0, 0, H), C(.05, .05, .06, 6, s * 3.07, 1.35, z, S, 0, 0, H)]),
      // Rocket pods: hood, tube block, hinge, blast deflector
      P(1.3, 1.05, 1.75, s * 2.3, 2.76, -.1, L, { b: .09 }), P(1.4, .16, 1.9, s * 2.3, 3.3, -.06, Y, { b: .06 }), P(.12, .75, 1.35, s * 2.97, 2.78, -.1, Yd), P(.1, .3, .5, s * 3.05, 2.78, -.1, R), P(1.22, .95, .14, s * 2.3, 2.76, .79, Gd),
      ...[-.3, .3].flatMap(x => [-.23, .23].flatMap(y => [C(.23, .23, .12, 12, s * 2.3 + x, 2.76 + y, .88, S, H), C(.19, .19, .13, 12, s * 2.3 + x, 2.76 + y, .885, K, H)])), ...hazard(1.18, .1, .04, s * 2.3, 2.24, .8),
      C(.16, .16, 1.1, 10, s * 2.3, 2.18, -.1, Gd, 0, 0, H), P(1.1, .8, .14, s * 2.3, 2.76, -1.02, G), ...[-.3, .3].flatMap(x => [-.2, .2].map(y => C(.17, .22, .16, 10, s * 2.3 + x, 2.76 + y, -1.12, K, H))), P(1.2, .07, .45, s * 2.3, 2.3, -1.2, Gd, { r: [.5, 0, 0] }), P(.6, .09, .35, s * 2.45, 3.41, -.62, SN, { b: .04 })]),
    // Arms: joint, rams, armoured forearm, ammo drum and brass belt
    ...both(s => [C(.34, .34, .82, 12, s * 2.5, .95, 0, S, 0, 0, H), ...bolts(6, .22, s * 2.94, .95, 0), P(.62, 1, .62, s * 2.5, .62, -.02, Gd), P(.7, .5, .5, s * 2.5, .7, .1, Yd), ...piston([s * 2.28, .95, .42], [s * 2.28, .22, .95], .08), ...piston([s * 2.72, .95, .42], [s * 2.72, .22, .95], .08),
      P(.95, .86, 1.65, s * 2.5, -.02, .4, Y, { tw: .8, td: .92, b: .09 }), P(.13, .55, 1.2, s * 3, -.02, .4, Yd), ...row(4, i => [B(.03, .36, .07, s * 3.075, -.02, .08 + i * .2, K)]), P(.7, .1, 1.1, s * 2.5, .46, .35, G), P(.98, .22, .3, s * 2.5, -.02, 1.24, Gd), P(1, .3, 1, s * 2.5, -.42, .35, G),
      C(.44, .44, .5, 14, s * 2.5, -.12, -.72, Gd, 0, 0, H), C(.34, .34, .56, 14, s * 2.5, -.12, -.72, Yd, 0, 0, H), C(.12, .12, .62, 8, s * 2.5, -.12, -.72, S, 0, 0, H),
      ...row(9, i => { const t = i / 8, a = Math.PI * (1 - t); return [P(.14, .1, .26, s * (3.12 + Math.sin(a) * .1), .05 + Math.sin(a) * .42, -.6 + t * 1.45, i % 2 ? BR : '#b17e2c', { b: .02, r: [Math.cos(a) * .9, 0, 0] })]; })]),
    ...laser,
    // Masts
    rod([1.02, 2, -1.15], [1.02, 4.1, -1.35], .035, Gd), rod([1.17, 2, -1.15], [1.17, 3.3, -1.25], .025, Gd), rod([.92, 3.35, -1.28], [1.12, 3.35, -1.28], .025, S), C(.1, .1, .1, 8, 1.02, 2.05, -1.15, S), C(.13, .17, .3, 8, -1, 2.3, -1.1, G)
  ]);

  const barrels = merge([...row(6, i => { const a = i * Math.PI / 3, x = Math.cos(a) * .23, y = Math.sin(a) * .23; return [C(.085, .085, 1.75, 8, x, y, .87, G, H), C(.105, .105, .16, 8, x, y, 1.72, K, H)]; }), C(.075, .075, 1.6, 6, 0, 0, .8, S, H), ...[.35, .85, 1.45].map(z => C(.36, .36, .1, 12, 0, 0, z, S, H)), C(.4, .42, .3, 12, 0, 0, .08, Gd, H), ...bolts(6, .34, 0, 0, .25, 'z')]);
  const hips = merge([P(2.2, .62, 1.05, 0, 0, 0, G), P(1.3, .7, .22, 0, -.05, .6, Y, { tw: 1.15 }), ...hazard(.88, .14, .04, 0, -.08, .73), P(1.1, .5, .25, 0, 0, -.62, Yd), C(.42, .42, 3.1, 14, 0, 0, 0, Gd, 0, 0, H), C(.75, .85, .4, 14, 0, .38, 0, Gd), ...bolts(10, .68, 0, .6, 0, 'y'),
    ...both(s => [C(.6, .6, .34, 16, s * 1.02, 0, 0, S, 0, 0, H), C(.48, .48, .12, 16, s * 1.82, 0, 0, Yd, 0, 0, H), ...bolts(8, .36, s * 1.89, 0, 0), C(.16, .16, .16, 8, s * 1.9, 0, 0, K, 0, 0, H), ...hose([[s * .5, .3, -.5], [s * .95, .5, -.65], [s * 1.3, .1, -.5]], .06, '#7a2f2a')])]);
  // Limbs run from joint to joint along +z, with +y facing the front of the mech.
  const thigh = merge([C(.56, .56, .62, 16, 0, 0, 0, G, 0, 0, H), P(.46, .56, 2.1, 0, 0, 1.15, Gd), P(.84, .3, 1.55, 0, .42, 1.08, Y, { b: .09 }), P(.5, .1, .85, 0, .61, 1, Yl), B(.86, .02, .035, 0, .582, 1.52, K), ...hazard(.8, .05, .22, 0, .59, 1.7), ...both(s => [P(.16, .62, 1.35, s * .42, .06, 1.08, Yd), P(.07, .3, .7, s * .52, .06, 1.02, G), ...row(3, i => [B(.03, .2, .06, s * .57, .06, .82 + i * .18, K)]), ...piston([s * .2, -.42, .25], [s * .2, -.5, 2.05], .11), ...hose([[s * .36, -.3, .3], [s * .48, -.5, 1.1], [s * .36, -.3, 1.95]], .05, '#7a2f2a'), C(.05, .05, .05, 6, s * .3, .6, .5, S, H), C(.05, .05, .05, 6, s * .3, .6, 1.42, S, H)]),
    C(.44, .44, .98, 16, 0, 0, 2.3, S, 0, 0, H), C(.32, .32, 1.1, 16, 0, 0, 2.3, Gd, 0, 0, H), ...both(s => bolts(6, .35, s * .5, 0, 2.3)), P(.72, .24, .74, 0, .53, 2.3, Y, { b: .1 }), P(.36, .1, .36, 0, .68, 2.3, R, { b: .03 })]);
  const shin = merge([P(.42, .46, 2.2, 0, 0, 1.25, Gd), P(.8, .36, 1.7, 0, .38, 1.22, Y, { b: .1 }), P(.42, .12, 1.15, 0, .59, 1.15, Yl), ...[.72, 1.6].map(z => B(.82, .02, .035, 0, .57, z, K)), P(.92, .2, .42, 0, .4, 2.05, Yd), ...hazard(.84, .05, .16, 0, .52, 2.06),
    ...both(s => [P(.17, .66, 1.25, s * .42, .02, 1.2, Yd), P(.06, .34, .6, s * .53, .02, 1.05, L), B(.03, .06, .4, s * .565, .08, 1.05, R), ...bolts(4, .22, s * .52, .02, 1.65), ...piston([s * .22, -.42, .3], [s * .22, -.36, 2.25], .1)]),
    P(.62, .3, .95, 0, -.36, 1.05, G), ...row(5, i => [B(.46, .06, .07, 0, -.53, .72 + i * .16, K)]), C(.34, .34, .86, 14, 0, 0, 2.5, S, 0, 0, H), C(.24, .24, .98, 14, 0, 0, 2.5, Gd, 0, 0, H), ...both(s => bolts(5, .25, s * .44, 0, 2.5))]);
  const foot = merge([P(1.3, .34, 1.35, 0, .2, 0, G), P(1.14, .34, 1.05, 0, .48, .02, Y, { tw: .7, td: .64, b: .08 }), ...both(s => [P(.2, .52, .5, s * .52, .5, 0, Yd), C(.17, .17, .14, 10, s * .64, .55, 0, S, 0, 0, H),
    // Splayed toes with hinge, armour cap, ram and steel claw
    P(.44, .3, .85, s * .46, .19, .98, G, { r: [0, s * .16, 0] }), P(.46, .16, .6, s * .46, .37, .94, Y, { r: [.12, s * .16, 0] }), C(.17, .17, .5, 10, s * .42, .25, .6, S, 0, 0, H), P(.36, .22, .42, s * .54, .13, 1.52, S, { r: [.22, s * .16, 0], tw: .6 }), ...piston([s * .3, .62, .3], [s * .44, .42, 1], .06)]),
    P(.36, .28, .8, 0, .18, 1.02, Gd), P(.32, .2, .4, 0, .12, 1.52, S, { r: [.22, 0, 0], tw: .6 }), ...hazard(.66, .05, .16, 0, .665, .16, [0, 0, 0]), P(.62, .28, .72, 0, .18, -.92, G), P(.5, .14, .5, 0, .36, -.88, Yd), P(.4, .2, .36, 0, .12, -1.36, S, { tw: .6 }), ...both(s => piston([s * .2, .6, -.3], [s * .2, .36, -.95], .06)), ...row(6, i => [B(1.34, .07, .06, 0, .05, -.55 + i * .22, K)])]);
  const missile = merge([C(.155, .155, .34, 12, 0, 0, -.12, L, H), C(.16, .16, .05, 12, 0, 0, -.02, Yl, H), C(.16, .16, .04, 12, 0, 0, .06, Gd, H), C(.13, .155, .14, 12, 0, 0, .14, R, H), C(.05, .13, .13, 12, 0, 0, .27, R, H), C(.01, .05, .06, 8, 0, 0, .36, '#8fe0f2', H)]);
  const radar = merge([C(.05, .05, .2, 6, 0, .1, 0, S), P(.95, .32, .1, 0, .32, .05, L, { b: .03 }), P(.75, .06, .06, 0, .32, -.04, Gd), C(.04, .04, .22, 6, 0, .32, .18, R, H)]);
  const flap = merge([P(.62, .06, .5, 0, 0, -.25, Y, { b: .02 }), B(.5, .02, .03, 0, .035, -.16, K), B(.5, .02, .03, 0, .035, -.32, K)]);
  return { kit: { P, rod, hose, piston, bolts, both, row }, torso, barrels, hips, thigh, shin, foot, missile, radar, flap, laserTip, laserCoils };
})();
