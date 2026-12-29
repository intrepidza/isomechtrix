// Trees and buildings. Every building comes in four states, from intact to nearly down, and swaps between them as it takes damage.
{
  const T = THREE, { merge, B, C, W, I } = Models, { P, rod, both, row } = MechParts.kit, H = Math.PI / 2, SN = '#eef2fa', SN2 = '#d5def0', K = '#17141d', IN = '#1f1a26';
  let sd = 11; const rn = (a = 1, b) => { sd = sd * 16807 % 2147483647; const r = sd / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const mesh = (tris) => { const p = [], k = [], c = new T.Color(); for (const [a, b, d, h, q = 1] of tris) { p.push(...a, ...b, ...d); c.set(h).multiplyScalar(q); for (let i = 0; i < 3; i++) k.push(c.r, c.g, c.b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(k, 3)); g.computeVertexNormals(); return g; };

  /* ---- Pines: tiers of separate drooping boughs, snow lying on their upper sides ---- */
  function pine(tall, wide, tiers, snowy, greens) {
    const t = [], top = tall * .97, base = tall * .17;
    for (let k = 0; k < tiers; k++) {
      const u = k / (tiers - 1), y = base + (top - base) * u ** .92, R = wide * (1 - u) ** .82 + .16, n = Math.max(5, Math.round(10 - u * 5)), a0 = rn(6.28), drop = R * (.42 - u * .1), g = greens[k % greens.length];
      for (let i = 0; i < n; i++) {
        const a = a0 + i / n * 6.283 + rn(-.13, .13), r = R * rn(.82, 1.12), w = r * .3 + .06, lift = .16 + r * .06, sh = rn(.84, 1.16), ca = Math.cos(a), sa = Math.sin(a), at = (d, s, h) => [ca * d - sa * s, y + h, sa * d + ca * s];
        const root = at(.03, 0, lift + .1), l = at(r * .56, w, -drop * .42), q = at(r * .56, -w, -drop * .42), m = at(r * .55, 0, lift * .75 - drop * .3), tip = at(r, rn(-.06, .06), -drop), under = at(r * .2, 0, -drop * .2);
        t.push([root, l, m, g, sh], [root, m, q, g, sh * .9], [m, l, tip, g, sh * 1.14], [m, tip, q, g, sh], [under, tip, l, '#16302f', 1], [under, q, tip, '#16302f', 1]);
        if (rn() < snowy) { const e = .035, s = (p, f = 1) => [p[0] * f, p[1] + e, p[2] * f], c = rn() < .5 ? SN : SN2, k1 = [(m[0] + l[0]) / 2, (m[1] + l[1]) / 2 + e, (m[2] + l[2]) / 2], k2 = [(m[0] + q[0]) / 2, (m[1] + q[1]) / 2 + e, (m[2] + q[2]) / 2], tp = [m[0] + (tip[0] - m[0]) * .72, m[1] + (tip[1] - m[1]) * .72 + e, m[2] + (tip[2] - m[2]) * .72], mm = s(m); t.push([s(root), k1, mm, c], [s(root), mm, k2, c], [mm, k1, tp, c, .97], [mm, tp, k2, c, .93]); }
      }
    }
    return merge([mesh(t), C(.05, tall * .042, tall * .9, 7, 0, tall * .45, 0, '#4a3b40'), ...row(5, i => { const a = i * 1.257 + .3; return [rod([Math.cos(a) * .12, .28, Math.sin(a) * .12], [Math.cos(a) * .5, -.02, Math.sin(a) * .5], .07, '#43353a', 5)]; }), C(0, .1, .5, 5, 0, tall + .12, 0, SN), C(.5, .85, .12, 9, 0, .04, 0, SN2),
      ...row(4, i => { const a = i * 1.7, r = wide * .5, y = base + tall * (.12 + i * .13); return [C(.03, .06, .2, 5, Math.cos(a) * r * (1 - i * .17), y - .1, Math.sin(a) * r * (1 - i * .17), '#7a5a3f')]; })]);
  }
  // A storm-stripped trunk with bare, snow-dusted branches
  function snag() {
    const out = [C(.13, .24, 2.6, 7, 0, 1.3, 0, '#6d6068'), C(.05, .13, 2, 6, .1, 3.5, .04, '#776a72', .04, 0, -.1), C(0, .07, .5, 5, .25, 4.7, .06, '#8a7d84', 0, 0, -.35), C(.4, .75, .12, 8, 0, .04, 0, SN2), P(.1, .5, .05, .02, 1.5, .19, '#3a3038', { b: .02 })];
    for (let i = 0; i < 9; i++) { const a = i * 2.4, y = 1.2 + i * .36, l = 1.35 - i * .1, x = Math.cos(a), z = Math.sin(a), e = [x * l, y + .45, z * l], m = [x * l * .55, y + .16, z * l * .55]; out.push(rod([0, y, 0], m, .055, '#6d6068', 5), rod(m, e, .035, '#776a72', 4), rod(m, [m[0] + z * .35, m[1] + .35, m[2] - x * .35], .022, '#776a72', 4), rod(e.map((q, j) => (q + m[j]) / 2 + (j === 1 ? .05 : 0)), [m[0], m[1] + .06, m[2]], .03, SN, 4)); }
    return merge(out);
  }

  /* ---- Damage kit ---- */
  // A jagged crack across a flat face. at(u, v) maps face coordinates to space.
  const crack = (at, u, v, len, dir, w = .07) => { const t = []; let a = dir, x = u, y = v; for (let s = 0; s < 5; s++) { const l = len / 5 * rn(.7, 1.3), na = a + rn(-.8, .8), x2 = x + Math.cos(na) * l, y2 = y + Math.sin(na) * l, k = w * (1 - s / 5.5), k2 = w * (1 - (s + 1) / 5.5), nx = -Math.sin(na), ny = Math.cos(na), p = [at(x + nx * k, y + ny * k), at(x - nx * k, y - ny * k), at(x2 + nx * k2, y2 + ny * k2), at(x2 - nx * k2, y2 - ny * k2)]; t.push([p[0], p[1], p[2], K], [p[1], p[3], p[2], K], [p[2], p[1], p[0], K], [p[2], p[3], p[1], K]); if (s === 2) { const b = na + rn(.7, 1.2), e = at(x2 + Math.cos(b) * len * .3, y2 + Math.sin(b) * len * .3); t.push([p[2], p[3], e, K], [e, p[3], p[2], K]); } x = x2; y = y2; } return mesh(t); };
  // A soot stain licking upwards from an opening
  const soot = (at, u, v, w, h, ink = '#2a2229') => { const t = [], n = 7, q = i => at(u - w / 2 + w * i / n, v), r = i => at(u - w * .62 + w * 1.24 * i / n, v + h * (.55 + rn(.45)) * (1 - Math.abs(i / n - .5))); let a = r(0); for (let i = 0; i < n; i++) { const b = r(i + 1); for (const s of [[q(i), q(i + 1), a], [q(i + 1), b, a]]) t.push([...s, ink], [s[2], s[1], s[0], ink]); a = b; } return mesh(t); };
  const bricks = (n, x, z, sx, sz, c) => row(n, i => { const s = rn(.14, .4); return [P(s * 1.5, s, s, x + rn(-sx, sx), s * .4, z + rn(-sz, sz), [c, '#6b5a62', '#4c434d'][i % 3], { r: [rn(-.5, .5), rn(3), rn(-.5, .5)], b: .03 })]; });

  /* ---- Farmhouse: planked walls in panels, tiled roof in strips, so pieces can go missing ---- */
  function house(c, st) {
    const out = [], base = new T.Color(c), shade = k => '#' + base.clone().multiplyScalar(k).getHexString(), wood = '#5a4650', gone = (a) => a.includes(st) || a.some(q => q < st), X = [1, 2, 3], Y2 = [2, 3], Z3 = [3];
    out.push(P(5.3, .3, 6.3, 0, .12, 0, '#6b6272', { b: .06 }), B(4.5, 2.9, 5.5, 0, 1.5, 0, IN), B(4.7, .12, 5.8, 0, 3.02, 0, '#2c222b'));
    // Side walls: six panels each, upper and lower. Loss lists say from which state a panel is gone.
    const lossR = { '3u': X, '4u': Y2, '3l': Y2, '2u': Z3, '4l': Z3, '5u': Z3 }, lossL = { '1u': Y2, '0u': Z3, '1l': Z3, '2u': Z3 };
    for (const [s, L] of [[1, lossR], [-1, lossL]]) for (let i = 0; i < 6; i++) for (const [h, y] of [['l', .78], ['u', 2.24]]) { if (L[i + h] && gone(L[i + h])) continue; const z = -2.5 + i, loose = st > 1 && rn() < .3; out.push(P(.24, 1.42, .97, s * 2.4, y, z, shade(rn(.9, 1.08)), { b: .035, r: loose ? [rn(-.07, .07), 0, s * rn(-.1, .04)] : undefined })); for (const k of [-.24, .24]) out.push(B(.03, 1.36, .025, s * 2.525, y, z + k, shade(.62))); }
    // Gable ends: four panels wide plus the triangle under the roof
    const lossF = { '3u': X, '2u': Z3, '3l': Z3 }, lossB = { '0u': Y2, '1u': Z3 };
    for (const [s, L] of [[1, lossF], [-1, lossB]]) { for (let i = 0; i < 4; i++) for (const [h, y] of [['l', .78], ['u', 2.24]]) { if (L[i + h] && gone(L[i + h])) continue; const x = -1.88 + i * 1.25; out.push(P(1.21, 1.42, .24, x, y, s * 2.9, shade(rn(.9, 1.08)), { b: .035, r: st > 1 && rn() < .3 ? [s * rn(-.03, .1), 0, rn(-.05, .05)] : undefined })); for (const k of [-.3, 0, .3]) out.push(B(.025, 1.36, .03, x + k, y, s * 3.025, shade(.62))); }
      const cut = st === 3 && s > 0 ? .55 : 1, z0 = s * 3.0, z1 = s * 2.78, A = [-2.75, 3.02], D = [2.75 * cut, 3.02], E = [0, 5.75], F = cut < 1 ? [.5, 4.6] : E, tri = (z, f) => f ? [[...A, z], [...D, z], [...F, z], [...A, z], [...F, z], [...E, z]] : [[...A, z], [...F, z], [...D, z], [...A, z], [...E, z], [...F, z]], v = [...tri(z0, s > 0), ...tri(z1, s < 0)]; const ts = []; for (let i = 0; i < v.length; i += 3) ts.push([v[i], v[i + 1], v[i + 2], shade(i < 6 ? .86 : .4)]); out.push(mesh(ts)); if (!(st === 3 && s > 0)) out.push(P(.7, .7, .1, 0, 4.1, s * 3.03, wood, { b: .03 }), B(.5, .5, .06, 0, 4.1, s * 3.08, st > 1 ? K : '#ffd08a'), B(.05, .5, .08, 0, 4.1, s * 3.09, wood), B(.5, .05, .08, 0, 4.1, s * 3.09, wood)); }
    // Corner posts
    for (const x of [-2.5, 2.5]) for (const z of [-3, 3]) if (!(st === 3 && x > 0 && z > 0)) out.push(P(.3, 3.05, .3, x, 1.52, z, wood, { b: .05 })); else out.push(P(.3, 1.3, .3, x, .6, z, '#2a2126', { b: .05, r: [.1, 0, -.12] }));
    // Door and windows with frames and shutters
    out.push(P(1.15, 2.05, .12, -.95, 1.12, 3.04, wood, { b: .04 }), P(.92, 1.84, .1, -.95, 1.08, 3.1, st > 1 ? '#33262c' : '#7b4a3c', { b: .03, r: st > 1 ? [0, .22, .06] : undefined }), C(.05, .05, .08, 8, -.6, 1.05, 3.18, '#d9a441', H), P(1.5, .12, .7, -.95, .3, 3.4, '#77707f', { b: .03 }), P(1.6, .12, .8, -.95, 2.45, 3.35, wood, { r: [.3, 0, 0], b: .03 }), P(1.55, .1, .75, -.95, 2.53, 3.36, SN, { r: [.3, 0, 0], b: .04 }));
    const win = (x, z, ry, lit, broken) => { const g = [P(1.12, 1.08, .1, 0, 0, .02, wood, { b: .03 }), B(.88, .84, .06, 0, 0, .06, broken ? K : lit), B(.05, .84, .09, 0, 0, .07, wood), B(.88, .05, .09, 0, 0, .07, wood), P(1.2, .08, .22, 0, -.56, .1, SN, { b: .02 }), ...both(s => broken && s > 0 ? [P(.36, .9, .06, .84, -.25, .06, '#4a5f68', { r: [0, 0, -.5], b: .02 })] : [P(.36, 1, .06, s * .74, 0, .05, '#4a5f68', { b: .02 }), ...row(4, i => [B(.28, .04, .08, s * .74, -.33 + i * .22, .06, '#3a4b54')])]), ...(broken ? [mesh([[[-.4, .4, .1], [-.1, .4, .1], [-.36, .05, .1], '#9fc4d4'], [[.42, -.4, .1], [.38, -.05, .1], [.12, -.4, .1], '#9fc4d4']])] : [])]; const m = new T.Matrix4().makeRotationY(ry).setPosition(x, 1.75, z); return g.map(q => q.applyMatrix4(m)); };
    if (st < 3) out.push(...win(1.1, 3.02, 0, '#ffd08a', st > 0)); out.push(...win(2.52, -1.5, H, '#ffd08a', st > 1), ...win(-2.52, 1.5, -H, '#ffd08a', st > 0), ...win(-.9, -3.02, Math.PI, '#ffd08a', st > 1)); if (st < 1) out.push(...win(2.52, 1.0, H, '#ffd08a', false)); if (st < 3) out.push(...win(-2.52, -1.4, -H, '#ffd08a', st > 1));
    // Roof: five strips a side over rafters
    const rl = { 1: { '3': Y2, '2': Z3, '4': Z3, '1': st === 3 ? Z3 : [9] }, '-1': { '1': Z3, '0': Z3 } };
    for (const s of [1, -1]) for (let i = 0; i < 5; i++) {
      const z = -2.76 + i * 1.38; out.push(rod([0, 5.86, z - .6], [s * 2.95, 2.95, z - .6], .07, '#3d2f36', 5)); if (rl[s][i] && gone(rl[s][i])) { if (rn() < .7) out.push(P(1.4, .1, .5, s * rn(1.8, 2.4), rn(3.5, 3.9), z, '#3a2d33', { r: [rn(-.4, .4), 0, -s * rn(.8, 1.1)], b: .03 })); continue; }
      const bare = st > 0 && s === 1 && i > 1 || st > 1 && rn() < .5, tilt = st > 1 ? rn(-.05, .05) : 0; out.push(P(4.42, .14, 1.36, s * 1.56, 4.52, z, st > 1 ? '#40333b' : '#5a4a55', { r: [tilt, 0, -s * (H / 2)], b: .03 }));
      for (let k = 0; k < 6; k++) { const d = .3 + k * .72; out.push(P(.7, .06, 1.34, s * (d * .7071 + .07), 6.02 - d * .7071, z, ['#6a5560', '#5e4b56', '#725c66'][(k + i) % 3], { r: [tilt, 0, -s * (H / 2 + .07)], b: .015 })); }
      if (!bare) out.push(P(4.1, .2, 1.39, s * 1.68, 4.68, z, SN, { r: [tilt, 0, -s * (H / 2)], b: .07, edge: SN2 }), ...row(4, k => [C(.0, .035, rn(.15, .42), 4, s * 3.12, 2.86, z - .5 + k * .33, '#cfe2f2', Math.PI)])); else out.push(P(rn(.9, 1.8), .14, rn(.5, .9), s * rn(1, 2.4), 4.62 + rn(.1), z, SN2, { r: [0, 0, -s * (H / 2)], b: .05 }));
    }
    out.push(P(.3, .22, 6.95, 0, 6.02, 0, st > 1 ? '#3a2d33' : SN, { b: .06 }));
    // Chimney, with bricks and a lip
    const ch = st === 3 ? .9 : 1.7; out.push(P(.8, ch, .8, 1.2, 5.05 + ch / 2, 1.4 - (st === 3 ? 2.6 : 0), '#7d6068', { b: .04 }), ...row(st === 3 ? 2 : 5, i => [B(.83, .03, .83, 1.2, 5.3 + i * .3, 1.4 - (st === 3 ? 2.6 : 0), '#5a434b')])); if (st < 3) out.push(P(1, .16, 1, 1.2, 6.72, 1.4, '#6a5058', { b: .04 }), B(.5, .05, .5, 1.2, 6.81, 1.4, K), P(.5, .1, .3, 1.35, 6.84, 1.7, SN, { b: .03 }));
    // Firewood against the wall, water butt
    if (st < 2) out.push(...row(9, i => [C(.14, .14, .8, 7, -2.95, .28 + (i / 4 | 0) * .26, -2.3 + i % 4 * .29 + (i / 4 | 0) * .14, i % 2 ? '#7d6048' : '#6b5140', 0, 0, H)]), C(.36, .32, .8, 10, 2.95, .42, 2.3, '#6b5140'), C(.38, .38, .06, 10, 2.95, .62, 2.3, '#3a3f52'), C(.33, .33, .04, 10, 2.95, .83, 2.3, '#a9c9e4'));
    const side = s => (u, v) => [s * 2.56, v, u * s], front = s => (u, v) => [u * s, v, s * 3.06];
    if (st > 0) out.push(...(st < 3 ? [crack(side(1), -.2, 2.6, 2.4, -1.9), crack(front(1), 1.8, 2.6, 2, -2)] : []), crack(side(-1), .6, 2.7, 2.2, -1.2), ...bricks(7, 3, .8, .5, .7, c));
    if (st > 1) out.push(crack(side(1), -1.8, .5, 2.2, 1.1, .1), ...(st < 3 ? [crack(front(1), -.1, .4, 2.6, 1.3, .1), soot(side(1), .9, 1.5, 1.7, 2.2), soot(front(1), 1.2, 2.2, 1.4, 1)] : []), crack(front(-1), .6, 2.7, 2.6, -1.8, .1), crack(side(-1), -1.9, .4, 2.4, 1.2, .1), soot(side(1), -1.5, 2.2, 1.2, 1.1), soot(side(-1), 1.5, 2.2, 1.2, 1), ...bricks(14, 3.1, .9, .7, 1.3, c), ...bricks(7, 1.7, 3.5, .8, .5, c));
    if (st > 2) out.push(soot(side(-1), -1.3, 1.2, 1.8, 2.2), soot(front(-1), 1.4, 1.5, 1.6, 2), ...bricks(16, 2.9, 1.8, 1, 1.6, c), ...bricks(10, 1.4, 3.6, 1.4, .7, c), rod([1.5, .2, 3.9], [2.4, 3, 2.4], .1, '#33272c', 5), rod([3.4, .1, .4], [2, 3.4, .6], .1, '#33272c', 5), rod([3.6, .1, -1], [1.2, 3.9, .1], .09, '#33272c', 5));
    return merge(out);
  }

  /* ---- Fortress wall: columns of cast concrete that crumble from the top ---- */
  function wall(st) {
    const out = [], prof = [[4.6, 4.6, 4.6, 4.6, 4.6, 4.6, 4.6], [4.6, 4.6, 4.05, 4.35, 4.6, 4.6, 4.6], [4.6, 3.9, 2.9, 2.5, 3.2, 4.2, 4.6], [3.7, 2.6, 1.7, 1.1, 1.5, 2.5, 3.9]][st], CN = ['#7f869c', '#838aa0', '#7a8197'];
    prof.forEach((h, i) => {
      const x = -2.36 + i * 1.03, full = h > 4.55, n = Math.ceil(h / 1.16); for (let k = 0; k < n; k++) { const y0 = k * 1.16, hh = Math.min(1.14, h - y0), last = k === n - 1 && !full, j = st && last ? rn(-.09, .09) : 0; if (hh > .12) out.push(P(1.01, hh, 2 - (last ? rn(.1, .4) : 0), x, y0 + hh / 2, last ? rn(-.12, .12) : 0, st > 1 && last ? '#6a6f83' : CN[(i + k) % 3], { b: .035, r: [j, 0, j * 1.4] }), ...both(s => [C(.045, .045, .05, 6, x - .3, y0 + hh * .5, s * 1.01, '#5d6479', H), C(.045, .045, .05, 6, x + .3, y0 + hh * .5, s * 1.01, '#5d6479', H)])); }
      if (h > 3.7) out.push(P(1.02, .46, 2.07, x, 3.4, 0, i % 3 === 1 ? '#9c2f28' : '#a8322a', { b: .02 }));
      if (full) out.push(P(1.05, .26, 2.44, x, 4.72, 0, SN, { b: .08, edge: SN2 }), ...(i % 2 ? [P(.7, .5, .5, x, 4.95, .85, '#6b728a', { b: .05 }), P(.72, .1, .54, x, 5.23, .85, SN, { b: .04 })] : []));
      else { for (const q of [-.6, 0, .6]) { const b = [x + rn(-.25, .25), h - .2, q], e = [b[0] + rn(-.35, .35), h + rn(.4, 1), q + rn(-.3, .3)]; out.push(rod(b, e, .03, '#8a5a3c', 4), rod(e, [e[0] + rn(-.25, .25), e[1] + rn(-.1, .2), e[2] + rn(-.25, .25)], .028, '#8a5a3c', 4)); } if (rn() < .6) out.push(P(.4, .3, .5, x + rn(-.2, .2), h + .06, rn(-.4, .4), '#676c80', { r: [rn(.6), rn(2), rn(.6)], b: .05 })); }
    });
    // Buttress with lamp and bolted plates
    const bh = st === 3 ? 4.4 : 5.2; out.push(P(1.1, bh, 2.6, -3.4, bh / 2, 0, '#6b728a', { b: .07, tw: .94, td: .92 }), P(1.35, .3, 2.85, -3.4, .15, 0, '#5d6479', { b: .06 }), ...both(s => [P(.8, 1.3, .1, -3.4, 2.4, s * 1.27, '#434b66', { b: .04, r: [s * -.02, 0, 0] }), ...[-.28, .28].flatMap(a => [1.95, 2.85].map(y => C(.05, .05, .08, 6, -3.4 + a, y, s * 1.32, '#9aa3b8', H))), P(.3, .2, .24, -3.4, 4.1, s * 1.3, '#262c40', { b: .04 }), B(.2, .1, .06, -3.4, 4.06, s * 1.43, st > 1 ? K : '#ffd98a')])); if (st < 3) out.push(P(1.2, .24, 2.7, -3.4, 5.28, 0, SN, { b: .08, edge: SN2 }));
    for (const s of [-1, 1]) out.push(P(6.8, .3, .4, .5, .12, s * 1.12, '#6b728a', { b: .05 }), P(6, .16, .7, .7, .06, s * 1.4, SN2, { b: .06 }));
    const f = s => (u, v) => [.6 + u * s, v, s * 1.03];
    if (st === 1) out.push(crack(f(1), -.4, 3.9, 3, -1.5), crack(f(1), 1.6, 2.6, 2.2, -2.2), crack(f(-1), .6, 3.9, 3, -1.7), crack(f(-1), -1.6, 2.8, 2, -.9)); if (st > 0) out.push(...bricks(6, .4, 1.6, 1.6, .4, '#7f869c'), ...bricks(6, .4, -1.6, 1.6, .4, '#7f869c'));
    if (st > 1) out.push(...both(q => [crack(f(q), q * -2.7, 3.2, 1.9, -1.6, .1), crack(f(q), q * 2.9, 3.4, 2.2, -1.5, .1), soot(f(q), q * -.1, .3, 3.4, st > 2 ? .9 : 2, '#4d4a59'), soot(f(q), q * .1, .3, 1.9, st > 2 ? .7 : 1.5, '#2f2b36')]), ...bricks(14, .8, 1.9, 2.2, .7, '#7f869c'), ...bricks(14, .8, -1.9, 2.2, .7, '#7f869c'));
    if (st > 2) out.push(...bricks(16, .8, 2.1, 2.6, 1, '#7f869c'), ...bricks(16, .8, -2.1, 2.6, 1, '#7f869c'), P(1.2, .9, .9, 1.2, .4, 1.9, '#767c91', { r: [.4, .5, .3], b: .08 }), P(1, .8, .9, -.4, .4, -2, '#767c91', { r: [-.3, .9, .4], b: .08 }));
    return merge(out);
  }

  /* ---- Gate: two riveted steel leaves that dent, buckle and come off their hinges ---- */
  function gate(st) {
    const out = [P(9.8, .3, 1.5, 0, .1, 0, '#434b66', { b: .05 })], G = '#4f566e', Gd = '#262c40', Y = '#f2b51d';
    if (st < 3) out.push(P(9.7, .42, 1.5, 0, 4.42, 0, '#434b66', { b: .06 }), P(9.6, .16, 1.55, 0, 4.7, 0, SN, { b: .06 })); else out.push(P(4.6, .42, 1.5, -2.5, 4.36, 0, '#3a3f52', { b: .06, r: [0, 0, -.05] }));
    for (const s of [-1, 1]) {
      const g = [], hurt = st > 1 && s > 0 || st > 2; for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) { if (s > 0 && (st > 1 && i === 1 && k === 1 || st > 2 && (i === 0 && k > 0 || i === 1 && k === 2)) || st > 2 && s < 0 && i === 0 && k === 2) continue; const d = st ? rn(-.04, .04) * st * 1.6 : 0; g.push(P(1.13, 1.34, .5, s * (.62 + i * 1.17), .75 + k * 1.38, d, k === 1 ? '#5a6280' : G, { b: .05, r: [d, d * 1.5, d] }), ...both(q => [-.42, .42].flatMap(a => [-.52, .52].map(b => C(.045, .045, .06, 6, s * (.62 + i * 1.17) + a, .75 + k * 1.38 + b, q * .28 + d, '#9aa3b8', H))))); }
      for (const i of [0, 2, 4]) if (!(hurt && i === 0 && st > 2)) g.push(P(.32, 4.15, 1.05, s * (.22 + i * 1.12), 2.1, 0, Gd, { b: .05, r: hurt && i ? [0, 0, s * rn(-.06, .06)] : undefined }));
      for (const q of [-1, 1]) for (let i = 0; i < 9; i++) if (!(st > 1 && s > 0 && (i === 3 || i === 4) || st > 2 && s > 0 && i < 5)) g.push(P(.5, .52, .12, s * (.32 + i * .51), 2.62, q * .56, i % 2 ? Y : '#1a1f30', { b: .02, r: [0, 0, rn(-.02, .02) * st * 3] }));
      if (st < 3 || s < 0) g.push(rod([s * .4, .3, .5], [s * 4.5, 4, .5], .09, Gd), rod([s * .4, .3, -.5], [s * 4.5, 4, -.5], .09, Gd));
      for (const y of [.8, 3.4]) g.push(C(.2, .2, .5, 10, s * 4.75, y, 0, '#9aa3b8'));
      const m = new T.Matrix4().makeRotationY(st === 2 && s > 0 ? -.1 : st > 2 ? s * -.17 : 0); if (st > 2 && s > 0) m.multiply(new T.Matrix4().makeRotationZ(-.06)); out.push(...g.map(o => o.applyMatrix4(m)));
    }
    const f = s => (u, v) => [u * s, v, s * .62];
    if (st > 0) out.push(soot(f(1), .8, .6, 2.6, 2.4), soot(f(-1), -.8, .6, 2.6, 2.4), crack(f(1), 1.6, 3.7, 2, -1.7), crack(f(-1), -1.6, 3.7, 2, -1.4));
    if (st > 1) out.push(soot(f(1), 2.4, 1.4, 2.4, 2.8), soot(f(-1), -2.4, 1.4, 2.4, 2.8), ...row(8, i => { const a = i * .785; return [mesh([[[1.79 + Math.cos(a) * .55, 2.13 + Math.sin(a) * .62, .26], [1.79 + Math.cos(a + .78) * .55, 2.13 + Math.sin(a + .78) * .62, .26], [1.79 + Math.cos(a + .4) * .85, 2.13 + Math.sin(a + .4) * .95, .75], '#6d7690'], [[1.79 + Math.cos(a + .4) * .85, 2.13 + Math.sin(a + .4) * .95, .75], [1.79 + Math.cos(a + .78) * .55, 2.13 + Math.sin(a + .78) * .62, .26], [1.79 + Math.cos(a) * .55, 2.13 + Math.sin(a) * .62, .26], '#3a3f52']])]; }), ...bricks(10, 1.5, 1.3, 1.6, .5, G));
    if (st > 2) out.push(...bricks(14, 1.2, 1.5, 2.6, .8, G), ...bricks(14, 1, -1.5, 2.6, .8, G), P(1.13, 1.34, .3, 1.4, .3, 1.7, G, { r: [-1.3, .4, 0], b: .05 }));
    return merge(out);
  }

  const four = f => [0, 1, 2, 3].map(f), GR = ['#28514f', '#2f5d58', '#386a62', '#2b5650'];
  Object.assign(Models, { pines: [pine(5.5, 1.85, 8, .62, GR), pine(6.4, 1.5, 9, .5, ['#2c5853', '#33645c', '#28504e']), pine(4.3, 1.75, 7, .8, ['#30605a', '#3b6f66', '#2a5450']), snag()], houses: c => four(s => house(c, s)), walls: four(wall), gates: four(gate) });
}
