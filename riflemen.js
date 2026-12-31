// Riflemen and rocket soldiers, yours and theirs, modelled and animated in Blender. Every pose is stored in a texture and the graphics card blends them, so a whole army is four draw calls.
// riflemen_data.js holds every pose in full. rocketmen_data.js holds one body and its bones for the same 36 poses, and the poses are worked out here on loading, which keeps the download small.
// Scouts are still the model in army.js. ragdoll.js takes over when a soldier dies. Set NEW_MEN to false to bring the first soldiers back.
(() => {
  const NEW_MEN = true; if (!NEW_MEN || !document.getElementById('view').getContext('webgl2')) return; // needs WebGL 2; without it the first riflemen stay
  const T = THREE, raw = s => Uint8Array.from(atob(s), c => c.charCodeAt(0)), RUN = 16, STAND = 16, KNEEL = 17, AIM = 18, FLUNG = 34, IDLE = 35, W = 1024;
  const M4 = new T.Matrix4(), ease = (a, b, k) => a + (b - a) * k; let last = 0, dt = 0;
  function squad(D, foes, pals) {
  const { nv, nf, s } = D, idx = new Uint16Array(raw(D.i).buffer), p = new Int16Array(raw(D.p).buffer), n = new Int8Array(raw(D.n).buffer), c = raw(D.c);
  const rows = Math.ceil(nv / W), P = new Float32Array(W * rows * nf * 4), N = new Float32Array(W * rows * nf * 4);
  if (D.m) { // one body plus bones: blend each corner's bones for every pose
    const bone = raw(D.b), part = raw(D.w), m = new Float32Array(raw(D.m).buffer);
    for (let f = 0; f < nf; f++) for (let v = 0; v < nv; v++) { const a = (f * rows * W + v) * 4, b = v * 3, x = p[b] / 32767 * s, y = p[b + 1] / 32767 * s, z = p[b + 2] / 32767 * s, nx = n[b] / 127, ny = n[b + 1] / 127, nz = n[b + 2] / 127;
      for (let k = 0; k < 4; k++) { const q = part[v * 4 + k] / 255; if (!q) continue; const o = (f * D.nb + bone[v * 4 + k]) * 12; for (let j = 0; j < 3; j++) { const e = o + j * 4; P[a + j] += q * (m[e] * x + m[e + 1] * y + m[e + 2] * z + m[e + 3]); N[a + j] += q * (m[e] * nx + m[e + 1] * ny + m[e + 2] * nz); } } }
  } else for (let f = 0; f < nf; f++) for (let v = 0; v < nv; v++) { const a = (f * rows * W + v) * 4, b = (f * nv + v) * 3; for (let j = 0; j < 3; j++) { P[a + j] = p[b + j] / 32767 * s; N[a + j] = n[b + j] / 127; } }
  const tex = d => { const t = new T.DataTexture(d, W, rows * nf, T.RGBAFormat, T.FloatType); t.needsUpdate = true; return t; }, uni = { poseP: { value: tex(P) }, poseN: { value: tex(N) } };
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), vid = new Float32Array(nv);
  for (let v = 0; v < nv; v++) { vid[v] = v; const a = (STAND * rows * W + v) * 4; for (let j = 0; j < 3; j++) { pos[v * 3 + j] = P[a + j]; nor[v * 3 + j] = N[a + j]; col[v * 3 + j] = (c[v * 3 + j] / 255) ** 2; } }
  const head = `attribute float vid; attribute vec4 frames, weights; uniform highp sampler2D poseP, poseN;
    vec3 posed(highp sampler2D t) { int v = int(vid + .5), x = v % ${W}, y = v / ${W}; vec3 o = vec3(0.); for (int i = 0; i < 4; i++) if (weights[i] > .001) o += texelFetch(t, ivec2(x, y + int(frames[i] + .5) * ${rows}), 0).xyz * weights[i]; return o; }\n`;
  const hook = m => { m.onBeforeCompile = h => { Object.assign(h.uniforms, uni); h.vertexShader = head + h.vertexShader.replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normalize(posed(poseN));').replace('#include <begin_vertex>', 'vec3 transformed = posed(poseP);'); }; m.customProgramCacheKey = () => 'riflemen' + rows; return m; };
  const mat = hook(mecha.matArmy.clone()), depth = hook(new T.MeshDepthMaterial({ depthPacking: T.RGBADepthPacking }));
  const make = (colour, max) => { const g = new T.BufferGeometry(); g.setIndex(new T.BufferAttribute(idx, 1)); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('normal', new T.BufferAttribute(nor, 3)); g.setAttribute('color', new T.BufferAttribute(colour, 3)); g.setAttribute('vid', new T.BufferAttribute(vid, 1));
    for (const k of ['frames', 'weights']) g.setAttribute(k, new T.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(T.DynamicDrawUsage));
    const m = new T.InstancedMesh(g, mat, max); m.customDepthMaterial = depth; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.max = max; m.count = 0; for (let i = 0; i < max; i++) m.setColorAt(i, new T.Color(1, 1, 1)); mecha.scene.add(m); return m; };
  const tint = mecha.repaint({ attributes: { color: new T.BufferAttribute(col, 3) }, clone() { return { attributes: {} }; } }).attributes.color.array;
  return [make(col, foes), make(tint, pals)];
  }
  const [foe, pal] = squad(RiflemenData, 230, 50), [rfoe, rpal] = squad(RocketmenData, 110, 24), kinds = { rifleman: foe, a_rifleman: pal, rocketeer: rfoe, a_rocketeer: rpal }, all = Object.values(kinds);
  window.Riflemen = { foe, pal, rfoe, rpal,
    begin() { for (const m of all) m.count = 0; const t = mecha.G.t; dt = Math.min(.1, Math.max(0, t - last)); last = t; },
    put(g, colour) {
      const f = g.man, m = kinds[f?.body?.part]; if (!m) return false; if (m.count >= m.max) return true;
      const A = f.pose ||= { run: 0, aim: 0, up: 0 }, w = [];
      if (g.down) { const u = Math.min(1, g.down.t / .15); w.push([FLUNG, u], [A.up > .5 ? STAND : IDLE, 1 - u]); }
      else {
        const mv = Math.hypot(f.vx || 0, f.vz || 0), k = 1 - Math.exp(-dt * 10), fire = f.burst || f.aim > 0; A.run = ease(A.run, Math.min(1, mv / 2.2), k); A.aim = ease(A.aim, fire ? 1 : 0, k); A.up = ease(A.up, f.awake || f.pal || fire ? 1 : 0, k);
        // Run frame from distance covered, so planted feet stay put on the ground
        const t = ((f.step / (Math.PI * 2)) % 1 + 1) % 1 * RUN, i = Math.floor(t) % RUN, j = (i + 1) % RUN, q = t - Math.floor(t), low = f.low || 0, r = A.run * (1 - low), still = (1 - A.run) * (1 - low);
        w.push([i, r * (1 - A.aim) * (1 - q)], [j, r * (1 - A.aim) * q], [AIM + i, r * A.aim * (1 - q)], [AIM + j, r * A.aim * q], [KNEEL, low], [STAND, still * A.up], [IDLE, still * (1 - A.up)]);
      }
      w.sort((a, b) => b[1] - a[1]); w.length = Math.min(4, w.length); f.mix = w; // ragdoll.js starts from this pose
      const sum = w.reduce((a, b) => a + b[1], 0) || 1, F = m.geometry.attributes.frames.array, Q = m.geometry.attributes.weights.array, o = m.count * 4;
      for (let i = 0; i < 4; i++) { F[o + i] = w[i]?.[0] || 0; Q[o + i] = (w[i]?.[1] || 0) / sum; }
      M4.copy(g.matrixWorld); if (!g.down) M4.elements[13] = 0; m.setMatrixAt(m.count, M4); m.setColorAt(m.count++, colour); return true;
    },
    end() { for (const m of all) { m.instanceMatrix.needsUpdate = m.instanceColor.needsUpdate = m.geometry.attributes.frames.needsUpdate = m.geometry.attributes.weights.needsUpdate = true; } } };
})();
