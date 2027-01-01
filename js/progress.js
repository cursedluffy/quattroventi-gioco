'use strict';
/* Quattroventi - salvataggi, parti, carriera, corone, sfida del giorno e leghe */

/* ================= salvataggi =================
   Due copie alternate (a/b), ognuna "numero|controllo|dati": si scrive sempre sopra la piu' vecchia,
   quindi se l'app si chiude a meta' scrittura l'altra copia resta valida. */
Q.Save = (() => {
  const V1 = 'quattroventi.v1', SLOT = ['quattroventi.v2.a', 'quattroventi.v2.b'];
  const S = { GUIDE: 3, ok: true, PISTE: 16 }; /* PISTE: versione dei tracciati */
  let seq = 0, cur = -1, last = '';

  const obj = v => v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  const int = (v, a, b, d = a) => Number.isFinite(+v) && v !== null ? Q.clamp(Math.floor(+v), a, b) : d;
  const hash = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return (h >>> 0).toString(36); };
  S.hash = s => parseInt(hash(s), 36);

  const fresh = () => ({
    v: 2, piste: S.PISTE, coins: 300, owned: [Q.CARS[0].id], car: Q.CARS[0].id, livery: 0,
    parts: {}, best: {}, ghost: {}, stars: {}, crowns: {}, daily: { date: '', done: false, pos: 0 },
    punti: 0, nick: 'Pilota ' + (100 + Math.floor(Math.random() * 900)), seen: false, guide: 0,
    set: { music: .6, fx: .8, vibra: true, shadows: true, iso: true, scale: 0, diff: 1, cars: 6, server: '' } /* scale 0 = automatica */
  });
  S.data = fresh();

  const get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } };
  const readSlot = i => {
    const s = get(SLOT[i]); if (!s) return null;
    const a = s.indexOf('|'), b = s.indexOf('|', a + 1), n = parseInt(s.slice(0, a), 10);
    if (a < 1 || b < 0 || !(n > 0)) return null;
    const body = s.slice(b + 1);
    if (hash(body) !== s.slice(a + 1, b)) return null;
    try { const d = JSON.parse(body); return d && typeof d === 'object' ? { n, d, body } : null; } catch (e) { return null; }
  };

  /* v1 -> v2: velocita' = motore, accelerazione = trasmissione; la tenuta non ha una parte e torna in monete */
  const migrate = d => {
    const o = Object.assign({}, d, { v: 2 }), up = obj(d.up), parts = Object.assign({}, obj(d.parts));
    let back = 0;
    for (const id of Object.keys(up)) {
      const u = obj(up[id]), p = parts[id] = Object.assign({}, obj(parts[id]));
      p.motore = Math.max(int(p.motore, 0, 5), int(u.vel, 0, 5));
      p.trasmissione = Math.max(int(p.trasmissione, 0, 5), int(u.acc, 0, 5));
      for (let n = 0; n < int(u.man, 0, 5); n++) back += 150 + n * 130;
    }
    o.parts = parts; o.coins = int(d.coins, 0, 1e9, 300) + back;
    return o;
  };

  const clean = d => {
    const f = fresh(), D = Object.assign({}, f, d, { v: 2 });
    D.set = Object.assign(f.set, obj(d.set));
    if (typeof D.set.server !== 'string') D.set.server = '';
    D.coins = int(D.coins, 0, 1e9, 300); D.punti = int(D.punti, 0, 1e6);
    for (const k of ['parts', 'best', 'ghost', 'stars', 'crowns']) D[k] = Object.assign({}, obj(D[k]));
    for (const k of ['stars', 'crowns']) for (const id of Object.keys(D[k])) D[k][id] = int(D[k][id], 0, 3);
    /* tracciati ridisegnati: tempi e fantasmi vecchi non sono confrontabili. Si conservano a parte; stelle e corone restano */
    if (d.piste >= 7 && d.piste < S.PISTE) { D.best = Object.assign({}, D.best); D.ghost = Object.assign({}, D.ghost); delete D.best.tramontana; delete D.ghost.tramontana; D.piste = S.PISTE; } /* dalla 7 in poi cambia solo il Gasdotto */
    else if (d.piste !== S.PISTE) { if (Object.keys(D.best).length) D.vecchi = { piste: d.piste || 1, best: D.best }; D.best = {}; D.ghost = {}; D.piste = S.PISTE; }
    D.set.cars = [4, 6, 8].includes(+D.set.cars) ? +D.set.cars : 6;
    D.daily = Object.assign(f.daily, obj(D.daily));
    D.nick = typeof D.nick === 'string' && D.nick.trim() ? D.nick.trim().slice(0, 16) : f.nick;
    const known = id => Q.CARS.some(c => c.id === id);
    D.owned = [...new Set(Array.isArray(D.owned) ? D.owned : [])].filter(known);
    if (!D.owned.includes(Q.CARS[0].id)) D.owned.unshift(Q.CARS[0].id);
    if (!D.owned.includes(D.car)) D.car = D.owned[0];
    if (!Q.LIVERIES[D.livery]) D.livery = 0;
    return D;
  };

  S.load = () => {
    const a = readSlot(0), b = readSlot(1), top = a && b ? (a.n >= b.n ? 0 : 1) : a ? 0 : b ? 1 : -1;
    if (top >= 0) { const c = top ? b : a; seq = c.n; cur = top; last = c.body; S.data = clean(c.d); return S.data; }
    let old = null;
    try { old = JSON.parse(get(V1) || 'null'); } catch (e) { /* copia v1 illeggibile */ }
    if (old && typeof old === 'object') { S.data = clean(migrate(old)); S.write(); } else S.data = clean({});
    return S.data;
  };

  S.write = () => {
    let body;
    try { body = JSON.stringify(S.data); } catch (e) { return S.ok = false; }
    if (body === last && S.ok) return true;
    const i = cur === 0 ? 1 : 0, put = t => {
      const s = (seq + 1) + '|' + hash(t) + '|' + t;
      localStorage.setItem(SLOT[i], s);
      if (localStorage.getItem(SLOT[i]) !== s) throw new Error('copia non riletta');
      seq++; cur = i; last = t;
    };
    try { put(body); return S.ok = true; } catch (e) { /* piena o assente */ }
    /* memoria piena: libera la copia vecchia (quella buona resta), poi rinuncia ai fantasmi ma non ai progressi */
    try { localStorage.removeItem(SLOT[i]); put(body); return S.ok = true; } catch (e) { /* ancora piena */ }
    try { put(JSON.stringify(Object.assign({}, S.data, { ghost: {} }))); return S.ok = true; } catch (e) { return S.ok = false; }
  };

  S.reset = () => {
    const { set, nick } = S.data;
    S.data = Object.assign(fresh(), { set, nick, seen: true, guide: S.GUIDE });
    S.write();
    try { localStorage.removeItem(V1); } catch (e) { /* facoltativo */ }
  };

  /* con parametri di guida modificati i risultati non contano */
  S.fair = () => { try { return !Q.Tune || Q.Tune.isDefault(); } catch (e) { return false; } };

  /* giro migliore e fantasma; true se e' un nuovo record */
  S.best = (trackId, time, ghost) => {
    const d = S.data, old = d.best[trackId];
    if (!S.fair() || !(time > 0) || !isFinite(time) || (old > 0 && time >= old)) return false;
    d.best[trackId] = time;
    if (ghost && ghost.length > 5) d.ghost[trackId] = Array.from(ghost, v => Math.round(v * 100) / 100);
    S.write(); return true;
  };

  if (typeof window !== 'undefined') window.addEventListener('pagehide', () => { if (cur >= 0) S.write(); });
  return S;
})();

/* ================= parti ================= */
Q.PARTS = [
  { k: 'motore', name: 'Motore', desc: 'Più velocità massima.' },
  { k: 'turbo', name: 'Turbo', desc: 'Il nitro spinge più forte.' },
  { k: 'trasmissione', name: 'Trasmissione', desc: 'Riprende velocità prima.' },
  { k: 'nitro', name: 'Nitro', desc: 'Le derapate caricano di più.' },
  { k: 'offroad', name: 'Fuoristrada', desc: 'Perde meno velocità fuori strada.' }
];
Q.MAXPART = 5;
Q.partCost = n => 120 + Math.max(0, n | 0) * 110;
Q.partsOf = carId => {
  const all = Q.Save.data.parts, o = all[carId] && typeof all[carId] === 'object' ? all[carId] : (all[carId] = {});
  for (const p of Q.PARTS) o[p.k] = Q.clamp(Math.floor(+o[p.k] || 0), 0, Q.MAXPART);
  return o;
};
Q.buyPart = (carId, k) => {
  const d = Q.Save.data;
  if (!d.owned.includes(carId) || !Q.PARTS.some(p => p.k === k)) return false;
  const o = Q.partsOf(carId), cost = Q.partCost(o[k]);
  if (o[k] >= Q.MAXPART || d.coins < cost) return false;
  d.coins -= cost; o[k]++; Q.Save.write();
  return true;
};

/* ================= carriera ================= */
Q.Career = (() => {
  const C = {}, idx = id => Q.TRACKS.findIndex(t => t.id === id), stars = id => Q.Save.data.stars[id] || 0;
  const PRIZE = [260, 180, 120, 80], FACT = { gara: 1, carriera: 1.2, online: 1.4 };
  C.starsFor = pos => pos >= 1 && pos <= 3 ? 4 - pos : 0;
  C.unlocked = id => { const i = idx(id); return i === 0 || (i > 0 && stars(Q.TRACKS[i - 1].id) >= 3); };
  C.record = (id, pos) => {
    const got = C.starsFor(pos), old = stars(id), i = idx(id);
    if (!Q.Save.fair() || i < 0 || !C.unlocked(id)) return { stars: 0, best: old, unlockedId: null };
    const next = Q.TRACKS[i + 1], opens = got >= 3 && old < 3 && !!next;
    if (got > old) { Q.Save.data.stars[id] = got; Q.Save.write(); }
    return { stars: got, best: Math.max(old, got), unlockedId: opens ? next.id : null };
  };
  /* monete a fine gara; la prova a tempo da' una cifra fissa */
  C.prize = (pos, mode) => !Q.Save.fair() ? 0 : mode === 'tempo' ? 60 : Math.round((PRIZE[pos - 1] || 60) * (FACT[mode] || 1) / 10) * 10;
  return C;
})();

/* ================= corone: tre fantasmi per pista ================= */
Q.Crowns = (() => {
  const C = { LEVELS: [{ name: 'Bronzo', skill: .93 }, { name: 'Argento', skill: 1 }, { name: 'Oro', skill: 1.06 }] };
  const jobs = {}, done = {}, SLICE = 6, LIMIT = 60 * 240;
  const now = () => typeof performance !== 'undefined' ? performance.now() : Date.now();

  /* esegue f con i parametri di guida predefiniti, poi rimette quelli del giocatore */
  const withDefaults = f => {
    const T = Q.Tune; if (!T || !T.P || !T.DEF || T.isDefault()) return f();
    const keep = Object.assign({}, T.P);
    try { for (const d of T.DEF) T.P[d.k] = d.val; return f(); } finally { Object.assign(T.P, keep); }
  };

  const run = async (track, lev, n) => {
    const parts = {}; for (const p of Q.PARTS) parts[p.k] = 0;
    const r = withDefaults(() => new Q.Race({
      track, mode: 'tempo', diff: 1, silent: true, skill: lev.skill, ghosts: [],
      seed: Q.Save.hash('corona ' + track.id + ' ' + n) & 0x7fffffff, player: { car: Q.CARS[0].id, livery: 0, parts }
    }));
    r.silent = true; r.autopilot = true;
    try {
      for (let i = 0; i < LIMIT && r.state !== 'end';) {
        withDefaults(() => { const t = now(); do { r.update(1 / 60); r.events.length = 0; i++; } while (r.state !== 'end' && i < LIMIT && now() - t < SLICE); });
        await new Promise(k => setTimeout(k, 0));
      }
      const time = r.player.best, ghost = r.ghostOut;
      return time > 0 && isFinite(time) && ghost && ghost.length > 5 ? { time, ghost: Array.from(ghost) } : null;
    } finally { r.dispose(); }
  };

  /* accetta la pista gia' costruita (consigliato) oppure il suo id */
  C.load = track => {
    const id = typeof track === 'string' ? track : track && track.id;
    if (jobs[id]) return jobs[id];
    const job = (async () => {
      const own = typeof track === 'string', T = own ? Q.buildTrack(id) : track, out = [];
      try { for (let n = 0; n < C.LEVELS.length; n++) { const g = await run(T, C.LEVELS[n], n); if (g) out.push(g); } }
      finally { if (own) T.free(); }
      if (out.length < C.LEVELS.length) throw new Error('Corone non disponibili per ' + id);
      out.sort((a, b) => b.time - a.time); /* dal piu' facile, qualunque cosa dica la simulazione */
      return done[id] = out.map((g, n) => ({ name: C.LEVELS[n].name, time: g.time, ghost: g.ghost }));
    })();
    jobs[id] = job;
    job.catch(() => { delete jobs[id]; }); /* al prossimo tentativo si riprova */
    return job;
  };

  C.get = id => Q.Save.data.crowns[id] || 0;
  /* corone possedute dopo questo giro; servono i tempi gia' caricati */
  C.record = (id, time) => {
    const old = C.get(id), L = done[id];
    if (!L || !Q.Save.fair() || !(time > 0) || !isFinite(time)) return old;
    const n = L.filter(g => time < g.time).length;
    if (n > old) { Q.Save.data.crowns[id] = n; Q.Save.write(); return n; }
    return old;
  };
  return C;
})();

/* ================= sfida del giorno ================= */
Q.Daily = (() => {
  const C = {}, SHARE = [1, .7, .5, .3];
  const localDate = () => { const d = new Date(), p = n => String(n).padStart(2, '0'); return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()); };
  const of = date => {
    const r = Q.rng(Q.Save.hash('sfida ' + date) | 0), pick = n => Math.min(n - 1, Math.floor(r() * n));
    for (let i = 0; i < 3; i++) r();
    const trackId = Q.TRACKS[pick(Q.TRACKS.length)].id, car = Q.CARS[pick(Q.CARS.length)].id, livery = pick(Q.LIVERIES.length), parts = {};
    for (const p of Q.PARTS) parts[p.k] = pick(4);
    const diff = pick(3);
    return { date, trackId, car, livery, parts, diff, prize: 350 + diff * 100 };
  };
  C.today = () => of(localDate());
  C.state = () => { const d = Q.Save.data.daily; return d.date === localDate() ? d : { date: localDate(), done: false, pos: 0 }; };
  /* date: giorno in cui la sfida e' iniziata, per chi arriva al traguardo dopo mezzanotte */
  C.record = (pos, date = localDate()) => {
    const D = Q.Save.data;
    if (!Q.Save.fair() || !(pos >= 1) || date > localDate() || date < D.daily.date) return 0;
    if (D.daily.date === date && D.daily.done) {
      if (pos < D.daily.pos) { D.daily.pos = pos; Q.Save.write(); }
      return 0;
    }
    const gain = Math.round(of(date).prize * (SHARE[pos - 1] || .3) / 10) * 10;
    D.daily = { date, done: true, pos }; D.coins += gain; Q.Save.write();
    return gain;
  };
  return C;
})();

/* ================= leghe ================= */
Q.League = (() => {
  const LIST = [['Esordienti', 0], ['Dilettanti', 200], ['Esperti', 500], ['Professionisti', 1000], ['Campioni', 1800]].map(([name, min]) => ({ name, min }));
  return {
    LIST,
    of(punti) { let i = 0; while (i < LIST.length - 1 && punti >= LIST[i + 1].min) i++; return { name: LIST[i].name, min: LIST[i].min, next: LIST[i + 1] ? LIST[i + 1].min : null, i }; },
    /* da +25 al primo a -15 all'ultimo; in quattro: 25, 12, -2, -15 */
    delta(pos, n = 4) { return n < 2 ? 0 : Math.round(25 - 40 * (Q.clamp(pos, 1, n) - 1) / (n - 1)); }
  };
})();
