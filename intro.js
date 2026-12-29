// The opening flight: a Chinook carries the mech through the clouds while the radio talks.
// Everything here lives in its own small scene; game.js runs the clock and takes over for the drop.
const Intro = (() => {
  const T = THREE, R = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => k * k * (3 - 2 * k);
  // Who says what, and when, in seconds. The voices are one track (sfx/comms.mp3) recorded to these times.
  // Seconds that Command's museum line adds. Everything in the snow story after that line moves by this much.
  const X = 1.1;
  const LINES = [
    [1.8, 8.5, 'Front line', 'Command, this is the front line! They\u2019re coming in waves! We\u2019re outnumbered ten to one, and we cannot hold!'],
    [9, 13, 'Command', 'Hold your ground, Captain. We\u2019re sending in the last resort.'],
    [13.4, 18.3, 'Front line', 'The last resort? You mean that old mech? That thing belongs in a museum!'],
    [18.5, 24.4, 'Command', 'Well, it was in a museum, but then our mechanic got hold of it\u2026'],
    [24.4, 30 + X, 'Command', 'And he may be a genius\u2026 but completely out of his mind.'],
    [30.2 + X, 37.2 + X, 'Mechanic', 'Outdated, they said! Ha! I gave her rockets, a laser, and a shield that probably won\u2019t explode!'],
    [37.7 + X, 41.3 + X, 'Heavy Lift One', 'Command, this is Heavy Lift One. Drop zone in sight.'],
    [41.3 + X, 45 + X, 'Heavy Lift One', 'Releasing in three\u2026 two\u2026 one.'],
    [45.25 + X, 48.1 + X, 'Mechanic', 'And do try to bring her back in one piece!']
  ];
  const TOP = 13.6; // height of the Chinook above the mech's feet
  // Camera shots: start, end, from, to, look from, look to, field of view
  const SHOTS = [
    [0, 9, [-42, 4, 58], [-23, 5, 34], [0, 9.5, 4], [0, 8.6, 0], 36],
    [9, 18.7, [35, 3, 17], [29, 12, -9], [0, 9, 1], [0, 8.6, 0], 40],
    [18.7, 30.1 + X, [-9, -4, 13], [-3.5, -1.5, 17], [0, 8.5, 0], [0, 7, 0], 52],
    [30.1 + X, 33.3 + X, [9, 7.5, 12], [5.5, 6.4, 11], [0, 5, 0], [0, 4.8, 0], 42],
    [33.3 + X, 34.1 + X, [6.2, 8.4, 6.6], [5.8, 8, 6], [2.3, 7, .6], [2.3, 7, .6], 34],
    [34.1 + X, 34.85 + X, [-4.6, 5.2, 11], [-4, 5, 10], [0, 4.6, 1.4], [0, 4.6, 1.4], 36],
    [34.85 + X, 37.6 + X, [-15, 9, 20], [-12, 8, 17], [0, 7, 0], [0, 6.6, 0], 42],
    [37.6 + X, 99, [13, 27, -40], [8, 21, -29], [0, 5, 12], [0, 2, 16], 46]
  ];
  // The desert's own story: the snow campaign is won, and a colonel out there isn't convinced
  const LINES2 = [
    [1.3, 8.4, 'Command', 'Desert command, this is headquarters. The winter line is broken. The old mech did it\u2026 somehow.'],
    [8.7, 12.6, 'Colonel', 'One lucky walk in the snow. This is the desert!'],
    [12.6, 17, 'Colonel', 'There are twice as many of them, and they\u2019ve built a mech of their own.'],
    [17.2, 21.6, 'Command', 'Which is why we\u2019re sending you ours, Colonel. It\u2019s already in the air.'],
    [21.8, 27.7, 'Colonel', 'That antique? The sand will chew it to pieces. I give it until lunch.'],
    [27.9, 32.5, 'Mechanic', 'Lunch?! I gave her a Tesla coil, Colonel! Real lightning!'],
    [32.5, 35, 'Mechanic', 'And it hardly ever hits the pilot!'],
    [35.2, 37.5, 'Colonel', 'Hardly\u2026 ever?'],
    [37.8, 42.5, 'Heavy Lift One', 'Heavy Lift One, entering the dust. Can\u2019t see a thing.'],
    [42.5, 46.4, 'Heavy Lift One', 'Releasing in three\u2026 two\u2026 one.']
  ];
  const SHOTS2 = [
    [0, 8.6, [30, 15, -54], [19, 11, -38], [0, 6, 16], [0, 7.5, 8], 42],
    [8.6, 17.1, [-44, -7, 34], [-32, -1, 14], [0, 2, -6], [0, 5, -4], 44],
    [17.1, 21.7, [-12, 16.5, 21], [-8.5, 15.6, 17.5], [0, 13.2, 3], [0, 13.6, 4], 38],
    [21.7, 27.8, [17, 2, -17], [10, 5, -15], [0, 7, 3], [0, 6.5, 5], 46],
    [27.8, 29.5, [8.5, 6.8, 12.5], [6, 6.2, 11], [0, 5.4, 0], [0, 5.2, 0], 42],
    [29.5, 32.6, [5.6, 10.6, 7], [4.2, 9.8, 5.8], [0, 7.5, -.4], [0, 7.6, -.4], 42],
    [32.6, 35.1, [-15, 9, 19], [-12.5, 8, 16.5], [0, 7.5, 0], [0, 7, 0], 42],
    [35.1, 99, [15, 18, -42], [7, 13, -27], [0, 9, 14], [0, 7, 12], 46]
  ];
  // Everything that differs between the two: cut to the battle, let go of the mech, the words, the shots, the sound files
  const STORY = { snow: { CUT: 41 + X, DROP: 44.7 + X, LINES, SHOTS, voice: 'comms', score: 'music_intro', veil: '#eef1f6' }, desert: { CUT: 43, DROP: 46, LINES: LINES2, SHOTS: SHOTS2, voice: 'comms_desert', score: 'music_intro_desert', veil: '#c98d52', last: [48.6, 'Colonel', '\u201cWell\u2026 it landed. Let\u2019s see if it lasts.\u201d'] } };
  let S = null, now = STORY.snow;

  // The Chinook and its slings, ready to hang in any scene. Forward is +z, the mech hangs from it with its feet at y = 0.
  const sand = { value: 0 }; let kit = null; // materials and textures, made once
  const HULL = `uniform float sand; varying vec3 vO, vM; float hs(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); } float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(hs(i), hs(i + vec2(1., 0.)), f.x), mix(hs(i + vec2(0., 1.)), hs(i + 1.), f.x), f.y); }
    float seam(float v, float w) { float d = abs(fract(v) - .5), e = fwidth(v); return (1. - smoothstep(w, w + e * 1.2, .5 - d)) * clamp(w * 3. / max(e, .0001), 0., 1.); }`;
  function makeKit() {
    // Skin with panel seams, rivets, streaked grime and exhaust soot, drawn from the hull's own coordinates
    const hull = new T.MeshPhongMaterial({ vertexColors: true, shininess: 22, specular: '#4a4a46' }); hull.onBeforeCompile = h => { h.uniforms.sand = sand;
      h.vertexShader = 'varying vec3 vO, vM;\n' + h.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position; vM = normal;'); h.fragmentShader = HULL + "\n" + h.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        // Olive drab becomes desert tan; everything else keeps its colour
        diffuseColor.rgb *= mix(vec3(1.), vec3(4.3, 2.45, 2.0), sand * step(diffuseColor.r, diffuseColor.g) * step(diffuseColor.b, diffuseColor.g * .85));
        { float side = smoothstep(.35, .75, abs(vM.x)), up = vO.y + vO.x * (1. - side); vec2 g = vec2(vO.z, mix(vO.x, vO.y, side)); float sz = seam(g.x / 1.16 + .27, .009), sy = seam(g.y / .86 + .13, .011) * step(.5, hs(vec2(floor(g.x / 1.16 + .77), floor(g.y / .86)))), fine = clamp(.03 / max(fwidth(g.x), .0001), 0., 1.);
          float rv = 0.; { vec2 c = vec2(abs(fract(g.x / 1.16 + .27 + .5) - .5) * 1.16, fract(g.y / .11) - .5); rv = smoothstep(.022, .012, length(vec2(c.x - .06, c.y * .11))) * fine; }
          float blot = vn(g * 1.3) * .6 + vn(g * 4.1) * .3 + vn(g * 13.) * .1, streak = vn(vec2(g.x * 9., vO.y * .7)) * side, panel = hs(vec2(floor(g.x / 1.16 + .77), floor(g.y / .86 + .63)));
          float soot = smoothstep(-5.6, -8.4, vO.z) * smoothstep(1., 2., vO.y) * smoothstep(5., 3., vO.y) * (.45 + vn(vec2(vO.z * .8, vO.y * 5.)) * .5), low = smoothstep(-.6, -1.9, vO.y);
          diffuseColor.rgb *= (.80 + blot * .3 + (panel - .5) * .09) * (1. - .16 * smoothstep(.55, .9, streak)) * (1. - .55 * soot) * (1. - low * (.12 + .2 * vn(g * 2.7)));
          diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .42, max(sz, sy) * .8); diffuseColor.rgb += rv * .035; }`); };
    // Canopy glass mirrors a painted sky
    const cv = document.createElement('canvas'); cv.width = 256; cv.height = 128; const x = cv.getContext('2d'), g = x.createLinearGradient(0, 0, 0, 128); [[0, '#33538f'], [.32, '#8f9fca'], [.47, '#ffd9b8'], [.52, '#e9c4b8'], [.62, '#7f84a8'], [1, '#2a3048']].forEach(([a, c]) => g.addColorStop(a, c)); x.fillStyle = g; x.fillRect(0, 0, 256, 128); x.fillStyle = 'rgba(255,240,228,.5)'; for (let i = 0; i < 26; i++) { x.beginPath(); x.ellipse(R(0, 256), R(52, 76), R(6, 20), R(2, 6), 0, 0, 7); x.fill(); }
    const env = new T.CanvasTexture(cv); env.mapping = T.EquirectangularReflectionMapping; env.colorSpace = T.SRGBColorSpace; const glass = new T.MeshPhongMaterial({ color: '#141d26', specular: '#ffffff', shininess: 190, envMap: env, reflectivity: .5, combine: T.MixOperation });
    // Stencilled lettering
    const word = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const k = c.getContext('2d'); k.textBaseline = 'middle'; f(k); k.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 260; i++) { k.fillStyle = `rgba(0,0,0,${R(.1, .5)})`; k.fillRect(R(0, w), R(0, h), R(1, 5), R(1, 4)); } const t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; return new T.MeshLambertMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }); };
    const name = word(1024, 128, k => { k.fillStyle = '#e8e6da'; k.font = '700 104px "Arial Narrow", Arial, sans-serif'; k.fillText('HEAVY LIFT 1', 10, 68); }), tail = word(256, 192, k => { k.fillStyle = '#e8e6da'; k.textAlign = 'center'; k.font = '700 120px "Arial Narrow", Arial, sans-serif'; k.fillText('HL', 128, 62); k.font = '700 54px "Arial Narrow", Arial, sans-serif'; k.fillText('07-113', 128, 150); }), warn = word(256, 64, k => { k.fillStyle = '#f0b428'; k.font = '700 44px "Arial Narrow", Arial, sans-serif'; k.fillText('RESCUE \u25BC', 8, 34); });
    // Rotor blur: a smear trailing off each blade
    const blur = d => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, vertexShader: 'varying vec2 q; void main() { q = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: `varying vec2 q; void main() { float r = length(q) / 9., a = atan(q.x, q.y) * ${d > 0 ? '-1.' : '1.'}; float u = mod(a, 2.0944); float s = exp(-u * 1.9) * .3 + .055; s *= smoothstep(.06, .2, r) * (1. - smoothstep(.97, 1., r)); vec3 c = mix(vec3(.10, .11, .14), vec3(.72, .5, .16), smoothstep(.945, .955, r) * .7); gl_FragColor = vec4(c, s); }` });
    const dc = document.createElement('canvas'); dc.width = dc.height = 64; { const k = dc.getContext('2d'), q = k.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(.18, 'rgba(255,255,255,.75)'); q.addColorStop(.4, 'rgba(255,255,255,.16)'); q.addColorStop(1, 'rgba(255,255,255,0)'); k.fillStyle = q; k.fillRect(0, 0, 64, 64); } const spot = new T.CanvasTexture(dc);
    return { hull, glass, name, tail, warn, blur: [blur(1), blur(-1)], disc: new T.CircleGeometry(9, 72).rotateX(-Math.PI / 2), spot };
  }
  function lifter(mat) {
    kit ||= makeKit(); const g = new T.Group(), C = Models.chinook, add = (to, geo, m, x = 0, y = 0, z = 0) => { const o = new T.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; to.add(o); return o; }, body = add(g, C.body, kit.hull, 0, TOP, 0); body.rotation.x = .05; add(body, C.glass, kit.glass);
    for (const s of [1, -1]) for (const [m, w, h, x, y, z] of [[kit.name, 4.4, .55, 1.745, -.1, .1], [kit.tail, 1.3, .95, 1.0, 2.62, -6.4], [kit.warn, .8, .2, 1.745, .05, -3.2]]) { const o = new T.Mesh(new T.PlaneGeometry(w, h), m); o.position.set(s * x, y, z); o.rotation.y = s * Math.PI / 2; if (m === kit.tail) { o.rotation.order = 'YXZ'; o.rotation.x = -.13; } body.add(o); }
    const rot = C.hubs.map((p, i) => { const m = add(body, C.rotor, mat, ...p); m.d = i ? -1 : 1; if (i) m.scale.x = 1; const b = new T.Mesh(kit.disc, kit.blur[i]); b.position.y = .12; b.renderOrder = 3; m.add(b); return m; });
    // Navigation lights and beacons
    const lamps = [[-1.78, .95, 5.7, '#ff3a2a', 1, 0], [1.78, .95, 5.7, '#38ff8a', 1, 0], [0, 1.2, -8.5, '#ffffff', 1.1, 0], [0, 4.75, -7.1, '#ff3a2a', 2.6, 1], [0, -1.95, .4, '#ff3a2a', 2.6, 1.5], [.95, -1.42, 6.9, '#fff0c8', 2.2, 0]].map(([x, y, z, c, s, b]) => { const m = new T.Sprite(new T.SpriteMaterial({ map: kit.spot, color: c, blending: T.AdditiveBlending, transparent: true, depthWrite: false })); m.position.set(x, y, z); m.scale.setScalar(s); m.b = b; m.s = s; body.add(m); return m; }); let now = 0;
    const rope = new T.MeshLambertMaterial({ vertexColors: true }), ropes = [[1.5, 1.2], [-1.5, 1.2], [1.5, -1.5], [-1.5, -1.5]].map(([x, z]) => { const m = new T.Mesh(C.sling, rope); m.castShadow = true; g.add(m); m.a = new T.Vector3(x, 6.15, z); m.b = new T.Vector3(x * .25, TOP - 2.05, z * 1.9); return m; }), up = new T.Vector3(0, 1, 0), v = new T.Vector3(), lo = new T.Vector3();
    // Once let go, the slings swing loose below the belly
    g.tick = (dt, load, free) => { now += dt; for (const m of lamps) if (m.b) m.scale.setScalar(m.s * Math.max(0.001, Math.max(0, Math.sin(now * 5.2 + m.b * 2)) ** 8)); rot.forEach(m => m.rotation.y += dt * 21 * m.d); ropes.forEach((m, i) => { lo.copy(m.a); if (load) lo.applyMatrix4(load); if (free) lo.set(m.b.x + Math.sin(free * 4 + i * 1.7) * 1.3 * Math.exp(-free * .4), m.b.y - 4.6, m.b.z - 1 - Math.cos(free * 3 + i) * .7); m.position.copy(lo); v.subVectors(m.b, lo); const l = v.length(); m.scale.y = l; m.quaternion.setFromUnitVectors(up, v.divideScalar(l)); }); };
    g.body = body; return g;
  }

  function build({ mat, mech, legs, bubble, desert, coil }) {
    const sc = new T.Scene(), cam = new T.PerspectiveCamera(40, 1, .5, 900); 
    sc.add(new T.HemisphereLight('#a9c0f5', '#c79a92', 2.1)); if (desert) sc.children[0].color.set('#a8c4e6'), sc.children[0].groundColor.set('#d08a4c'); const sun = new T.DirectionalLight(desert ? '#ffe0b0' : '#ffd0a0', desert ? 3.9 : 3.4); sun.position.set(-46, 34, 40); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 140 }); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.target.position.set(0, 8, 0); sc.add(sun, sun.target);
    const air = Clouds.make(sc, desert);
    // Thin scud close by, seen through
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const x = cv.getContext('2d'); for (let i = 0; i < 26; i++) { const a = R(0, 6.28), d = R(0, 30), r = R(16, 34), px = 64 + Math.cos(a) * d, py = 64 + Math.sin(a) * d * .7, k = x.createRadialGradient(px, py, 0, px, py, r); k.addColorStop(0, 'rgba(255,255,255,.2)'); k.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = k; x.fillRect(0, 0, 128, 128); }
    const tex = new T.CanvasTexture(cv), wi = new T.Group(), wisps = [...Array(46)].map(() => { const m = new T.Sprite(new T.SpriteMaterial({ map: tex, color: desert ? '#e6b987' : '#fff6f2', transparent: true, opacity: desert ? R(.05, .2) : R(.1, .34), depthWrite: false, fog: false, rotation: R(-.3, .3) })), s = R(9, 24); m.scale.set(s * 2.6, s * .8, 1); m.position.set(R(11, 52) * (Math.random() < .5 ? -1 : 1), R(-22, 26), R(-150, 150)); wi.add(m); return m; }); sc.add(wi);
    // The load: a copy of the mech in its hanging pose, on a pivot at the slings
    const rig = new T.Group(), hang = new T.Group(), body = mech.clone(), under = legs.clone(); hang.position.y = 6.2; body.position.y -= 6.2; under.position.y -= 6.2; hang.add(body, under); const L = lifter(mat); rig.add(L, hang); sc.add(rig);
    const orb = new T.Mesh(new T.IcosahedronGeometry(1, 1), new T.MeshBasicMaterial({ color: '#ff5a86', transparent: true, opacity: .8, depthWrite: false })); orb.position.set(0, 4 + .5 - 6.2, MechParts.laserTip + .15); hang.add(orb); const lamp = new T.PointLight('#ff3d6e', 0, 16, 1.6); lamp.position.copy(orb.position).add(new T.Vector3(0, .4, 1)); hang.add(lamp);
    const sh = bubble.clone(); sh.visible = false; sh.position.y = 3.6 - 6.2; hang.add(sh); const blue = new T.PointLight('#5cc4ff', 0, 30, 1.4); blue.position.set(3, 1, 5); hang.add(blue);
    // Lightning off the Tesla coil: jagged runs of thin glowing rods, redrawn many times a second
    const NB = 220, rods = desert && [[.016, '#e8f6ff', 1], [.06, '#2f9bff', .42]].map(([w, c, o]) => { const m = new T.InstancedMesh(new T.CylinderGeometry(w, w, 1, 5), new T.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: T.AdditiveBlending, depthWrite: false }), NB); m.frustumCulled = false; m.count = 0; hang.add(m); return m; }), arcs = new T.PointLight('#5ab4ff', 0, 40, 1.3); arcs.position.set(0, 2.6, 1); hang.add(arcs);
    const A = new T.Vector3(), B = new T.Vector3(), C = new T.Vector3(), O = new T.Object3D(), Y = new T.Vector3(0, 1, 0);
    // Runs from the coil to each of the given points, in the mech's own space
    const zap = list => { let n = 0; for (const [to, wild] of list) { A.set(R(-.6, .6), 7.7 - 6.2, -.6 + R(-.6, .6)); const s = A.clone(), e = new T.Vector3(...to), k = 13; for (let i = 1; i <= k && n < NB; i++) { B.lerpVectors(s, e, i / k); if (i < k) B.add(C.set(R(-1, 1), R(-1, 1), R(-1, 1)).multiplyScalar(wild)); O.position.addVectors(A, B).multiplyScalar(.5); C.subVectors(B, A); const l = C.length() || .01; O.scale.set(1, l, 1); O.quaternion.setFromUnitVectors(Y, C.divideScalar(l)); O.updateMatrix(); rods.forEach(m => m.setMatrixAt(n, O.matrix)); n++; A.copy(B); } } rods.forEach(m => { m.count = n; m.instanceMatrix.needsUpdate = true; }); arcs.intensity = n ? R(18, 62) : 0; };
    const put = (dt, raw) => { air.tick(dt, raw); for (const m of wisps) { m.position.z -= (desert ? 60 : 39) * dt; if (m.position.z < -150) m.position.z += 300; } };
    return { sc, air, desert, coil, zap, arcT: 0, cam, rig, hang, L, orb, lamp, sh, blue, put, wisps: wi, lift: 0 };
  }

  const dip = new T.Matrix4(), P = new T.Vector3(), Q = new T.Vector3();
  function tick(t, dt, W, H, calm, bubble, raw = dt) {
    const o = S; if (!o) return;
    // Heavy air: the helicopter bobs and the mech swings a beat behind it
    const b = Math.sin(t * 1.25) * .5 + Math.sin(t * 2.3) * .16, sink = o.desert ? 0 : ease(clamp((t - 38.1 - X) / 3, 0, 1)); o.rig.position.set(Math.sin(t * .5) * .8, b, 0); o.rig.rotation.set(sink * .1, 0, Math.sin(t * .8) * .025);
    o.hang.rotation.set(-.05 + Math.sin(t * 1.05 - .7) * .045, Math.sin(t * .42) * .05, Math.sin(t * .83 - .9) * .05); o.hang.updateMatrix(); dip.copy(o.hang.matrix).multiply(new T.Matrix4().makeTranslation(0, -6.2, 0)); o.L.tick(dt, dip, 0);
    o.put(dt, raw); o.lift = sink * 46; o.wisps.position.y = o.lift;
    if (o.desert) {
      o.air.dust = t < 33 ? 9999 : 430 - ease(clamp((t - 33) / 9.6, 0, 1)) * 540;
      // The coil wakes, crackles, then throws bolts about. The last one catches the cockpit.
      const on = clamp((t - 29.4) / 1.4, 0, 1) * (t < 35 ? 1 : 0); o.coil.emissiveIntensity = .35 + on * (1.6 + Math.sin(t * 60) * .5); o.arcT -= dt; if (o.arcT <= 0) { o.arcT = .045; const L = []; if (on > .15) { for (let i = 0; i < 3; i++) { const a = R(0, 6.28); L.push([[Math.cos(a) * 1.1, 1.05 + R(-.6, .5), -.6 + Math.sin(a) * 1.1], .22]); } if (t > 31.2) for (let i = 0; i < 4; i++) { const a = t < 32.6 ? R(1.9, 6) : R(0, 6.28), d = R(3, 8.5); L.push([[Math.cos(a) * d, R(-3, 5), Math.sin(a) * d], .5]); } if (t > 33.9 && t < 34.7) L.push([[R(-.4, .4), .1, 1.9], .5], [[R(-.4, .4), -.1, 1.9], .5]); } o.zap(L); }
    }
    // The mechanic shows off: laser, then the shield, which holds, stutters and pops
    const z = o.desert ? 0 : clamp((t - 33.95 - X) / .5, 0, 1) * clamp((35.8 + X - t) / .7, 0, 1); o.orb.visible = z > 0; o.orb.scale.setScalar(  .15 + z * .4 + Math.sin(t * 50) * .05); o.lamp.intensity = z * 34;
    const k = t - 34.95 - X, on = !o.desert && k > 0 && k < 2.35 && (k < 1.5 || Math.sin(k * 41) > -.1 - (2.35 - k)); o.sh.visible = on; if (on) { o.sh.scale.setScalar(6.6 * Math.min(1, .25 + k * 4)); const u = bubble.material.uniforms; u.a.value = k < 1.5 ? 1 : .7; u.t.value = t; for (const h of u.hits.value) h.w += dt; } o.blue.intensity = on ? 120 : 0;
    const s = now.SHOTS.find(s => t < s[1]), q = ease(clamp((t - s[0]) / (Math.min(s[1], now.CUT + .5) - s[0]), 0, 1)), at = (a, b, v) => v.set(mix(a[0], b[0], q), mix(a[1], b[1], q), mix(a[2], b[2], q)); at(s[2], s[3], P); at(s[4], s[5], Q);
    if (!calm) { P.x += Math.sin(t * 7.1) * .035; P.y += Math.sin(t * 9.3) * .045; } const tall = W < H; if (tall) P.sub(Q).multiplyScalar(1.45).add(Q);
    o.cam.position.copy(P); o.cam.lookAt(Q); o.cam.fov = s[6]; o.cam.aspect = W / H; o.cam.updateProjectionMatrix();
  }
  return { get now() { return now; }, TOP, X, lifter, tick, open(parts) { now = STORY[parts.desert ? 'desert' : 'snow']; sand.value = parts.desert ? 1 : 0; S = build(parts); return S; }, close() { if (S) { S.sc.traverse(o => { if (o.isDirectionalLight) o.shadow.dispose(); }); S.air.dispose(); S = null; } }, get scene() { return S; }, draw(r) { const o = S; o.air.draw(r, o.cam, o.lift, o.cam.position.distanceTo(o.rig.position) - 4); r.render(o.sc, o.cam); } };
})();
