// Sound effects generated with ElevenLabs, in sfx/. Files with a number are variations of one sound.
const Sound = (() => {
  const FILES = ['step1', 'step2', 'step3', 'servo', 'gunend', 'gunloop', 'repair', 'ping1', 'ping2', 'launch1', 'launch2', 'boom1', 'boom2', 'big1', 'big2', 'charge', 'beam', 'cannon', 'rifle', 'clang', 'boost', 'wind', 'spin', 'tank1', 'tank2', 'slam1', 'slam2', 'jets', 'overheat', 'die1', 'die2', 'die3', 'die4', 'die5', 'die6', 'die7', 'scream1', 'scream2', 'tesla', 'zap', 'roar', 'dying', 'overload', 'meltdown', 'shieldup', 'shieldhit', 'shielddown', 'chinook', 'release'];
  const GUNLOOP = 1.159297, guns = {}; // seconds of steady fire in gunloop.mp3, after .1 s of lead-in
  const raw = {}, buf = {}, last = {}, turnOf = {}; let ac, out, muted = false, charge = null, beam = null, wind = null, motor = null, jet = null, coil = null, voices = 0;
  // Fetch while the title is up; decode once the first click allows audio.
  for (const n of FILES) raw[n] = fetch(`sfx/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null);
  const start = () => {
    if (ac) { ac.resume(); return; }
    try {
      ac = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ac.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 6; comp.attack.value = .004; comp.release.value = .16;
      out = ac.createGain(); out.gain.value = muted ? 0 : .8; out.connect(comp); comp.connect(ac.destination);
      for (const n of FILES) raw[n].then(a => a && ac.decodeAudioData(a)).then(b => { if (!b) return; buf[n] = b; if (n === 'wind') wind = play('wind', { vol: .16, loop: true }); }).catch(() => {});
    } catch { ac = null; }
  };
  const play = (name, { vol = 1, rate = 1, vary = .06, loop = false, bass = 0, at = 0, to = 0 } = {}) => {
    const b = buf[name]; if (!ac || !b) return null;
    const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = loop; s.playbackRate.value = rate * (1 + (loop ? 0 : (Math.random() * 2 - 1) * vary)); g.gain.value = vol; s.connect(g);
    if (bass) { const f = ac.createBiquadFilter(); f.type = 'lowshelf'; f.frequency.value = 140; f.gain.value = bass; g.connect(f); f.connect(out); } else g.connect(out);
    if (to) { s.loopStart = at; s.loopEnd = to; }
    s.start(0, at); return { s, g, stop(t = .15) { g.gain.setTargetAtTime(0, ac.currentTime, t / 3); s.stop(ac.currentTime + t * 2); } };
  };
  const pick = (name, n, o) => play(name + ((turnOf[name] = ((turnOf[name] || 0) + 1) % n) + 1), o);
  const gate = (k, ms) => { const t = performance.now(); if (!ac || t - (last[k] || 0) < ms) return false; last[k] = t; return true; };
  const tone = (vol, len, f0, f1) => { const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g); g.connect(out); o.start(t); o.stop(t + len); };
  const far = d => Math.max(.18, 1 - d / 60);
  // Music: three loops that crossfade as the fight starts and dies down
  const TUNES = { calm: .5, battle: .42, night: .42, desert: .42 }, tunes = {}; let band = null, tune = '', quiet = false, low = true;
  const level = () => { if (band) band.gain.setTargetAtTime(muted || quiet ? 0 : low ? .5 : 1, ac.currentTime, .4); };
  function music(name) {
    if (!ac) return; if (!band) { band = ac.createGain(); band.gain.value = 0; band.connect(ac.destination); level(); }
    if (!tunes[name]) { tunes[name] = { g: null }; fetch(`sfx/music_${name}.mp3`).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(a => ac.decodeAudioData(a)).then(b => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopStart = .05; s.loopEnd = b.duration - .05; g.gain.value = 0; s.connect(g); g.connect(band); s.start(0, .05); tunes[name].g = g; tune = ''; }).catch(() => {}); }
    if (tune === name || !tunes[name].g) return; tune = name; for (const k in tunes) tunes[k].g?.gain.setTargetAtTime(k === name ? TUNES[k] : 0, ac.currentTime, k === name ? .7 : 1.1);
  }
  // The opening: voices and score start together, once both are ready. The score follows the music switch.
  let cue = null; const pre = {}; const fetchCue = (...list) => { for (const n of list) pre[n] ||= fetch(`sfx/${n}.mp3`).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null); };
  function intro(voice, score) {
    endIntro(0); const c = cue = { t0: null, ready: false, src: [] }; if (!ac) { c.ready = true; return c; } if (!band) { band = ac.createGain(); band.gain.value = 0; band.connect(ac.destination); level(); } for (const k in tunes) tunes[k].g?.gain.setTargetAtTime(0, ac.currentTime, .5); tune = '';
    fetchCue(voice, score); Promise.all([voice, score].map(async n => { const a = await pre[n]; return a && (buf[n] ||= await ac.decodeAudioData(a.slice(0))); })).catch(() => []).then(bs => { c.ready = true; if (cue !== c) return; c.t0 = ac.currentTime + .05; bs.forEach((b, i) => { if (!b) return; const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = i ? .62 : 1.25; s.connect(g); g.connect(i ? band : out); s.start(c.t0); c.src.push([s, g]); }); c.rotor = play('chinook', { vol: .34, loop: true }); if (c.rotor) { c.rotor.s.loopStart = .5; c.rotor.s.loopEnd = 7.4; } });
    return c;
  }
  function endIntro(fade = 1, talk) { if (!cue || !ac) { cue = null; return; } const t = ac.currentTime; cue.src.forEach(([s, g], i) => { if (talk && !i) return; // the last line of the radio plays on
       g.gain.setTargetAtTime(0, t, .05 + fade * .5); s.stop(t + .3 + fade * 3); }); cue.rotor?.stop(.3 + fade * 5); cue = null; }
  return {
    intro, endIntro, fetchCue, introTime: () => cue?.t0 != null && ac?.state === 'running' ? ac.currentTime - cue.t0 : null, hold(on) { if (ac && cue) on ? ac.suspend() : ac.resume(); }, release() { play('release', { vol: 1, bass: 5 }); },
    music, duck(on) { low = on; level(); }, toggleMusic() { quiet = !quiet; level(); return !quiet; }, playing: () => tune,
    start, loaded: () => Object.keys(buf).length, total: FILES.length,
    // Chaingun: called once a round. Slow rounds are single cuts from the loop; at speed the loop itself runs until the rounds stop.
    gun(rate = 15, who = 'me', vol = 1) {
      if (!ac || !buf.gunloop) return; const u = guns[who] ||= { n: 0 }, t = ac.currentTime; u.n++; clearTimeout(u.end);
      if (rate < 9) { const c = play('gunloop', { vol: 0, rate: .8, bass: 5, at: .1 + Math.random() * .9 }); c.g.gain.setValueAtTime(.8 * vol, t); c.g.gain.setTargetAtTime(0, t + .055, .022); c.s.stop(t + .22); }
      else { u.loop ||= play('gunloop', { vol: 0, rate: .8, loop: true, bass: 5, at: .1, to: .1 + GUNLOOP }); u.loop.g.gain.setTargetAtTime(.75 * vol, t, .03); u.loop.s.playbackRate.setTargetAtTime(.7 + .3 * Math.min(1, rate / 17), t, .06); }
      u.end = setTimeout(() => { u.loop?.stop(.07); u.loop = null; if (u.n > 5) play('gunend', { vol: .4 * vol }); u.n = 0; }, 90 + 900 / rate);
    },
    repair() { if (gate('repair', 200)) play('repair', { vol: .8, vary: 0 }); },
    // Barrel motor: pitch and volume follow the spin, 0..1
    motor(spin, on) {
      if (spin > .02 && !motor) motor = play('spin', { vol: 0, loop: true });
      if (!motor) return; if (spin <= .02) { motor.stop(.1); motor = null; return; }
      const t = ac.currentTime; motor.s.playbackRate.setTargetAtTime(.45 + spin * .85, t, .05); motor.g.gain.setTargetAtTime((on ? .34 : .22) * Math.min(1, .3 + spin), t, .05);
    },
    heliRocket(d) { if (gate('heli', 90)) pick('launch', 2, { vol: .85 * far(d), rate: .8, bass: 7 }); },
    launcher(d) { if (gate('rpg', 90)) pick('launch', 2, { vol: .32 * far(d), rate: 1.2 }); },
    ping() { if (gate('ping', 80)) pick('ping', 2, { vol: .3, vary: .22 }); },
    thunk() { if (gate('thunk', 90)) play('clang', { vol: .22, rate: 1.5, vary: .15 }); },
    foe() { if (gate('foe', 95)) play('rifle', { vol: .16, vary: .15 }); },
    cannon(d = 20) { if (gate('can', 90)) play('cannon', { vol: .55 * far(d) }); },
    tank(d = 20) { if (gate('tank', 90)) pick('tank', 2, { vol: .95 * far(d), bass: 6 }); },
    slam() { if (gate('slam', 90)) pick('slam', 2, { vol: 1, bass: 7 }); },
    boom(s, d = 0) { if (!gate(s >= 2.4 ? 'big' : 'boom', 70)) return; if (s >= 2.4) pick('big', 2, { vol: far(d), rate: s > 5 ? .75 : 1, bass: 6 }); else pick('boom', 2, { vol: Math.min(.8, .28 + s * .25) * far(d), rate: s < 1 ? 1.25 : 1, vary: .12, bass: 5 }); },
    rocket() { if (gate('rkt', 70)) pick('launch', 2, { vol: .5, vary: .1 }); },
    step(p = 1) { if (gate('step', 90)) pick('step', 3, { vol: .85 * p, rate: .88, vary: .05, bass: 8 }); },
    servo() { if (gate('servo', 200)) play('servo', { vol: .2, rate: .85 }); },
    hit() { if (gate('hit', 90)) play('clang', { vol: .6, rate: .9 }); },
    jets(on) { if (jet) { jet.stop(.4); jet = null; } if (on) { jet = play('jets', { vol: .95, vary: .03, bass: 6 }); play('boost', { vol: .5, rate: .7 }); } },
    land() { pick('slam', 2, { vol: 1, rate: .72, bass: 9 }); pick('step', 3, { vol: 1, rate: .7, bass: 9 }); },
    blast() { beam = play('beam', { vol: 1, vary: 0, bass: 6 }); },
    good() { if (gate('good', 200)) { tone(.16, .15, 440, 660); setTimeout(() => ac && tone(.16, .25, 660, 880), 110); } },
    overheat() { if (gate('heat', 400)) { play('clang', { vol: .8, rate: .6, bass: 6 }); play('overheat', { vol: .7, vary: .03 }); tone(.12, .22, 320, 200); } },
    // Voices are spaced out and never repeat back to back, so a whole squad going down doesn't turn into one wall of noise
    die(d, how, force) {
      if (!gate('die', 130) || voices > 4) return; const loud = (how === 'burn' || force > 12) && Math.random() < .4, o = { vol: (loud ? .5 : .6) * far(d), vary: .13 }, v = loud ? pick('scream', 2, o) : pick('die', 7, o);
      if (v) { voices++; v.s.onended = () => voices--; }
    },
    crumble(st, d) { if (gate('crumble', 120)) { pick('boom', 2, { vol: (.3 + st * .12) * far(d), rate: .7, vary: .1, bass: 6 }); play('clang', { vol: .25 * far(d), rate: .5 }); } },
    warn() { if (gate('warn', 250)) tone(.14, .2, 300, 210); },
    // level 0..1 while charging, 2 while the beam is firing. The end of the charge sound loops while it is held.
    laser(level) {
      const charging = level > 0 && level <= 1;
      if (charging && !charge) { charge = play('charge', { vol: .7, vary: 0, loop: true }); if (charge) { charge.s.loopStart = 2.05; charge.s.loopEnd = 2.5; } }
      if (!charging && charge) { charge.stop(.12); charge = null; }
      if (level < 2 && beam) { beam.stop(.8); beam = null; }
    },
    // Tesla coil: a crack as it strikes, then a crackling loop while it is held
    tesla(on) { if (on && !coil) { play('zap', { vol: .8, bass: 4 }); coil = play('tesla', { vol: .6, loop: true }); if (coil) { coil.s.loopStart = .3; coil.s.loopEnd = 2.6; } } if (!on && coil) { coil.stop(.18); coil = null; } },
    zap(d) { if (gate('zap', 140)) play('zap', { vol: .45 * far(d), rate: 1.25, vary: .15 }); },
    wind(k) { if (wind && ac) { const t = ac.currentTime; wind.g.gain.setTargetAtTime(.13 + k * .3, t, .4); wind.s.playbackRate.setTargetAtTime(.9 + k * .35, t, .5); } },
    shield(on) { play(on ? 'shieldup' : 'shielddown', { vol: on ? .85 : .6, vary: 0, bass: on ? 4 : 0 }); }, shieldHit(d) { if (gate('shit', 80)) play('shieldhit', { vol: d > 2 ? .75 : .3, rate: d > 2 ? .85 : 1.2, vary: .12 }); },
    dying() { play('dying', { vol: 1, bass: 4 }); }, overload() { play('overload', { vol: .7, vary: 0 }); }, meltdown() { play('meltdown', { vol: 1.2, vary: 0, bass: 6 }); },
    roar() { play('roar', { vol: 1, bass: 5 }); },
    toggle() { muted = !muted; if (ac) out.gain.value = muted ? 0 : .8; level(); return muted; }
  };
})();
