// Ragdolls: a dying soldier becomes 16 points held together by rods, which gravity, blasts and the ground push about. The bones follow the points and the graphics card bends the body to match.
// Bodies stay where they come to rest. ragdoll_data.js holds the riflemen's joints and which bones move each corner. Set RAGDOLLS to false to bring the first falls back.
(() => {
  const RAGDOLLS = true; if (!RAGDOLLS || !window.Riflemen) return; // needs the same WebGL 2 features as riflemen.js
  const T = THREE, D = RagdollData, raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), rnd = (a, b) => a + Math.random() * (b - a), step = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  const [HEAD, SHL, SHR, HIPL, HIPR, ELL, WRL, ELR, WRR, KNL, ANL, KNR, ANR, G0, G1, PACK] = Array(16).keys(), NP = 16;
  // Bones that move on their own. Hands go with the forearm and feet with the shin.
  const BONE = { pelvis: 0, chest: 1, head: 2, uarmL: 3, farmL: 4, handL: 4, uarmR: 5, farmR: 5 + 1, handR: 6, thighL: 7, shinL: 8, footL: 8, toeL: 8, thighR: 9, shinR: 10, footR: 10, toeR: 10, tube: 11 }, NB = 12;
  const NECK = [.018, 1.283, .02];
  // Rods: [a, b, stiffness]. Gaps: [a, b, nearest, furthest] as a share of the standing distance, or in metres when negative.
  const RODS = [[SHL, SHR, 1], [HIPL, HIPR, 1], [SHL, HIPL, .5], [SHR, HIPR, .5], [SHL, HIPR, .4], [SHR, HIPL, .4], [PACK, SHL, 1], [PACK, SHR, 1], [PACK, HIPL, .4], [PACK, HIPR, .4], [HEAD, SHL, 1], [HEAD, SHR, 1], [SHL, ELL, 1], [ELL, WRL, 1], [SHR, ELR, 1], [ELR, WRR, 1], [HIPL, KNL, 1], [KNL, ANL, 1], [HIPR, KNR, 1], [KNR, ANR, 1], [G0, G1, 1]];
  const GAPS = [[HEAD, PACK, .8, 1.25], [ANL, ANR, -.17], [KNL, KNR, -.18], [KNL, SHL, -.42], [KNR, SHR, -.42], [KNL, SHR, -.46], [KNR, SHL, -.46], [HIPL, ANL, -.32], [HIPR, ANR, -.32], [SHL, WRL, -.2], [SHR, WRR, -.2], [WRL, PACK, -.3], [WRR, PACK, -.3], [ELL, SHR, -.33], [ELR, SHL, -.33], [WRL, HIPL, -.16], [WRR, HIPR, -.16], [WRL, HEAD, -.19], [WRR, HEAD, -.19]];
  const THICK = [.13, .13, .13, .12, .12, .06, .055, .06, .055, .075, .075, .075, .075, .05, .05, .1], HEAVY = [1, .7, .7, .6, .6, 1.3, 1.6, 1.3, 1.6, 1, 1.3, 1, 1.3, 1, 1, .8]; // HEAVY: how easily each point gives way

  /* ---- Bodies ---- */
  const kinds = {}, ctr = (g, k) => g.attributes[k].array;
  function kind(name, rest, J, src, thick) { const dist = (a, b) => Math.hypot(...rest[a].map((v, i) => v - rest[b][i])); kinds[name] = { rest, J, src, thick, rods: RODS.map(([a, b, k]) => [a, b, k, dist(a, b)]), gaps: GAPS.map(([a, b, lo, hi]) => [a, b, lo < 0 ? -lo : lo * dist(a, b), hi ? hi * dist(a, b) : 1e9]) }; }
  // Each corner follows up to two bones, and keeps a rest position for each: qa, qb = position * weight, weight
  {
    const g = Riflemen.foe.geometry, n = g.attributes.position.count, b = raw(D.rifle.b), q = new Int16Array(raw(D.rifle.q).buffer), names = D.rifle.bones, qa = new Float32Array(n * 4), qb = new Float32Array(n * 4), rb = new Float32Array(n * 2);
    for (let v = 0; v < n; v++) { for (let j = 0; j < 4; j++) { qa[v * 4 + j] = q[v * 8 + j] / 16000; qb[v * 4 + j] = q[v * 8 + 4 + j] / 16000; } qb[v * 4 + 3] = 1 - qa[v * 4 + 3]; rb[v * 2] = BONE[names[b[v * 2]]]; rb[v * 2 + 1] = BONE[names[b[v * 2 + 1]]]; }
    kind('rifle', D.rifle.rest, new Int16Array(raw(D.rifle.J).buffer), { index: g.index.array, normal: ctr(g, 'normal'), color: ctr(g, 'color'), pal: ctr(Riflemen.pal.geometry, 'color'), qa, qb, rb });
  }
  {
    const R = RocketmenData, g = Riflemen.rfoe.geometry, n = R.nv, p = new Int16Array(raw(R.p).buffer), nn = new Int8Array(raw(R.n).buffer), b = raw(R.b), w = raw(R.w), names = D.rocket.bones, qa = new Float32Array(n * 4), qb = new Float32Array(n * 4), rb = new Float32Array(n * 2), normal = new Float32Array(n * 3);
    for (let v = 0; v < n; v++) { const sum = new Map(); for (let k = 0; k < 4; k++) if (w[v * 4 + k]) { const o = BONE[names[b[v * 4 + k]]]; sum.set(o, (sum.get(o) || 0) + w[v * 4 + k]); } const [[i, x], [j, y] = [i, 0]] = [...sum].sort((a, b) => b[1] - a[1]), t = x + y; rb[v * 2] = i; rb[v * 2 + 1] = j; for (let c = 0; c < 4; c++) { const e = c < 3 ? p[v * 3 + c] / 32767 * R.s : 1; qa[v * 4 + c] = e * x / t; qb[v * 4 + c] = e * y / t; if (c < 3) normal[v * 3 + c] = nn[v * 3 + c] / 127; } }
    kind('rocket', D.rocket.rest, new Int16Array(raw(D.rocket.J).buffer), { index: g.index.array, normal, color: ctr(g, 'color'), pal: ctr(Riflemen.rpal.geometry, 'color'), qa, qb, rb }, .1);
  }
  { // Scouts: the parts of the army.js model, cut at the joints
    const { parts, joints } = Models.scoutKit, rest = joints, all = { normal: [], color: [], qa: [], qb: [], rb: [] }, V = i => new T.Vector3(...rest[i]);
    const elbow = (s, e, w) => { const S = V(s), E = V(e), H = V(w), u = E.clone().sub(S).normalize(), f = H.clone().sub(E).normalize(), m = u.add(f).normalize(); return p => step(-.05, .05, p.clone().sub(E).dot(m)); }, bend = { armL: [3, 4, elbow(SHL, ELL, WRL)], armR: [5, 6, elbow(SHR, ELR, WRR)], trunk: [0, 1, p => step(.8, .98, p.y)] }, one = { head: 2, thighL: 7, shinL: 8, thighR: 9, shinR: 10, gun: 11 }, p = new T.Vector3();
    for (const [name, g] of parts) { const P = g.attributes.position; all.normal.push(...ctr(g, 'normal')); all.color.push(...ctr(g, 'color')); for (let i = 0; i < P.count; i++) { p.fromBufferAttribute(P, i); const [a, b, f] = bend[name] || [one[name], one[name], () => 0], y = f(p), x = 1 - y; all.qa.push(p.x * x, p.y * x, p.z * x, x); all.qb.push(p.x * y, p.y * y, p.z * y, y); all.rb.push(a, b); } }
    kind('scout', rest, null, { index: Uint32Array.from({ length: all.rb.length / 2 }, (_, i) => i), normal: new Float32Array(all.normal), color: new Float32Array(all.color), qa: new Float32Array(all.qa), qb: new Float32Array(all.qb), rb: new Float32Array(all.rb) });
  }
  // Lighter copy for bodies at rest: corners share a grid cell, and triangles too small to see drop out
  function light(s, q, color) {
    const cell = new Map(), at = v => { let k = ''; for (let j = 0; j < 3; j++) k += Math.round((s.qa[v * 4 + j] + s.qb[v * 4 + j]) / q) + ','; k += s.qa[v * 4 + 3] > .5 ? s.rb[v * 2] : s.rb[v * 2 + 1]; if (!cell.has(k)) cell.set(k, v); return cell.get(k); }, rep = Int32Array.from({ length: s.rb.length / 2 }, (_, v) => at(v)), o = { normal: [], color: [], qa: [], qb: [], rb: [] };
    for (let i = 0; i < s.index.length; i += 3) { const t = [s.index[i], s.index[i + 1], s.index[i + 2]], r = t.map(v => rep[v]); if (r[0] === r[1] || r[1] === r[2] || r[0] === r[2]) continue; t.forEach((v, k) => { for (let j = 0; j < 3; j++) { o.normal.push(s.normal[v * 3 + j]); o.color.push(color[v * 3 + j]); } for (let j = 0; j < 4; j++) { o.qa.push(s.qa[r[k] * 4 + j]); o.qb.push(s.qb[r[k] * 4 + j]); } o.rb.push(s.rb[r[k] * 2], s.rb[r[k] * 2 + 1]); }); }
    return { ...Object.fromEntries(Object.entries(o).map(([k, a]) => [k, new Float32Array(a)])) };
  }

  /* ---- Drawing: one row of bones a body, in a texture ---- */
  const TYPES = { rifle: ['rifle', 0, 60], scout: ['scout', 0, 44], rocket: ['rocket', 0, 28], prifle: ['rifle', 1, 18], procket: ['rocket', 1, 10] }, ROWS = Object.values(TYPES).reduce((a, t) => a + t[2], 0), TW = NB * 3;
  const bones = new Float32Array(TW * ROWS * 4), tex = new T.DataTexture(bones, TW, ROWS, T.RGBAFormat, T.FloatType), uni = { ragT: { value: tex } }; tex.needsUpdate = true;
  const head = `attribute vec4 qa, qb; attribute vec2 rb; attribute float slot; uniform highp sampler2D ragT;
    vec4 ragR(float b, int k) { return texelFetch(ragT, ivec2(int(b + .5) * 3 + k, int(slot + .5)), 0); }
    vec3 ragP() { return vec3(dot(ragR(rb.x, 0), qa) + dot(ragR(rb.y, 0), qb), dot(ragR(rb.x, 1), qa) + dot(ragR(rb.y, 1), qb), dot(ragR(rb.x, 2), qa) + dot(ragR(rb.y, 2), qb)); }
    vec3 ragN(vec3 n) { return vec3(dot(ragR(rb.x, 0).xyz * qa.w + ragR(rb.y, 0).xyz * qb.w, n), dot(ragR(rb.x, 1).xyz * qa.w + ragR(rb.y, 1).xyz * qb.w, n), dot(ragR(rb.x, 2).xyz * qa.w + ragR(rb.y, 2).xyz * qb.w, n)); }\n`;
  const hook = m => { m.onBeforeCompile = h => { Object.assign(h.uniforms, uni); h.vertexShader = head + h.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(ragN(normal));').replace('#include <begin_vertex>', 'vec3 transformed = ragP();'); }; m.customProgramCacheKey = () => 'ragdoll'; return m; };
  const mat = hook(mecha.matArmy.clone()), depth = hook(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }));
  function mesh(a, index, max, shadow) {
    const g = new T.BufferGeometry(), n = a.rb.length / 2; g.setAttribute('position', new T.BufferAttribute(new Float32Array(n * 3), 3)); if (index) g.setIndex(new T.BufferAttribute(index, 1)); for (const [k, w] of [['normal', 3], ['color', 3], ['qa', 4], ['qb', 4], ['rb', 2]]) g.setAttribute(k, new T.BufferAttribute(a[k], w)); g.setAttribute('slot', new T.InstancedBufferAttribute(new Float32Array(max), 1).setUsage(T.DynamicDrawUsage));
    const m = new T.InstancedMesh(g, mat, max), I = new T.Matrix4(); m.customDepthMaterial = depth; m.frustumCulled = false; m.castShadow = shadow; m.receiveShadow = true; m.count = 0; m.visible = false; for (let i = 0; i < max; i++) { m.setMatrixAt(i, I); m.setColorAt(i, new T.Color(1, 1, 1)); } mecha.scene.add(m); return m;
  }
  let row = 0; const types = Object.fromEntries(Object.entries(TYPES).map(([k, [kn, pal, max]]) => { const s = kinds[kn].src, color = pal ? s.pal : s.color, t = { k: kinds[kn], max, row, at: 0, all: Array(max).fill(null), live: mesh({ ...s, color }, s.index, max, true), still: mesh(light(s, .045, color), null, max, false) }; row += max; return [k, t]; }));

  /* ---- Bones from points ---- */
  function axes(X, U, o) { // columns: across, up, forward
    let l = Math.hypot(X[0], X[1], X[2]) || 1; const a = X[0] / l, b = X[1] / l, c = X[2] / l; let x = b * U[2] - c * U[1], y = c * U[0] - a * U[2], z = a * U[1] - b * U[0]; l = Math.hypot(x, y, z) || 1; x /= l; y /= l; z /= l; o[0] = a; o[3] = b; o[6] = c; o[1] = y * c - z * b; o[4] = z * a - x * c; o[7] = x * b - y * a; o[2] = x; o[5] = y; o[8] = z; return o;
  }
  const mul = (A, B, o) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) o[i * 3 + j] = A[i * 3] * B[j] + A[i * 3 + 1] * B[3 + j] + A[i * 3 + 2] * B[6 + j]; return o; }, turned = (A, v) => [A[0] * v[0] + A[1] * v[1] + A[2] * v[2], A[3] * v[0] + A[4] * v[1] + A[5] * v[2], A[6] * v[0] + A[7] * v[1] + A[8] * v[2]], flip = A => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]];
  const S = new Float64Array(9);
  // Carry the parent's turn on to a limb by the shortest swing, so limbs never spin about their own length
  function swing(par, d0, d, o) {
    const a = turned(par, d0), l = Math.hypot(...d) || 1, x = d[0] / l, y = d[1] / l, z = d[2] / l; let c = a[0] * x + a[1] * y + a[2] * z; if (c < -.995) c = -.995; const u = a[1] * z - a[2] * y, v = a[2] * x - a[0] * z, w = a[0] * y - a[1] * x, k = 1 / (1 + c);
    S[0] = c + u * u * k; S[1] = u * v * k - w; S[2] = u * w * k + v; S[3] = u * v * k + w; S[4] = c + v * v * k; S[5] = v * w * k - u; S[6] = u * w * k - v; S[7] = v * w * k + u; S[8] = c + w * w * k; return mul(S, par, o);
  }
  const LIMBS = [[3, 1, SHL, ELL], [4, 3, ELL, WRL], [5, 1, SHR, ELR], [6, 5, ELR, WRR], [7, 0, HIPL, KNL], [8, 7, KNL, ANL], [9, 0, HIPR, KNR], [10, 9, KNR, ANR]];
  function frames(k) { const r = k.rest, d = (a, b) => r[b].map((v, i) => v - r[a][i]), un = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, mid = (a, b) => r[a].map((v, i) => (v + r[b][i]) / 2); k.mS = mid(SHL, SHR); k.mH = mid(HIPL, HIPR); const up = k.mS.map((v, i) => v - k.mH[i]); k.cI = flip(axes(d(SHR, SHL), up, [])); k.pI = flip(axes(d(HIPR, HIPL), up, [])); k.dir = LIMBS.map(([, , a, b]) => un(d(a, b))); k.neck = NECK.map((v, i) => i === 1 ? v : v * .5 + k.mS[i] * .5); k.hd = un(r[HEAD].map((v, i) => v - k.neck[i])); k.gd = un(d(G0, G1)); }
  for (const k in kinds) frames(kinds[k]);
  const R = Array.from({ length: NB }, () => new Float64Array(9)), F = new Float64Array(9);
  function pose(b) {
    const { P, k, s } = b, p = i => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], sub = (i, j) => [P[i * 3] - P[j * 3], P[i * 3 + 1] - P[j * 3 + 1], P[i * 3 + 2] - P[j * 3 + 2]], mid = (i, j) => [(P[i * 3] + P[j * 3]) / 2, (P[i * 3 + 1] + P[j * 3 + 1]) / 2, (P[i * 3 + 2] + P[j * 3 + 2]) / 2], mS = mid(SHL, SHR), mH = mid(HIPL, HIPR), up = [mS[0] - mH[0], mS[1] - mH[1], mS[2] - mH[2]];
    const put = (i, at, rest) => { const M = R[i], o = ((b.row * TW) + i * 3) * 4; for (let r = 0; r < 3; r++) { const q = s * (r === 1 ? b.flat : 1), e = o + r * 4, A = M[r * 3], B = M[r * 3 + 1], C = M[r * 3 + 2]; bones[e] = A * q; bones[e + 1] = B * q; bones[e + 2] = C * q; bones[e + 3] = at[r] * (r === 1 ? b.flat : 1) - (A * rest[0] + B * rest[1] + C * rest[2]) * q; } };
    mul(axes(sub(HIPL, HIPR), up, F), k.pI, R[0]); put(0, mH, k.mH); mul(axes(sub(SHL, SHR), up, F), k.cI, R[1]); put(1, mS, k.mS);
    const nk = turned(R[1], k.neck.map((v, i) => v - k.mS[i])).map((v, i) => v * s + mS[i]); swing(R[1], k.hd, [P[0] - nk[0], P[1] - nk[1], P[2] - nk[2]], R[2]); put(2, nk, k.neck);
    LIMBS.forEach(([i, par, a, c], n) => { swing(R[par], k.dir[n], sub(c, a), R[i]); put(i, p(a), k.rest[a]); }); swing(b.gun, k.gd, sub(G1, G0), R[11]); { const M = R[11]; axes([M[0], M[3], M[6]], [M[1], M[4], M[7]], b.gun); M.set(b.gun); } put(11, p(G0), k.rest[G0]);
  }

  /* ---- Physics ---- */
  const Q = new Float32Array(NP * 3); let ground = () => 0;
  function solve(b, n) {
    const { P, k, s } = b;
    for (let it = 0; it < n; it++) {
      for (const [i, j, st, l] of k.rods) pull(P, i, j, l * s, st);
      for (const [i, j, lo, hi] of k.gaps) { const a = i * 3, c = j * 3, x = P[c] - P[a], y = P[c + 1] - P[a + 1], z = P[c + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z); if (d < lo * s) pull(P, i, j, lo * s, .6); else if (d > hi * s) pull(P, i, j, hi * s, .6); }
      hinge(P, HIPL, KNL, ANL, HIPL, HIPR, 1, s); hinge(P, HIPR, KNR, ANR, HIPL, HIPR, 1, s); hinge(P, SHL, ELL, WRL, SHL, SHR, -1, s); hinge(P, SHR, ELR, WRR, SHL, SHR, -1, s);
      for (let i = 0; i < NP; i++) { const r = b.r[i] + b.g[i]; if (P[i * 3 + 1] < r) P[i * 3 + 1] = r; }
    }
  }
  function pull(P, i, j, l, st) { const a = i * 3, c = j * 3, x = P[c] - P[a], y = P[c + 1] - P[a + 1], z = P[c + 2] - P[a + 2], d = Math.sqrt(x * x + y * y + z * z) || 1e-6, wi = HEAVY[i], wj = HEAVY[j], f = (d - l) / d * st / (wi + wj), u = f * wi, v = f * wj; P[a] += x * u; P[a + 1] += y * u; P[a + 2] += z * u; P[c] -= x * v; P[c + 1] -= y * v; P[c + 2] -= z * v; }
  // Knees only bend forwards and elbows only back
  function hinge(P, top, mid, end, L, Rt, way, s) {
    const a = top * 3, m = mid * 3, e = end * 3, l = L * 3, r = Rt * 3, X = P[l] - P[r], Y = P[l + 1] - P[r + 1], Z = P[l + 2] - P[r + 2], dx = P[e] - P[a], dy = P[e + 1] - P[a + 1], dz = P[e + 2] - P[a + 2]; let bx = (dy * Z - dz * Y) * way, by = (dz * X - dx * Z) * way, bz = (dx * Y - dy * X) * way; const q = Math.sqrt(bx * bx + by * by + bz * bz), full = Math.sqrt((X * X + Y * Y + Z * Z) * (dx * dx + dy * dy + dz * dz)); if (q < full * .35 || !q) return; bx /= q; by /= q; bz /= q;
    const off = (P[m] - (P[a] + P[e]) / 2) * bx + (P[m + 1] - (P[a + 1] + P[e + 1]) / 2) * by + (P[m + 2] - (P[a + 2] + P[e + 2]) / 2) * bz, want = .012 * s; if (off > want) return; const f = (want - off) * .5; P[m] += bx * f; P[m + 1] += by * f; P[m + 2] += bz * f; P[a] -= bx * f * .5; P[a + 1] -= by * f * .5; P[a + 2] -= bz * f * .5; P[e] -= bx * f * .5; P[e + 1] -= by * f * .5; P[e + 2] -= bz * f * .5;
  }
  function move(b, h, n) {
    const { P, O } = b, ratio = h / b.h, air = Math.exp(-h * (b.down ? 3.2 : .35)); b.h = h; Q.set(P); for (let i = 0; i < NP; i++) b.g[i] = P[i * 3 + 1] < 2 ? ground(P[i * 3], P[i * 3 + 2]) : 0;
    for (let i = 0; i < NP; i++) { const c = i * 3, hold = P[c + 1] < b.r[i] + b.g[i] + .012 ? Math.exp(-h * (i === G0 || i === G1 ? 5 : 9)) : 1; for (let j = 0; j < 3; j++) { const v = (P[c + j] - O[c + j]) * ratio * air * (j === 1 ? 1 : hold); P[c + j] += v; } P[c + 1] -= 24 * h * h; }
    if (b.zap > 0) { b.zap -= h; for (const i of [HEAD, WRL, WRR, KNL, KNR, ELL, ELR]) for (let j = 0; j < 3; j++) P[i * 3 + j] += rnd(-1, 1) * h * 3.6; } // still jerking from the current
    if (b.t > .35) { // nobody stays propped up on their knees: a raised chest keeps tipping the way it leans
      const hx = (P[HIPL * 3] + P[HIPR * 3]) / 2, hy = (P[HIPL * 3 + 1] + P[HIPR * 3 + 1]) / 2, hz = (P[HIPL * 3 + 2] + P[HIPR * 3 + 2]) / 2, x = (P[SHL * 3] + P[SHR * 3]) / 2 - hx, y = (P[SHL * 3 + 1] + P[SHR * 3 + 1]) / 2 - hy, z = (P[SHL * 3 + 2] + P[SHR * 3 + 2]) / 2 - hz, up = y / b.s;
      if (up > .1 && hy < .75 * b.s) { const q = Math.hypot(x, z), ux = q > .02 ? x / q : 1, uz = q > .02 ? z / q : 0, f = 26 * h * h * Math.min(1, (up - .1) * 5); for (const i of [SHL, SHR, HEAD]) { P[i * 3] += ux * f; P[i * 3 + 1] -= f * .5; P[i * 3 + 2] += uz * f; } b.calm = 0; }
    }
    solve(b, n); O.set(Q);
    let far = 0; for (let i = 0; i < NP * 3; i++) far = Math.max(far, Math.abs(P[i] - O[i])); return far / h;
  }

  /* ---- What the game calls ---- */
  const live = [], white = new T.Color('#fff'), dead = new T.Color('#ddd6da'), burnt = new T.Color('#2b2628'), v3 = new T.Vector3(), STAND = 16;
  function drop(f, kx, kz, how) {
    const part = f.body.part, t = types[{ rifleman: 'rifle', scout: 'scout', rocketeer: 'rocket', a_rifleman: 'prifle', a_rocketeer: 'procket' }[part]]; if (!t) return false;
    const k = t.k, i = t.at, s = f.g.scale.x, b = { k, s, t: 0, row: t.row + i, P: new Float32Array(NP * 3), O: new Float32Array(NP * 3), g: new Float32Array(NP), h: 1 / 60, flat: 1, crush: how === 'crush', how, down: false, wet: false, calm: 0, zap: 0, gun: new Float64Array([1, 0, 0, 0, 1, 0, 0, 0, 1]), r: THICK.map((r, i) => (k.thick && (i === G0 || i === G1) ? k.thick : r) * s) }, P = b.P; t.at = (i + 1) % t.max; const old = t.all[i]; if (old) old.gone = true; t.all[i] = b;
    // Start from the pose they were in
    f.g.updateMatrixWorld(true); const M = f.g.matrixWorld, put = (i, m) => { v3.applyMatrix4(m); P[i * 3] = v3.x; P[i * 3 + 1] = Math.max(.02, v3.y); P[i * 3 + 2] = v3.z; };
    if (k.J) { const y = M.elements[13]; M.elements[13] = 0; const mix = f.mix || [[STAND, 1]], sum = mix.reduce((a, w) => a + w[1], 0) || 1; for (let i = 0; i < NP; i++) { v3.set(0, 0, 0); for (const [fr, w] of mix) { const o = (fr * NP + i) * 3; v3.x += k.J[o] * w; v3.y += k.J[o + 1] * w; v3.z += k.J[o + 2] * w; } v3.multiplyScalar(1e-4 / sum); put(i, M); } M.elements[13] = y; }
    else { for (let i = 0; i < NP; i++) { v3.set(...k.rest[i]); put(i, f.body.matrixWorld); } [[1, HIPL, KNL, ANL], [0, HIPR, KNR, ANR]].forEach(([n, h, kn, an]) => { put(h, (v3.set(0, 0, 0), f.legs[n].matrixWorld)); put(kn, (v3.set(0, 0, 0), f.knees[n].matrixWorld)); put(an, (v3.set(0, -.29, 0), f.knees[n].matrixWorld)); }); }
    { const e = M.elements, l = Math.hypot(e[0], e[1], e[2]) || 1; b.gun.set([e[0] / l, e[4] / l, e[8] / l, e[1] / l, e[5] / l, e[9] / l, e[2] / l, e[6] / l, e[10] / l]); }
    // The push: a shot shoves the chest and the legs give way, a blast throws and tumbles the whole body
    const l = Math.hypot(kx, kz), blast = l > 10.5 && how !== 'burn' && how !== 'crush', dx = l ? kx / l : 0, dz = l ? kz / l : 0, go = blast ? rnd(.4, .68) : how === 'burn' ? .3 : .16, lift = blast ? rnd(4.5, 8.5) : how === 'crush' ? 0 : how === 'burn' && l > 1 ? 2 : rnd(0, 1.2), roll = blast ? rnd(2.5, 7.5) * (Math.random() < .75 ? 1 : -1) : l > 1 ? rnd(1, 3.4) : rnd(-1, 1), yaw = rnd(-1, 1) * (blast ? 5 : 4), cx = (P[HIPL * 3] + P[SHL * 3] + P[HIPR * 3] + P[SHR * 3]) / 4, cz = (P[HIPL * 3 + 2] + P[SHL * 3 + 2] + P[HIPR * 3 + 2] + P[SHR * 3 + 2]) / 4, cy = blast ? .95 * s : .55 * s, keep = how === 'crush' ? .2 : .8, wild = blast ? 2.6 : .7, a0 = rnd(0, 6.28), rx = l > 1 ? dx : Math.cos(a0), rz = l > 1 ? dz : Math.sin(a0);
    for (let i = 0; i < NP; i++) { const c = i * 3, x = P[c] - cx, y = P[c + 1] - cy, z = P[c + 2] - cz, on = x * rx + z * rz, gun = i === G0 || i === G1, V = [kx * go + (f.vx || 0) * keep + rx * roll * y + yaw * z + rnd(-wild, wild), lift - roll * on + rnd(-wild, wild) * .5 + (gun ? rnd(1, 3) : 0), kz * go + (f.vz || 0) * keep + rz * roll * y - yaw * x + rnd(-wild, wild)]; for (let j = 0; j < 3; j++) b.O[c + j] = P[c + j] - V[j] * b.h; }
    if (!blast) { const w = Math.random() < .5 ? KNL : KNR, X = P[HIPL * 3] - P[HIPR * 3], Z = P[HIPL * 3 + 2] - P[HIPR * 3 + 2], q = Math.hypot(X, Z) || 1; for (const n of [KNL, KNR]) { const u = (n === w ? 3.4 : 1.6) * b.h; b.O[n * 3] += Z / q * u; b.O[n * 3 + 2] -= X / q * u; } } // knees fold forwards
    if (how === 'burn' && l < 1) b.zap = .55; b.tint = how === 'burn' ? burnt : dead; b.x = cx; b.z = cz; pose(b); live.push(b); tex.needsUpdate = true; return true;
  }
  // land: first touch. rest: slowed right down, where the blood pools.
  function tick(dt, land, rest, height) {
    ground = height || ground;
    if (!live.length || dt <= 0) return; const n = Math.min(3, Math.ceil(dt * 50)), h = Math.min(dt, .066) / n, work = live.length > 40 ? 3 : live.length > 20 ? 4 : 6; let w = 0;
    for (const b of live) {
      if (b.gone) continue; b.t += dt; let v = 0; for (let i = 0; i < n; i++) v = move(b, h, work); const P = b.P, low = Math.min(P[SHL * 3 + 1] - b.r[SHL] - b.g[SHL], P[SHR * 3 + 1] - b.r[SHR] - b.g[SHR], P[HIPL * 3 + 1] - b.r[HIPL] - b.g[HIPL], P[HIPR * 3 + 1] - b.r[HIPR] - b.g[HIPR], P[PACK * 3 + 1] - b.r[PACK] - b.g[PACK]); b.x = (P[SHL * 3] + P[SHR * 3] + P[HIPL * 3] + P[HIPR * 3]) / 4; b.z = (P[SHL * 3 + 2] + P[SHR * 3 + 2] + P[HIPL * 3 + 2] + P[HIPR * 3 + 2]) / 4;
      if (b.crush) b.flat += (.5 - b.flat) * (1 - Math.exp(-dt * 14)); if (!b.down && low < .02) { b.down = true; land(b.x, b.z, b.how); } if (b.down && !b.wet && (v < 2.2 || b.t > 2)) { b.wet = true; rest(b.x, b.z, b.how); }
      b.calm = b.down && v < .5 && b.t > .6 ? b.calm + dt : 0; pose(b); if (b.wet && b.zap <= 0 && (b.calm > .25 || b.t > 4.5)) { b.still = true; b.O = b.P = null; } else live[w++] = b;
    }
    live.length = w; tex.needsUpdate = true;
  }
  const col = new T.Color();
  function draw(z) {
    for (const k in types) { const t = types[k]; let a = 0, c = 0; for (const b of t.all) if (b && Math.abs(b.z - z) < 48) { const m = b.still ? t.still : t.live, i = b.still ? c++ : a++; m.geometry.attributes.slot.array[i] = b.row; m.setColorAt(i, b.still ? b.tint : col.copy(white).lerp(b.tint, Math.min(1, b.t * (b.tint === burnt ? 4 : .8)))); } for (const [m, n] of [[t.live, a], [t.still, c]]) { m.count = n; m.visible = n > 0; if (n) m.geometry.attributes.slot.needsUpdate = m.instanceColor.needsUpdate = true; } }
  }
  window.Ragdoll = { drop, tick, draw, types, live, wipe() { live.length = 0; for (const k in types) { types[k].all.fill(null); types[k].at = 0; } } };
})();
