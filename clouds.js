// Real clouds for the opening: a tiling 3D noise block, marched through on the graphics card at reduced size, lit from the low sun.
const Clouds = (() => {
  const T = THREE, N = 64, data = new Uint16Array(N * N * N * 2), hf = T.DataUtils.toHalfFloat; let z = 0, tex = null;
  // Tiling noise, one slice at a time so the title screen never stalls
  const rnd = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const cells = [4, 8, 16].map(f => ({ f, p: Float32Array.from({ length: f * f * f * 3 }, rnd) })), G = 4, gr = [4, 8].map(f => ({ f, v: Float32Array.from({ length: f * f * f }, rnd) }));
  const worley = ({ f, p }, x, y, w) => { x *= f; y *= f; w *= f; const X = Math.floor(x), Y = Math.floor(y), W = Math.floor(w); let m = 9; for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (let k = -1; k < 2; k++) { const o = (((X + i + f) % f) + ((Y + j + f) % f) * f + ((W + k + f) % f) * f * f) * 3, a = X + i + p[o] - x, b = Y + j + p[o + 1] - y, c = W + k + p[o + 2] - w, d = a * a + b * b + c * c; if (d < m) m = d; } return Math.max(0, 1 - Math.sqrt(m)); };
  const val = ({ f, v }, x, y, w) => { x *= f; y *= f; w *= f; const X = Math.floor(x), Y = Math.floor(y), W = Math.floor(w), s = t => t * t * t * (t * (t * 6 - 15) + 10), u = s(x - X), q = s(y - Y), r = s(w - W), g = (i, j, k) => v[(X + i) % f + ((Y + j) % f) * f + ((W + k) % f) * f * f], l = (a, b, t) => a + (b - a) * t; return l(l(l(g(0, 0, 0), g(1, 0, 0), u), l(g(0, 1, 0), g(1, 1, 0), u), q), l(l(g(0, 0, 1), g(1, 0, 1), u), l(g(0, 1, 1), g(1, 1, 1), u), q), r); };
  function slice() { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const a = x / N, b = y / N, c = z / N, w0 = worley(cells[0], a, b, c), w1 = worley(cells[1], a, b, c), w2 = worley(cells[2], a, b, c), o = (x + y * N + z * N * N) * 2; data[o] = hf(Math.min(1, w0 * .5 + w1 * .2 + val(gr[0], a, b, c) * .28 + val(gr[1], a, b, c) * .1)); data[o + 1] = hf(Math.min(1, w1 * .62 + w2 * .38)); } z++; }
  const warm = () => { const e = performance.now() + 7; while (z < N && performance.now() < e) slice(); if (z < N) setTimeout(warm, 24); };
  const noise = () => { while (z < N) slice(); if (!tex) { tex = new T.Data3DTexture(data, N, N, N); tex.format = T.RGFormat; tex.type = T.HalfFloatType; tex.minFilter = tex.magFilter = T.LinearFilter; tex.wrapS = tex.wrapT = tex.wrapR = T.RepeatWrapping; tex.unpackAlignment = 1; tex.needsUpdate = true; } return tex; };

  // Dawn sky, shared by the backdrop and by the haze over distant cloud
  const SKY = `const vec3 SUN = vec3(-.7415, .206, .6386);
    vec3 skyAt(vec3 d) { float h = d.y, s = max(0., dot(d, SUN)); vec3 c = mix(vec3(.80, .50, .40), vec3(.47, .50, .70), smoothstep(-.02, .2, h)); c = mix(c, vec3(.10, .20, .47), smoothstep(.12, .7, h)); c = mix(vec3(.36, .40, .60), c, .45 + .55 * smoothstep(-.7, .6, dot(d, SUN)) ); return c + vec3(1., .55, .26) * (pow(s, 7.) * .34 + pow(s, 60.) * .4); }`;
  // Hot afternoon over the desert: the sun matches the light on the machines
  const SKY2 = `const vec3 SUN = vec3(-.659, .487, .573);
    vec3 skyAt(vec3 d) { float h = d.y, s = max(0., dot(d, SUN)); vec3 c = mix(vec3(.93, .66, .40), vec3(.52, .60, .66), smoothstep(-.02, .24, h)); c = mix(c, vec3(.10, .30, .56), smoothstep(.14, .8, h)); return c + vec3(1., .72, .40) * (pow(s, 6.) * .2 + pow(s, 50.) * .4); }`;
  // Dunes, mesas and a wall of dust, all from the same noise block
  const DESERT = `precision highp float; precision highp sampler3D; varying vec2 u; uniform sampler3D tex; uniform mat4 cw; uniform vec2 fv; uniform float go, lift, far, near, dust; uniform int steps;
    ${SKY2}
    float dune(vec2 q) { float w = texture(tex, vec3(q / 330., .13)).r, a = q.x * .034 + q.y * .021 + w * 9.; float k = 1. - abs(sin(a)); float b = 1. - abs(sin(q.x * .09 - q.y * .05 + w * 14.)); return k * k * 8.5 + b * b * 1.7; }
    float mesa(vec2 q, float x) { float n = texture(tex, vec3(q.yx / 610. + .37, .83)).r + (texture(tex, vec3(q / 95., .4)).r - .5) * .12 + (texture(tex, vec3(q / 34., .7)).r - .5) * .022; return n * smoothstep(34., 90., abs(x)); }
    float ground(vec3 p) { vec2 q = vec2(p.x, p.z + go); float m = mesa(q, p.x), up = smoothstep(.405, .43, m) * 24. + smoothstep(.45, .468, m) * 19. + smoothstep(.36, .41, m) * 6.; float h = -37. + dune(q) * (1. - smoothstep(.34, .42, m)) + up; return h; }
    vec3 nor(vec3 p, float e) { float h = ground(p); return normalize(vec3(h - ground(p + vec3(e, 0., 0.)), e, h - ground(p + vec3(0., 0., e)))); }
    float dustAt(vec3 p) { vec3 q = p + vec3(0., 0., go * .8); float f = p.z - dust + (texture(tex, vec3(q.x, q.y * 1.3, q.z) / 170.).r - .5) * 90. + (texture(tex, q / 52.).g - .4) * 26.; float top = 96. + (texture(tex, vec3(q.xz / 260., .2)).r - .5) * 90.; return clamp(f * .03, 0., 1.) * smoothstep(top, top - 45., p.y); }
    void main() {
      vec3 ro = cw[3].xyz, rd = normalize((cw * vec4(u * fv, -1., 0.)).xyz); float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      float t = near + jit * .3, hit = 0., tp = near; vec3 col = vec3(0.); float a = 0.;
      if (far > 800.) {
        for (int i = 0; i < steps + 40; i++) { vec3 p = ro + rd * t; if (t > far || (rd.y > 0. && p.y > 24.)) break; float d = p.y - ground(p); if (d < .02 + t * .0012) { hit = 1.; float lo = tp, hi = t; if (d < 0.) for (int k = 0; k < 7; k++) { float md = (lo + hi) * .5; vec3 b = ro + rd * md; if (b.y < ground(b)) hi = md; else lo = md; } t = hi; break; } tp = t; t += max(.12 + t * .002, d * .42); }
        a = hit;
        if (hit > .5) {
          vec3 p = ro + rd * t, q = p + vec3(0., 0., go); float e = .35 + t * .004; vec3 n = nor(p, e); float rock = smoothstep(.86, .7, n.y) * smoothstep(-33., -28., p.y) + smoothstep(-24., -20., p.y); rock = clamp(rock, 0., 1.);
          // Wind ripples on the sand, close up
          float rip = sin(q.x * 2.1 + q.z * 1.2 + texture(tex, vec3(q.xz / 40., .5)).r * 22.) * exp(-t * .016); n = normalize(n + vec3(.12, 0., .07) * rip * (1. - rock));
          float sh = 1., st = 1.2; for (int i = 0; i < 22; i++) { vec3 s = p + SUN * st + vec3(0., .3, 0.); float d = s.y - ground(s); sh = min(sh, .6 + 4. * d / st); if (sh < 0. || s.y > 24.) break; st += clamp(d * .7, 1., 14.); } sh = smoothstep(0., 1., sh);
          // Shadow of the helicopter and its load
          { float k = (-p.y + 7.) / SUN.y; vec3 c = p + SUN * k; float d = min(length(c.xz * vec2(1., .32)) , length(c.xz)); k = (-p.y + 13.6) / SUN.y; c = p + SUN * k; d = min(length(c.xz * vec2(1.6, .42)), length(c.xz * vec2(.9, .9)) + 0.); sh *= 1. - .75 * smoothstep(3.8, 2.2, d); }
          float gr = texture(tex, q / 9.).g * .6 + texture(tex, q / 31.).g * .4, band = texture(tex, vec3(.3, p.y / 21., .6)).g; vec3 sand = mix(vec3(.62, .34, .14), vec3(.78, .49, .23), gr + .15), stone = mix(vec3(.40, .15, .07), vec3(.66, .32, .16), band) * (.72 + gr * .6); 
          // Beds of sandstone: each has its own tone, a dark joint under it and a lit lip, with stains running down the face
          { float wv = texture(tex, vec3(q.xz / 120., .9)).r * 3.4, by = p.y * .62 + wv, id = floor(by), fr = by - id, hh = fract(sin(id * 127.1) * 43758.5), fw = clamp(t / 260., .06, .5); float jt = smoothstep(0., fw, fr) * (1. - .35 * smoothstep(1. - fw, 1., fr)); float st2 = texture(tex, vec3(q.xz / 11., .2)).g, steep = smoothstep(.75, .4, n.y); stone = mix(vec3(.46, .20, .10), vec3(.74, .42, .23), hh) * (.8 + gr * .45); stone *= mix(1., mix(.58, 1.08, jt) * (.72 + st2 * .6), steep); stone = mix(stone, vec3(.72, .42, .2), (1. - steep) * .75); n = normalize(n + vec3(0., (hh - .5) * .5, 0.) * steep); }
          vec3 al = mix(sand, stone, rock);
          float df = max(0., dot(n, SUN)), sp = pow(max(0., dot(reflect(rd, n), SUN)), 18.) * (1. - rock); float cav = clamp(.62 + (p.y + 37.) * .045, .62, 1.);
          col = al * (vec3(2.1, 1.62, 1.12) * df * sh + vec3(.30, .38, .56) * (.45 + .55 * n.y) * cav + vec3(.30, .16, .07) * (1. - n.y * .6)) + vec3(.5, .34, .18) * sp * sh * .35;
          float h = 1. - exp(-pow(t / 480., 1.35)); col = mix(col, skyAt(normalize(vec3(rd.x, .01, rd.z))), h);
        } else { t = far; float r = smoothstep(.012, -.012, rd.y); col = skyAt(normalize(vec3(rd.x, .01, rd.z))) * r; a = r; }
      } else t = far;
      // The dust storm in front of all that
      if (dust < 700.) {
        float end = t, tr = 1., s = near + jit * 3.; vec3 sum = vec3(0.); if (rd.z > .001) s = max(s, (dust - 75. - ro.z) / rd.z + jit * 5.); else if (ro.z < dust - 75.) s = end;
        for (int i = 0; i < 46; i++) { if (s > end || tr < .02) break; vec3 p = ro + rd * s; float d = dustAt(p), st = 2.2 + s * .03; if (d > 0.) { float sh = exp(-(dustAt(p + SUN * 9.) * 9. + dustAt(p + SUN * 26.) * 20.) * .05), al = 1. - exp(-d * st * .075); vec3 c = mix(vec3(.30, .15, .065), vec3(1.0, .62, .31), .18 + sh * .82) * (.75 + .35 * texture(tex, (p + vec3(0., 0., go)) / 33.).g); sum += tr * al * c; tr *= 1. - al; } s += st; }
        col = col * tr + sum; a = 1. - (1. - a) * tr;
      }
      gl_FragColor = vec4(col, a);
    }`;
  const VERT = 'varying vec2 u; void main() { u = position.xy; gl_Position = vec4(position.xy, 1., 1.); }';
  const MARCH = `precision highp float; precision highp sampler3D; varying vec2 u; uniform sampler3D tex; uniform mat4 cw; uniform vec2 fv; uniform float go, lift, far, near; uniform int steps;
    ${SKY}
    // How deep inside cloud a point is, in metres. Below zero is clear air.
    float field(vec3 p, bool fine) {
      vec3 q = p + vec3(0., -lift, go); float x = abs(p.x); if (q.y > 52.) return 30. - q.y;
      float cov = texture(tex, vec3(q.xz / 760., .37)).r, tw = texture(tex, vec3(q.zx / 430. + .31, .71)).r;
      float top = mix(-60., -27., smoothstep(.36, .6, cov)) + smoothstep(.47, .66, tw) * smoothstep(75., 190., x) * 46.;
      float f = top - q.y; if (f < -34.) return f + 22.;
      vec3 r = vec3(q.x * .8 + q.z * .6, q.y * 1.25, q.z * .8 - q.x * .6);
      f += (texture(tex, r / 148.).r - .46) * 52.; f += (texture(tex, q.zyx / 61. + .2).g - .4) * 15.;
      if (fine) { f += (texture(tex, r / 23.).g - .4) * 5.2; f += (texture(tex, q / 8.7).g - .4) * 1.5; }
      return f;
    }
    vec3 q0(vec3 p) { return p + vec3(0., -lift, go); }
    float den(float f) { return clamp(f * .16, 0., 1.); }
    void main() {
      vec3 ro = cw[3].xyz, rd = normalize((cw * vec4(u * fv, -1., 0.)).xyz); float jit = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))));
      float c = dot(rd, SUN), hg = .19 / pow(1.36 - 1.2 * c, 1.5), ph = .62 + hg * 1.5, tr = 1., t = near + jit * 1.6; vec3 sum = vec3(0.); float dist = 0., wt = 0.;
      for (int i = 0; i < steps; i++) {
        vec3 p = ro + rd * t; if (t > far || tr < .02 || (rd.y > 0. && p.y > 58. + lift)) break;
        float f = field(p, t < 260.), st;
        if (f <= 0.) st = clamp(-f * .5, .7 + t * .006, 46.);
        else {
          st = 1.1 + t * .013; float d = den(f), s = 0., l = 1.6; vec3 q = p; for (int k = 0; k < 5; k++) { q += SUN * l; s += den(field(q, k < 2)) * l; l *= 1.75; }
          float beer = max(exp(-s * .19), .36 * exp(-s * .042)), pow_ = 1. - .45 * exp(-f * .5); float up = clamp((p.y - lift + 58.) / 66., 0., 1.);
          vec3 col = vec3(1.42, .93, .62) * beer * ph * pow_ + mix(vec3(.10, .14, .31), vec3(.30, .37, .62), up) * (.62 + .38 * exp(-f * .16));
          col *= mix(1., .48 + .95 * texture(tex, q0(p).zyx / 61. + .2).g, .8);
          float a = 1. - exp(-d * st * .42); sum += tr * a * col; dist += tr * a * t; wt += tr * a; tr *= 1. - a;
        }
        t += st;
      }
      float a = 1. - tr; if (wt > 0.) { float h = 1. - exp(-pow(dist / wt / 430., 1.6)); sum = mix(sum, skyAt(normalize(vec3(rd.x, .015, rd.z))) * a, h); }
      if (far > 800.) { float r = tr * smoothstep(.012, -.012, rd.y); sum += r * skyAt(normalize(vec3(rd.x, .015, rd.z))) * mix(vec3(1.), vec3(.8, .84, .95), smoothstep(0., .12, -rd.y)); a += r; }
      gl_FragColor = vec4(sum, a);
    }`;
  // Smooth the reduced-size clouds as they go up to full size
  const SHOW = `varying vec2 u; uniform sampler2D map; uniform vec2 px; uniform float k; void main() { vec2 q = u * .5 + .5; vec4 c = texture2D(map, q) * .28; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708 + .6; c += texture2D(map, q + vec2(cos(a), sin(a)) * px * 1.1) * .18; } float w = c.a * k; vec3 o = c.rgb / max(c.a, .001); o = o / (1. + max(vec3(0.), o - .75) * .55); gl_FragColor = vec4(o, 1.); \n#include <colorspace_fragment>\n gl_FragColor = vec4(gl_FragColor.rgb * w, w); }`;

  function make(sc, desert) {
    const quad = new T.PlaneGeometry(2, 2), cam = new T.Camera(), own = new T.Scene(), uni = { tex: { value: noise() }, cw: { value: new T.Matrix4() }, fv: { value: new T.Vector2() }, go: { value: 0 }, lift: { value: 0 }, near: { value: 0 }, far: { value: 950 }, steps: { value: 96 }, dust: { value: 9999 } };
    const march = new T.Mesh(quad, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: desert ? DESERT : MARCH, uniforms: uni, depthTest: false, depthWrite: false })); march.frustumCulled = false; own.add(march);
    const rt = [0, 1].map(() => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, depthBuffer: false })), sheet = (i, order) => { const m = new T.Mesh(quad, new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: SHOW, uniforms: { map: { value: rt[i].texture }, px: { value: new T.Vector2() }, k: { value: 1 } }, transparent: i > 0, depthTest: false, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneMinusSrcAlphaFactor })); m.frustumCulled = false; m.renderOrder = order; sc.add(m); return m; }, back = sheet(0, -9), front = sheet(1, 9);
    const sky = new T.Mesh(new T.SphereGeometry(600, 32, 20), new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: { tex: uni.tex, go: uni.go }, vertexShader: 'varying vec3 p; void main() { p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `precision highp sampler3D; uniform sampler3D tex; uniform float go; varying vec3 p; ${desert ? SKY2 : SKY} void main() { vec3 d = normalize(p), c = skyAt(d); float s = max(0., dot(d, SUN)); c += vec3(1., .74, .48) * smoothstep(.9988, .9994, s) * 1.6;
        // High streaks of ice cloud, combed by the wind
        if (d.y > .03) { vec2 q = d.xz / (d.y + .12); q.y += go * .0004; float n = texture(tex, vec3(q.x * .55 + q.y * .1, q.y * .13, .2)).r * .6 + texture(tex, vec3(q.x * 1.9 + q.y * .3, q.y * .42, .6)).r * .3 + texture(tex, vec3(q.x * 5., q.y * 1.1, .4)).g * .12; c = mix(c, mix(vec3(.93, .74, .68), vec3(1., .82, .66), pow(s, 3.)), smoothstep(.46, .78, n) * ${desert ? '.34' : '.6'} * smoothstep(.03, .22, d.y)); }
        gl_FragColor = vec4(c, 1.); \n#include <colorspace_fragment>\n }` })); sky.renderOrder = -10; sc.add(sky);
    let size = 860, slow = 0, n = 0;
    return {
      // Move the air past, and thin the picture out if this computer struggles
      tick(dt, raw) { uni.go.value += 34 * dt; if (raw < .25) { slow += raw; if (++n === 40) { if (slow / 40 > .023 && size > 360) { size *= .74; uni.steps.value = Math.max(56, uni.steps.value - 14); } n = 0; slow = 0; } } },
      draw(r, c, lift, subject) {
        c.updateMatrixWorld(); const h = Math.tan(c.fov * Math.PI / 360), W = c.aspect > 1 ? size : size * c.aspect * 1.2, w = Math.round(W), ht = Math.round(W / c.aspect), old = r.getRenderTarget(); uni.cw.value.copy(c.matrixWorld); uni.fv.value.set(h * c.aspect, h); uni.lift.value = lift; sky.position.copy(c.position);
        [back, front].forEach((m, i) => { m.visible = !i || lift > 3 || uni.dust.value < 90; if (!m.visible) return; if (rt[i].width !== w || rt[i].height !== ht) rt[i].setSize(w, ht); m.material.uniforms.px.value.set(1 / w, 1 / ht); uni.near.value = i ? .5 : lift > 3 ? subject : desert ? .5 : 1; uni.far.value = i ? subject : 950; r.setRenderTarget(rt[i]); r.render(own, cam); }); r.setRenderTarget(old);
      },
      set size(v) { size = v; }, set dust(z) { uni.dust.value = z; }, dispose() { rt.forEach(t => t.dispose()); quad.dispose(); sky.geometry.dispose(); for (const m of [march, back, front, sky]) m.material.dispose(); }
    };
  }
  return { make, warm };
})();
