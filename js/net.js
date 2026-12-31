'use strict';
/* Quattroventi - gare online: collegamento al server, orologio comune, stato delle auto remote.
   Nessuna funzione lancia eccezioni: se la rete manca, cerca() rifiuta con un messaggio leggibile. */
Q.Net = (() => {
  const V = 1, KEY = 'quattroventi.rete', HZ = 15, GRACE = 7500;
  const N = { onResult: null, onDrop: null, punti: null, ping: 0, stato: 'fermo' }; /* fermo | collega | coda | gara */
  const clock = typeof performance !== 'undefined' ? () => performance.now() : () => Date.now();

  let ws = null, gen = 0, wait = null, me = null, race = null, game = null, pingT = 0, retryT = 0;
  let sync = [], off = 0, acc = 0, guided = new Map(), last = new Map(), fin = false, lostAt = 0, tries = 0, mem = null;

  /* ---- codice casuale che identifica il giocatore sul server ---- */
  const token = v => {
    if (v) { mem = v; try { localStorage.setItem(KEY, v); } catch (e) { /* resta in memoria */ } return v; }
    if (mem) return mem;
    try { mem = localStorage.getItem(KEY); } catch (e) { /* memoria non disponibile */ }
    return mem || undefined;
  };

  /* ---- indirizzo ---- */
  const served = () => { try { return !!document.querySelector('meta[name="qv-server"]') && /^https?:$/.test(location.protocol); } catch (e) { return false; } };
  N.url = () => {
    try {
      if (served()) return (location.protocol === 'https:' ? 'wss://' : 'ws://') + location.host + '/ws';
      let s = String((Q.Save && Q.Save.data && Q.Save.data.set && Q.Save.data.set.server) || '').trim();
      if (!s) return '';
      s = s.replace(/^http/i, 'ws'); if (!/^wss?:\/\//i.test(s)) s = 'ws://' + s;
      const u = new URL(s); if (!/^wss?:$/.test(u.protocol) || !u.hostname) return '';
      return u.protocol + '//' + u.host + (u.pathname === '/' ? '/ws' : u.pathname);
    } catch (e) { return ''; }
  };
  N.available = () => typeof WebSocket !== 'undefined' && !!N.url();

  /* ---- orologio: vale la misura con il tragitto piu' breve ---- */
  const now = () => clock() + off;
  const onPong = m => {
    const t = clock(), rtt = t - m.c; if (!(rtt >= 0 && rtt < 5000)) return;
    sync.push({ rtt, o: m.s + rtt / 2 - t }); if (sync.length > 10) sync.shift();
    const best = sync.reduce((a, b) => b.rtt < a.rtt ? b : a);
    off = sync.length < 4 || Math.abs(best.o - off) > 250 ? best.o : off + (best.o - off) * .3; /* niente scatti durante la gara */
    N.ping = Math.round(sync.reduce((a, b) => a + b.rtt, 0) / sync.length);
  };

  const send = o => { try { if (ws && ws.readyState === 1 && ws.bufferedAmount < 65536) { ws.send(JSON.stringify(o)); return true; } } catch (e) { /* si riprova al prossimo invio */ } return false; };
  const shut = () => {
    gen++; clearInterval(pingT); clearTimeout(retryT); const w = ws; ws = null;
    if (w) { w.onopen = w.onmessage = w.onclose = w.onerror = null; try { w.close(1000); } catch (e) { /* gia' chiusa */ } }
  };
  const call = (f, a) => { if (typeof f === 'function') try { f(a); } catch (e) { console.error(e); } };
  const clear = () => { shut(); game = race = null; guided.clear(); last.clear(); fin = false; lostAt = tries = 0; N.stato = 'fermo'; };
  const fail = text => { const w = wait; wait = null; clear(); if (w) { clearTimeout(w.timer); w.no(new Error(text)); } };
  const drop = text => { clear(); call(N.onDrop, text); };

  /* ---- collegamento ---- */
  const open = (first, onOpen) => {
    shut(); const g = gen; let w;
    try { w = ws = new WebSocket(N.url()); } catch (e) { return false; } /* bloccato dalla pagina o indirizzo non valido */
    w.onopen = () => {
      if (g !== gen) return; if (first) { sync = []; off = 0; }
      const ping = () => send({ t: 'ping', c: clock() });
      for (let i = 0; i < 5; i++) setTimeout(() => { if (g === gen) ping(); }, i * 120);
      pingT = setInterval(ping, 1500); onOpen();
    };
    w.onmessage = e => { if (g !== gen) return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m && typeof m === 'object') try { handle(m); } catch (x) { console.error(x); } };
    w.onclose = () => { if (g === gen) closed(); };
    w.onerror = () => { /* segue sempre onclose */ };
    return true;
  };
  const closed = () => {
    ws = null; clearInterval(pingT);
    if (wait) return fail(N.stato === 'coda' ? 'Collegamento perso durante la ricerca' : 'Server non raggiungibile');
    if (!game) { N.stato = 'fermo'; return; }
    /* in gara: si riprova finche' il server tiene il posto */
    if (!lostAt) lostAt = clock();
    if (clock() - lostAt > GRACE) return drop('Collegamento perso');
    retryT = setTimeout(() => { if (game && !open(false, () => send({ t: 'riprendi', chiave: game.chiave }))) drop('Collegamento perso'); }, Math.min(2000, 250 * 2 ** tries++));
  };

  const handle = m => {
    switch (m.t) {
      case 'pong': return onPong(m);
      case 'ciao':
        token(m.gettone); N.punti = m.punti; N.stato = 'coda';
        if (me) send({ t: 'cerca', car: me.car, livery: me.livery, parts: me.parts });
        return;
      case 'sala':
        if (wait) try { wait.status(m.n > 1 ? 'In attesa: ' + m.n + ' piloti' : 'Cerco altri piloti', m.nomi || []); } catch (e) { console.error(e); }
        return;
      case 'via': return begin(m);
      case 'ripreso': lostAt = tries = 0; if (fin && race) push(race); return;
      case 's': return remote(m);
      case 'guida': return guide(m.ids || []);
      case 'fine': {
        const r = { classifica: (m.classifica || []).map(c => Object.assign(c, { isPlayer: c.id === m.id })), punti: m.punti, delta: m.delta };
        N.punti = m.punti; clear(); return call(N.onResult, r);
      }
      case 'escluso': return drop(m.testo || 'Gara annullata');
      case 'errore': return wait ? fail(m.testo || 'Errore del server') : drop(m.testo || 'Errore del server');
    }
  };

  /* ---- ricerca ---- */
  N.cerca = (o, onStatus) => new Promise((ok, no) => {
    if (wait) fail('Ricerca annullata');
    clear();
    if (!N.available()) return no(new Error(typeof WebSocket === 'undefined' ? 'Il gioco online non è disponibile qui' : 'Indica prima il server nelle impostazioni'));
    me = Object.assign({}, o);
    wait = { ok, no, status: onStatus || (() => {}), timer: setTimeout(() => fail('Server non raggiungibile'), 7000) };
    N.stato = 'collega';
    try { wait.status('Mi collego al server', []); } catch (e) { console.error(e); }
    if (!open(true, () => {
      clearTimeout(wait.timer); wait.timer = setTimeout(() => fail('Nessuna gara trovata, riprova'), 45000);
      send({ t: 'ciao', v: V, nick: me.nick || '', gettone: token() });
    })) fail('Il gioco online non è disponibile qui');
  });

  const begin = m => {
    if (!wait) return;
    if (!sync.length && !(m.n > 30)) { m.n = (m.n || 0) + 1; const g = gen; setTimeout(() => { if (g === gen) begin(m); }, 40); return; } /* serve prima l'orologio comune */
    const w = wait; wait = null; clearTimeout(w.timer);
    const all = m.auto || [], others = all.filter(a => a.id !== m.id), mine = all.find(a => a.id === m.id) || {};
    game = { chiave: m.chiave, id: m.id, at: m.at, local: new Set(m.host ? others.filter(a => a.bot).map(a => a.id) : []) };
    N.stato = 'gara'; acc = 0; fin = false;
    const startIn = Math.max(0, m.at - now());
    w.ok({
      trackId: m.pista, seed: m.seme, diff: m.diff, slot: m.slot, id: m.id, host: !!m.host, players: all, you: mine,
      bots: others.filter(a => game.local.has(a.id)), remotes: others.filter(a => !game.local.has(a.id)),
      startIn, startAt: clock() + startIn /* stesso istante sull'orologio di performance.now() */
    });
  };
  N.startIn = () => game ? Math.max(0, game.at - now()) : 0;

  /* ---- stato delle auto ---- */
  const r2 = v => Math.round(v * 100) / 100, r3 = v => Math.round(v * 1000) / 1000;
  const pack = (id, s) => [id, r2(s[0]), r2(s[1]), r3(s[2]), r2(s[3]), r2(s[4]), r2(Q.clamp(s[5] || 0, 0, 1)), r2(Q.clamp(s[6] || 0, 0, 5)), s[7] ? 1 : 0, s[8] ? 1 : 0, r3(s[9] || 0)];
  const own = r => { const p = r.player; return [p.x, p.z, p.h, p.speed, p.prog, p.vela, p.boost, p.drift, p.finished, p.finished ? p.time : r.time]; };
  const snap = (r, id) => { try { const s = r.snapshot(id); return Array.isArray(s) && s.length >= 10 && s.slice(0, 5).every(Number.isFinite) ? s : null; } catch (e) { return null; } };
  const apply = (id, s, eta) => { if (race && typeof race.setRemote === 'function') try { race.setRemote(id, s, eta); } catch (e) { console.error(e); } };

  const remote = m => {
    const eta = Q.clamp(now() - m.c, 0, 500);
    for (const a of m.a || []) {
      const id = a[0], s = a.slice(1); s[7] = !!s[7]; s[8] = !!s[8];
      if (!game || id === game.id || game.local.has(id) || guided.has(id)) continue;
      last.set(id, { s, t: clock() - eta }); apply(id, s, eta);
    }
  };

  /* auto rimaste senza pilota (bot di un host caduto, giocatori ritirati): seguono la traiettoria ideale */
  const guide = ids => {
    if (!game) return; const want = new Set(ids.filter(i => !game.local.has(i)));
    for (const id of guided.keys()) if (!want.has(id)) guided.delete(id);
    for (const id of want) if (!guided.has(id)) guided.set(id, null);
  };
  const steer = (r, dt) => {
    const T = r.T || r.track; if (!T || !T.at || r.state === 'count') return;
    const goal = (r.laps || 3) * T.L;
    for (const [id, g0] of guided) {
      let g = g0;
      if (!g) {
        const l = last.get(id); if (!l && !race) continue;
        g = l ? { p: l.s[4] + l.s[3] * Math.min(.5, (clock() - l.t) / 1000), v: l.s[3], fin: l.s[8], time: l.s[9], from: [l.s[0], l.s[1]], k: 1 } : { p: -10, v: 0, fin: false, time: 0, from: null, k: 0 };
        guided.set(id, g);
      }
      const a = T.at(g.p + 8), want = g.fin ? 12 : 37 * (1 - Math.min(.28, Math.abs(a.k) * 5.5));
      g.v += Q.clamp(want - g.v, -18 * dt, 13 * dt); g.p += g.v * dt; g.k = Math.max(0, g.k - dt / 1.2);
      const c = T.at(g.p); let x = c.x - c.tz * c.line, z = c.z + c.tx * c.line;
      if (g.from && g.k > 0) { g.from[0] += c.tx * g.v * dt; g.from[1] += c.tz * g.v * dt; const k = g.k * g.k; x = Q.lerp(x, g.from[0], k); z = Q.lerp(z, g.from[1], k); }
      if (!g.fin) { g.time = r.time; if (g.p >= goal) g.fin = true; }
      g.s = [x, z, c.th, g.v, g.p, 0, 0, false, g.fin, g.time]; apply(id, g.s, 0);
    }
  };

  const push = r => {
    const a = [pack(game.id, own(r))];
    for (const id of game.local) { const s = snap(r, id); if (s) a.push(pack(id, s)); }
    for (const [id, g] of guided) if (g && g.s) a.push(pack(id, g.s));
    return send({ t: 's', c: Math.round(now()), a: a.slice(0, 4) });
  };

  N.bind = r => { race = r || null; if (race) for (const [id, l] of last) apply(id, l.s, Q.clamp(clock() - l.t, 0, 500)); };
  N.tick = (r, dt) => {
    if (!game || !r || !r.player) return;
    if (race !== r) N.bind(r);
    try {
      steer(r, Math.min(.1, dt || 0));
      acc += dt || 0;
      if (acc >= 1 / HZ) { acc = Math.min(acc - 1 / HZ, 1 / HZ); push(r); }
    } catch (e) { console.error(e); }
  };
  /* l'arrivo viaggia dentro lo stato: qui si forza un invio immediato; i successivi lo ripetono */
  N.finish = r => { if (!game || !r) return; fin = true; race = r; try { push(r); } catch (e) { console.error(e); } };
  N.lascia = () => { send({ t: 'lascia' }); if (wait) fail('Ricerca annullata'); else clear(); };
  return N;
})();
