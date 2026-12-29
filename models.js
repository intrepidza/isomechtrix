// Low-poly models, each merged into one vertex-coloured geometry. Forward is +z.
const Models = (() => {
  const T = THREE, m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), one = new T.Vector3(1, 1, 1);
  function put(g, x, y, z, c, rx = 0, ry = 0, rz = 0) {
    g = g.index ? g.toNonIndexed() : g;
    g.applyMatrix4(m4.compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), one));
    g.computeVertexNormals();
    const col = new T.Color(c), n = g.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) col.toArray(a, i * 3);
    g.setAttribute('color', new T.BufferAttribute(a, 3));
    return g;
  }
  const B = (w, h, d, ...r) => put(new T.BoxGeometry(w, h, d), ...r);
  const C = (a, b, h, s, ...r) => put(new T.CylinderGeometry(a, b, h, s), ...r);
  const I = (r, ...a) => put(new T.IcosahedronGeometry(r, 0), ...a);
  // Box whose top is narrower than its base: hulls, cockpits, bunkers.
  const W = (w, h, d, tw, td, ...r) => {
    const g = new T.BoxGeometry(w, h, d), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) { p.setX(i, p.getX(i) * tw); p.setZ(i, p.getZ(i) * td); }
    return put(g, ...r);
  };
  function merge(list) {
    const g = new T.BufferGeometry();
    for (const k of ['position', 'normal', 'color']) {
      const out = new Float32Array(list.reduce((s, x) => s + x.attributes[k].array.length, 0));
      let o = 0;
      for (const x of list) { out.set(x.attributes[k].array, o); o += x.attributes[k].array.length; }
      g.setAttribute(k, new T.BufferAttribute(out, 3));
    }
    return g;
  }
  const H = Math.PI / 2;
  const Y = '#f2b51d', Yd = '#c98a12', G = '#39415a', Gd = '#262c40', L = '#dfe4ee', R = '#a8322a', Rd = '#7c2322', Rk = '#4a2830', SN = '#eef2fa';

  const track = (x, len, h, w) => [
    B(w, h * .72, len, x, h * .5, 0, Gd), B(w, h * .5, len + .5, x, h * .62, 0, Gd),
    ...[-.36, -.12, .12, .36].map(k => C(h * .3, h * .3, w + .08, 8, x, h * .4, k * len, G, 0, 0, H))];

  // Spanner, the mark on a repair crate: open jaw at one end, ring at the other
  const spanner = (s, th, tilt, ...r) => {
    const p = new T.Shape(), arc = (cx, rad, a, b) => { for (let i = 0; i <= 12; i++) { const t = a + (b - a) * i / 12; p.lineTo(cx + Math.cos(t) * rad, Math.sin(t) * rad); } }, P = Math.PI;
    p.moveTo(-.4, -.13); p.lineTo(.3, -.13); arc(.56, .34, P + .4, P * 2 - .52); p.lineTo(.56, -.17); p.lineTo(.46, 0); p.lineTo(.56, .17); arc(.56, .34, .52, P - .4); p.lineTo(-.4, .13); arc(-.56, .27, .5, P * 2 - .5);
    const h = new T.Path(); for (let i = 0; i <= 6; i++) h[i ? 'lineTo' : 'moveTo'](-.56 + Math.cos(-i * P / 3) * .13, Math.sin(-i * P / 3) * .13); p.holes.push(h);
    const g = new T.ExtrudeGeometry(p, { depth: th / s, bevelEnabled: false }); g.scale(s, s, s); g.rotateZ(tilt); return put(g, ...r);
  };

  return {
    merge, B, C, I, W,
    soldier: merge([B(.5, .6, .32, 0, .95, 0, R), I(.24, 0, 1.45, 0, Rk), B(.4, .45, .22, 0, 1, -.26, Rk), B(.09, .12, .95, .2, 1, .4, Gd), B(.17, .62, .2, -.14, .32, .1, Rk), B(.17, .62, .2, .14, .32, -.1, Rk), B(.12, .12, .5, -.2, 1, .25, R)]),
    rocketeer: merge([B(.56, .64, .38, 0, .97, 0, '#d9dce6'), I(.26, 0, 1.47, 0, '#e0702a'), B(.44, .5, .26, 0, 1, -.3, Rk), C(.045, .045, .6, 5, -.12, 1.2, -.46, '#5f6b4a', .3), C(.045, .045, .6, 5, .1, 1.2, -.46, '#5f6b4a', .3), C(.13, .13, 1.7, 8, .33, 1.45, .1, '#5f6b4a', H), C(.21, .13, .3, 8, .33, 1.45, -.85, Gd, -H), C(.02, .19, .42, 8, .33, 1.45, 1.12, '#e0702a', H), B(.08, .22, .1, .33, 1.24, .3, Gd), B(.18, .62, .2, -.14, .32, .1, Rk), B(.18, .62, .2, .14, .32, -.1, Rk), B(.13, .13, .5, -.15, 1.15, .28, '#d9dce6'), B(.13, .13, .5, .3, 1.15, .25, '#d9dce6')]),
    // Mech rocket: white body, red warhead with a glass seeker, stencil bands, canards, swept tail fins, nozzle
    rocket: merge([C(.2, .2, 1.25, 12, 0, 0, -.1, '#e9edf5', H), C(.205, .205, .1, 12, 0, 0, .42, Gd, H), C(.17, .2, .3, 12, 0, 0, .66, '#c2392c', H), C(.07, .17, .26, 12, 0, 0, .94, '#c2392c', H), C(.02, .07, .1, 8, 0, 0, 1.12, '#8fe0f2', H), C(.206, .206, .07, 12, 0, 0, .2, Y, H), C(.206, .206, .05, 12, 0, 0, .06, G, H), C(.206, .206, .16, 12, 0, 0, -.42, Y, H), B(.03, .05, .9, .2, 0, -.1, '#8a93a8'), B(.03, .05, .9, -.2, 0, -.1, '#8a93a8'),
      C(.215, .2, .16, 12, 0, 0, -.78, G, H), C(.13, .19, .22, 10, 0, 0, -.95, Gd, -H), C(.1, .14, .03, 10, 0, 0, -1.06, '#ffb35a', -H),
      ...[0, 1, 2, 3].flatMap(i => { const a = i * H + H / 2, x = Math.cos(a), y = Math.sin(a); return [B(.3, .035, .42, x * .32, y * .32, -.68, '#c2392c', 0, 0, a), B(.12, .035, .26, x * .5, y * .5, -.82, '#e9edf5', 0, 0, a), B(.17, .03, .16, x * .26, y * .26, .5, G, 0, 0, a)]; })]),
    // Army rocket: olive tube, dark warhead with a brass fuse, wrap-round fins
    hvar: merge([C(.17, .17, 1.3, 12, 0, 0, -.1, '#5f6b4a', H), C(.21, .21, .4, 12, 0, 0, .66, '#3b4032', H), C(.21, .17, .1, 12, 0, 0, .43, '#3b4032', -H), C(.08, .21, .3, 12, 0, 0, 1, '#a8322a', H), C(.03, .08, .14, 8, 0, 0, 1.22, '#d9a441', H), C(.215, .215, .06, 12, 0, 0, .56, '#e8c24a', H), C(.176, .176, .05, 12, 0, 0, .16, '#e8c24a', H), C(.176, .176, .05, 12, 0, 0, .04, '#d8dce8', H), C(.185, .185, .06, 12, 0, 0, -.3, Gd, H),
      C(.19, .17, .16, 12, 0, 0, -.76, Gd, H), C(.11, .16, .2, 10, 0, 0, -.92, Rk, -H), C(.09, .12, .03, 10, 0, 0, -1.02, '#ffb35a', -H),
      ...[0, 1, 2, 3].flatMap(i => { const a = i * H + H / 2, x = Math.cos(a), y = Math.sin(a); return [B(.3, .035, .34, x * .3, y * .3, -.72, '#3b4032', 0, 0, a), B(.05, .06, .34, x * .46, y * .46, -.76, '#a8322a', 0, 0, a)]; })]),
    shell: merge([C(.2, .2, .95, 10, 0, 0, 0, '#5d6274', H), C(.06, .2, .5, 10, 0, 0, .72, '#8a90a4', H), C(.0, .06, .16, 8, 0, 0, 1.05, '#d8dce8', H), C(.225, .225, .12, 10, 0, 0, -.28, '#c8743a', H), C(.21, .21, .07, 10, 0, 0, .3, '#d9a441', H), C(.17, .2, .14, 10, 0, 0, -.54, '#ff8a3a', H)]),
    hull: merge([...track(-1.45, 4.4, 1, .75), ...track(1.45, 4.4, 1, .75), W(2.5, .8, 4.6, .88, .86, 0, 1.05, 0, R), B(2.2, .1, 1, 0, 1.5, -1.4, Rd), B(3.6, .1, 4.3, 0, 1.08, 0, Rd), B(.5, .3, .4, -1.3, 1.25, -1.9, Rk)]),
    turret: merge([W(2, .8, 2.3, .72, .7, 0, .4, -.1, R), C(.16, .19, 3, 6, 0, .42, 2.3, Rk, H), C(.27, .27, .5, 6, 0, .42, 3.7, Rk, H), C(.36, .4, .25, 6, -.35, .9, -.3, Rd), B(1.5, .5, .5, 0, .4, -1.3, Rd)]),
    truck: merge([B(2.1, .5, 4.6, 0, .75, 0, Rk), W(2.1, 1.4, 1.3, .9, .7, 0, 1.6, 1.6, R), B(1.7, .5, .1, 0, 1.75, 2.12, '#bcd6e6', -.2), B(2.2, .35, 2.7, 0, 1.15, -.8, Rd),
      ...[-1, 1].flatMap(s => [1.5, -.5, -1.6].map(z => C(.55, .55, .45, 9, s * 1.05, .55, z, Gd, 0, 0, H)))]),
    mortar: merge([B(1.4, .5, 1.4, 0, .25, 0, Rk), C(.34, .42, 2.6, 8, -.38, 1.2, .5, Rd, .75), C(.34, .42, 2.6, 8, .38, 1.2, .5, Rd, .75)]),
    heli: merge([W(1.5, 1.4, 3, .75, .8, 0, 0, .3, R), W(1.25, 1, 1.2, .6, .5, 0, -.05, 2, '#bcd6e6'), B(.45, .5, 3.4, 0, .25, -2.7, Rd), B(.14, 1.3, .7, 0, .8, -4.2, R), B(2, .1, .5, 0, .3, -4, Rd), B(3.4, .14, .8, 0, -.2, 0, Rd),
      C(.3, .3, 1.2, 6, -1.5, -.4, .1, Rk, H), C(.3, .3, 1.2, 6, 1.5, -.4, .1, Rk, H), C(.12, .12, .6, 5, 0, .9, 0, Gd), B(.1, .1, 2.6, -.7, -1, .2, Gd), B(.1, .1, 2.6, .7, -1, .2, Gd)]),
    rotor: merge([B(7.6, .06, .32, 0, 0, 0, Gd), B(.32, .06, 7.6, 0, 0, 0, Gd)]),
    bunker: merge([W(5, 1.9, 5, .8, .8, 0, .95, 0, '#8b90a3'), W(4.2, .35, 4.2, .95, .95, 0, 2.05, 0, SN), B(3.2, .35, .3, 0, 1.2, 2.1, Gd, -.25)]),
    bgun: merge([W(1.5, .8, 1.6, .8, .8, 0, .4, 0, R), C(.11, .11, 2.2, 6, -.28, .45, 1.6, Rk, H), C(.11, .11, 2.2, 6, .28, .45, 1.6, Rk, H)]),
    crawler: merge([...track(-4.4, 13, 2.6, 2.2), ...track(4.4, 13, 2.6, 2.2), W(7.4, 2.4, 13.4, .9, .9, 0, 2.7, 0, R), W(8.6, 1, 9, .9, .9, 0, 4.2, -.5, Rd),
      W(4, 3.2, 3.4, .8, .8, 0, 6.2, -3, R), B(3.3, .6, .3, 0, 6.8, -1.55, '#ffd9a0', -.15), B(4.4, .3, 3.8, 0, 7.8, -3, Rk), B(.14, 3, .14, 1.2, 9.2, -3.6, Gd), B(.14, 2.2, .14, -1.2, 8.9, -3.6, Gd),
      B(6, 1, .8, 0, 2.2, 7, Rk, .4), ...[-2, 0, 2].map(x => C(.2, .5, 1.4, 5, x, 2.2, 7.6, Gd, H)), C(.5, .6, 2, 7, -2.6, 5.4, -5, Rk), C(.5, .6, 2, 7, 2.6, 5.4, -5, Rk)]),
    bturret: merge([W(2.6, 1.2, 3, .75, .75, 0, .6, 0, R), C(.24, .28, 3.6, 7, -.5, .65, 2.8, Rk, H), C(.24, .28, 3.6, 7, .5, .65, 2.8, Rk, H)]),

    pine: merge([C(.22, .3, 1.2, 5, 0, .6, 0, '#4a3b40'), C(.0, 1.75, 2.3, 7, 0, 2, 0, '#28514f'), C(0, 1.4, 2.1, 7, 0, 3.3, 0, '#2f5d58'), C(0, 1, 1.9, 7, 0, 4.5, 0, '#386a62'), C(0, .55, .95, 7, 0, 5.05, 0, SN), C(.35, 1.05, .5, 7, 0, 3.75, 0, '#c9d3e6')]),
    rock: merge([I(1.6, 0, .8, 0, '#6d7690', .3, .5), I(1.1, 1.2, .5, .7, '#7a839c', 1, .2), I(1.15, -.1, 1.45, -.1, SN, .4, .9)]),
    house: c => merge([B(5, 3, 6, 0, 1.5, 0, c), B(4.3, 4.3, 6.8, 0, 3, 0, '#5a4a55', 0, 0, H / 2), B(4.4, .3, 6.9, 1.6, 4.72, 0, SN, 0, 0, -H / 2), B(4.4, .3, 6.9, -1.6, 4.72, 0, SN, 0, 0, H / 2), B(.8, 1.6, .8, 1.2, 5.9, 1.4, '#6d5a60'), B(1, 1.9, .1, -.9, .95, 3.02, Gd), B(1, .9, .1, 1.2, 1.7, 3.02, '#ffd08a'), B(.1, .9, 1, 2.52, 1.7, -1.3, '#ffd08a'), B(.1, .9, 1, 2.52, 1.7, 1.3, '#ffd08a')]),
    rubble: merge([B(3, .8, 2, -.7, .4, 1, '#6b5a62', .2, .4), B(2.4, .7, 2.6, 1, .35, -1, '#5a4a55', 0, 1, .2), B(.6, 1.7, 2.4, -2.1, .85, -1, '#8d7a80'), B(3.4, .25, .4, .5, .9, .4, '#3f3540', .2, .7, .3), I(.7, 1.6, .4, 1.8, '#6b5a62')]),
    wall: merge([B(8, 4.6, 2, 0, 2.3, 0, '#7f869c'), B(8, .35, 2.4, 0, 4.7, 0, SN), B(1.1, 5.2, 2.6, -3.4, 2.6, 0, '#6b728a'), B(8.02, .5, 2.06, 0, 3.4, 0, R)]),
    gate: merge([B(9.6, 4.2, 1, 0, 2.1, 0, '#4f566e'), ...[-3.6, -1.2, 1.2, 3.6].map(x => B(.35, 4.2, 1.3, x, 2.1, 0, Gd)), B(9.6, .55, 1.35, 0, 2.6, 0, Y), B(.12, 4.3, 1.4, 0, 2.1, 0, '#1a1f30')]),
    crate: merge([B(2, 1.5, 2, 0, .75, 0, '#2f8f6b'), ...[-1, 1].flatMap(a => [...[-1, 1].map(b => B(.24, 1.6, .24, a * .95, .78, b * .95, L)), ...[.1, 1.48].flatMap(y => [B(2.1, .2, .2, 0, y, a * .97, L), B(.2, .2, 2.1, a * .97, y, 0, L)])]),
      B(1.72, .06, 1.72, 0, 1.53, 0, '#1f6b50'), spanner(1.12, .16, H / 2, 0, 1.55, 0, '#ffffff', -H), ...[0, 1, 2, 3].map(i => spanner(.86, .1, H / 2.6, Math.sin(i * H) * 1, .79, Math.cos(i * H) * 1, '#ffffff', 0, i * H))]),
    mast: merge([C(.14, .2, 9, 6, 0, 4.5, 0, G), W(1.6, .5, 1.6, .7, .7, 0, .25, 0, Gd), B(.08, 1.7, 3, 0, 7.8, 1.5, Y), B(.1, .5, 3.02, 0, 7.8, 1.5, Gd)])
  };
})();
