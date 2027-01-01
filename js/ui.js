'use strict';
/* Quattroventi - menu, HUD, comandi e ciclo principale (i salvataggi stanno in progress.js) */
Q.UI = (() => {
  const $ = id => document.getElementById(id);
  const D = () => Q.Save.data;
  const UI = {};
  const DIFF = ['Facile', 'Normale', 'Difficile'];
  const CAR_DIFF = i => i < 1 ? 0 : i < 3 ? 1 : 2; /* difficolta' della carriera, per pista */

  let mode = 'menu', scr = 'home', race = null, track = null, busy = false;
  let sel = { mode: 'carriera', track: 0, gh: null, day: null }, gar = { car: null, tab: 'auto' }, yaw = .7, spinV = .35, last = 0, clock = 0;
  let crowns = { id: null, list: null }, net = { busy: false, msg: '', players: [], res: null }, tuneFrom = 'settings';

  /* ================= icone e disegni (originali) ================= */
  const svg = (box, body, extra = '') => `<svg viewBox="${box}" ${extra} aria-hidden="true">${body}</svg>`;
  const line = (p, w = 2.4) => svg('0 0 24 24', `<g fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="square">${p}</g>`);
  const MARK = svg('26 26 56 56', '<path d="M54 54V26l16 14z" fill="#ff5a3c"/><path d="M54 54h28L68 70z" fill="#ffc53a"/><path d="M54 54v28L38 68z" fill="#1fa39a"/><path d="M54 54H26l14-16z" fill="#f3e9d2"/>');
  const ICO = {
    back: line('<path d="M15 4 7 12l8 8"/>'), next: line('<path d="m9 4 8 8-8 8"/>'),
    gear: line('<path d="M3 7h9M18 7h3M3 17h3M12 17h9"/><circle cx="15" cy="7" r="2.6"/><circle cx="9" cy="17" r="2.6"/>'),
    help: line('<path d="M8 8c0-5 8-5 8 0 0 3-4 3-4 6.500M12 19v.4"/>', 2.8),
    pause: line('<path d="M8 5v14M16 5v14"/>', 3.6),
    again: line('<path d="M19 12a7 7 0 1 1-2.500-5.400M17 2v5h-5"/>', 2.8),
    coin: svg('0 0 24 24', '<circle cx="12" cy="12" r="10" fill="#ffc53a" stroke="#14233b" stroke-width="2"/><path d="M12 5v14M5 12h14" stroke="#14233b" stroke-width="2"/><path d="m12 7 2.500 5-2.500 5-2.500-5z" fill="#14233b"/>'),
    steer: line('<path d="M9 5 3 12l6 7M15 5l6 7-6 7"/>', 2.8),
    drift: line('<path d="M4 20c1-9 6-13 14-13M14 3l5 4-5 4M9 21c1-5 4-8 9-8"/>'),
    turbo: line('<path d="M13 2 5 14h6l-1 8 9-13h-6z" fill="currentColor"/>'),
    off: line('<path d="M9 21 11 3M15 21 13 3M3 15v4M21 15v4M5 7v2M19 7v2"/>'),
    lock: line('<path d="M5 11h14v10H5zM8 11V7c0-5 8-5 8 0v4"/>')
  };
  /* stella a quattro punte e corona */
  const STAR = on => svg('0 0 24 24', `<path d="M12 1l3 8 8 3-8 3-3 8-3-8-8-3 8-3z" fill="${on ? '#ffc53a' : 'none'}" stroke="currentColor" stroke-width="1.6"/>`);
  const CROWN = on => svg('0 0 24 24', `<path d="M3 20V7l5 5 4-8 4 8 5-5v13z" fill="${on ? '#ff5a3c' : 'none'}" stroke="currentColor" stroke-width="1.6"/>`);
  const three = (f, n, label) => `<span class="three" role="img" aria-label="${label}: ${n} su 3">${[0, 1, 2].map(i => f(i < n)).join('')}</span>`;
  const stars = n => three(STAR, n | 0, 'Stelle'), crownsOf = n => three(CROWN, n | 0, 'Corone');
  /* icone del menu: volante, auto, cronometro, calendario, rete */
  const MENU = {
    carriera: line('<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="2.2"/><path d="M3.500 10.500 9.800 12M20.500 10.500 14.200 12M12 14.200V21"/>', 2),
    gara: line('<path d="M2.500 16.500V12l4-1 2.500-4.500h7l3 4.500 2.500 1v4.500H19M14.500 16.500h-5M5 16.500H2.500M12.500 6.500V11M6.500 11H19"/><circle cx="7.200" cy="16.800" r="2.200"/><circle cx="16.800" cy="16.800" r="2.200"/>', 1.8),
    tempo: line('<circle cx="12" cy="13.500" r="7.500"/><path d="M12 13.500V9M9.500 2.500h5M12 2.500V6M18 6.500l1.500-1.500"/>', 2),
    sfida: line('<path d="M4 5.500h16V20H4zM4 10h16M8 3v4M16 3v4M9 15l2 2 4-4"/>', 2),
    online: line('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18M12 3c5 5 5 13 0 18"/>', 2)
  };
  const css = c => Array.isArray(c) ? `rgb(${c.map(v => Math.round(Q.clamp(v, 0, 1) * 255)).join()})` : typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c;
  const esc = s => String(s === undefined || s === null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  /* un disegno per ambiente: porto, deserto, gasdotto, fattoria */
  const thumb = t => {
    const I = 'stroke="#14233b" stroke-width="1.4" stroke-linejoin="round"', p = (d, f, i = I) => `<path d="${d}" fill="${f}" ${i}/>`;
    const box = (x, y, w, c) => p(`M${x} ${y}h${w}v9h-${w}z`, c) + `<path d="${Array.from({ length: Math.floor(w / 4) - 1 }, (_, i) => `M${x + 4 + i * 4} ${y + 2}v5`).join('')}" stroke="#14233b" stroke-width=".7" opacity=".5"/>`;
    const art = {
      maestrale: p('M0 0h120v70H0z', '#a9cfdb', '') + p('M0 46h120v8H0z', '#3f7f97', '') + p('M0 54h120v16H0z', '#8d9298', '') +
        `<path d="M78 54V12M92 54V12M78 30h14M78 54l14-24M92 54 78 30" stroke="#d9912b" stroke-width="2.6" fill="none"/>` + p('M44 11h66v5H44z', '#efa838') + p('M80 5h10v6H80z', '#efa838') +
        `<path d="M54 16v11" stroke="#14233b" stroke-width="1"/>` + box(44, 27, 20, '#d9523b') +
        box(6, 36, 24, '#2f7fae') + box(6, 45, 24, '#e2a32f') + box(6, 54, 24, '#c9493a') + box(32, 45, 24, '#4b9a6a') + box(32, 54, 24, '#2f7fae') + box(98, 54, 22, '#c9493a') + box(98, 45, 22, '#e8e2d2'),
      scirocco: p('M0 0h120v70H0z', '#f4c98a', '') + `<circle cx="92" cy="15" r="7" fill="#fff0c4"/>` +
        p('M-2 48 4 24h26l5 12h8l5 12z', '#b9563a') + p('M4 24h26l2 5H3z', '#dc8156') + p('M60 48l5-17h6l3-9h24l5 26z', '#c5623f') + p('M74 22h24l1 5H72z', '#e39162') +
        p('M0 47h120v23H0z', '#e0a060', '') + p('M48 70c8-8 2-14 14-23h5c-6 9 6 15 2 23z', '#7b6a62', '') +
        `<path d="M22 64V40M22 54h-7v-8M22 51h7v-7M103 66V48M103 58h6v-6" stroke="#14233b" stroke-width="6.4" stroke-linecap="round" stroke-linejoin="round" fill="none"/><path d="M22 64V40M22 54h-7v-8M22 51h7v-7M103 66V48M103 58h6v-6" stroke="#4f8a52" stroke-width="3.8" stroke-linecap="round" stroke-linejoin="round" fill="none"/>`,
      tramontana: p('M0 0h120v70H0z', '#a9d3e2', '') + p('M0 40l16-9h20l12 9h26l10-6h18l18 8v12H0z', '#cf9a6c', '') + p('M0 42h120v28H0z', '#ecc99b', '') + p('M34 70c4-12 14-20 16-28h12c2 8 14 16 22 28z', '#4a5160', '') +
        `<path d="M58 45v5M58 55v8" stroke="#f3e7cf" stroke-width="1.8"/>` +
        p('M8 44V18c0-6 17-6 17 0v26z', '#7d9cc6') + `<path d="M8 25h17M8 34h17" stroke="#14233b" stroke-width=".9" opacity=".6"/>` +
        `<path d="M94 48l2-10M108 48l-2-10M101 49V38" stroke="#14233b" stroke-width="1.6"/><circle cx="101" cy="31" r="10" fill="#efece3" ${I}/>` + p('M91 30h20v3H91z', '#e2703a') +
        `<path d="M0 56h29V28h58v28h33" stroke="#14233b" stroke-width="9.4" stroke-linejoin="round" fill="none"/><path d="M0 56h29V28h58v28h33" stroke="#7d9cc6" stroke-width="6.6" stroke-linejoin="round" fill="none"/>` +
        p('M43 23h4v10h-4z', '#e2703a') + p('M69 23h4v10h-4z', '#e2703a') + p('M12 51h4v10h-4z', '#e2703a') + p('M102 51h4v10h-4z', '#e2703a'),
      libeccio: p('M0 0h120v70H0z', '#a8d3e6', '') + p('M0 44c30-10 80-8 120-2v28H0z', '#8fb35a', '') + p('M0 60c40-6 80-6 120 0v10H0z', '#d9b75a', '') +
        `<path d="M4 69l8-8M20 69l7-9M38 69l5-10M58 69V59M78 69l-3-10M96 69l-6-9M114 69l-8-9" stroke="#b08f3c" stroke-width="1.4"/>` +
        p('M22 58V34l8-12h22l8 12v24z', '#c1452f') + p('M19 35l10-15h24l10 15-4 1-9-12H32l-9 12z', '#e9e1cf') + p('M33 58V42h16v16z', '#8f2f22') + `<path d="M33 42l16 16M49 42 33 58M41 28v6" stroke="#f3e9d2" stroke-width="1.6"/>` +
        p('M76 58V26h14v32z', '#c9cdd0') + p('M76 26c0-9 14-9 14 0z', '#8e99a3') + p('M93 58V34h11v24z', '#d8dbdc') + p('M93 34c0-7 11-7 11 0z', '#8e99a3') + `<path d="M76 34h14M76 42h14M76 50h14M93 42h11M93 50h11" stroke="#14233b" stroke-width=".8" opacity=".55"/>`
    }[t.id] || p('M0 0h120v70H0z', '#a8d3e6', '') + p('M0 40h120v30H0z', '#8fb35a', '');
    return svg('0 0 120 70', art, 'preserveAspectRatio="xMidYMid slice"');
  };
  const fmt = t => { if (!(t > 0) || !isFinite(t)) return '–'; const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); };
  const coins = n => `<span class="coins">${ICO.coin}${n}</span>`;
  const liv = l => (l && l.c1) ? l : Q.LIVERIES[l] || Q.LIVERIES[0];
  const carDef = id => Q.CARS.find(c => c.id === id) || Q.CARS[0];
  const trackDef = id => Q.TRACKS.find(t => t.id === id) || Q.TRACKS[0];
  const open = id => Q.Career.unlocked(id);
  const firstToDo = () => { const i = Q.TRACKS.findIndex(t => open(t.id) && (D().stars[t.id] | 0) < 3); return i < 0 ? 0 : i; };
  const bar = (t, extra = '') => `<div class="bar"><button class="ico" data-act="back" aria-label="Indietro">${ICO.back}</button><h2>${t}</h2>${extra}</div>`;
  const btn = (act, text, go = false, off = false) => `<button class="btn${go ? ' go' : ''}" data-act="${act}" ${off ? 'disabled' : ''}>${text}</button>`;
  const tuned = () => !Q.Tune.isDefault();
  const tuneNote = () => tuned() ? '<p class="note">Taratura modificata: record, stelle, corone e sfide non si registrano.</p>' : '';
  const wait = ms => new Promise(r => setTimeout(r, ms));
  const vib = ms => {
    if (!D().set.vibra) return;
    try { if (window.QVNative) window.QVNative.vibrate(ms); else if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* facoltativa */ }
  };

  /* ================= schermate ================= */
  const card = (t, i, inner) => {
    const ok = open(t.id), prev = Q.TRACKS[i - 1];
    return `<button class="card" data-act="track" data-v="${i}" aria-pressed="${i === sel.track}" ${ok ? '' : 'disabled'}>${thumb(t)}<div><b>${t.name}</b>${ok ? inner : `<small class="lk">${ICO.lock}Tre stelle su ${prev ? prev.name : 'la pista prima'}</small>`}</div></button>`;
  };
  const SCR = {
    home: () => {
      const done = Q.Daily.state().done, n = Q.TRACKS.reduce((s, t) => s + (D().stars[t.id] | 0), 0);
      const b = (k, t, s) => `<button class="mode" data-act="mode" data-v="${k}"><span class="mico">${MENU[k]}</span><span><b>${t}</b><small>${s}</small></span></button>`;
      return `<div id="home"><h1>${MARK}Quattroventi</h1>
        <div class="main">${b('carriera', 'Carriera', `${n} stelle su ${Q.TRACKS.length * 3}. Ora: ${Q.TRACKS[firstToDo()].name}`)}</div>
        <div class="four">${b('gara', 'Gara veloce', D().set.cars + ' auto')}${b('tempo', 'A tempo', 'Tre corone')}${b('sfida', 'Sfida del giorno', done ? 'Fatta oggi' : 'Premio in palio')}${b('online', 'Online', Q.League.of(D().punti | 0).name)}</div></div>
      <div id="corner">${coins(D().coins)}<button class="ico" data-act="how" aria-label="Come si gioca">${ICO.help}</button><button class="ico" data-act="settings" aria-label="Impostazioni">${ICO.gear}</button></div>
      <div id="carTag"><b>${carDef(D().car).name}</b><button class="btn" data-act="garage">Officina</button></div>`;
    },

    garage: () => {
      const c = carDef(gar.car), own = D().owned.includes(c.id), parts = Q.partsOf(c.id);
      let body = '', foot = '';
      if (gar.tab === 'auto') {
        const from = { vel: 'motore', acc: 'trasmissione', vela: 'nitro' };
        body = `<div class="pick"><button class="ico" data-act="car" data-v="-1" aria-label="Auto precedente">${ICO.back}</button><div class="name">${c.name}</div><button class="ico" data-act="car" data-v="1" aria-label="Auto successiva">${ICO.next}</button></div>
          <p class="desc">${c.desc}</p>` + [['vel', 'Velocità'], ['acc', 'Accelerazione'], ['man', 'Tenuta'], ['vela', 'Carica nitro']].map(([k, n]) => {
          const b = c.stats[k] * 85, u = (parts[from[k]] || 0) * 3;
          return `<div class="stat"><span>${n}</span><div class="meter"><i style="width:${Math.min(100, b + u)}%"></i><em style="width:${b}%"></em></div></div>`;
        }).join('');
        foot = own ? btn('use', D().car === c.id ? 'In uso' : 'Usa questa auto', true, D().car === c.id) : btn('buy', `Compra ${coins(c.price)}`, true, D().coins < c.price);
      } else if (gar.tab === 'livrea') {
        body = `<div class="sw">${Q.LIVERIES.map((l, i) => `<button data-act="livery" data-v="${i}" aria-pressed="${i === D().livery}"><svg viewBox="0 0 60 30" preserveAspectRatio="none" aria-hidden="true"><path d="M0 0h60v30H0z" fill="${css(l.c1)}"/><path d="M0 0l40 15L0 30z" fill="${css(l.c2)}"/></svg><span>${l.name}</span></button>`).join('')}</div>`;
      } else {
        body = own ? Q.PARTS.map(p => {
          const n = parts[p.k] | 0, max = n >= Q.MAXPART, cost = max ? 0 : Q.partCost(n);
          return `<div class="upg"><div><b>${p.name}</b><small>${p.desc}</small><div class="pips">${Array.from({ length: Q.MAXPART }, (_, i) => `<i class="${i < n ? 'on' : ''}"></i>`).join('')}</div></div><button class="btn" data-act="part" data-v="${p.k}" ${max || D().coins < cost ? 'disabled' : ''}>${max ? 'Al massimo' : coins(cost)}</button></div>`;
        }).join('') : `<p class="desc">Compra ${c.name} per poterne migliorare le parti.</p>`;
      }
      return `<section class="sheet left">${bar('Officina', coins(D().coins))}
        <div class="tabs" role="tablist">${[['auto', 'Auto'], ['livrea', 'Livrea'], ['parti', 'Parti']].map(t => `<button role="tab" data-act="tab" data-v="${t[0]}" aria-selected="${gar.tab === t[0]}">${t[1]}</button>`).join('')}</div>
        <div class="body">${body}</div>${foot ? `<div class="foot">${foot}</div>` : ''}</section>`;
    },

    carriera: () => `<section class="sheet full">${bar('Carriera')}<div class="body">${tuneNote()}<div class="cards">${Q.TRACKS.map((t, i) => card(t, i, `${stars(D().stars[t.id])}<small>${DIFF[CAR_DIFF(i)]}, ${t.cars} auto, ${t.laps} giri</small>`)).join('')}</div></div>
      <div class="foot"><p>Primo: tre stelle. Con tre stelle si apre la pista dopo.</p>${btn('go', 'In pista', true)}</div></section>`,

    gara: () => `<section class="sheet full">${bar('Gara veloce')}<div class="body">${tuneNote()}<div class="cards">${Q.TRACKS.map((t, i) => card(t, i, `<small>${t.laps} giri. ${t.desc}</small><small>Giro record: ${fmt(D().best[t.id])}</small>`)).join('')}</div></div>
      <div class="foot"><div class="seg" role="group" aria-label="Auto in gara">${[4, 6, 8].map(n => `<button data-act="cars" data-v="${n}" aria-pressed="${n === D().set.cars}">${n} auto</button>`).join('')}</div><div class="seg" role="group" aria-label="Difficoltà">${DIFF.map((d, i) => `<button data-act="diff" data-v="${i}" aria-pressed="${i === D().set.diff}">${d}</button>`).join('')}</div>${btn('go', 'In pista', true)}</div></section>`,

    tempo: () => {
      const t = Q.TRACKS[sel.track], won = D().crowns[t.id] | 0, ready = crowns.id === t.id && crowns.list, own = D().ghost[t.id], G = ghostPick();
      const g = (k, name, time, state, off) => `<button class="gh" data-act="ghost" data-v="${k}" aria-pressed="${G.has(String(k))}" ${off ? 'disabled' : ''}><b>${name}</b><span>${time}</span><small>${state}</small></button>`;
      return `<section class="sheet full">${bar('A tempo')}<div class="body">${tuneNote()}<div class="cards short">${Q.TRACKS.map((t, i) => card(t, i, crownsOf(D().crowns[t.id]))).join('')}</div>
        <p class="lead">Scegli i fantasmi da avere in pista.</p>
        <div class="ghosts">${g('me', 'Il tuo record', fmt(D().best[t.id]), own ? 'Il tuo giro migliore' : 'Ancora nessun giro', !own)}${[0, 1, 2].map(i => ready && ready[i] ? g(i, esc(ready[i].name), fmt(ready[i].time), i < won ? 'Corona vinta' : 'Da battere') : g(i, 'Corona ' + (i + 1), '…', 'In arrivo', true)).join('')}</div></div>
        <div class="foot">${btn('go', 'In pista', true)}</div></section>`;
    },

    sfida: () => {
      const s = sel.day = Q.Daily.today(), t = trackDef(s.trackId), st = Q.Daily.state(), done = st.done;
      return `<section class="sheet full">${bar('Sfida del giorno')}<div class="body">${tuneNote()}<div class="two"><div class="card still">${thumb(t)}<div><b>${t.name}</b><small>${t.desc}</small></div></div>
        <div><p>Oggi guidi in prestito</p><p class="big">${carDef(s.car).name}</p><p>Livrea ${liv(s.livery).name}, difficoltà ${DIFF[s.diff] || DIFF[1]}. ${t.cars} auto, ${t.laps} giri.</p><p>${done ? `Oggi hai già corso${st.pos ? `: ${st.pos}° posto` : ''}. Puoi riprovare, ma il premio si ritira una volta al giorno.` : `Premio per chi vince: ${coins(s.prize)}`}</p><p>Domani cambiano pista e auto.</p></div></div></div>
        <div class="foot">${btn('go', done ? 'Riprova senza premio' : 'Accetta la sfida', true)}</div></section>`;
    },

    online: () => {
      const L = Q.League.of(D().punti | 0), ok = Q.Net.available();
      const info = `<div><p>La tua lega</p><p class="big">${L.name}</p><p>${D().punti | 0} punti${L.next ? `, prossima lega a ${typeof L.next === 'object' ? L.next.min : L.next}` : ''}.</p></div>`;
      const left = net.busy ? `<p class="big">Cerco avversari</p><p>${esc(net.msg)}</p><ul class="who">${net.players.map(p => `<li>${esc(p.name || p.nick || p)}</li>`).join('')}</ul>`
        : `<label class="fld">Soprannome<input id="fNick" type="text" maxlength="16" autocomplete="off" value="${esc(D().nick)}" data-f="nick"></label>
          ${ok && !D().set.server ? '' : `<label class="fld">Indirizzo del server<input id="fServer" type="text" autocomplete="off" inputmode="url" placeholder="ws://indirizzo:porta/ws" value="${esc(D().set.server)}" data-f="server"></label>`}
          <p>${net.msg ? esc(net.msg) : ok ? 'Quattro auto per gara. Se mancano giocatori, i posti liberi li prendono i bot.' : 'Per giocare online serve un server di Quattroventi acceso e raggiungibile. Scrivi qui il suo indirizzo. Tutto il resto del gioco funziona senza rete.'}</p>`;
      return `<section class="sheet full">${bar('Online')}<div class="body"><div class="two"><div>${left}</div>${info}</div></div>
        <div class="foot">${net.busy ? btn('netstop', 'Annulla') : btn('netgo', 'Cerca una gara', true, !ok)}</div></section>`;
    },

    settings: () => {
      const s = D().set, on = (k, v) => `<div class="seg">${[['1', 'Sì'], ['0', 'No']].map(o => `<button data-act="set" data-k="${k}" data-v="${o[0]}" aria-pressed="${!!v === (o[0] === '1')}">${o[1]}</button>`).join('')}</div>`;
      return `<section class="sheet full">${bar('Impostazioni')}<div class="body">
        <label class="row">Musica<input type="range" min="0" max="1" step=".05" value="${s.music}" data-k="music"></label>
        <label class="row">Effetti<input type="range" min="0" max="1" step=".05" value="${s.fx}" data-k="fx"></label>
        <div class="row">Vibrazione${on('vibra', s.vibra)}</div>
        <div class="row">Visuale isometrica${on('iso', s.iso !== false)}</div>
        <div class="row">Ombre${on('shadows', s.shadows)}</div>
        <div class="row">Risoluzione<div class="seg">${[[0, 'Automatica'], [.6, 'Bassa'], [.8, 'Media'], [1, 'Alta']].map(o => `<button data-act="scale" data-v="${o[0]}" aria-pressed="${s.scale === o[0]}">${o[1]}</button>`).join('')}</div></div>
        <div class="row">Taratura della guida<button class="btn" data-act="tune">${tuned() ? 'Modificata: apri' : 'Apri'}</button></div>
        <div class="row">Progressi<button class="btn" data-act="reset">Azzera progressi</button></div></div></section>`;
    },

    tune: () => `<section class="sheet full">${bar('Taratura della guida')}<div class="body"><p class="note">I valori cambiano subito, anche a gara in corso. Finché sono diversi da quelli di partenza non si registrano record, stelle, corone e sfide. Online valgono sempre quelli di partenza.</p>
        <div class="tune">${Q.Tune.DEF.map(p => `<label class="tn"><span>${p.name}</span><output id="t_${p.k}">${tval(p)}</output><input type="range" min="${p.min}" max="${p.max}" step="${p.step}" value="${Q.Tune.P[p.k]}" data-t="${p.k}"></label>`).join('')}</div>
        <label class="fld">Valori in testo, da copiare<textarea id="tText" readonly rows="4">${esc(Q.Tune.text())}</textarea></label></div>
        <div class="foot">${btn('treset', 'Valori di partenza')}${btn('tcopy', 'Copia il testo')}${tuneFrom === 'pause' ? btn('resume', 'Riprendi la gara', true) : ''}</div></section>`,

    how: () => `<section class="sheet full">${bar('Come si gioca')}<div class="body"><div class="how">
        <div>${ICO.steer}<p><b>Sterza</b>L'auto accelera da sola. Tieni premuto a sinistra dello schermo per girare a sinistra, a destra per girare a destra. Vale tutta la zona attorno alla freccia.</p></div>
        <div>${ICO.drift}<p><b>Derapa</b>In curva continua a tenere premuto: la coda parte da sola e il nitro si carica.</p></div>
        <div>${ICO.turbo}<p><b>Nitro</b>Tieni premuta la fiamma, da un lato qualsiasi: spinge finch&eacute; non la lasci. Serve almeno una tacca piena.</p></div>
        <div>${ICO.off}<p><b>Fuori strada</b>Puoi uscire dall'asfalto, ma l'auto va più piano.</p></div>
        <div>${STAR(true)}<p><b>Stelle e corone</b>In carriera chi vince prende tre stelle. A tempo ogni fantasma battuto vale una corona.</p></div>
      </div></div><div class="foot">${btn('lesson', 'Rivedi i suggerimenti in gara')}${btn('back', 'Ho capito', true)}</div></section>`,

    pause: () => { const on = sel.mode === 'online'; return `<div class="veil"></div><section class="sheet mid"><div class="bar"><h2>${on ? 'La gara continua' : 'Pausa'}</h2></div><div class="stack">
        ${btn('resume', 'Riprendi', true)}${on ? '' : btn('again', 'Ricomincia') + btn('tunep', 'Taratura della guida')}${btn('quit', on ? 'Abbandona la gara' : 'Torna al menu')}</div></section>`; },

    results: () => UI.resHtml
  };
  const tval = p => { const v = Q.Tune.P[p.k], n = (String(p.step).split('.')[1] || '').length; return (+v).toFixed(n).replace('.', ',') + (p.unit ? ' ' + p.unit : ''); };
  const show = name => { scr = name; $('screen').innerHTML = name ? SCR[name]() : ''; };
  const redraw = () => { const b = $('screen').querySelector('.body'), y = b ? b.scrollTop : 0; show(scr); const n = $('screen').querySelector('.body'); if (n) n.scrollTop = y; };

  /* fantasmi scelti: di norma il proprio e la prima corona ancora da vincere */
  const ghostPick = () => {
    const id = Q.TRACKS[sel.track].id;
    if (!sel.gh || sel.gh.id !== id) sel.gh = { id, set: new Set(['me', String(Math.min(2, D().crowns[id] | 0))]) };
    return sel.gh.set;
  };
  const ensureTrack = id => { if (!track || track.id !== id) { if (track) track.free(); track = null; track = Q.buildTrack(id); } return track; };
  const loadCrowns = id => {
    if (crowns.id === id) return;
    const me = crowns = { id, list: null };
    setTimeout(() => {
      if (crowns !== me) return;
      if (mode !== 'menu' || scr !== 'tempo') { crowns = { id: null, list: null }; return; }
      Q.Crowns.load(ensureTrack(id)).then(l => { me.list = l; if (crowns === me && scr === 'tempo') redraw(); }).catch(e => { console.error(e); if (crowns === me) crowns = { id: null, list: null }; });
    }, 40);
  };
  const enter = m => {
    sel.mode = m;
    if (m === 'carriera') sel.track = firstToDo();
    else if (!open(Q.TRACKS[sel.track].id)) sel.track = 0;
    if (m === 'online') net.msg = '';
    show(m); if (m === 'tempo') loadCrowns(Q.TRACKS[sel.track].id);
  };

  /* ================= gara ================= */
  const applyGfx = () => { const s = D().set; Q.R.shadows = s.shadows; Q.R.scale = s.scale || 1; perf.t = 0; Q.R.resize(); };
  const stopRace = () => {
    Q.Audio.engine(false);
    if (race) { race.dispose(); race = null; }
    window.QV.race = null; $('hud').hidden = true; mode = 'menu';
  };
  const ghostList = id => {
    const G = ghostPick(), out = [];
    if (G.has('me') && D().ghost[id]) out.push({ name: 'Il tuo record', data: D().ghost[id] });
    if (crowns.id === id && crowns.list) crowns.list.forEach((c, i) => { if (G.has(String(i)) && c.ghost) out.push({ name: c.name, data: c.ghost }); });
    return out;
  };
  const begin = (def, r) => {
    race = r; window.QV.race = race; applyGfx(); hudInit(sel.mode, def); clearInput();
    show(''); $('hud').hidden = false; mode = 'race'; last = 0;
  };
  const startRace = async (m, id, extra = {}) => {
    if (busy) return null;
    busy = true; stopRace(); sel.mode = m;
    const day = m === 'sfida' ? sel.day = Q.Daily.today() : null, def = trackDef(day ? day.trackId : id), idx = Q.TRACKS.indexOf(def); sel.track = idx;
    scr = 'load';
    $('screen').innerHTML = `<div id="load">${MARK}<b>${def.name}</b><span>Preparo la pista…</span></div>`;
    try {
      await wait(40); ensureTrack(def.id);
      if (m === 'tempo' && !(crowns.id === def.id && crowns.list)) { /* le corone non devono far aspettare troppo: se tardano entrano al prossimo riavvio */
        const job = Q.Crowns.load(track).then(l => { crowns = { id: def.id, list: l }; if (race && track.id === def.id) { H.stale = true; H.banked = 0; } }).catch(e => console.error(e));
        await Promise.race([job, wait(2500)]);
      }
      const d = D(), N = extra.net;
      if (N && Q.Net.stato !== 'gara') throw new Error(net.drop || 'Collegamento perso'); /* caduto durante il caricamento */
      const made = new Q.Race(Object.assign({
        track, mode: m, cars: m === 'gara' ? d.set.cars : undefined, diff: day ? day.diff : m === 'carriera' ? CAR_DIFF(idx) : d.set.diff,
        player: day ? { car: day.car, livery: day.livery, parts: day.parts } : { car: d.car, livery: d.livery, parts: Q.partsOf(d.car) },
        ghosts: m === 'tempo' ? ghostList(def.id) : [], seed: (Date.now() & 0x7fffffff) || 1
      }, N ? { seed: N.seed, slot: N.slot, bots: N.bots || [], remotes: N.remotes || [], diff: N.diff === undefined ? 1 : N.diff } : {}, extra.race || {}));
      begin(def, made);
      if (N) { race.countdown = Math.max(.01, Q.Net.startIn() / 1000); Q.Net.bind(race); } /* il via e' lo stesso istante per tutti */
      Q.Audio.music(def.id); Q.Audio.engine(true);
    } catch (e) { console.error(e); stopRace(); if (m === 'online') { Q.Net.lascia(); net.msg = e.message; show('online'); } else show('home'); }
    busy = false; return race;
  };
  /* riavvio immediato: stessa pista, nessun caricamento */
  const restart = () => {
    if (!race || busy || sel.mode === 'online') return;
    race.restart(H.stale ? { ghosts: ghostList(track.id) } : undefined); /* stale: c'e' un fantasma nuovo */
    hudInit(sel.mode, trackDef(track.id)); clearInput(); show(''); $('hud').hidden = false; mode = 'race'; last = 0;
    Q.Audio.engine(true);
  };
  const pause = () => {
    if (mode !== 'race' || H.fin) return;
    mode = 'pause'; clearInput(); Q.Save.write(); if (sel.mode !== 'online') Q.Audio.engine(false); show('pause');
  };
  const resume = () => { if (mode !== 'pause') return; mode = 'race'; show(''); Q.Audio.engine(true); last = 0; };

  /* ================= online ================= */
  const search = () => {
    if (net.busy) return;
    const d = D(), me = net = { busy: true, msg: 'Mi collego al server…', players: [], res: null };
    if (!d.nick) d.nick = 'Pilota' + (100 + Math.floor(Math.random() * 900));
    Q.Save.write(); show('online');
    Q.Net.cerca({ nick: d.nick, car: d.car, livery: d.livery, parts: Q.partsOf(d.car), punti: d.punti | 0 }, (msg, pl) => {
      if (net !== me) return; me.msg = msg || ''; me.players = Array.isArray(pl) ? pl : me.players; if (scr === 'online') redraw();
    }).then(N => { if (net !== me) return; me.busy = false; me.msg = ''; if (typeof Q.Net.punti === 'number') { D().punti = Q.Net.punti; Q.Save.write(); } startRace('online', N.trackId, { net: N }); })
      .catch(e => { if (net !== me) return; me.busy = false; me.msg = (e && e.message) || 'Collegamento non riuscito.'; if (scr === 'online') redraw(); });
  };
  const stopSearch = () => { if (net.busy) { net = { busy: false, msg: '', players: [], res: null }; Q.Net.lascia(); } };

  /* ================= HUD ================= */
  const H = {}, map = document.createElement('canvas');
  const put = (id, v) => { if (H.c[id] !== v) { H.c[id] = v; $(id).textContent = v; } };
  const cls = (id, c, on) => { const k = id + c; if (H.c[k] !== on) { H.c[k] = on; $(id).classList.toggle(c, on); } };
  const toast = s => { if (H.tip) return; $('hToast').textContent = s; $('hToast').classList.add('on'); H.toast = 1.4; };

  const hudInit = (m, def) => {
    Object.assign(H, { c: {}, fin: false, finT: 0, toast: 0, cd: 0, go: 0, lap: 0, n: 0, drift: false, pass: 0, stale: false, dirty: tuned() && m !== 'online', banked: 0, rec: null, won: 0,
      old: D().best[def.id] || 0, tip: '', step: D().tut ? 9 : 0, stepT: 0, used: false });
    const h = $('hud'); h.classList.toggle('solo', m === 'tempo'); h.classList.remove('done');
    $('hBig').textContent = ''; $('hToast').className = ''; $('hTip').hidden = true; $('hPos').className = '';
    for (const id of ZONE) $(id).classList.remove('hint');
    put('hPosT', '/' + race.cars.length);
    put('hBest', m === 'tempo' ? 'Record ' + fmt(D().best[def.id]) : '');
    /* pianta della pista: +x del mondo sta a sinistra se si guarda verso +z */
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9;
    for (const p of track.p) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
    const S = 240, k = (S - 36) / Math.max(x1 - x0, z1 - z0), cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    H.px = x => S / 2 - (x - cx) * k; H.pz = z => S / 2 - (z - cz) * k;
    map.width = map.height = S;
    const g = map.getContext('2d');
    g.lineJoin = 'round'; g.beginPath(); track.p.forEach((p, i) => i ? g.lineTo(H.px(p.x), H.pz(p.z)) : g.moveTo(H.px(p.x), H.pz(p.z))); g.closePath();
    g.strokeStyle = 'rgba(20,35,59,.5)'; g.lineWidth = 13; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 6; g.stroke();
    const a = track.p[0]; g.strokeStyle = '#ff5a3c'; g.lineWidth = 5; g.beginPath();
    g.moveTo(H.px(a.x - a.tz * 9), H.pz(a.z + a.tx * 9)); g.lineTo(H.px(a.x + a.tz * 9), H.pz(a.z - a.tx * 9)); g.stroke();
  };

  const drawMap = () => {
    const g = $('hMap').getContext('2d'); g.clearRect(0, 0, 240, 240); g.drawImage(map, 0, 0);
    for (let pass = 0; pass < 2; pass++) for (const c of race.cars) {
      if (!!c.isPlayer !== !!pass) continue;
      g.beginPath(); g.arc(H.px(c.x), H.pz(c.z), pass ? 13 : 9, 0, 7); g.fillStyle = pass ? '#ffc53a' : css(liv(c.livery).c1); g.fill(); g.lineWidth = 3; g.strokeStyle = '#14233b'; g.stroke();
    }
  };

  /* prima gara: poche righe leggere, ognuna sparisce appena il gesto riesce. Le scritte dentro le zone si vedono solo qui */
  const tip = (s, hint) => {
    if (H.tip === s) return;
    H.tip = s; const e = $('hTip'); e.textContent = s; e.hidden = !s; if (s) { $('hToast').className = ''; H.toast = 0; }
    ZONE.forEach((id, i) => $(id).classList.toggle('hint', hint === (i < 2 ? 's' : 'n')));
  };
  const lesson = (p, dt) => {
    if (H.step > 3) return;
    if (race.state === 'end' || race.autopilot) { tip(''); return; }
    if (H.step === 0) { tip('In curva tieni premuto da un lato: l\'auto derapa', 's'); if (p.drift && (H.stepT += dt) > .7) { H.step = 1; H.stepT = 0; } }
    else if (H.step === 1) { tip('Derapando carichi il nitro'); if ((p.vela || 0) >= .333) { H.step = 2; H.used = false; } }
    else if (H.step === 2) { tip('Nitro pronto: tieni premuta la fiamma', 'n'); if (H.used) { H.step = 3; H.stepT = 0; } }
    else { tip('Ben fatto'); if ((H.stepT += dt) > 1.2) { H.step = 9; tip(''); D().tut = 1; Q.Save.write(); } }
  };

  const hud = dt => {
    const p = race.player, laps = race.track.def ? race.track.def.laps || 3 : 3;
    H.n++; if (sel.mode !== 'online' && tuned()) H.dirty = true;
    /* semaforo */
    if (race.state === 'count') {
      const n = Math.ceil(race.countdown);
      if (n !== H.cd && n > 0 && n <= 3) { H.cd = n; put('hBig', String(n)); Q.Audio.play('count'); vib(20); }
    } else if (!H.go) { H.go = .9; put('hBig', 'Via!'); Q.Audio.play('go'); vib(60); }
    else if (H.go > 0 && !H.fin) { H.go -= dt; if (H.go <= 0) { H.go = -1; put('hBig', ''); } }

    put('hPosN', String(p.pos || 1));
    const no = lapNo(p, laps); put('hLapN', no + '/' + laps);
    if (H.lap && no > H.lap) { Q.Audio.play('lap'); toast(no === laps ? 'Ultimo giro' : `Giro ${no}`); }
    H.lap = no;
    const now = p.finished ? p.time : race.time;
    if (H.n % 3 === 0) put('hTimeN', race.state === 'count' || !(now > 0) ? '0:00.00' : fmt(now));

    /* carica del nitro */
    const v = Q.clamp(p.vela || 0, 0, 1) * 3, q = Math.round(v * 40);
    if (H.c.vela !== q) {
      H.c.vela = q;
      document.querySelectorAll('#hVela .pen').forEach((e, i) => { const f = Q.clamp(v - i, 0, 1); e.firstElementChild.style.transform = `scaleX(${f})`; const full = f > .995; if (full && !e.classList.contains('pieno') && H.go) { e.classList.remove('scatto'); void e.offsetWidth; e.classList.add('scatto'); vib(15); } e.classList.toggle('pieno', full); });
    }
    cls('hud', 'carico', ((p.vela || 0) >= .333 || p.nos) && !p.finished); cls('hFuoco', 'on', p.boost > 0 && !p.finished);
    if (H.n % 2 === 0) drawMap();
    if (H.toast > 0 && (H.toast -= dt) <= 0) $('hToast').classList.remove('on');
    if (H.pass > 0 && (H.pass -= dt) <= 0) $('hPos').className = '';
    cls('hWrong', 'on', (p.wrong || 0) > .4 && !p.finished);
    if (p.drift && !H.drift) vib(12);
    H.drift = !!p.drift;

    events(); lesson(p, dt);
    if (sel.mode === 'tempo') bank();

    if (p.finished && !H.fin) {
      H.fin = true; H.finT = 2.2; clearInput(); tip(''); $('hud').classList.add('done');
      put('hBig', race.cars.length > 1 ? p.pos + '° posto' : 'Arrivo'); Q.Audio.play(p.pos <= 2 ? 'finish' : 'fail'); vib(200);
      if (sel.mode === 'online') Q.Net.finish(race);
    }
    if (H.fin && H.finT > 0 && (H.finT -= dt) <= 0) finish();
  };
  /* giro in corso (1..laps) ricavato dalla distanza percorsa, cosi' non dipende da come viene contato `lap` */
  const lapNo = (p, laps) => Q.clamp(Math.floor((p.prog || 0) / race.track.L) + 1, 1, laps);

  /* i suoni di gara li gestisce Q.Race: qui solo avvisi e vibrazione, per la propria auto */
  const events = () => {
    const ev = race.events;
    for (const e of ev) {
      if (e.car && e.car !== race.player) continue;
      if (e.t === 'hit') vib(Math.round(15 + 50 * Q.clamp(e.force || 0, 0, 1)));
      else if (e.t === 'land') vib(30);
      else if (e.t === 'splash') { vib(140); toast(e.petrolio ? 'Nel petrolio!' : e.secco ? 'Nella vasca!' : 'In acqua!'); }
      else if (e.t === 'nitro') { vib(35); H.used = true; }
      else if (e.t === 'pass') { $('hPos').className = e.up ? 'up' : 'down'; H.pass = .9; }
    }
    ev.length = 0;
  };
  /* a tempo il giro si salva appena concluso: ricominciare non fa perdere nulla */
  const bank = () => {
    const b = race.player.best || 0;
    if (!(b > 0) || b === H.banked || H.dirty) return;
    H.banked = b;
    const d = D(), id = track.id, before = d.crowns[id] | 0, after = Q.Crowns.record(id, b) | 0;
    if (after > before) { H.won += after - before; toast('Corona vinta'); Q.Audio.play('finish'); }
    if (Q.Save.best(id, b, race.ghostOut)) {
      H.rec = b; H.stale = true; put('hBest', 'Record ' + fmt(b)); if (after <= before) toast('Nuovo record');
    }
    Q.Save.write();
  };

  /* ================= fine gara ================= */
  const finish = () => {
    const m = sel.mode, res = race.results(), me = res.find(r => r.isPlayer), id = track.id, d = D(), idx = Q.TRACKS.indexOf(trackDef(id));
    let gain = 0, title = `${trackDef(id).name}: ${me.pos}° posto`, side = '', foot;
    const table = rows => `<table><tr><th>Pos.</th><th>Pilota</th><th class="n">Tempo</th></tr>${rows.map(r => `<tr class="${r.isPlayer ? 'me' : ''}"><td>${r.pos}</td><td><i class="chip" style="background:${css(liv(r.livery).c1)}"></i>${r.isPlayer ? 'Tu' : esc(r.name)}</td><td>${fmt(r.time)}</td></tr>`).join('')}</table>`;
    let tab = table(res);
    if (m === 'tempo') {
      bank();
      gain = Q.Career.prize(1, m) | 0; title = trackDef(id).name;
      tab = `<p>Giro migliore</p><p class="big">${fmt(me.best)}</p><p>${H.rec ? (H.old ? `Record battuto di ${(H.old - H.rec).toFixed(2)} s` : 'Primo record') : `Record ${fmt(d.best[id])}`}</p><p>Tempo totale <b>${fmt(me.time)}</b></p>`;
      const n = d.crowns[id] | 0, next = crowns.id === id && crowns.list && crowns.list[n];
      side = `<div class="prize">${crownsOf(n)}</div><p>${H.won ? 'Hai vinto una nuova corona. ' : ''}${next ? `La prossima è di ${esc(next.name)}: ${fmt(next.time)}.` : n >= 3 ? 'Hai vinto tutte e tre le corone.' : ''}</p>`;
      foot = btn('quit', 'Menu') + btn('pick', 'Altra pista') + btn('again', 'Riprova', true);
    } else if (m === 'online') {
      const mine = net.res && (net.res.classifica || []).find(c => c.isPlayer), pos = mine ? mine.pos : me.pos;
      title = net.drop ? `${trackDef(id).name}: non valida` : `${trackDef(id).name}: ${pos}° posto`; /* le monete arrivano con la classifica del server */
      side = `<div id="netRes"><p>${net.drop ? esc(net.drop) : 'Aspetto la classifica del server…'}</p></div>${tuned() ? '<p class="note">Online valgono i valori di partenza, ma con la taratura modificata non si ricevono monete.</p>' : ''}`;
      foot = btn('quit', 'Menu') + btn('netagain', 'Altra gara', true);
    } else {
      if (!H.dirty && m !== 'sfida' && me.best > 0) {
        if (Q.Save.best(id, me.best, race.ghostOut)) side += `<p>Giro migliore <b>${fmt(me.best)}</b>, ${H.old ? 'nuovo record' : 'primo record'}</p>`;
        else side += `<p>Giro migliore <b>${fmt(me.best)}</b>, record ${fmt(d.best[id])}</p>`;
      }
      if (m === 'carriera') {
        gain = Q.Career.prize(me.pos, m) | 0;
        const r = H.dirty ? { stars: 0, best: d.stars[id] | 0 } : Q.Career.record(id, me.pos), nx = Q.TRACKS[idx + 1], can = nx && open(nx.id);
        side = `<div class="prize">${stars(H.dirty ? 0 : r.stars)}</div><p>${r.unlockedId ? `Hai aperto ${trackDef(r.unlockedId).name}.` : (r.best | 0) >= 3 ? 'Pista completata.' : 'Vinci per avere tre stelle. Puoi riprovare quanto vuoi.'}</p>` + side;
        foot = btn('quit', 'Menu') + btn('again', 'Riprova', !can) + (can ? `<button class="btn go" data-act="nextt" data-v="${idx + 1}">Prossima: ${nx.name}</button>` : '');
      } else if (m === 'sfida') {
        gain = H.dirty ? 0 : Q.Daily.record(me.pos, sel.day.date) | 0;
        side = `<p>${gain ? 'Premio del giorno ritirato.' : H.dirty ? '' : 'Per oggi il premio è già stato assegnato.'}</p><p>Domani c'è una nuova sfida.</p>`;
        foot = btn('quit', 'Menu') + btn('again', 'Riprova', true);
      } else {
        gain = Math.round((Q.Career.prize(me.pos, m) | 0) * [.8, 1, 1.35][d.set.diff]);
        foot = btn('quit', 'Menu') + btn('pick', 'Altra pista') + btn('again', 'Rivincita', true);
      }
    }
    if (H.dirty) { side += tuneNote() || '<p class="note">Taratura cambiata durante la gara: risultato non registrato.</p>'; if (m !== 'online') gain = 0; }
    if (m !== 'sfida') d.coins += gain; /* il premio della sfida lo accredita gia' Q.Daily.record */
    Q.Save.write();
    UI.resHtml = `<div class="veil"></div><section class="sheet full"><div class="bar"><h2 class="ttl">${title}</h2>${m === 'online' ? '<span id="netPay"></span>' : coins('+' + gain)}</div><div class="body"><div class="two"><div id="resTab">${tab}</div><div>${side}</div></div></div><div class="foot">${foot}</div></section>`;
    $('hud').hidden = true; Q.Audio.engine(false); mode = 'results'; show('results');
    if (m === 'online' && net.res) netResult(net.res);
  };
  const netResult = r => {
    net.res = r; if (typeof r.punti === 'number') { D().punti = r.punti; Q.Save.write(); }
    const e = $('netRes'); if (!e) return;
    const L = Q.League.of(D().punti | 0), dl = r.delta | 0, mine = (r.classifica || []).find(c => c.isPlayer);
    if (!net.paid && mine) { net.paid = true; const g = Q.Career.prize(mine.pos, 'online') | 0; D().coins += g; Q.Save.write(); $('netPay').innerHTML = coins('+' + g); }
    e.innerHTML = `<p>Classifica convalidata dal server</p><table>${(r.classifica || []).map((c, i) => `<tr class="${c.you || c.isPlayer ? 'me' : ''}"><td>${c.pos || i + 1}</td><td>${esc(c.name || c.nick)}</td><td>${fmt(c.time)}</td></tr>`).join('')}</table><p><b>${dl > 0 ? '+' : ''}${dl} punti</b>, totale ${D().punti | 0}. Lega ${L.name}.</p>`;
  };

  /* ================= azioni dei menu ================= */
  const ACT = {
    mode: v => enter(v),
    garage: () => { gar.car = D().car; gar.tab = 'auto'; show('garage'); },
    how: () => show('how'), settings: () => show('settings'),
    lesson: () => { D().tut = 0; Q.Save.write(); enter('carriera'); },
    tab: v => { gar.tab = v; redraw(); },
    car: v => { const i = Q.CARS.findIndex(c => c.id === gar.car); gar.car = Q.CARS[(i + +v + Q.CARS.length) % Q.CARS.length].id; redraw(); },
    use: () => { D().car = gar.car; Q.Save.write(); redraw(); },
    buy: () => { const c = carDef(gar.car), d = D(); if (d.owned.includes(c.id) || d.coins < c.price) return; d.coins -= c.price; d.owned.push(c.id); d.car = c.id; Q.Save.write(); Q.Audio.play('buy'); redraw(); },
    livery: v => { D().livery = +v; Q.Save.write(); redraw(); },
    part: k => { if (Q.buyPart(gar.car, k)) { Q.Save.write(); Q.Audio.play('buy'); } redraw(); },
    track: v => { sel.track = +v; redraw(); if (scr === 'tempo') loadCrowns(Q.TRACKS[sel.track].id); },
    ghost: v => { const G = ghostPick(); if (G.has(v)) G.delete(v); else G.add(v); redraw(); },
    cars: v => { D().set.cars = +v; Q.Save.write(); redraw(); },
    diff: v => { D().set.diff = +v; Q.Save.write(); redraw(); },
    go: () => startRace(sel.mode, Q.TRACKS[sel.track].id),
    nextt: v => startRace('carriera', Q.TRACKS[+v].id),
    again: () => restart(),
    pick: () => { const m = sel.mode, i = sel.track; stopRace(); enter(m); if (open(Q.TRACKS[i].id)) { sel.track = i; redraw(); } Q.Audio.music('menu'); },
    quit: () => { if (sel.mode === 'online') Q.Net.lascia(); stopRace(); show('home'); Q.Audio.music('menu'); },
    resume: () => resume(),
    netgo: () => search(), netstop: () => { stopSearch(); redraw(); },
    netagain: () => { Q.Net.lascia(); stopRace(); Q.Audio.music('menu'); sel.mode = 'online'; search(); },
    tune: () => { tuneFrom = 'settings'; show('tune'); }, tunep: () => { tuneFrom = 'pause'; show('tune'); },
    treset: () => { Q.Tune.reset(); redraw(); },
    tcopy: (v, el) => {
      const t = $('tText'), ok = () => { el.textContent = 'Copiato'; }, hand = () => { t.focus(); t.select(); el.textContent = 'Testo selezionato: copialo da qui'; };
      try { navigator.clipboard.writeText(t.value).then(ok, hand); } catch (e) { hand(); }
    },
    set: (v, el) => { D().set[el.dataset.k] = v === '1'; Q.Save.write(); applyGfx(); redraw(); if (el.dataset.k === 'vibra') vib(40); },
    scale: v => { D().set.scale = +v; Q.Save.write(); applyGfx(); redraw(); },
    reset: (v, el) => { if (el.dataset.sure) { Q.Save.reset(); sel.gh = null; redraw(); } else { el.dataset.sure = 1; el.textContent = 'Tocca ancora per cancellare tutto'; } },
    back: () => back()
  };
  const back = () => {
    if (busy) return true;
    if (mode === 'race') { pause(); return true; }
    if (mode === 'pause') { if (scr === 'tune') show('pause'); else resume(); return true; }
    if (mode === 'results') { ACT.quit(); return true; }
    if (scr === 'home') return false;
    if (scr === 'tune') { show('settings'); return true; }
    stopSearch(); show('home'); return true;
  };

  /* ================= comandi ================= */
  /* touch: puntatore -> { d: lato, s: sterzo (-1, 0, 1), t: sta sul nitro, n: ordine di pressione } */
  const keys = { l: 0, r: 0, t: 0 }, touch = new Map(), input = { steer: 0 };
  const ZONE = ['stL', 'stR', 'bTurboL', 'bTurboR'], ALTO = .75; /* sopra ALTO dell'altezza c'e' il nitro, sotto si sterza; uguale in style.css (.zona) */
  let order = 0, dot = 0;
  const cls2 = (id, on) => { const e = $(id); if (e.classList.contains('on') !== on) e.classList.toggle('on', on); };
  const clearInput = () => {
    touch.clear(); keys.l = keys.r = keys.t = 0; input.steer = 0; if (race) { race.input.steer = 0; race.input.turbo = false; }
    for (const id of ZONE) cls2(id, false);
  };
  /* accenno che svanisce subito nel punto toccato */
  const spot = (x, y, nitro) => {
    const e = $('dots').children[dot = (dot + 1) % 4]; if (!e.animate) return;
    e.style.left = x + 'px'; e.style.top = y + 'px'; e.className = nitro ? 'n' : '';
    e.animate([{ opacity: .75, transform: 'scale(.6)' }, { opacity: 0, transform: 'scale(1.15)' }], { duration: 420, easing: 'ease-out' });
  };
  /* con i due lati premuti vale l'ultimo; il valore arriva alla gara nello stesso fotogramma */
  const readInput = dt => {
    let l = keys.l, r = keys.r;
    for (const p of touch.values()) if (p.s < 0) l = Math.max(l, p.n); else if (p.s > 0) r = Math.max(r, p.n);
    const want = l > r ? -1 : r > l ? 1 : 0, rate = want === 0 || want * input.steer < 0 ? 24 : 20;
    if (want * input.steer < 0) input.steer = 0;
    input.steer += Q.clamp(want - input.steer, -rate * dt, rate * dt);
    cls2('stL', l > 0); cls2('stR', r > 0);
    let t = !!keys.t; for (const p of touch.values()) if (p.t) t = true;
    race.input.turbo = t && !H.fin; /* il nitro spinge finche' si tiene premuto */
    if (!race.autopilot) race.input.steer = input.steer;
  };
  const turbo = () => { if (mode === 'race' && race.state === 'run' && !H.fin && !race.autopilot && race.useTurbo(race.player, .1)) H.used = true; }; /* anche un tocco rapidissimo da' una spintina */
  const bind = () => {
    /* un dito che sale dallo sterzo al nitro dello stesso lato lo fa scattare senza lasciare lo sterzo */
    const pad = (el, dir, tb) => {
      const lit = () => { let on = false; for (const p of touch.values()) if (p.t && p.d === dir) on = true; cls2(tb, on); };
      const move = (e, p) => {
        const y = e.clientY / innerHeight;
        if (y >= ALTO) { if (!p.s) p.n = ++order; p.s = dir; if (y > ALTO + .04) p.t = false; } /* margine: un dito fermo sul confine non lancia piu' nitro */
        else if (!p.t) { p.t = true; turbo(); spot(e.clientX, e.clientY, true); }
        lit();
      };
      el.addEventListener('pointerdown', e => {
        e.preventDefault(); if (mode !== 'race') return;
        try { el.setPointerCapture(e.pointerId); } catch (x) { /* puntatore gia' rilasciato */ }
        const p = { d: dir, s: 0, t: false, n: 0 }; touch.set(e.pointerId, p); move(e, p);
      });
      el.addEventListener('pointermove', e => { const p = touch.get(e.pointerId); if (p) move(e, p); });
      for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(t, e => { if (touch.delete(e.pointerId)) lit(); });
    };
    pad($('padL'), -1, 'bTurboL'); pad($('padR'), 1, 'bTurboR');
    addEventListener('blur', clearInput);
    $('bPause').addEventListener('click', pause); $('bAgain').addEventListener('click', restart);

    const K = { ArrowLeft: 'l', KeyA: 'l', ArrowRight: 'r', KeyD: 'r' };
    addEventListener('keydown', e => {
      unlock();
      if (e.code === 'Escape') { if (!e.repeat) back(); return; }
      if (e.code === 'KeyR' && !e.repeat && (mode === 'race' || mode === 'results')) { restart(); return; }
      if (mode !== 'race') return;
      if (K[e.code]) { if (!e.repeat) keys[K[e.code]] = ++order; e.preventDefault(); }
      else if (e.code === 'Space' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') { e.preventDefault(); if (!e.repeat) { keys.t = 1; turbo(); } }
    });
    addEventListener('keyup', e => { if (K[e.code]) keys[K[e.code]] = 0; else if (e.code === 'Space' || e.code.startsWith('Shift')) keys.t = 0; });

    /* sul telefono il primo tocco porta il gioco a schermo intero in orizzontale; dove non si puo' resta tutto com'e' */
    const full = () => {
      const r = document.documentElement;
      if (!matchMedia('(pointer:coarse)').matches || !r.requestFullscreen || document.fullscreenElement) return;
      try { r.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation && screen.orientation.lock && screen.orientation.lock('landscape')).catch(() => {}); } catch (e) { /* non permesso */ }
    };
    $('rotate').addEventListener('click', full);
    const S = $('screen');
    S.addEventListener('click', e => {
      full();
      const b = e.target.closest('[data-act]'); if (!b || b.disabled || busy) return;
      Q.Audio.play(b.dataset.act === 'back' ? 'back' : 'click'); ACT[b.dataset.act](b.dataset.v, b);
    });
    S.addEventListener('input', e => {
      const { k, t, f } = e.target.dataset, v = e.target.value;
      if (k) { D().set[k] = +v; Q.Audio.setVol(D().set.music, D().set.fx); Q.Save.write(); }
      else if (t) { Q.Tune.set(t, +v); const p = Q.Tune.DEF.find(x => x.k === t); $('t_' + t).textContent = tval(p); $('tText').value = Q.Tune.text(); }
      else if (f === 'nick') { D().nick = v.trim().slice(0, 16); Q.Save.write(); }
      else if (f === 'server') { D().set.server = v.trim(); Q.Save.write(); const b = S.querySelector('[data-act="netgo"]'); if (b) b.disabled = !Q.Net.available(); }
    });
    /* trascinando sull'auto la si fa girare */
    let drag = null; const cv = $('gl');
    cv.addEventListener('pointerdown', e => { drag = e.clientX; });
    addEventListener('pointermove', e => { if (drag !== null && mode === 'menu') { yaw += (e.clientX - drag) * .01; spinV = 0; drag = e.clientX; } });
    addEventListener('pointerup', () => { drag = null; });
    addEventListener('pointerdown', unlock, true);
    addEventListener('contextmenu', e => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
    addEventListener('resize', () => { Q.R.resize(); if (mode === 'race' && innerHeight > innerWidth && innerWidth <= 900) pause(); });
    document.addEventListener('visibilitychange', () => document.hidden ? sleep() : wake());
    addEventListener('pagehide', () => Q.Save.write());
    cv.addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); });
    cv.addEventListener('webglcontextrestored', () => location.reload());
  };
  let unlocked = false;
  const unlock = () => { if (unlocked) return; unlocked = true; Q.Audio.unlock(); Q.Audio.setVol(D().set.music, D().set.fx); Q.Audio.music(race ? track.id : 'menu'); if (mode === 'race') Q.Audio.engine(true); };
  const sleep = () => { pause(); Q.Save.write(); Q.Audio.suspend(); };
  const wake = () => { last = 0; if (unlocked) Q.Audio.resume(); };

  /* ================= salone ================= */
  const ENV = { sun: [.45, .8, -.55], sunC: [1.0, .92, .78], ambS: [.5, .58, .7], ambG: [.3, .3, .36], fog: Q.hex(0x2f6f86), fogR: [40, 120], sky: Q.hex(0x14233b), skid: [0, 0, 0], shSize: 12 };
  const showroom = dt => {
    yaw += spinV * dt; spinV = Q.damp(spinV, .35, .5, dt);
    const d = D(), day = scr === 'sfida' ? sel.day : null, id = day ? day.car : scr === 'garage' ? gar.car : d.car;
    const c = Q.Models.car(id), l = liv(day ? day.livery : d.livery), base = Q.M.trs(0, .02, 0, yaw), M = Q.M;
    const paint = { t1: l.c1, t2: l.c2 }, dyn = [{ mesh: Q.Models.pedana, m: M.trs(0, 0, 0, yaw * .25) }, { mesh: c.body, m: base, ...paint }];
    for (const w of c.front) dyn.push({ mesh: c.wheel, m: M.mul(base, M.trs(w[0], w[1], w[2], Math.sin(clock * .7) * .35)), ...paint });
    /* l'auto sta al centro dello spazio libero a destra del pannello, e la distanza la fa entrare tutta in qualsiasi formato */
    const pan = $('screen').querySelector('#home,.sheet'), f0 = pan ? pan.getBoundingClientRect().right / innerWidth : .5, f = f0 > .85 ? .45 : f0;
    const asp = innerWidth / innerHeight, k = 2 * Math.tan(.31), dist = Q.clamp(6.3 / ((1 - f) * k * asp), 9.2, 26), tx = f * k * asp * dist / 2;
    /* guardando verso +z lo schermo ha +x a sinistra: il bersaglio a +x porta l'auto a destra */
    Q.R.render({ env: ENV, eye: [tx, 1 + dist * .27, -dist], target: [tx, .75, 0], fov: .62, focus: [0, 0, 0], statics: [], dyn, np: 0, skids: 0, time: clock });
  };

  /* ================= ciclo principale ================= */
  const perf = { t: 0, sum: 0, n: 0 };
  const ease = raw => { /* se il telefono arranca riduce la risoluzione, poi toglie le ombre */
    if (D().set.scale || raw > .25) return;
    perf.sum += raw; perf.n++;
    if (perf.sum < 1.5) return;
    const avg = perf.sum / perf.n; perf.sum = perf.n = 0;
    if (++perf.t < 2 || avg < .019) return; /* il primo intervallo serve a scaldare; obiettivo 60 fotogrammi */
    if (Q.R.scale > .56) { Q.R.scale = Math.max(.55, Q.R.scale - .15); Q.R.resize(); } else Q.R.shadows = false;
  };
  const frame = t => {
    requestAnimationFrame(frame);
    if (document.hidden) return;
    const raw = last ? (t - last) / 1000 : 1 / 60, dt = Math.min(raw, sel.mode === 'online' && race ? .5 : .1); last = t; clock += dt;
    if (race && mode !== 'menu') {
      const live = sel.mode === 'online';
      if (mode === 'race') { readInput(dt); race.update(dt); hud(dt); ease(raw); }
      else if (mode === 'results' || live) { race.update(dt); race.events.length = 0; if (mode === 'pause' && race.player.finished) resume(); }
      if (race && live) Q.Net.tick(race, dt);
      if (race) race.draw(clock);
    } else if (scr !== 'load') showroom(dt);
  };

  UI.init = () => {
    Q.Save.load();
    $('bPause').innerHTML = ICO.pause; $('bAgain').innerHTML = ICO.again;
    if (!Q.R.init($('gl'))) { $('screen').innerHTML = '<div id="load"><b>Grafica 3D non disponibile</b><span>Serve un dispositivo con WebGL 2.</span></div>'; return; }
    Q.Net.onResult = r => {
      netResult(r); /* il server puo' chiudere la gara prima che si tagli il traguardo */
      if (sel.mode === 'online' && race && !H.fin && (mode === 'race' || mode === 'pause')) { H.fin = true; H.finT = 0; clearInput(); tip(''); finish(); }
    };
    Q.Net.onDrop = msg => { if (sel.mode !== 'online') return; net.drop = msg || 'Collegamento perso'; if (!race || (H.fin && mode !== 'results')) return; if (mode === 'results') { const e = $('netRes'); if (e && !net.res) { e.innerHTML = `<p>${esc(msg)}</p>`; document.querySelector('#screen .ttl').textContent = trackDef(track.id).name + ': non valida'; } return; } stopRace(); net.msg = msg || 'Collegamento perso.'; show('online'); Q.Audio.music('menu'); };
    Q.Models.init(); applyGfx(); bind(); show('home'); requestAnimationFrame(frame);
  };
  UI.show = show; UI.start = (m, id, extra) => startRace(m || 'gara', id, extra);

  window.onAndroidBack = () => back();
  window.onAndroidPause = sleep;
  window.onAndroidResume = wake;
  return UI;
})();

/* start(modo, pista, { race: opzioni in piu' per Q.Race }) */
window.QV = { race: null, start: (mode, trackId, extra) => Q.UI.start(mode, trackId, extra) };
Q.UI.init();
