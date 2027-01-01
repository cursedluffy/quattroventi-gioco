'use strict';
/* Quattroventi - gara: fisica, avversari, camera, particelle.
   I valori di guida stanno in Q.Tune e vengono letti a ogni passo. */
Q.Race = (() => {
  const STEP = 1 / 60, TAU = Math.PI * 2, PMAX = 860, NET = 4; /* NET = posti online */
  const RIVALS = ['Nerio', 'Brina', 'Olmo', 'Zefira', 'Tito', 'Ondina', 'Elmo'];
  const { clamp, lerp, damp, smooth, wrap } = Q;
  const HOLD_S = .6, HOLD_V = 12;           /* derapata automatica: soglia di sterzo e velocita' minima */
  const REF_V = 38;                         /* velocita' di riferimento per la carica */
  const AUTO = 1.22;                        /* ingrandimento delle auto in gara, in proporzione alla strada */
  const r2 = v => Math.round(v * 100) / 100;
  const W1 = [1, 1, 1], LEAF = [[.55, .72, .2], [.95, .68, .18], [.86, .42, .14], [.72, .78, .28]];
  /* fiamma: giallo appena esce, poi arancio, poi rosso (u = eta' da 0 a 1) */
  const fire = (u, o) => { const a = Math.min(1, u * 2.2), b = clamp(u * 2 - .8, 0, 1); o[0] = lerp(1.5, 1.05, b); o[1] = lerp(lerp(1.15, .5, a), .13, b); o[2] = lerp(lerp(.35, .08, a), .05, b); return o; }, FC = [0, 0, 0];

  /* rivali a facile, normale, difficile: velocita' di base, quanto rallentano se il giocatore e' dietro, quanto accelerano se e' davanti,
     velocita' in curva (tagliano meglio del giocatore, quindi e' li' che vanno frenati) */
  const LIV = { base: [.88, .91, 1], giu: [-.09, -.08, -.045], su: [.03, .04, .08], curva: [.85, .86, 1] };

  class Race {
    constructor(o) {
      this.o = o; this.T = this.track = o.track;
      this.mode = o.mode || 'gara';
      this.diff = clamp(o.diff == null ? 1 : o.diff | 0, 0, 2);
      this.skill = o.skill || 1;
      this.seed = (o.seed == null ? Date.now() : o.seed) | 0;
      this.laps = this.T.def.laps || 3;
      this.autopilot = false; this.silent = !!o.silent;
      this.input = { steer: 0, turbo: false };
      this.tp = this.mode === 'online' ? Q.Tune.D : Q.Tune.P; /* online: sempre i valori predefiniti */
      const T = this.T;
      this.jumps = T.jumps || [];
      this.nCars = this.mode === 'online' ? NET : this.mode === 'tempo' ? 1 : clamp(o.cars || T.def.cars || 4, 2, 8);
      this.lim = T.LIM || T.W + 18;           /* oltre questa distanza dal centro si torna in pista */

      /* particelle: campi paralleli in un unico anello */
      const F = () => new Float32Array(PMAX);
      this.P = { i: 0, x: F(), y: F(), z: F(), vx: F(), vy: F(), vz: F(), l: F(), m: F(), s: F(), g: F(), w: F(), r: F(), gr: F(), b: F(), k: F() };
      this.amb = Float32Array.from({ length: 640 }, () => Math.random()); /* polvere, sabbia, foglie e gabbiani: solo scena, non toccano la guida */
      this.skBuf = new Float32Array(24);
      this.smoke = Q.mix(T.env.fog, [.74, .76, .8], .75);
      this.dust = Q.mix(T.env.fog, [.72, .62, .46], .65);

      /* visuale isometrica (predefinita): angolo fisso, teleobiettivo lontano; la nebbia arretra con la camera */
      this.iso = o.iso !== undefined ? !!o.iso : !(Q.Save && Q.Save.data && Q.Save.data.set.iso === false);
      const env = this.iso ? Object.assign({}, T.env, { fogR: [T.env.fogR[0] + 60, T.env.fogR[1] + 78] }) : T.env;
      this.dyn = []; this.scene = { env, statics: T.statics, dyn: this.dyn };
      this.setGhosts(o.ghosts || (o.ghost ? [{ name: 'Fantasma', data: o.ghost }] : []));
      this.reset(o.countdown || 3.6);
    }

    setGhosts(list) {
      this.ghosts = (list || []).filter(g => g && g.data && g.data.length > 5).slice(0, 4).map(g => ({ name: g.name, data: g.data, livery: g.livery, hint: undefined, pose: null }));
    }

    /* stessa pista, stessi avversari: nulla da ricostruire */
    restart(o) {
      if (o && o.ghosts) this.setGhosts(o.ghosts);
      this.reset(.9); /* dal tocco al via meno di un secondo */
    }

    reset(countdown) {
      const o = this.o, T = this.T;
      this.rand = Q.rng(this.seed);
      this.state = 'count'; this.countdown = countdown; this.time = 0; this.clock = 0; this.acc = 0;
      this.input.steer = 0; this.shake = 0;
      if (this.events) this.events.length = 0; else this.events = [];
      this.grid(o, T);
      this.order = this.cars.slice();
      this.ghostOut = null; this.rec = []; this.recT = 0;
      for (const g of this.ghosts) { g.hint = undefined; g.pose = null; }
      this.P.l.fill(0); this.P.i = 0;
      this.props = (T.props || []).map(p => ({ p, t: 0, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, a: 0, b: 0, w: 0, s: 1, m: Q.M.trs(p.x, p.y, p.z, p.yaw, 0, 0, p.k || 1) })); /* cartelli e oggettini sul ciglio */
      this.skN = 0; this.skI = 0;
      if (Q.R.gl && !this.silent) Q.R.skidClear();
      this.cam = { h: this.player.h, eye: [0, 0, 0], tgt: [0, 0, 0], foc: [0, 0, 0], fov: .95, orb: 0, end: 0, lx: 0, lz: 0, mx: 0, mz: 0, zoom: 0, mzoom: 0 };
      this.pose(1); this.camera(0);
    }

    grid(o, T) {
      const P = o.player || {}, me = { me: true, name: P.name || 'Tu', car: P.car, livery: P.livery | 0, parts: P.parts || {}, id: o.id };
      const line = [];
      if (this.mode === 'online') {
        /* gli altri occupano le piazzole libere in ordine di id: uguale su tutti i telefoni */
        const oth = [].concat((o.bots || []).map(b => Object.assign({ bot: true }, b)), (o.remotes || []).map(b => Object.assign({}, b, { remote: true })));
        oth.sort((a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
        line[clamp(o.slot | 0, 0, NET - 1)] = me;
        for (const e of oth) { let k = e.slot != null && !line[e.slot] ? e.slot : 0; while (line[k]) k++; if (k < NET) line[k] = e; }
      } else {
        const n = this.nCars, slot = clamp(o.slot == null ? n - 1 : o.slot | 0, 0, n - 1), base = this.rand() * Q.CARS.length | 0;
        for (let i = 0, a = 0; i < n; i++) {
          if (i === slot) { line[i] = me; continue; }
          let liv = (i * 2 + 1) % Q.LIVERIES.length;
          if (liv === me.livery % Q.LIVERIES.length) liv = (liv + 1) % Q.LIVERIES.length;
          line[i] = { name: RIVALS[a++], car: Q.CARS[(i + base) % Q.CARS.length].id, livery: liv, id: 'r' + i };
        }
      }
      this.cars = [];
      line.forEach((e, i) => {
        const c = this.makeCar(Q.CARS.find(k => k.id === e.car) || Q.CARS[0], e.livery | 0, e.parts || {}, T.start(i));
        c.isPlayer = !!e.me; c.remote = !!e.remote; c.bot = !!e.bot; c.name = e.name || 'Ospite'; c.nid = e.id; c.id = i; c.pos = i + 1;
        this.cars.push(c); if (e.me) this.player = c;
      });
    }

    makeCar(def, livery, parts, st) {
      const L = this.T.L, s = st.s > L / 2 ? st.s - L : st.s, l = this.T.locate(st.x, st.z), y = this.ground(st.x, st.z, l), n = k => clamp(parts[k] | 0, 0, 5);
      return {
        def, car: def.id, livery, model: Q.Models.car(def.id), S: def.stats,
        pt: { motore: n('motore'), turbo: n('turbo'), trasmissione: n('trasmissione'), nitro: n('nitro'), offroad: n('offroad') },
        x: st.x, y, z: st.z, h: st.h, vx: 0, vz: 0, yr: 0, wp: 0, st: 0, slip: 0, sv: 0, usc: 9, wa: 0, om: 12, dm: 0, ox: 0, oz: 0, pox: 0, poz: 0, speed: 0,
        i: l.i, s: l.s, off: l.off, th: l.th, prog: s, done: 0, lap: 1, lapT: 0,
        in: { steer: 0, drift: false }, lift: false,
        vela: 0, boost: 0, nos: false, nosT: 0, nosOff: false, block: 0, drift: false, driftT: 0, turnS: 0, turnT: 0, hold: false, riS: 0, riT: 0,
        air: 0, pair: 0, ra: 0, vy: 0, fly: false, flyT: 0, slope: 0, tilt: 0,
        spin: 0, spinT: 1, spinD: 1, spinA: 0, inv: 0,
        gp: 0, gb: 0, wallT: 0, urto: 0, colpo: 0, stuck: 0, wrong: 0, roll: 0, wheelA: 0,
        finished: false, time: 0, best: 0, bias: this.rand() * TAU, skill: (this.rand() - .5) * .03, turboT: 2 + this.rand() * 4, aiDrift: false,
        px: st.x, py: y, pz: st.z, ph: st.h, rx: st.x, ry: y, rz: st.z, rh: st.h, pitch: 0, bank: 0,
        sk: [0, 0, 0, 0], skOn: false, net: null
      };
    }

    /* ---- utilita' ---- */
    ground(x, z, l) { const T = this.T; return T.surf ? T.surf(x, z, l) : l.y; }
    ds(a, b) { const L = this.T.L; let d = (a - b) % L; if (d > L / 2) d -= L; if (d < -L / 2) d += L; return d; }
    sound(n, c, v = 1) {
      if (this.silent || !Q.Audio) return;
      const p = this.player, d = c && c !== p ? Math.hypot(c.x - p.x, c.z - p.z) : 0;
      if (d < 70) Q.Audio.play(n, v * (1 - d / 75));
    }
    near(c, r) { const p = this.player; return Math.abs(c.x - p.x) < r && Math.abs(c.z - p.z) < r; }
    emit(x, y, z, vx, vy, vz, life, size, col, grow = 0, grav = 0, fire = 0) {
      const p = this.P, i = p.i; p.i = (i + 1) % PMAX;
      p.x[i] = x; p.y[i] = y; p.z[i] = z; p.vx[i] = vx; p.vy[i] = vy; p.vz[i] = vz;
      p.l[i] = p.m[i] = life; p.s[i] = size; p.g[i] = grow; p.w[i] = grav;
      p.r[i] = col[0]; p.gr[i] = col[1]; p.b[i] = col[2]; p.k[i] = fire;
    }
    burst(x, y, z, n, col, v = 7, size = .22) {
      if (this.silent) return;
      for (let i = 0; i < n; i++) {
        const a = Math.random() * TAU, k = v * (.4 + Math.random() * .6);
        this.emit(x, y + .6, z, Math.sin(a) * k, 2 + Math.random() * v * .7, Math.cos(a) * k, .5 + Math.random() * .4, size, col, 0, 14);
      }
    }

    /* ---- comandi ---- */
    /* accende il nitro: serve almeno una tacca piena. sec = quanto resta acceso anche senza tenere premuto (rivali, tocco rapido) */
    useTurbo(c = this.player, sec = this.tp.nitroT) {
      if (this.state === 'count' || c.nos || c.vela < .333 || c.finished || c.spin > 0) return false;
      c.nos = true; c.nosT = sec; this.sound('boost', c);
      if (c.isPlayer) { this.shake = Math.max(this.shake, .15); this.events.push({ t: 'nitro' }); }
      return true;
    }
    /* finche' si tiene premuto il nitro spinge e si consuma a ritmo costante (nitroT secondi per tacca); si spegne al rilascio o quando e' vuoto */
    burn(c, dt) {
      const tieni = c.isPlayer && !this.autopilot && !!this.input.turbo;
      if (!tieni) c.nosOff = false; else if (!c.nos && !c.nosOff) this.useTurbo(c, 0);
      if (!c.nos) return;
      if (c.vela <= 0 || c.finished || c.spin > 0 || !tieni && c.nosT <= 0) { c.nos = false; c.nosOff = tieni; return; } /* vuoto: per riaccenderlo si preme di nuovo */
      c.nosT -= dt; c.vela = Math.max(0, c.vela - dt / (3 * this.tp.nitroT)); c.boost = .15;
    }
    /* ---- pilota automatico / avversari ---- */
    ai(c, dt) {
      const T = this.T, L = T.L, W = T.W, v = c.speed, la = 8 + v * .4, last = c.lap >= this.laps && this.laps > 1;
      const a = T.at((c.s + la + L) % L), ax = a.x, az = a.z, atx = a.tx, atz = a.tz;
      let off = a.line * .85 + Math.sin(this.clock * .3 + c.bias) * 1.3, kmax = 0;
      for (let d = 4; d < la + 10; d += 5) { const k = Math.abs(T.at((c.s + d + L) % L).k); if (k > kmax) kmax = k; }
      for (const o of this.cars) if (o !== c) {
        const d = this.ds(o.s, c.s), lat = o.off - c.off;
        if (d > 0 && d < 12 && o.speed < v + 1 && Math.abs(lat) < 3.1) off += (lat <= 0 ? 1 : -1) * (last ? 2.8 : 3.5);
        /* ultimo giro: chi e' affiancato stringe */
        if (last && Math.abs(d) < 4.2 && Math.abs(lat) > 1.9 && Math.abs(lat) < 5) off += Math.sign(lat) * (.5 + .4 * this.diff);
      }
      off = clamp(off, 1.9 - W, W - 1.9);
      const err = wrap(Math.atan2(ax - atz * off - c.x, az + atx * off - c.z) - (c.h - c.slip)), I = c.in, kd = T.at((c.s + v * .22) % L).k;
      I.steer = clamp(-err * 2.8, -1, 1);
      /* derapa in ogni curva vera, come il giocatore: e' l'unico modo di caricare il nitro */
      c.aiDrift = v > 12 && Math.abs(kd) > (c.aiDrift && kd * c.turnS < 0 ? .007 : .0105);
      I.drift = c.aiDrift; c.hold = false; c.turnT = 0; c.turnS = c.aiDrift ? -Math.sign(kd) : 0;
      c.lift = v > 12 && kmax > .001 && v > 2.3 / kmax; /* non c'e' freno: smette solo di spingere */
      if (this.state === 'count') return;
      c.turboT -= dt;
      if (c.vela > .34 && kmax < (last ? .029 : .02) && c.turboT < 0) { this.useTurbo(c); c.turboT = (last ? .5 : 1.4) + this.rand() * (last ? 1 : 3.5 - this.diff); }
    }

    /* comandi del giocatore: un tocco breve corregge in aderenza, tenendo premuto si derapa */
    drive(c, dt) {
      const I = c.in, s = clamp(+this.input.steer || 0, -1, 1), g = Math.abs(s) > HOLD_S ? Math.sign(s) : 0;
      I.steer = s; c.lift = false;
      if (!g || g !== c.turnS || this.state === 'count' || c.spin > 0) {
        if (c.hold) { c.riS = c.turnS; c.riT = .3; } /* chi stacca un attimo e riprende dallo stesso lato resta in derapata */
        c.turnT = !g ? 0 : g === c.riS && c.riT > 0 ? this.tp.hold : this.tp.hold * smooth(.12, .35, Math.abs(c.slip)); c.turnS = g; c.hold = false; /* gia' di traverso: si passa all'altro lato in un gesto solo, senza attesa */
      }
      else { c.turnT += dt; if (c.turnT >= this.tp.hold - 1e-6 && c.speed > HOLD_V) c.hold = true; }
      if (c.riT > 0) c.riT -= dt;
      I.drift = c.hold;
    }

    /* cartelli e oggettini: chi li tocca li fa volare e perde pochissimo */
    knock(c) {
      for (const q of this.props) if (!q.t) {
        const dx = q.p.x - c.x, dz = q.p.z - c.z; if (dx * dx + dz * dz > 6.5) continue;
        q.t = 1e-3; q.vx = c.vx * .75 + dx * 2; q.vz = c.vz * .75 + dz * 2; q.vy = 4 + Math.min(5, c.speed * .12); q.w = (Math.random() - .5) * 9; q.s = Math.random() < .5 ? -1 : 1;
        c.vx *= .985; c.vz *= .985; this.sound('hit', c, .3); if (c.isPlayer) this.shake = Math.max(this.shake, .14);
        if (this.near(c, 70)) this.burst(q.p.x, q.p.y, q.p.z, 4, this.dust, 4, .16);
      }
    }
    moveProps(dt) {
      for (const q of this.props) if (q.t) {
        q.t += dt;
        if (q.t > 12 && !this.near({ x: q.p.x, z: q.p.z }, 110)) { q.t = q.x = q.y = q.z = q.a = q.b = 0; q.m = Q.M.trs(q.p.x, q.p.y, q.p.z, q.p.yaw, 0, 0, q.p.k || 1); continue; } /* tornano al loro posto lontano dagli occhi */
        if (q.t > 3) continue;
        const k = Math.exp(-1.5 * dt); q.vx *= k; q.vz *= k; q.vy -= 20 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt;
        if (q.y < .2) { q.y = .2; if (q.vy < -2) q.vy *= -.35; else { q.vy = 0; q.vx *= .9; q.vz *= .9; } q.w *= .9; q.a = damp(q.a, q.s * 1.5, 9, dt); } else q.a += q.s * 7 * dt * (Math.abs(q.a) < 5 ? 1 : 0);
        q.b += q.w * dt; q.m = Q.M.trs(q.p.x + q.x, q.p.y + q.y, q.p.z + q.z, q.p.yaw + q.b, q.a, 0, q.p.k || 1);
      }
    }

    /* ---- fisica di un'auto ---- */
    step(c, dt) {
      const T = this.T, P = this.tp, S = c.S, pt = c.pt;
      c.px = c.x; c.py = c.y; c.pz = c.z; c.ph = c.h; c.pair = c.air; c.pox = c.ox; c.poz = c.oz;
      if (c.remote) return this.stepRemote(c, dt);
      if (!c.isPlayer || this.autopilot || c.finished) this.ai(c, dt); else this.drive(c, dt);
      const I = c.in;
      c.st = damp(c.st, I.steer * (c.spin > 0 ? .25 : 1), I.steer ? 18 : 13, dt);
      if (this.state === 'count') return;

      for (const k of ['boost', 'wallT', 'block', 'inv', 'urto', 'colpo']) if (c[k] > 0) c[k] = Math.max(0, c[k] - dt);
      this.burn(c, dt);
      if (c.spin > 0) {
        c.spin = Math.max(0, c.spin - dt);
        c.spinA = c.spin > 0 ? c.spinD * TAU * smooth(0, 1, 1 - c.spin / c.spinT) : 0;
        if (c.spin <= 0) c.inv = 2;
      }

      const W = T.W, fly = c.fly, out = fly || T.rampetta && T.rampetta(c.x, c.z) ? 0 : Math.abs(c.off) - W, rough = out > .3, spun = c.spin > 0; /* in aria: niente aderenza, niente carica */
      const h0 = c.h, v0 = Math.hypot(c.vx, c.vz), dr = I.drift && v0 > 8 && !spun && !fly && Math.abs(c.slip) < 1.1;

      /* velocita' massima del momento */
      let vm = P.vmax + 6 * S.vel + .68 * pt.motore;
      if (rough) vm *= lerp(1, Math.min(.97, P.rough + .05 * pt.offroad), smooth(-1.5, 5, out)); /* piu' si esce, piu' si rallenta */
      if (out > 1.5 && c.boost <= 0 && T.molle && T.molle(c.x, c.z)) { vm *= .5; if (!this.silent && v0 > 8 && this.near(c, 75)) this.emit(c.x + (Math.random() - .5) * 2, c.y + .3, c.z + (Math.random() - .5) * 2, c.vx * .3, 2 + Math.random() * 3, c.vz * .3, .7, .4, this.dust, 1.2, 0); }
      if (!fly && !spun) vm *= 1 - P.lose * Math.min(1, Math.abs(c.slip) / P.slipMax); /* segue l'angolo, quindi cala e torna gradualmente */
      if (c.boost > 0) vm *= 1 + P.nitroV + .018 * pt.turbo;
      if (!c.isPlayer) {
        const last = c.lap >= this.laps && this.laps > 1;
        const lead = this.mode === 'online' ? 0 : (this.player.prog - c.prog) / 1330; /* elastico leggero: tiene unito il gruppo */
        vm *= P.ai * (LIV.base[this.diff] + c.skill + (last ? .012 + .008 * this.diff : 0) + clamp(lead, LIV.giu[this.diff], LIV.su[this.diff])) * (c.aiDrift ? LIV.curva[this.diff] : 1);
      } else if (this.autopilot) vm *= this.skill;
      if (c.finished) vm *= .7;
      const acc = P.acc + 4.7 * S.acc + 1.17 * pt.trasmissione + (c.boost > 0 ? P.nitroA : 0);
      const push = v => v < vm ? (c.lift ? v : v + acc * (spun ? .15 : fly ? .3 : 1) * Math.min(1, (vm - v) / 8 + .12) * dt) : v - Math.min((v - vm) * 1.6 + 1, 22) * dt;

      let sh, ch, vf, vr;
      if (spun || v0 < 3 || Math.abs(c.slip) > 1.1) {
        /* di traverso dopo un urto, o quasi fermi: forze sui due assi dell'auto */
        c.wp = damp(c.wp, -c.st * P.yawG * clamp(v0 / 9, 0, 1), 10, dt); c.h = wrap(c.h + c.wp * dt);
        sh = Math.sin(c.h); ch = Math.cos(c.h);
        vf = c.vx * sh + c.vz * ch; vr = (-c.vx * ch + c.vz * sh) * Math.exp(-(spun ? 1.6 : 5) * dt);
        vf = push(vf); if (spun) vf -= vf * .7 * dt;
      } else {
        /* guida normale: la traiettoria (d) gira con lo sterzo, il muso (h) la precede di un angolo che si regola da solo */
        const man = .94 + .14 * S.man, slip0 = c.slip; let d = c.h - c.slip, slip = c.slip, w = 0;
        const sl = smooth(14, 32, v0), mine = c.isPlayer && !this.autopilot && !c.finished; /* sl: da 0 (piano, l'auto tiene) a 1 (forte, l'auto scivola) */
        if (fly) {                                               /* in volo la rotta resta quella dello stacco: nessuno la corregge verso la strada */
          c.wp = damp(c.wp, 0, 6, dt); d += c.wp * dt; slip = damp(clamp(slip - c.st * P.yawG * .4 * dt, -.9, .9), 0, 1, dt);
          c.wa = 0; c.dm = slip; c.sv = clamp((slip - slip0) / dt, -3, 3);
        } else {
          /* tenuta e derapata sono un movimento solo: cambiano gli obiettivi (w = rotazione della rotta, z = angolo del muso), mai i valori.
             La rotta passa per una molla smorzata; l'angolo per un filtro e una molla: parte da fermo, accelera e si posa senza scatti,
             in entrata, in uscita e passando da un lato all'altro */
          const t = -c.turnS; let z = 0, m = P.align, om;         /* t: +1 = curva a sinistra */
          if (dr) {
            w = mine ? t * this.driftRate(c, d, v0, t) * man : -c.st * 2.6; om = P.grip; m = P.coda; c.usc = 0;
            z = t * P.slipMax * (mine ? lerp(.62, 1, sl) : .82) * (.86 + .14 * Math.min(1, Math.abs(c.wp) / 1.2));
          } else {
            c.usc += dt; w = -(mine ? I.steer : c.st) * (mine ? lerp(P.yawG, P.yawV, sl) : c.isPlayer ? P.yawG : 2.4) * man * clamp(v0 / 9, 0, 1);
            /* senza sterzo l'auto tira dritto: la strada non la raddrizza piu' */
            om = c.turnS ? lerp(24, 10, smooth(.05, .3, Math.abs(slip))) : lerp(P.grip, 12, smooth(.1, .8, c.usc)); if (mine) z = c.wp * .075 * sl; /* pronta quando si preme, morbida dopo la derapata */
          }
          if (mine) {
            c.om = c.turnS && !dr ? om : damp(c.om, om, 8, dt);
            const e = c.wp - w, j = (c.wa + c.om * e) * dt, q = Math.exp(-c.om * dt); c.wp = w + (e + j) * q; c.wa = (c.wa - c.om * j) * q;
          } else { c.wp = damp(c.wp, w, dr ? lerp(9, 6.5, sl) : c.turnS ? 18 : 11, dt); c.wa = 0; c.om = 12; }
          c.dm = damp(c.dm, z, m, dt);
          const e = slip - c.dm, j = (c.sv + m * e) * dt, q = Math.exp(-m * dt), s1 = c.dm + (e + j) * q; c.sv = (c.sv - m * j) * q;
          d += c.wp * dt + (slip - s1) * .1; slip = s1;
        }
        const v = push(v0); c.h = wrap(d + slip); sh = Math.sin(c.h); ch = Math.cos(c.h); vf = v * Math.cos(slip); vr = v * Math.sin(slip);
      }
      if (spun || v0 < 3) { c.wa = c.sv = 0; c.dm = clamp(c.slip, -.9, .9); }
      c.yr = damp(c.yr, wrap(c.h - h0) / dt, 8, dt);

      c.vx = vf * sh - vr * ch; c.vz = vf * ch + vr * sh;
      c.slip = Math.atan2(vr, Math.abs(vf) < 3 ? Math.max(vf, 3) : vf); c.speed = vf > 0 ? Math.hypot(vf, vr) : 0;
      c.wheelA = (c.wheelA + vf * dt / .4) % TAU;
      c.roll = lerp(c.roll, clamp(c.yr * c.speed * .0024, -.18, .18), .15);

      /* carica: solo in derapata, cresce con angolo e velocita'; un urto la sospende */
      const as = Math.abs(c.slip), sliding = dr && c.speed > 10 && as > .2;
      if (sliding) {
        c.driftT += dt;
        if (c.block <= 0) c.vela += P.charge * (.85 + .3 * S.vela + .05 * pt.nitro) * clamp((as - .15) / .6, 0, 1.2) * clamp(c.speed / REF_V, .3, 1.3) * dt;
      } else if (c.driftT > 0) { if (c.isPlayer && c.driftT > .6) this.events.push({ t: 'drift', time: c.driftT }); c.driftT = 0; }
      c.vela = clamp(c.vela, 0, 1); c.drift = sliding;

      c.x += c.vx * dt; c.z += c.vz * dt;
      /* in derapata l'auto ruota attorno all'avantreno: la punta resta sulla traiettoria e il retro si allarga */
      if (spun || v0 < 3) { const k = Math.exp(-6 * dt); c.ox *= k; c.oz *= k; }
      else {
        const d = c.h - c.slip, dx = P.perno * (Math.sin(d) - Math.sin(c.h)) - c.ox, dz = P.perno * (Math.cos(d) - Math.cos(c.h)) - c.oz, k = Math.min(1, .15 / (Math.hypot(dx, dz) || 1));
        c.ox += dx * k; c.oz += dz * k; c.x += dx * k; c.z += dz * k;
      }
      let l = T.locate(c.x, c.z, c.i);
      const q = T.hit ? T.hit(c.x, c.z, 1.45) : null;
      if (q) { this.obstacle(c, q, dt); l = T.locate(c.x, c.z, l.i); }
      c.i = l.i; c.off = l.off; c.th = l.th; this.height(c, l, dt);
      c.prog += this.ds(l.s, c.s); c.s = l.s; if (!c.fly && Math.abs(l.off) < T.W) { c.sStr = l.s; c.offStr = l.off; }
      if (c.wet) this.splash(c);
      if (Math.abs(c.off) > T.W - 1.4 && c.air < 1) this.knock(c);

      /* troppo lontani, bloccati o contromano: si riparte dalla pista */
      c.stuck = Math.hypot(c.vx, c.vz) < 5.2 && !c.finished && c.spin <= 0 ? c.stuck + dt : 0; /* anche chi striscia piano contro un ostacolo */
      c.wrong = Math.cos(c.h - c.th) < -.3 ? c.wrong + dt : 0;
      if (c.stuck > .8 || c.wrong > 2 || Math.abs(c.off) > this.lim && !(T.libera && T.libera(c.x, c.z))) this.respawn(c); /* attorno alla scorciatoia si va dove si vuole */

      if (!c.finished) this.laps_(c, dt);
      this.effects(c, rough, sh, ch, vf);
    }

    /* velocita' di rotazione della traiettoria mentre il giocatore derapa verso t. In una curva dallo stesso lato segue il raggio
       della strada e ti riporta verso l'interno; altrove gira a velocita' costante, quindi all'uscita si rilascia. */
    driftRate(c, d, v, t) {
      const T = this.T, P = this.tp, L = T.L, a = T.at((c.s + v * .16) % L), k = t * a.k, u = smooth(.0023, .01, k) * P.aiuto * (1 - smooth(T.W - .5, T.W + 1.5, -t * c.off)) * (T.imbocco && T.imbocco(c.x, c.z) ? 0 : 1); /* chi taglia all'interno, o punta la scorciatoia, gira da solo */
      if (u <= 0) return P.yawD;
      const o = t * c.off, R = v * k / Math.max(.45, 1 + k * o);      /* o > 0 = verso l'esterno della curva */
      const ang = t * wrap(a.th - d), fix = clamp((o - T.W * P.largo) * .045 + ang * 2.2, -1.1, .9); /* punta verso l'esterno: in derapata si perde strada */
      /* si va larghi ma mai quasi dritti (dal centro in fuori almeno meta' della curva); verso il bordo l'auto viene richiamata poco a poco */
      const bordo = Math.max(0, o - Math.sin(ang) * v * .35 - T.W * .72) * .11;
      return clamp(lerp(P.yawD, Math.max(R * .5 * smooth(-T.W * .7, 0, o), R + fix) + Math.min(bordo, .9), u), 0, 2.4);
    }

    /* quota dell'auto sopra il suolo: sale con la rampa, stacca dal bordo, ricade per gravita' */
    height(c, l, dt) {
      const T = this.T, q = T.rampetta ? T.rampetta(c.x, c.z) : null, y = this.ground(c.x, c.z, l), pit = T.pit ? T.pit(c.x, c.z) : null, g = pit ? -pit.dep : Math.max(T.ramp ? T.ramp(l.s, l.off) : 0, q ? q.h : 0), v = Math.max(0, c.speed);
      if (c.fly) {
        if (pit) c.vuoto = pit; /* il vuoto in cui sta cadendo, anche se poi sbatte sulla sponda opposta */
        c.flyT += dt; c.vy -= this.tp.grav * dt; c.air += c.vy * dt;
        if (c.air <= g && (pit || c.air < -1.2)) { c.air = Math.max(c.air, -(pit || this.varco(c) || { dep: 2 }).dep); c.wet = true; } /* salto corto: in acqua */
        else if (c.air <= g) {
          c.air = g; c.fly = false; c.skOn = false; c.vuoto = null;
          if (Math.abs(c.off) > T.W + .3 && c.boost <= 0 && T.molle && T.molle(c.x, c.z)) { c.vx *= .6; c.vz *= .6; c.speed *= .6; } /* salto corto: si pianta nella sabbia */
          if (this.near(c, 70)) this.burst(c.x, y - .4, c.z, 7, this.dust, 4, .22);
          if (c.isPlayer && c.flyT > .25) { this.shake = Math.max(this.shake, .22); this.sound('hit', c, .35); this.events.push({ t: 'land', time: c.flyT }); }
        }
      } else if (g < c.air - .3) {
        c.fly = true; c.flyT = 0; c.vy = v * c.slope;
        if (c.isPlayer && v > 12) this.events.push({ t: 'jump' });
      } else {
        const up = Math.min(g, c.air + 14 * dt); /* chi sale di lato sulla rampa non scatta in alto */
        c.slope = q && q.h > 0 ? q.sl * Math.cos(c.h - q.th) : g > 0 ? T.slope ? T.slope(l.s) : this.jumps[0].h / this.jumps[0].len : 0; c.air = up;
      }
      const want = c.fly ? Math.atan2(c.vy, Math.max(v, 12)) * .6 : g > 0 ? Math.atan(c.slope) : 0;
      c.tilt = damp(c.tilt, want, c.fly ? 6 : 16, dt); c.y = y + c.air;
    }

    /* ostacolo dell'ambiente (n = verso l'esterno): di striscio si scivola via, di fronte si perde molta velocita' */
    obstacle(c, q, dt) {
      c.x += q.nx * q.over; c.z += q.nz * q.over;
      const vo = -(c.vx * q.nx + c.vz * q.nz); if (vo <= 0) return;
      const v = Math.hypot(c.vx, c.vz) || 1, hit = vo > 2, fresh = c.wallT <= 0; /* un solo urto, una sola perdita */
      const k = hit && fresh ? 1 - lerp(.03, this.tp.wall, smooth(.2, .9, vo / v)) : 1 - .3 * dt;
      c.vx = (c.vx + q.nx * vo * 1.35) * k; c.vz = (c.vz + q.nz * vo * 1.35) * k;
      /* il muso si gira lungo l'ostacolo, dalla parte verso cui si stava andando */
      const tx = -q.nz, tz = q.nx, g = tx * Math.sin(c.h) + tz * Math.cos(c.h) >= 0 ? 1 : -1;
      let a = Math.atan2(tx * g, tz * g); if (Math.cos(c.h - c.th) > 0) a += wrap(c.th - a) * .55; /* e un po' verso la strada, per ripartire subito */
      c.h = wrap(c.h + wrap(a - c.h) * Math.min(1, dt * 7 + (hit && fresh ? .35 : 0)));
      if (hit) { c.block = this.tp.block; c.hold = false; c.turnT = 0; }
      if (vo > 4 && fresh) {
        const f = clamp(vo / 25, 0, 1);
        c.wallT = .35; this.sound('wall', c, clamp(vo / 18, .3, 1));
        if (c.isPlayer) { this.shake = Math.max(this.shake, clamp(vo / 22, .2, .8)); this.events.push({ t: 'hit', kind: 'wall', force: f }); }
        if (this.near(c, 70)) this.burst(c.x - q.nx, c.y, c.z - q.nz, 6, this.dust, 5, .2);
      }
    }

    /* rientro in pista: vicino a dove si era, gia' in movimento; la camera ci arriva scivolando */
    respawn(c) {
      const V = this.varco(c); if (V && this.ds(c.s, V.s0) > -3 && this.ds(c.s, V.s1) < 3) this.over(c); /* mai rimettere un'auto sul bordo o sul vuoto */
      const T = this.T, a = T.at(c.s), o = clamp(c.off, -T.W, T.W) * .5, v = clamp(c.speed * .6, 10, 18), x = a.x - a.tz * o, z = a.z + a.tx * o;
      if (c.isPlayer) { this.cam.lx += c.x - x; this.cam.lz += c.z - z; }
      c.x = c.px = x; c.z = c.pz = z; c.h = c.ph = a.th; c.vx = a.tx * v; c.vz = a.tz * v; c.speed = v; c.th = a.th;
      c.sv = c.wa = c.dm = c.ox = c.oz = c.pox = c.poz = c.yr = c.wp = c.slip = c.stuck = c.wrong = c.turnT = c.turnS = c.spin = c.spinA = 0; c.inv = 1.5; c.hold = c.nos = false; c.skOn = false; c.off = o; c.air = c.pair = c.vy = c.tilt = 0; c.fly = false; c.vuoto = null;
      c.y = c.py = this.ground(x, z, T.locate(x, z, c.i));
      this.burst(x, c.y, z, 10, this.smoke, 5, .3);
    }

    /* il vuoto piu' vicino lungo il giro */
    varco(c) { let b = null, m = 1e9; for (const v of this.T.varchi || []) { const d = Math.abs(this.ds(c.s, (v.s0 + v.s1) / 2)); if (d < m) { m = d; b = v; } } return b; }
    /* porta il segnaposto dell'auto subito oltre il vuoto */
    over(c) { const T = this.T, s = this.varco(c).s1 + 7; c.prog += this.ds(s, c.s); c.s = s; c.i = Math.floor(s / T.ds) % T.N; }
    /* caduta in acqua, o nello scavo asciutto: spruzzo e si riparte dall'altra sponda, perdendo circa un secondo */
    splash(c) {
      const T = this.T, x = c.x, z = c.z, y = c.y, V = T.pit && T.pit(x, z) || c.vuoto || this.varco(c), w = Q.mix(V.col, [1, 1, 1], V.petrolio ? .04 : V.secco ? .3 : .55);
      c.wet = false; c.tuffi = (c.tuffi || 0) + 1;
      if (!this.silent && this.near(c, 90)) for (let i = 0; i < 34; i++) { const a = Math.random() * TAU, k = 2 + Math.random() * 6; this.emit(x + Math.sin(a), y + .4, z + Math.cos(a), Math.sin(a) * k + c.vx * .12, 5 + Math.random() * 8, Math.cos(a) * k + c.vz * .12, .7 + Math.random() * .5, .3 + Math.random() * .3, w, 0, 17); }
      this.sound(V.secco ? 'wall' : 'splash', c); if (c.isPlayer) { this.shake = Math.max(this.shake, .4); this.events.push({ t: 'splash', secco: V.secco, petrolio: V.petrolio }); }
      c.speed = 0; c.boost = 0; if (!V.lago) this.over(c); else if (c.sStr !== undefined) { c.prog += this.ds(c.sStr, c.s); c.s = c.sStr; c.off = c.offStr; c.i = Math.floor(c.s / T.ds) % T.N; } this.respawn(c); /* dal laghetto si riparte da dove si e' usciti di strada */
    }

    laps_(c, dt) {
      c.lapT += dt; c.time = this.time;
      const L = this.T.L;
      if (c.isPlayer) {
        this.recT -= dt;
        if (this.recT <= 0) { this.recT += .1; this.rec.push(r2(c.x), r2(c.z), r2(c.h)); }
      }
      if (c.prog >= (c.done + 1) * L) {
        c.done++;
        const t = c.lapT, rec = !c.best || t < c.best;
        c.lapT = 0; if (rec) c.best = t;
        if (c.isPlayer) { if (rec) this.ghostOut = this.rec; this.rec = []; this.recT = 0; }
        if (c.done >= this.laps) {
          c.finished = true; c.boost = 0;
          if (c.isPlayer) { this.rank(); this.state = 'end'; this.events.push({ t: 'finish', pos: c.pos, time: c.time, best: c.best }); }
        } else if (c.isPlayer) this.events.push({ t: 'lap', lap: c.done + 1, time: t, best: rec, last: c.done + 1 === this.laps });
      }
      c.lap = Math.min(this.laps, c.done + 1);
    }

    /* ---- rete ---- */
    find(id) { return id == null ? this.player : this.cars.find(c => c.nid === id); }
    snapshot(id) {
      const c = this.find(id); if (!c) return null;
      return [r2(c.x), r2(c.z), r2(c.h), r2(c.speed), r2(c.prog), r2(c.vela), r2(c.boost), c.drift ? 1 : 0, c.finished ? 1 : 0, r2(c.time)];
    }
    /* porta lo stato ricevuto all'istante attuale; stepRemote ci fa scivolare sopra l'auto */
    setRemote(id, a, etaMs = 0) {
      const c = this.cars.find(k => k.remote && k.nid === id);
      if (!c || !a || a.length < 10 || !a.every(v => isFinite(+v))) return false;
      const old = c.net, e = clamp(etaMs / 1000, 0, .3), v = clamp(+a[3], 0, 90), h = +a[2];
      let dir = h, w = 0;
      if (old) {
        const dx = a[0] - old.x0, dz = a[1] - old.z0, gap = this.clock - old.t0;
        if (Math.hypot(dx, dz) > .5) dir = Math.atan2(dx, dz);
        if (Math.abs(wrap(dir - h)) > 1.2) dir = h;
        if (gap > .02 && gap < .5) w = clamp(wrap(h - old.h0) / gap, -3, 3);
      }
      const m = dir + w * e * .5;
      c.net = { x: a[0] + Math.sin(m) * v * e, z: a[1] + Math.cos(m) * v * e, h: h + w * e, dir: dir + w * e, w, v, prog: a[4] + v * e, x0: +a[0], z0: +a[1], h0: h, t0: this.clock, age: 0 };
      c.vela = clamp(+a[5], 0, 1); c.boost = +a[6]; c.drift = !!+a[7];
      if (+a[8]) { c.finished = true; c.time = +a[9]; }
      if (Math.hypot(c.net.x - c.x, c.net.z - c.z) > 15) { c.x = c.px = c.net.x; c.z = c.pz = c.net.z; c.h = c.ph = c.net.h; }
      return true;
    }
    stepRemote(c, dt) {
      const n = c.net, T = this.T; if (!n || this.state === 'count') return;
      n.age += dt;
      if (n.age < .6) {
        n.h += n.w * dt; n.dir += n.w * dt; n.prog += n.v * dt;
        n.x += Math.sin(n.dir) * n.v * dt; n.z += Math.cos(n.dir) * n.v * dt;
      } else n.v = damp(n.v, 0, 2, dt);                     /* collegamento perso: si ferma con dolcezza */
      /* prima avanza con la velocita' ricevuta, poi corregge: senza, resterebbe indietro di v/11 metri */
      const x = damp(c.x + Math.sin(n.dir) * n.v * dt, n.x, 11, dt), z = damp(c.z + Math.cos(n.dir) * n.v * dt, n.z, 11, dt);
      c.x = x; c.z = z; c.h = wrap(c.h + wrap(n.h - c.h) * (1 - Math.exp(-11 * dt)));
      c.vx = Math.sin(n.dir) * n.v; c.vz = Math.cos(n.dir) * n.v; c.speed = n.v; c.slip = wrap(c.h - n.dir); c.wp = n.w;
      c.yr = n.w; c.roll = lerp(c.roll, clamp(n.w * n.v * .0019, -.14, .14), .15);
      c.st = damp(c.st, clamp(-n.w / 1.6, -1, 1), 8, dt); c.wheelA = (c.wheelA + n.v * dt / .4) % TAU;
      if (c.boost > 0) c.boost = Math.max(0, c.boost - dt);
      const l = T.locate(c.x, c.z, c.i), lim = this.lim;
      c.i = l.i; c.off = clamp(l.off, -lim, lim); c.s = l.s; c.th = l.th; this.height(c, l, dt);
      if (!c.finished) c.time = this.time;
      c.prog = n.prog; c.done = clamp(Math.floor(c.prog / T.L), 0, this.laps); c.lap = Math.min(this.laps, c.done + 1);
      this.effects(c, Math.abs(c.off) > T.W + .3, Math.sin(c.h), Math.cos(c.h), n.v);
    }

    effects(c, rough, sh, ch, vf) {
      if (this.silent) return;
      if (!this.near(c, 75)) { c.skOn = false; return; }
      const A = AUTO, R = c.model.rear, as = Math.abs(c.slip), on = !c.fly && (as > .16 && vf > 8 || c.spin > 0), fo = c.spin > 0 ? 1 : smooth(.12, .5, as); /* fumo e gommate crescono e calano con l'angolo */
      const wx = i => c.x + (ch * R[i][0] + sh * R[i][1]) * A, wz = i => c.z + (ch * R[i][1] - sh * R[i][0]) * A;
      const x0 = wx(0), z0 = wz(0), x1 = wx(1), z1 = wz(1);
      if (on && !rough) {
        if (!c.skOn) { c.skOn = true; c.sk[0] = x0; c.sk[1] = z0; c.sk[2] = x1; c.sk[3] = z1; }
        else if (Math.hypot(x0 - c.sk[0], z0 - c.sk[1]) > .75) {
          this.mark(c.sk[0], c.sk[1], x0, z0, c.y, fo); this.mark(c.sk[2], c.sk[3], x1, z1, c.y, fo);
          c.sk[0] = x0; c.sk[1] = z0; c.sk[2] = x1; c.sk[3] = z1;
        }
      } else c.skOn = false;
      const J = k => (Math.random() - .5) * k, q = Math.random(), loose = rough || this.T.def.id === 'libeccio'; /* terra battuta: polvere anche in strada */
      if (on && q < .85 * fo || rough && vf > 8 && q < .5 || loose && vf > 18 && q < .12) {
        const k = Math.random() < .5, col = loose ? this.dust : this.smoke, big = on ? .7 + .3 * fo : .7;
        this.emit(k ? x0 : x1, c.y + .25, k ? z0 : z1, c.vx * .22 + J(3), .8 + Math.random() * 1.6, c.vz * .22 + J(3), (.6 + Math.random() * .6) * big, .3 * big, col, 1.15 * big, 0);
      }
      /* scintille calde sotto le gomme mentre la derapata carica il nitro */
      if (c.isPlayer && c.driftT > .5 && c.vela < 1 && q < .3) this.emit(q < .15 ? x0 : x1, c.y + .15, q < .15 ? z0 : z1, c.vx * .5 + J(6), 2 + Math.random() * 3, c.vz * .5 + J(6), .3, .12, W1, 0, 12, 1);
      if (c.boost > 0) for (const e of c.model.exhaust) {
        const ex = c.x + (ch * e[0] + sh * e[2]) * A, ez = c.z + (ch * e[2] - sh * e[0]) * A;
        const g = c.speed * .5; /* la fiamma resta indietro lungo l'asse dell'auto: due scie distinte e parallele */
        this.emit(ex, c.y + e[1] * A + .1, ez, c.vx - sh * g + J(.7), .2 + Math.random() * .5, c.vz - ch * g + J(.7), .3 + Math.random() * .16, .5, W1, -.68, 0, 1);
      }
    }

    /* aria viva attorno alla camera, leggera: polvere, sabbia nel vento, foglie, gabbiani. Dipende solo dal tempo */
    ambient(time, put) {
      const R = this.amb, f = this.cam.foc, y0 = f[1], B = 130, id = this.T.def.id, w = (v, c) => c + (((v - c) % B) + B * 1.5) % B - B / 2;
      for (const [i, q] of (this.T.gas || []).entries()) if (Math.hypot(q[0] - f[0], q[2] - f[2]) < 85) for (let j = 0; j < 4; j++) { /* gas che sale dalla pozza di greggio */
        const u = (time * .24 + i * .37 + j * .25) % 1, s = (.35 + u * 1.5) * Math.sin(Math.PI * Math.min(1, u * 1.08)), a = i * 2.1 + j + time * .5; put(q[0] + Math.sin(a) * u * 1.3 + u * 1.6, q[1] + .3 + u * 7.5, q[2] + Math.cos(a) * u * 1.3, s, s, s, .55 + u * .2, .58 + u * .17, .42 + u * .2, a);
      }
      if (id === 'tramontana') for (let i = 0; i < 70; i++) { /* polvere chiara sospesa, che scorre piano */
        const a = i * 4, v = 3 + R[a + 3] * 3, k = Math.sin((time * .22 + R[a + 2]) * Math.PI * 2) * .5 + .5, s = (.09 + R[a + 3] * .1) * k + .01;
        put(w(R[a] * B - time * v * .5, f[0]), y0 + .5 + R[a + 2] * 7 + Math.sin(time * .9 + i) * .6, w(R[a + 1] * B + time * v * .8, f[2]), s, s, s, 1.12, 1.02, .88, i);
      } else if (id === 'scirocco') for (let i = 0; i < 60; i++) {
        const a = i * 4, v = 11 + R[a + 3] * 8, k = Math.sin((time * .35 + R[a + 2]) * Math.PI * 2) * .5 + .5, streak = i < 34;
        put(w(R[a] * B + time * v * .82, f[0]), y0 + .4 + R[a + 2] * 3 + Math.sin(time * 2 + i) * .3, w(R[a + 1] * B + time * v * .57, f[2]), streak ? .07 : .2 * k, streak ? .05 : .2 * k, streak ? 2.6 * k + .1 : .2 * k, 1.12, .84, .56, .963);
      } else if (id === 'libeccio') for (let i = 0; i < 34; i++) {
        const a = i * 4, g = time * (3.2 + R[a + 3] * 2) + Math.sin(time * .5) * 5, c = LEAF[i % 4], t = time * (2 + R[a + 3] * 2) + i;
        put(w(R[a] * B + g * .7 + Math.sin(t) * 1.4, f[0]), y0 + 1 + R[a + 2] * 6 + Math.sin(t * .8) * .8, w(R[a + 1] * B - g * .7 + Math.cos(t) * 1.4, f[2]), .5, .06 + Math.abs(Math.sin(t)) * .22, .3, c[0], c[1], c[2], t);
      } else if (id === 'maestrale') for (let i = 0; i < 5; i++) {
        const a = i * 4, h = 2.2 + (R[a + 3] - .5) * 1.4 + Math.sin(time * .13 + i) * .12, v = 7 + R[a + 2] * 3, up = Math.sin(time * .7 + i * 2) > -.2 ? .16 + .5 * Math.sin(time * 9 + i * 2) : .2;
        const m = Q.M.trs(w(R[a] * B + Math.sin(h) * v * time, f[0]), y0 + 11 + R[a + 2] * 7 + Math.sin(time * .6 + i) * .8, w(R[a + 1] * B + Math.cos(h) * v * time, f[2]), h, 0, Math.sin(time * .5 + i) * .12, 1), ala = Q.Models.ala;
        this.dyn.push({ mesh: Q.Models.gabbiano, m }, { mesh: ala, m: Q.M.mul(m, Q.M.trs(.1, .06, 0, 0, 0, up)) }, { mesh: ala, m: Q.M.mul(m, Q.M.trs(-.1, .06, 0, Math.PI, 0, up)) });
      }
    }
    mark(x0, z0, x1, z1, y, fo = 1) {
      if (!Q.R.gl) return;
      const l = Math.hypot(x1 - x0, z1 - z0) || 1, nx = (z1 - z0) / l * .2, nz = -(x1 - x0) / l * .2, b = this.skBuf, Y = y + .06, a = .38 * fo;
      const P = [x0 - nx, z0 - nz, x0 + nx, z0 + nz, x1 + nx, z1 + nz, x0 - nx, z0 - nz, x1 + nx, z1 + nz, x1 - nx, z1 - nz];
      for (let i = 0; i < 6; i++) { b[i * 4] = P[i * 2]; b[i * 4 + 1] = Y; b[i * 4 + 2] = P[i * 2 + 1]; b[i * 4 + 3] = a; }
      Q.R.skidWrite(this.skI, b);
      this.skI = (this.skI + 1) % Q.R.MAXS; this.skN = Math.min(this.skN + 1, Q.R.MAXS);
    }

    /* contatti tra auto, volutamente morbidi: ci si spinge di lato e si prosegue. Niente testacoda, niente pausa della carica;
       chi tampona perde al massimo il 4% una volta sola, chi e' davanti riceve una spintina */
    collide() {
      const C = this.cars, R = 3.6;
      for (let i = 0; i < C.length; i++) for (let j = i + 1; j < C.length; j++) {
        const a = C[i], b = C[j]; if ((a.remote && b.remote) || Math.abs(a.air - b.air) > 1.4) continue; /* uno in volo passa sopra */
        let dx = b.x - a.x, dz = b.z - a.z; const d2 = dx * dx + dz * dz;
        if (d2 > R * R || d2 < 1e-6) continue;
        const d = Math.sqrt(d2), nx = dx / d, nz = dz / d, rv = (a.vx - b.vx) * nx + (a.vz - b.vz) * nz;
        /* direzione della spinta: soprattutto di lato rispetto alla marcia, cosi' le auto si sfilano invece di incastrarsi */
        const h = a.h, sh = Math.sin(h), ch = Math.cos(h), lon = nx * sh + nz * ch, lat = -nx * ch + nz * sh, la = (Math.abs(lat) < .25 ? (lat < 0 ? -.25 : .25) : lat), lo = lon * .35;
        dx = lo * sh - la * ch; dz = lo * ch + la * sh;
        /* le auto remote non si spostano da qui: ognuno risolve l'urto sulla propria */
        const pa = a.remote ? 0 : b.remote ? 1 : .5, pb = b.remote ? 0 : a.remote ? 1 : .5, m = Math.min(.2, (R - d) * .26);
        a.x -= dx * m * pa; a.z -= dz * m * pa; b.x += dx * m * pb; b.z += dz * m * pb;
        if (rv <= 1) continue;
        const dietro = lon > 0 ? a : b, avanti = lon > 0 ? b : a, dritto = Math.abs(lon);
        if (dietro.urto <= 0 && !dietro.remote) { const k = 1 - Math.min(.04, rv * .004) * dritto; dietro.vx *= k; dietro.vz *= k; dietro.urto = .5; }
        if (avanti.urto <= 0 && !avanti.remote) { const v = Math.hypot(avanti.vx, avanti.vz) || 1, k = 1 + Math.min(2.5, rv * .25) * dritto / v; avanti.vx *= k; avanti.vz *= k; avanti.urto = .5; }
        const p = this.player;
        if (rv > 3 && (a === p || b === p) && p.colpo <= 0) {
          p.colpo = .5; const f = clamp(rv / 20, 0, 1); this.shake = Math.max(this.shake, .1 + .12 * f); this.sound('hit', null, clamp(rv / 22, .2, .7));
          this.events.push({ t: 'hit', kind: 'car', force: f * .6 });
          this.burst((a.x + b.x) / 2, a.y, (a.z + b.z) / 2, 4, [1.1, .9, .5], 4, .12);
        }
      }
    }

    rank() {
      const o = this.order;
      o.sort((a, b) => a.finished && b.finished ? a.time - b.time : a.finished ? -1 : b.finished ? 1 : b.prog - a.prog);
      for (let i = 0; i < o.length; i++) {
        const c = o[i];
        if (c.pos !== i + 1) {
          if (c.isPlayer && this.state === 'run' && this.time > 2) this.events.push({ t: 'pass', pos: i + 1, up: i + 1 < c.pos });
          c.pos = i + 1;
        }
      }
    }

    tick(dt) {
      this.moveProps(dt);
      this.clock += dt;
      if (this.state === 'count') {
        const a = Math.ceil(this.countdown); this.countdown -= dt; const b = Math.ceil(this.countdown);
        if (b !== a && b >= 1 && b <= 3) this.events.push({ t: 'count', n: b });
        if (this.countdown <= 0) { this.countdown = 0; this.state = 'run'; this.events.push({ t: 'go' }); }
      } else this.time += dt;
      for (const c of this.cars) this.step(c, dt);
      if (this.state !== 'count') { this.collide(); this.rank(); }
      if (this.silent) return;
      const p = this.P;
      for (let i = 0; i < PMAX; i++) if (p.l[i] > 0) {
        p.l[i] -= dt; p.vy[i] -= p.w[i] * dt;
        p.x[i] += p.vx[i] * dt; p.y[i] += p.vy[i] * dt; p.z[i] += p.vz[i] * dt; p.s[i] = Math.max(.01, p.s[i] + p.g[i] * dt);
      }
    }

    update(dt) {
      dt = clamp(dt, 0, this.mode === 'online' ? .5 : .1); /* online si recupera il ritardo: l'orologio e' comune */
      this.acc += dt;
      while (this.acc >= STEP - 1e-9) { this.acc = Math.max(0, this.acc - STEP); this.tick(STEP); }
      if (this.events.length > 200) this.events.splice(0, 100);
      if (this.silent) return;
      this.pose(this.acc / STEP); this.camera(dt);
    }

    /* pose interpolate tra due passi fisici, con pendenza e rollio */
    pose(k) {
      const T = this.T, D = 1.95, G = (x, z, i) => this.ground(x, z, T.locate(x, z, i));
      for (const c of this.cars) {
        c.rx = lerp(c.px, c.x, k); c.ry = lerp(c.py, c.y, k); c.rz = lerp(c.pz, c.z, k); c.rh = c.ph + wrap(c.h - c.ph) * k; c.ra = lerp(c.pair, c.air, k);
        const s = Math.sin(c.rh) * D, h = Math.cos(c.rh) * D; /* pendenza del suolo sotto l'auto, avanti e di lato */
        c.gp = lerp(c.gp, Math.atan((G(c.rx + s, c.rz + h, c.i) - G(c.rx - s, c.rz - h, c.i)) / (2 * D)), .3);
        c.gb = lerp(c.gb, Math.atan((G(c.rx + h, c.rz - s, c.i) - G(c.rx - h, c.rz + s, c.i)) / (2 * D)), .3);
        c.pitch = -c.gp - c.tilt; c.bank = c.gb + c.roll;
      }
      const f = this.player.lapT * 10, i = Math.floor(f), u = f - i, a = i * 3;
      for (const g of this.ghosts) {
        const G = g.data; g.pose = null;
        if (this.state !== 'run' || i >= (G.length / 3 | 0) - 1) continue;
        const x = lerp(G[a], G[a + 3], u), z = lerp(G[a + 1], G[a + 4], u), h = G[a + 2] + wrap(G[a + 5] - G[a + 2]) * u;
        const l = T.locate(x, z, i ? g.hint : undefined); g.hint = l.i;
        g.pose = [x, this.ground(x, z, l) + this.hop(l, x, z, h), z, h];
      }
    }

    /* altezza di un fantasma sulla rampa e nel volo dopo, a velocita' tipica */
    hop(l, x, z, h) {
      const L = this.T.L, V = 42;
      for (const c of this.T.rampette || []) { /* scorciatoia: si prende con il nitro */
        const dx = x - c.x, dz = z - c.z, a = dx * Math.sin(c.th) + dz * Math.cos(c.th), b = dz * Math.sin(c.th) - dx * Math.cos(c.th); if (a < 0 || a > 80 || Math.abs(b) > c.hw + 2 || Math.cos(h - c.th) < .8) continue;
        if (a <= c.len) return c.h * a / c.len;
        const t = (a - c.len) / 54; return Math.max(0, c.h + 54 * c.h / c.len * t - this.tp.grav * t * t / 2);
      }
      for (const j of this.jumps) {
        const d = ((l.s - j.s) % L + L) % L; if (d > 60 || Math.abs(l.off - j.off) > j.hw + 2) continue;
        if (d <= j.len) return this.T.ramp(l.s, l.off);
        const t = (d - j.len) / V; return Math.max(0, j.h + V * (j.sl || j.h / j.len) * t - this.tp.grav * t * t / 2);
      }
      return 0;
    }

    camera(dt) {
      const p = this.player, C = this.cam, v = p.speed;
      if (this.iso) return this.cameraIso(dt);
      const want = v > 6 ? p.rh - clamp(p.slip, -.8, .8) * .55 : p.rh;
      C.h = wrap(C.h + wrap(want - C.h) * (1 - Math.exp(-4.2 * dt)));
      this.shake = Math.max(0, this.shake - dt * 1.8);
      C.end = this.state === 'end' ? Math.min(1, C.end + dt * .7) : 0;
      C.orb += dt * .35;
      const intro = this.state === 'count' ? smooth(1.2, 3.6, this.countdown) : 0;
      const e = smooth(0, 1, C.end), a = C.h + e * (Math.PI * .8 + C.orb) + intro * 1.5;
      const D = lerp(lerp(11 + v * .05, 12.5, e), 14, intro), H = lerp(lerp(15 + v * .04, 6.5, e), 6, intro), F = lerp(lerp(3.6 + v * .045, 0, e), 1, intro);
      const s = Math.sin(a), c = Math.cos(a), t = this.clock * 47, q = this.shake * this.shake * .9;
      C.eye[0] = p.rx - s * D + Math.sin(t) * q; C.eye[1] = p.ry - p.ra + H + Math.sin(t * 1.3) * q; C.eye[2] = p.rz - c * D + Math.cos(t * .9) * q;
      C.tgt[0] = p.rx + s * F; C.tgt[1] = p.ry - p.ra * .6 + .8; C.tgt[2] = p.rz + c * F;
      C.foc[0] = p.rx + s * 14; C.foc[1] = p.ry; C.foc[2] = p.rz + c * 14;
      C.fov = damp(C.fov, .95 + v * .0022 + (p.boost > 0 ? .09 : 0) - (p.drift ? .04 : 0), 5, dt);
    }

    /* angolo fisso sulla pianta (T.vista, di norma 45 gradi): segue l'auto senza ruotare e anticipa nella direzione di marcia.
       Verso il basso dello schermo si vede meno strada, quindi li' l'anticipo e' maggiore. */
    cameraIso(dt) {
      const p = this.player, C = this.cam, v = p.speed, P = this.tp, YAW = this.T.vista === undefined ? Math.PI / 4 : this.T.vista, EL = .84, FOV = .42;
      this.shake = Math.max(0, this.shake - dt * 1.8);
      C.end = this.state === 'end' ? Math.min(1, C.end + dt * .7) : 0;
      const e = smooth(0, 1, C.end), intro = this.state === 'count' ? smooth(1.2, 3.6, this.countdown) : 0, s = Math.sin(YAW), c = Math.cos(YAW);
      const lead = Math.min(v * P.lead, P.camD * .1) * (1 - e) * (1 - intro), dir = p.rh - clamp(p.slip, -.8, .8) * .5, k = dt > 0 ? 1 - Math.exp(-5.5 * dt) : 1;
      let wx = Math.sin(dir) * lead, wz = Math.cos(dir) * lead;
      const up = wx * s + wz * c; if (up > 0) { wx -= s * up * .15; wz -= c * up * .15; }
      C.mx += (wx - C.mx) * k; C.mz += (wz - C.mz) * k; C.lx += (C.mx - C.lx) * k; C.lz += (C.mz - C.lz) * k; /* due filtri in fila: la camera non parte e non si ferma mai di colpo */
      C.mzoom = dt > 0 ? damp(C.mzoom, v * .16 + (p.boost > 0 ? 8 : 0) - 2 * Math.min(1, Math.abs(p.slip) / P.slipMax), 4, dt) : 0; C.zoom = dt > 0 ? damp(C.zoom, C.mzoom, 4, dt) : 0;
      const D = lerp(lerp(P.camD + C.zoom, 46, e), 40, intro), h = Math.cos(EL) * D;
      const t = this.clock * 47, q = this.shake * this.shake * .9, u = this.acc / STEP, x = p.rx - lerp(p.pox, p.ox, u) + C.lx, z = p.rz - lerp(p.poz, p.oz, u) + C.lz; /* segue l'avantreno: si vede muovere il retro */
      C.h = YAW; C.fov = FOV;
      C.tgt[0] = x + Math.sin(t) * q; C.tgt[1] = p.ry - p.ra + .6; /* la camera resta sulla strada: il salto si vede */ C.tgt[2] = z + Math.cos(t * .9) * q;
      C.eye[0] = C.tgt[0] - s * h; C.eye[1] = C.tgt[1] + Math.sin(EL) * D; C.eye[2] = C.tgt[2] - c * h;
      C.foc[0] = x + s * 6; C.foc[1] = p.ry; C.foc[2] = z + c * 6;
    }

    /* ---- disegno ---- */
    draw(time) {
      const T = this.T, M = Q.M, D = this.dyn, f = this.cam.foc, p = this.player;
      D.length = 0;
      const far = (x, z, r) => Math.abs(x - f[0]) > r || Math.abs(z - f[2]) > r;
      const car = (c, x, y, z, h, pitch, bank, ghost, liv) => {
        const m = c.model, B = M.trs(x, y, z, h, pitch, bank, AUTO), V = Q.LIVERIES[liv % Q.LIVERIES.length], t1 = V.c1, t2 = V.c2;
        D.push({ mesh: m.body, m: B, t1, t2, ghost });
        for (const w of m.front) D.push({ mesh: m.wheel, m: M.mul(B, M.trs(w[0], w[1], w[2], lerp(-c.st * .45, -c.slip * .75, smooth(.08, .45, Math.abs(c.slip))), c.wheelA)), t1, t2, ghost });
      };
      for (const c of this.cars) if (!far(c.rx, c.rz, 130)) car(c, c.rx, c.ry, c.rz, c.rh + c.spinA, c.pitch, c.bank, false, c.livery);
      this.ghosts.forEach((g, i) => { const q = g.pose; if (q && !far(q[0], q[2], 130)) car(p, q[0], q[1], q[2], q[3], 0, 0, true, g.livery == null ? p.livery + i + 1 : g.livery); });
      for (const q of this.props) if (!far(q.p.x + q.x, q.p.z + q.z, 105)) D.push({ mesh: q.p.mesh, m: q.m });
      for (const a of T.anim || []) { const q = a.dove ? a.dove(time) : a; if (q && !far(q.x, q.z, 120 + (a.r || 0))) D.push(a.f(time)); } /* parti mobili dell'ambiente */

      const A = Q.R.inst, P = this.P; let n = 0;
      const put = (x, y, z, sx, sy, sz, r, gg, b, yaw) => {
        if (n >= Q.R.MAXP) return;
        const o = n++ * 10; A[o] = x; A[o + 1] = y; A[o + 2] = z; A[o + 3] = sx; A[o + 4] = sy; A[o + 5] = sz; A[o + 6] = r; A[o + 7] = gg; A[o + 8] = b; A[o + 9] = yaw;
      };
      for (let i = 0; i < PMAX; i++) if (P.l[i] > 0) { const s = P.s[i] * Math.min(1, P.l[i] / P.m[i] * 1.8); if (P.k[i]) { fire(1 - P.l[i] / P.m[i], FC); put(P.x[i], P.y[i], P.z[i], s, s, s, FC[0], FC[1], FC[2], i); } else put(P.x[i], P.y[i], P.z[i], s, s, s, P.r[i], P.gr[i], P.b[i], i); }
      this.ambient(time, put);

      /* macchia a terra sotto chi e' in volo: fa capire altezza e punto di atterraggio anche senza ombre */
      for (const c of this.cars) if (c.fly && c.ra > .3 && !far(c.rx, c.rz, 90) && !(T.pit && T.pit(c.rx, c.rz))) { const k = 1 - Math.min(.35, c.ra * .1); put(c.rx, c.ry - c.ra + .09, c.rz, 2.6 * k, .03, 4.5 * k, .07, .08, .12, c.rh); }

      /* col nitro: due file di strisce sottili, una per scarico, che vanno all'indietro lungo l'asse dell'auto, anche di traverso */
      if (p.boost > 0) for (let i = 0; i < 8; i++) {
        const e = p.model.exhaust[i & 1], u = (time * 2.8 + (i >> 1) * .25 + (i & 1) * .12) % 1, sx = e[0] * AUTO, along = e[2] * AUTO - 1.4 - u * 8, sh = Math.sin(p.rh), ch = Math.cos(p.rh); fire(u, FC);
        put(p.rx + ch * sx + sh * along, p.ry + e[1] * AUTO + .1, p.rz - sh * sx + ch * along, .06, .05, 1.5 * (1 - u * .7), FC[0], FC[1], FC[2], p.rh);
      }
      const S = this.scene, C = this.cam;
      S.eye = C.eye; S.target = C.tgt; S.fov = C.fov; S.focus = C.foc; S.np = n; S.skids = this.skN; S.time = time;
      Q.R.render(S);
      if (Q.Audio && !this.silent) Q.Audio.frame({
        speed01: clamp(p.speed / 52, 0, 1), throttle: this.state === 'end' ? .3 : p.spin > 0 ? .2 : 1,
        drift01: p.spin > 0 ? 1 : p.drift ? clamp(Math.abs(p.slip) / .7, 0, 1) : 0, boost: p.boost > 0, air01: 0
      });
    }

    results() {
      this.rank();
      return this.order.map(c => {
        const left = Math.max(0, this.laps * this.T.L - c.prog), avg = Math.max(12, c.prog / Math.max(1, this.time));
        return { id: c.nid, name: c.name, pos: c.pos, time: c.finished ? c.time : this.time + left / avg, best: c.best, finished: c.finished, isPlayer: c.isPlayer, bot: c.bot, livery: c.livery, car: c.car };
      });
    }

    dispose() {
      this.dyn.length = 0; this.events.length = 0;
      if (Q.R.gl && !this.silent) Q.R.skidClear();
    }
  }
  Race.LIV = LIV;
  return Race;
})();
