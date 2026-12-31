'use strict';
/* Quattroventi - audio interamente sintetizzato (WebAudio), musica originale generata dal sequencer */
Q.Audio = (() => {
  let ac = null, master, musG, fxG, noise = null, eng = null, timer = 0;
  let volM = .6, volF = .8, wanted = null, cur = null, engOn = false, lastFrame = 0;
  const last = {};
  const A = {};
  /* nessuna chiamata pubblica deve mai lanciare eccezioni */
  const safe = f => (...a) => { try { return f(...a); } catch (e) { return undefined; } };
  const num = (v, d) => (typeof v === 'number' && isFinite(v)) ? v : d;
  const c01 = v => Q.clamp(num(v, 0), 0, 1);
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------- grafo di base ---------- */
  const create = () => {
    if (ac) return true;
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return false;
    ac = new C({ latencyHint: 'interactive' });
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 18; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .18;
    master = ac.createGain(); master.gain.value = .85;
    musG = ac.createGain(); musG.gain.value = volM * .55;
    fxG = ac.createGain(); fxG.gain.value = volF;
    musG.connect(master); fxG.connect(master); master.connect(comp); comp.connect(ac.destination);
    /* due secondi di rumore bianco condivisi da tutto */
    noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noise.getChannelData(0), r = Q.rng(7341);
    for (let i = 0; i < d.length; i++) d[i] = r() * 2 - 1;
    return true;
  };

  /* ---------- mattoni ---------- */
  /* nota con inviluppo; o: {type,f,f2,t,a,d,v,out} */
  const tone = o => {
    const t = o.t, s = ac.createOscillator(), g = ac.createGain(), a = o.a || .004, end = t + a + o.d;
    s.type = o.type || 'sine';
    s.frequency.setValueAtTime(Math.max(20, o.f), t);
    if (o.f2) s.frequency.exponentialRampToValueAtTime(Math.max(20, o.f2), end);
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, end);
    s.connect(g); g.connect(o.out || fxG);
    s.onended = () => g.disconnect();
    s.start(t); s.stop(end + .03);
  };
  /* rumore filtrato; o: {ft,f,f2,q,t,a,d,v,out} */
  const hiss = o => {
    const t = o.t, s = ac.createBufferSource(), b = ac.createBiquadFilter(), g = ac.createGain(), a = o.a || .003, end = t + a + o.d;
    s.buffer = noise; s.loop = true;
    b.type = o.ft || 'bandpass'; b.Q.value = o.q || 1;
    b.frequency.setValueAtTime(o.f, t);
    if (o.f2) b.frequency.exponentialRampToValueAtTime(o.f2, end);
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(o.v, t + a);
    g.gain.exponentialRampToValueAtTime(.0001, end);
    s.connect(b); b.connect(g); g.connect(o.out || fxG);
    s.onended = () => g.disconnect();
    s.start(t, Math.random() * 1.5); s.stop(end + .03);
  };
  const run = (t, v, type, step, d, notes) => notes.forEach((m, i) => tone({ type, f: hz(m), t: t + i * step, d, v }));

  /* ---------- effetti ---------- */
  const FX = {
    click: (t, v) => tone({ type: 'triangle', f: 620, f2: 880, t, d: .05, v: .25 * v }),
    back: (t, v) => tone({ type: 'triangle', f: 640, f2: 380, t, d: .08, v: .25 * v }),
    buy: (t, v) => { run(t, .2 * v, 'triangle', .07, .22, [69, 76, 81, 88]); hiss({ ft: 'highpass', f: 6000, t: t + .2, d: .2, v: .1 * v }); },
    count: (t, v) => { tone({ type: 'square', f: 392, t, d: .16, v: .14 * v }); tone({ f: 196, t, d: .2, v: .25 * v }); },
    go: (t, v) => { for (const m of [67, 74, 79]) tone({ type: 'square', f: hz(m), t, d: .55, v: .09 * v }); hiss({ f: 900, f2: 5000, q: .8, t, d: .5, v: .2 * v }); },
    pickup: (t, v) => run(t, .2 * v, 'sine', .05, .16, [76, 81, 85, 88]),
    gust: (t, v) => { hiss({ f: 350, f2: 3200, q: 1.2, t, a: .08, d: .55, v: .6 * v }); tone({ f: 130, f2: 60, t, d: .35, v: .35 * v }); },
    whirl: (t, v) => { for (let i = 0; i < 4; i++) hiss({ f: 500 + i * 260, f2: 900 + i * 260, q: 5, t: t + i * .09, a: .03, d: .13, v: .4 * v }); tone({ type: 'triangle', f: 240, f2: 520, t, d: .45, v: .14 * v }); },
    shield: (t, v) => { tone({ f: 330, f2: 660, t, a: .05, d: .6, v: .2 * v }); tone({ f: 495, f2: 990, t: t + .06, a: .05, d: .6, v: .13 * v }); },
    tail: (t, v) => { hiss({ f: 600, f2: 6500, q: .7, t, a: .15, d: .8, v: .45 * v }); run(t, .13 * v, 'triangle', .06, .3, [62, 69, 74, 81]); },
    calm: (t, v) => { tone({ f: 523, f2: 196, t, a: .03, d: .9, v: .2 * v }); hiss({ ft: 'lowpass', f: 2400, f2: 160, t, d: .8, v: .3 * v }); },
    hit: (t, v) => { hiss({ f: 1400, f2: 300, q: .7, t, d: .2, v: .6 * v }); tone({ type: 'triangle', f: 190, f2: 55, t, d: .22, v: .5 * v }); },
    wall: (t, v) => { hiss({ ft: 'lowpass', f: 1100, f2: 220, t, d: .16, v: .6 * v }); tone({ f: 110, f2: 45, t, d: .16, v: .45 * v }); },
    splash: (t, v) => { hiss({ f: 2200, f2: 500, q: .5, t, a: .02, d: .7, v: .7 * v }); tone({ type: 'sine', f: 150, f2: 50, t, d: .3, v: .4 * v }); },
    spin: (t, v) => { tone({ type: 'sawtooth', f: 720, f2: 210, t, d: .5, v: .1 * v }); hiss({ f: 1900, f2: 1100, q: 4, t, a: .03, d: .6, v: .35 * v }); },
    boost: (t, v) => { hiss({ f: 300, f2: 2600, q: .8, t, a: .03, d: .7, v: .5 * v }); tone({ type: 'sawtooth', f: 90, f2: 260, t, a: .03, d: .5, v: .16 * v }); },
    lap: (t, v) => run(t, .2 * v, 'triangle', .09, .25, [74, 81, 78, 86]),
    finish: (t, v) => { run(t, .2 * v, 'triangle', .11, .4, [62, 66, 69, 74, 73, 78]); for (const m of [50, 57, 66, 74]) tone({ type: 'square', f: hz(m), t: t + .68, a: .02, d: 1.1, v: .06 * v }); },
    fail: (t, v) => run(t, .18 * v, 'triangle', .17, .35, [65, 63, 60, 56])
  };

  /* ---------- motore, gomme, fruscio dell'aria ---------- */
  const buildEngine = () => {
    const loop = (type, f, q) => {
      const b = ac.createBiquadFilter(), g = ac.createGain();
      b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0;
      src.connect(b); b.connect(g); g.connect(fxG);
      return { b, g };
    };
    const src = ac.createBufferSource(); src.buffer = noise; src.loop = true;
    const o1 = ac.createOscillator(), o2 = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o1.type = 'sawtooth'; o2.type = 'square'; o1.frequency.value = 60; o2.frequency.value = 30; o2.detune.value = 9;
    lp.type = 'lowpass'; lp.frequency.value = 400; lp.Q.value = 2; g.gain.value = 0;
    o1.connect(lp); o2.connect(lp); lp.connect(g); g.connect(fxG);
    eng = { o1, o2, lp, g, src, skid: loop('bandpass', 1500, 5), air: loop('bandpass', 420, .8), gear: 0 };
    o1.start(); o2.start(); src.start();
  };
  const killEngine = () => {
    if (!eng) return;
    const e = eng, t = ac.currentTime; eng = null;
    for (const g of [e.g, e.skid.g, e.air.g]) { g.gain.cancelScheduledValues(t); g.gain.setTargetAtTime(0, t, .05); }
    for (const s of [e.o1, e.o2, e.src]) s.stop(t + .35);
    e.src.onended = () => { for (const n of [e.g, e.skid.g, e.air.g]) n.disconnect(); };
  };
  const GEARS = [0, .17, .35, .55, .77, 1.6];

  /* ---------- composizioni originali ----------
     gradi della scala (0 = tonica, 7 = ottava); lead: [sedicesimo, grado, durata] su due battute;
     bass: grado relativo all'accordo per sedicesimo (null = pausa); drums: stringhe da 16 passi */
  const _ = null;
  const SONGS = {
    /* porto all'alba: lento, dorico, dondolante */
    menu: {
      bpm: 88, root: 50, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 3, 6, 4, 0, 5, 3, 6], swing: .12,
      bass: [0, _, _, _, _, _, 4, _, _, _, 0, _, _, _, 2, _], arp: [0, _, 2, _, 4, _, 7, _, 4, _, 2, _, 9, _, 4, _],
      lead: [[[0, 9, 6], [6, 8, 2], [8, 6, 8], [20, 7, 3], [24, 4, 8]], [[2, 4, 4], [6, 6, 4], [12, 8, 6], [18, 11, 6], [26, 9, 6]]],
      kick: 'x.........x.....', snare: '........o.......', hat: '..o...o...o...o.', leadT: 'triangle', arpT: 'sine', cut: 1700, v: { bass: .3, arp: .1, lead: .13, pad: .05 }
    },
    /* mare aperto: misolidio luminoso, saltellante */
    maestrale: {
      bpm: 126, root: 55, scale: [0, 2, 4, 5, 7, 9, 10], chords: [0, 6, 3, 0, 4, 3, 6, 6], swing: 0,
      bass: [0, _, 0, _, _, 7, _, 4, 0, _, _, 4, _, 7, 4, _], arp: [4, _, 7, 9, _, 7, _, 4, 11, _, 9, _, 7, _, 4, 2],
      lead: [[[0, 7, 3], [3, 9, 3], [6, 11, 4], [12, 8, 2], [14, 9, 6], [22, 6, 2], [24, 4, 6]], [[0, 11, 2], [4, 10, 2], [8, 8, 5], [16, 5, 3], [19, 8, 3], [22, 7, 8]]],
      kick: 'x...x...x...x.x.', snare: '....o.......o...', hat: '..o.o.o...o.o.oo', leadT: 'square', arpT: 'triangle', cut: 2800, v: { bass: .3, arp: .1, lead: .07, pad: .035 }
    },
    /* saline: frigio di dominante, accenti 3+3+2 */
    scirocco: {
      bpm: 108, root: 52, scale: [0, 1, 4, 5, 7, 8, 10], chords: [0, 0, 1, 0, 3, 1, 6, 0], swing: .06,
      bass: [0, _, _, 0, _, _, 4, _, 0, _, _, 7, _, _, 4, 2], arp: [_, _, 4, _, _, 7, _, 8, _, _, 7, _, _, 4, _, 5],
      lead: [[[0, 4, 5], [6, 5, 1], [7, 4, 1], [8, 2, 6], [19, 1, 2], [22, 2, 2], [24, 0, 7]], [[3, 7, 3], [6, 8, 2], [8, 9, 6], [16, 8, 2], [18, 7, 2], [21, 5, 2], [24, 4, 8]]],
      kick: 'x..x..x.x.....x.', snare: '......o.....o..o', hat: 'o.oo.oo.o.oo.oo.', leadT: 'sawtooth', arpT: 'triangle', cut: 2000, v: { bass: .32, arp: .11, lead: .075, pad: .04 }
    },
    /* gasdotto: eolio veloce, arpeggi metallici */
    tramontana: {
      bpm: 140, root: 47, scale: [0, 2, 3, 5, 7, 8, 10], chords: [0, 5, 3, 6, 0, 2, 5, 4], swing: 0,
      bass: [0, _, 0, 0, _, 0, 0, _, 0, _, 0, 0, _, 0, 4, _], arp: [14, 11, 9, 11, 7, 11, 9, 4, 14, 11, 9, 11, 16, 11, 9, 7],
      lead: [[[0, 11, 12], [14, 9, 2], [16, 10, 8], [26, 7, 6]], [[0, 7, 4], [4, 9, 4], [8, 13, 10], [20, 11, 4], [24, 8, 8]]],
      kick: 'x.....x.x.......', snare: '....o.......o...', hat: 'o.o.o.o.o.o.o.o.', leadT: 'triangle', arpT: 'sine', cut: 3400, v: { bass: .26, arp: .075, lead: .13, pad: .04 }
    },
    /* cava: dorico pesante, incudini e controtempi */
    libeccio: {
      bpm: 116, root: 45, scale: [0, 2, 3, 5, 7, 9, 10], chords: [0, 0, 3, 3, 0, 6, 1, 4], swing: .16,
      bass: [0, _, _, 7, _, 0, _, _, 0, _, 6, _, 4, _, 2, _], arp: [_, _, 7, _, _, _, 9, _, _, _, 7, _, _, 6, _, _],
      lead: [[[0, 7, 2], [3, 7, 1], [6, 9, 3], [10, 6, 4], [16, 4, 2], [19, 6, 2], [22, 7, 7]], [[2, 11, 3], [6, 10, 2], [8, 9, 3], [14, 7, 2], [16, 8, 6], [24, 5, 6]]],
      kick: 'x......x..x.....', snare: '....o.......o...', hat: 'o..oo..oo..oo.oo', anvil: '..........x....x', leadT: 'square', arpT: 'triangle', cut: 2300, v: { bass: .34, arp: .11, lead: .07, pad: .04 }
    }
  };
  const deg = (s, d) => { const n = s.scale.length, o = Math.floor(d / n); return s.root + s.scale[d - o * n] + 12 * o; };

  /* un sedicesimo di musica al tempo t */
  const step = (c, i, t) => {
    const s = c.s, st = i % 16, bar = Math.floor(i / 16), ch = s.chords[bar % s.chords.length], six = 15 / s.bpm, V = s.v, out = c.lp;
    const sec = Math.floor(bar / 8) % 4; /* forma: 0 base, 1 tema A, 2 respiro, 3 temi A e B alternati */
    if (s.swing && (st & 1)) t += six * s.swing;
    if (st === 0) for (const k of [0, 2, 4]) tone({ type: 'sawtooth', f: hz(deg(s, ch + k)), t, a: six * 3, d: six * 12, v: V.pad, out });
    const b = s.bass[st];
    if (b !== null && !(sec === 2 && st > 8)) tone({ type: 'triangle', f: hz(deg(s, ch + b) - 12), t, d: six * 1.9, v: V.bass, out });
    const a = s.arp[st];
    if (a !== null) tone({ type: s.arpT, f: hz(deg(s, ch + a)), t, d: six * 1.6, v: V.arp * (sec === 2 ? 1.25 : 1), out });
    if (sec === 1 || sec === 3) {
      const ph = s.lead[sec === 3 ? (bar >> 1) & 1 : 0], pos = i % 32;
      for (const n of ph) if (n[0] === pos) tone({ type: s.leadT, f: hz(deg(s, n[1]) + 12), t, a: .015, d: six * n[2], v: V.lead, out });
    }
    if (sec !== 2 || bar % 8 > 5) {
      if (s.kick[st] === 'x') tone({ f: 135, f2: 42, t, d: .16, v: .5, out: c.bus });
      if (s.snare[st] === 'o') hiss({ f: 1900, f2: 1200, q: .7, t, d: .13, v: .26, out: c.bus });
    }
    if (s.hat[st] === 'o') hiss({ ft: 'highpass', f: 7500, t, d: .035, v: .08, out: c.bus });
    if (s.anvil && s.anvil[st] === 'x' && sec !== 2) tone({ type: 'square', f: 1870, f2: 1840, t, d: .12, v: .022, out: c.bus });
  };
  const tick = safe(() => {
    if (!cur || ac.state !== 'running') return;
    const six = 15 / cur.s.bpm, now = ac.currentTime;
    if (cur.next < now) { const k = Math.ceil((now + .03 - cur.next) / six); cur.i += k; cur.next += k * six; } /* recupero dopo una pausa */
    while (cur.next < now + .28) { step(cur, cur.i++, cur.next); cur.next += six; }
  });
  const stopSong = () => {
    if (!cur) return;
    const c = cur, t = ac.currentTime; cur = null;
    c.bus.gain.cancelScheduledValues(t); c.bus.gain.setTargetAtTime(0, t, .15);
    setTimeout(() => { try { c.lp.disconnect(); c.bus.disconnect(); } catch (e) { /* gia' scollegato */ } }, 1500);
  };
  const startSong = name => {
    if (cur && cur.name === name) return;
    stopSong();
    const s = SONGS[name];
    if (!s) return;
    const bus = ac.createGain(), lp = ac.createBiquadFilter(), t = ac.currentTime;
    lp.type = 'lowpass'; lp.frequency.value = s.cut; lp.Q.value = .6;
    bus.gain.setValueAtTime(0, t); bus.gain.linearRampToValueAtTime(1, t + .8);
    lp.connect(bus); bus.connect(musG);
    cur = { name, s, bus, lp, i: 0, next: t + .08 };
    if (!timer) timer = setInterval(tick, 90);
  };

  /* ---------- interfaccia pubblica ---------- */
  A.unlock = safe(() => {
    if (!create()) return;
    if (ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); }
    if (wanted) startSong(wanted);
    if (engOn && !eng) buildEngine();
  });
  A.setVol = safe((m, f) => {
    volM = c01(num(m, volM)); volF = c01(num(f, volF));
    if (!ac) return;
    musG.gain.setTargetAtTime(volM * .55, ac.currentTime, .05);
    fxG.gain.setTargetAtTime(volF, ac.currentTime, .05);
  });
  A.music = safe(name => {
    wanted = SONGS[name] ? name : null;
    if (!ac) return;
    if (wanted) startSong(wanted); else stopSong();
  });
  A.engine = safe(on => {
    engOn = !!on;
    if (!ac) return;
    if (engOn && !eng) buildEngine(); else if (!engOn) killEngine();
  });
  A.frame = safe(o => {
    if (!eng || !o) return;
    const t = ac.currentTime;
    if (t - lastFrame < .03 && t >= lastFrame) return; /* circa 30 aggiornamenti al secondo bastano */
    lastFrame = t;
    const sp = Q.clamp(num(o.speed01, 0), 0, 1.5), th = c01(num(o.throttle, 1)), dr = c01(o.drift01), wi = c01(o.air01), bo = o.boost ? 1 : 0;
    while (eng.gear < 4 && sp > GEARS[eng.gear + 1]) eng.gear++;
    while (eng.gear > 0 && sp < GEARS[eng.gear] - .04) eng.gear--; /* isteresi: evita cambi a raffica */
    const lo = GEARS[eng.gear], rev = Q.clamp((sp - lo) / ((eng.gear === 4 ? 1.05 : GEARS[eng.gear + 1]) - lo), 0, 1.2);
    const f = 52 + eng.gear * 9 + rev * (62 + eng.gear * 6) + bo * 16 + dr * 8;
    eng.o1.frequency.setTargetAtTime(f, t, .045); eng.o2.frequency.setTargetAtTime(f / 2, t, .045);
    eng.lp.frequency.setTargetAtTime(260 + rev * 620 + th * 260 + bo * 700, t, .06);
    eng.g.gain.setTargetAtTime(.07 + th * .05 + bo * .03, t, .06);
    eng.skid.g.gain.setTargetAtTime(dr * .24, t, .05);
    eng.skid.b.frequency.setTargetAtTime(1150 + sp * 520 + dr * 200, t, .08);
    eng.air.g.gain.setTargetAtTime(Math.min(1, sp) * Math.min(1, sp) * .07 + wi * .05 + bo * .06, t, .12);
    eng.air.b.frequency.setTargetAtTime(280 + sp * 520 + wi * 260, t, .15);
  });
  A.play = safe((name, vol = 1) => {
    if (!ac || ac.state !== 'running' || !FX[name]) return;
    const t = ac.currentTime;
    if (last[name] !== undefined && t - last[name] < .05) return;
    last[name] = t;
    const v = c01(num(vol, 1));
    if (v > .01) FX[name](t + .002, v);
  });
  A.suspend = safe(() => { if (ac && ac.state === 'running') { const p = ac.suspend(); if (p && p.catch) p.catch(() => {}); } });
  A.resume = safe(() => { if (ac && ac.state !== 'running') { const p = ac.resume(); if (p && p.catch) p.catch(() => {}); } });
  return A;
})();
