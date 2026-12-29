// Road dressing and flags, shared by both maps.
Models.props = (() => {
  const T = THREE, { merge, B, C, I } = Models, { P, rod, row } = MechParts.kit, H = Math.PI / 2, SN = '#eef2fa';
  let sd = 5; const rn = (a = 1, b) => { sd = sd * 16807 % 2147483647; const r = sd / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  // All of it lies in one plane, so it is painted in order and leaves the depth buffer alone. Writing depth here makes the layers flicker through each other.
  const flatM = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 });
  // Dress a road. at(s) gives its centre at distance s; it runs from s0 to s1 with half width w. bare(s) marks stretches without banks.
  function road(at, s0, s1, w, solid, { bare = () => false, ruts = 1.6, hue = h => h } = {}) {
    const g = new T.Group(), c = new T.Color();
    const pt = (s, o) => { const [x, z] = at(s), [a, b] = at(s + .5), dx = a - x, dz = b - z, l = Math.hypot(dx, dz) || 1; return [x - dz / l * o, z + dx / l * o]; };
    for (let q0 = s0; q0 < s1; q0 += 48) {
      const q1 = Math.min(s1, q0 + 48), ps = [], cs = [], up = [];
      const quad = (a, b, d, e, h, k = 1) => { c.set(hue(h)).multiplyScalar(k); for (const v of [a, b, d, b, e, d]) { ps.push(v[0], .042, v[1]); cs.push(c.r, c.g, c.b); } };
      const blob = (s, o, rs, ro, h, k = 1) => { const n = 11, e = []; for (let i = 0; i < n; i++) { const a = i / n * 6.283, f = rn(.68, 1.15); e.push(pt(s + Math.cos(a) * rs * f, o + Math.sin(a) * ro * f)); } const m = pt(s, o); c.set(hue(h)).multiplyScalar(k); for (let i = 0; i < n; i++) for (const v of [m, e[(i + 1) % n], e[i]]) { ps.push(v[0], .042, v[1]); cs.push(c.r, c.g, c.b); } };
      // Packed snow, churned slush and glassy ice, long patches lying along the road
      for (let s = q0; s < q1; s += 1.5) { const r = rn(); if (r < .34) blob(s, rn(-w, w) * .75, rn(1.2, 3.6), rn(.25, .7), '#b3bbd6', rn(.94, 1.06)); else if (r < .6) blob(s, (rn() < .5 ? 1 : -1) * ruts + rn(-.4, .4), rn(1, 2.8), rn(.3, .6), '#8c93b2', rn(.92, 1.06)); else if (r < .68) blob(s, rn(-w, w) * .5, rn(.9, 1.9), rn(.4, .8), '#8fb4d6'); }
      // Snow creeping in from the verges
      for (const k of [-1, 1]) for (let s = q0; s < q1; s += rn(1.6, 3)) blob(s, k * (w + rn(-.25, .35)), rn(1, 2.6), rn(.35, 1), rn() < .5 ? '#c3cde8' : '#bcc7e4');
      // Tracked-vehicle treads: paired slanted bars down each rut, with a second, fainter set wandering across
      for (const k of [-1, 1]) for (let s = q0; s < q1; s += .42) { if (rn() < .07) continue; const o = k * ruts, a = pt(s, o - .5), b = pt(s + .16, o - .5), m = pt(s + .16, o), n = pt(s + .32, o), d = pt(s, o + .5), e = pt(s + .16, o + .5), t = rn(.9, 1.06); quad(a, m, b, n, '#666d92', t); quad(m, d, n, e, '#666d92', t); }
      for (const k of [-.9, .9]) for (let s = q0; s < q1; s += .5) { const o = Math.sin(s * .07 + 1) * w * .42 + k; if (Math.abs(o) < w - .4) quad(pt(s, o - .22), pt(s, o + .22), pt(s + .2, o - .22), pt(s + .2, o + .22), '#8a91b3', rn(.94, 1.05)); }
      const f = new T.BufferGeometry(); f.setAttribute('position', new T.Float32BufferAttribute(ps, 3)); f.setAttribute('normal', new T.Float32BufferAttribute(ps.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); f.setAttribute('color', new T.Float32BufferAttribute(cs, 3)); const fm = new T.Mesh(f, flatM); fm.receiveShadow = true; fm.renderOrder = -2; g.add(fm);
      // Ploughed banks: a lumpy ridge each side with clods and stones thrown out of the ruts
      for (const k of [-1, 1]) {
        const v = [], vc = []; let last = null; for (let s = q0; s <= q1 + .01; s += 1.5) { const u = bare(s) ? 0 : 1, hh = u * (.24 + .2 * Math.sin(s * .9 + k) * Math.sin(s * .37)) + u * .12, o = w + .75 + Math.sin(s * .5 + k) * .25, ring = [[o - .75, 0], [o - .28, hh * .8], [o + .12, hh], [o + .95, 0]].map(([a, y]) => { const [x, z] = pt(s, k * a); return [x, y - (u ? 0 : .06), z]; }); if (last) for (let i = 0; i < 3; i++) { c.set(hue(i ? '#d3dcf1' : '#aab4d2')).multiplyScalar(.95 + ((s * 7 + i) % 3) * .03); const [a, b, d, e] = [last[i], last[i + 1], ring[i], ring[i + 1]]; for (const t of k > 0 ? [a, b, d, b, e, d] : [a, d, b, b, d, e]) { v.push(...t); vc.push(c.r, c.g, c.b); } } last = ring; }
        const b = new T.BufferGeometry(); b.setAttribute('position', new T.Float32BufferAttribute(v, 3)); b.setAttribute('color', new T.Float32BufferAttribute(vc, 3)); b.computeVertexNormals(); up.push(b);
        for (let s = q0; s < q1; s += rn(1.4, 3.2)) { if (bare(s)) continue; const [x, z] = pt(s, k * (w + rn(-.5, 1.4))), r = rn(.1, .27); up.push(I(r, x, r * .3, z, hue(rn() < .6 ? '#dbe3f5' : rn() < .5 ? '#70789a' : '#5d6486'), rn(3), rn(3))); }
        // Marker posts with reflectors, leaning a little
        for (let s = Math.ceil(q0 / 13) * 13 + (k > 0 ? 6 : 0); s < q1; s += 13) { if (bare(s)) continue; const [x, z] = pt(s, k * (w + 1.75)), a = rn(-.12, .12), t = [C(.06, .075, 1.9, 7, 0, .95, 0, '#e9edf6'), C(.067, .067, .3, 7, 0, 1.5, 0, '#c2492f'), C(.07, .07, .3, 7, 0, .95, 0, '#c2492f'), P(.16, .22, .07, 0, 1.76, .05, '#ffb347', { b: .02 }), C(.03, .1, .12, 7, 0, 1.95, 0, hue(SN)), C(.1, .42, .2, 8, 0, .06, 0, hue('#d8e0f3'))]; const m = new T.Matrix4().makeRotationFromEuler(new T.Euler(a, rn(6), a * .7)).setPosition(x, 0, z); up.push(...t.map(o => o.applyMatrix4(m))); }
      }
      const um = new T.Mesh(merge(up.map(o => o.index ? o.toNonIndexed() : o)), solid); um.castShadow = um.receiveShadow = true; g.add(um);
    }
    return g;
  }

  /* ---- Flags: painted cloth that ripples in the wind on a guyed pole ---- */
  const L = 3.7, HT = 2.2, NX = 16, NY = 7, cloth = new T.PlaneGeometry(L, HT, NX, NY).translate(L / 2, 0, 0), rest = cloth.attributes.position.array.slice();
  function paint(enemy) {
    const w = 512, h = 304, cv = document.createElement('canvas'); cv.width = w; cv.height = h; const x = cv.getContext('2d'), base = enemy ? '#a8322a' : '#e2ac22', ink = enemy ? '#1d1a26' : '#1c2740', pale = '#eef1f6';
    x.fillStyle = base; x.fillRect(0, 0, w, h); x.fillStyle = ink;
    if (enemy) { x.beginPath(); x.moveTo(0, h); x.lineTo(0, h * .55); x.lineTo(w, h * .1); x.lineTo(w, h); x.fill(); x.fillStyle = '#e8dccb'; x.beginPath(); x.moveTo(0, h * .55); x.lineTo(0, h * .44); x.lineTo(w, -h * .01); x.lineTo(w, h * .1); x.fill(); for (const [o, q, c] of [[250, 1, '#e8dccb'], [330, .72, '#c8bcae'], [178, .6, '#c8bcae']]) { x.fillStyle = c; x.beginPath(); x.moveTo(o - 82 * q, h - 26); x.lineTo(o, h - 26 - 132 * q); x.lineTo(o + 82 * q, h - 26); x.fill(); } }
    else { for (let i = 0; i < 3; i++) { x.beginPath(); const o = 300 + i * 66; x.moveTo(o, 0); x.lineTo(o + 34, 0); x.lineTo(o + 100, h / 2); x.lineTo(o + 34, h); x.lineTo(o, h); x.lineTo(o + 66, h / 2); x.fill(); } x.lineWidth = 12; x.strokeStyle = ink; x.strokeRect(40, 50, 210, 204); x.font = '700 168px "Saira Semi Condensed","Arial Narrow",Arial'; x.textAlign = 'center'; x.fillText('07', 145, 212); }
    // Hem, eyelets, seams, weathering
    x.fillStyle = pale; x.fillRect(0, 0, 20, h); x.fillStyle = '#5b627a'; for (let i = 0; i < 5; i++) { x.beginPath(); x.arc(10, 24 + i * 64, 6, 0, 7); x.fill(); } x.strokeStyle = 'rgba(20,20,40,.35)'; x.lineWidth = 2; x.setLineDash([9, 6]); for (const y of [9, h - 9]) { x.beginPath(); x.moveTo(20, y); x.lineTo(w, y); x.stroke(); } x.setLineDash([]); x.fillStyle = 'rgba(20,20,40,.1)'; for (const v of [170, 340]) x.fillRect(v, 0, 3, h);
    for (let i = 0; i < 70; i++) { x.fillStyle = `rgba(${rn() < .6 ? '40,34,48' : '238,242,250'},${rn(.03, .12)})`; x.beginPath(); x.ellipse(rn(w), rn() < .5 ? h - rn(60) : rn(h), rn(8, 46), rn(4, 16), rn(3), 0, 7); x.fill(); }
    // Bullet holes and a frayed fly edge
    x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 6; i++) { x.beginPath(); x.arc(rn(60, w - 40), rn(20, h - 20), rn(4, 9), 0, 7); x.fill(); } let y = 0; while (y < h) { const d = rn(8, 26), l = rn() < .2 ? rn(50, 96) : rn(6, 34); x.beginPath(); x.moveTo(w + 1, y); x.lineTo(w - l, y + d / 2); x.lineTo(w + 1, y + d); x.fill(); y += d; }
    const t = new T.CanvasTexture(cv); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return new T.MeshLambertMaterial({ map: t, side: T.DoubleSide, alphaTest: .5, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: .22 });
  }
  const bag = (a, r, y) => { const g = new T.SphereGeometry(.34, 9, 6).scale(1.15, .52, .72), k = new T.Color(rn() < .5 ? '#8f8674' : '#7e7668'), n = (g.index ? g.toNonIndexed() : g), q = new Float32Array(n.attributes.position.count * 3); for (let i = 0; i < q.length; i += 3) k.toArray(q, i); n.setAttribute('color', new T.BufferAttribute(q, 3)); return n.applyMatrix4(new T.Matrix4().makeRotationY(-a + H).setPosition(Math.cos(a) * r, y, Math.sin(a) * r)); };
  const pole = () => merge([P(1.5, .34, 1.5, 0, .14, 0, '#7c84a0', { b: .06 }), P(1.3, .1, 1.3, 0, .35, 0, SN, { b: .04 }), C(.2, .24, .5, 10, 0, .55, 0, '#39415a'), C(.075, .12, 9.4, 10, 0, 5, 0, '#aab2c9'), ...[2.4, 4.8].map(y => C(.125, .125, .12, 10, 0, y, 0, '#5b6486')), C(.1, .1, .5, 10, 0, 1.5, 0, '#d9a62a'), I(.17, 0, 9.82, 0, '#e2ac22'), C(.13, .13, .08, 10, 0, 9.66, 0, '#39415a'),
    rod([0, 9.55, 0], [0, 9.55, .26], .03, '#39415a'), rod([0, 9.5, .22], [0, 1.4, .16], .014, '#d9d2c0', 4), P(.08, .26, .12, 0, 1.4, .14, '#39415a', { b: .02 }), ...row(3, i => { const a = i * 2.094 + .5, x = Math.cos(a), z = Math.sin(a); return [rod([x * .08, 6.6, z * .08], [x * 2.5, .1, z * 2.5], .015, '#5b6486', 4), P(.2, .34, .2, x * 2.5, .12, z * 2.5, '#4b5470', { b: .03, r: [0, a, .3] }), C(.1, .4, .14, 7, x * 2.5, .04, z * 2.5, '#d8e0f3')]; }), ...row(9, i => [bag(i * .698, 1.18, .16)]), ...row(7, i => [bag(i * .9 + .3, 1.08, .44)]), P(.8, .42, .06, 0, 1.0, .9, '#e2ac22', { b: .02, r: [-.35, 0, 0] }), P(.6, .07, .03, 0, 1.03, .945, '#1c2740', { b: .01, r: [-.35, 0, 0] })]);
  let poleG, mats = {};
  function flag(enemy, solid) { const g = new T.Group(), p = new T.Mesh(poleG ||= pole(), solid), c = new T.Mesh(cloth, mats[!!enemy] ||= paint(enemy)); p.castShadow = p.receiveShadow = c.castShadow = c.receiveShadow = true; c.position.set(.1, 8.35, 0); c.frustumCulled = false; g.add(p, c); g.rotation.y = .7; return g; }
  // One cloth is shared by every flag, so rippling them all costs a single small update
  function wave(t) { const a = cloth.attributes.position, p = a.array; for (let i = 0; i < p.length; i += 3) { const x = rest[i], y = rest[i + 1], u = Math.max(0, x / L), s = t * 6.2 - x * 2.3 + y * .5; p[i] = x * (1 - .05 * u) - .12 * u * Math.abs(Math.sin(s)); p[i + 1] = y - u * u * (.42 + Math.sin(t * 1.3) * .14) + Math.sin(s * .8 + 1) * .07 * u; p[i + 2] = Math.sin(s) * .42 * u ** .8 + Math.sin(s * 1.9 + y * 1.6) * .1 * u; } a.needsUpdate = true; cloth.computeVertexNormals(); }
  return { road, flag, wave };
})();
