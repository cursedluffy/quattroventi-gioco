'use strict';
/* Quattroventi - quattro tracciati originali immersi nel loro ambiente: porto, deserto, gasdotto, fattoria.
   Nessun muretto: fuori dall'asfalto si corre sul terreno fino a LIM, tra ostacoli solidi interrogabili con hit(). */
(() => {
  const H = Q.hex, PI2 = Math.PI * 2, R_MIN = 42, LIFT = .14; /* LIFT = quota dell'asfalto sul terreno */
  /* proporzioni: strada larga circa 8 auto di base, cosi' ce ne stanno sei affiancate. Qui dentro tutto e' in misure al naturale; alla fine l'intera pista (strada, oggetti,
     collisioni) si ingrandisce di K, cosi' curve e velocita' della gara restano le stesse e auto e scenario si vedono grandi.
     Punti di controllo (moltiplicati per sc), R_MIN e altezze di JUMP sono invece in misure di gara */
  const K = 1.5;
  const VISTA = Math.PI / 4;                                  /* direzione in cui guarda la camera, sulla pianta; una pista puo' averne una sua (vista) */

  Q.TRACKS = [
    { id: 'maestrale', name: 'Porto Container', laps: 4, cars: 4, thumb: [H(0x2f86a6), H(0xb9b8b0), H(0xd9532f)],
      desc: 'Banchine, gru e container: si salta il canale dalle travi appoggiate sui container.' },
    { id: 'scirocco', name: 'Deserto Rosso', laps: 3, cars: 6, thumb: [H(0x8fc4dd), H(0xe0a267), H(0xb5532f)],
      desc: 'La più veloce: curvoni tra mesas e motel, e la strada che decolla sopra l\'oasi.' },
    { id: 'tramontana', name: 'Gasdotto', laps: 4, cars: 6, thumb: [H(0xa9cfe0), H(0xe8c79a), H(0x7d9cc6)],
      desc: 'Condotte che scavalcano la strada, serbatoi e gru: due salti e una scorciatoia, da prendere con il nitro.' },
    { id: 'libeccio', name: 'Fattoria', laps: 5, cars: 8, thumb: [H(0x93c6e0), H(0xe2bf5a), H(0xb23a2e)],
      desc: 'Strada bianca tra grano e stalle: tronchi e fieno per saltare il laghetto.' }
  ];

  /* punti di controllo [x, z]; il traguardo e' sul primo punto. rmin = raggio minimo al posto di R_MIN */
  const DEF = {
    maestrale: {
      seed: 11, sc: .96, W: 7.8, LIM: 16.8,
      pts: [[0, 0], [0, 80], [30, 135], [95, 150], [140, 110], [190, 95], [245, 120], [290, 80], [288, 12], [248, -42], [185, -56], [120, -70], [55, -84], [8, -58]],
      env: { sun: [.5, .9, -.4], sunC: [.7, .66, .56], ambS: [.5, .55, .62], ambG: [.36, .36, .36], fog: H(0xc3dbe4), fogR: [95, 280], sky: H(0x6db4d6), skid: [.1, .1, .12], shSize: 62 },
      road: H(0x4d535d), line: H(0xf1efe6), edge: H(0xf2b92e), shoulder: H(0x9f9d95), kA: H(0x2b2e34), kB: H(0xf2b92e), jside: H(0x7d848c), post: H(0xf2b92e),
      flat: H(0xb7b5ac), flat2: H(0xc3c1b8), steep: H(0x9a988f)
    },
    scirocco: {
      seed: 23, sc: .87, W: 8, LIM: 17.5,
      pts: [[0, 0], [0, 100], [45, 160], [120, 165], [170, 115], [235, 95], [300, 130], [360, 100], [374, 25], [330, -34], [258, -52], [190, -70], [138, -96], [84, -82], [34, -104], [2, -58]],
      env: { sun: [-.6, .75, -.35], sunC: [.74, .6, .44], ambS: [.5, .5, .56], ambG: [.4, .34, .3], fog: H(0xf0c79c), fogR: [90, 275], sky: H(0x7db9d8), skid: [.15, .12, .12], shSize: 62 },
      road: H(0x5a5659), line: H(0xf0c24c), edge: H(0xe9dcc4), shoulder: H(0xc48c5e), kA: H(0xa8653c), kB: H(0xb9744a), jside: H(0xc07a49), post: H(0x8a4a30),
      flat: H(0xd9a06c), flat2: H(0xe6b684), steep: H(0xb9623a)
    },
    tramontana: {
      seed: 41, sc: .325, rmin: 27.5, W: 7.8, LIM: 17.2, vista: .05, /* quasi come la minimappa: il rettilineo in basso si vede orizzontale */
      /* quote della strada lungo il giro [punto del giro, metri]: alla pari del traguardo in alto, un po' piu' su dopo il salto di assi, giu' dopo quello in basso e poi su piano piano fino al traguardo */
      quota: [[0, 0], [.1, .1], [.24, .7], [.34, .8], [.385, .9], [.413, 2.5], [.5, 3], [.577, 2.8], [.612, 1.4], [.66, -1.9], [.72, -2.5], [.845, -2.2], [.91, -1.1], [.975, 0]],
      /* tubazioni del gasdotto segnate a mano, negli stessi punti: nodo = incrocio in mezzo, angolo = giunzione dentro la prima curva; le altre si agganciano ai due salti */
      tubi: { angolo: [996, 157], bordo: [[867, 393], [750, 550]], nodo: [716, 646], alto: [1940, 384], sinistra: [40, 325], t1: [980, 659], t2: [1032, 659] },
      sterrata: [[1126, 486], [1086, 490], [1030, 506], [980, 544], [930, 560], [860, 548], [826, 566]], /* la pista di servizio in mezzo alla mappa */
      ferrovia: [[1674, 30, 571, 90, 1], [362, 32, 368, 95, -1]], /* binari di fianco alla pista: colonna, ampiezza della curva, riga e passo; verso del treno */
      /* ricalcato da un disegno a mano su carta a quadretti: [colonna, riga] in punti della foto, nel verso di marcia: traguardo in alto a sinistra, due gobbe, obliquo a destra,
         rettilineo in basso, curva a sinistra. Negli stessi punti: lago [colonna, riga, semiassi], scorciatoia (centro della rampetta, dove punta; lunghezza, mezza larghezza e altezza in misure di gara) */
      foto: [790, 910], lago: [585, 811, 104, 60], scorciatoia: { da: [651, 566], a: [796, 380], len: 9, hw: 3.9, h: 1.1 },
      /* oggetti segnati a mano sulla mappa, negli stessi punti: [modello, colonna, riga] e, per le cose lunghe, l'altro capo; un quarto numero da solo e' la direzione.
         Quelli attorno al salto di assi sono gia' spostati insieme alla rampa */
      oggetti: [
        ['escavatore', 1447, 408, -.95], ['autogru', 1089, 831, -2.64],
        ['capannone', 823, 182], ['capannone', 1585, 613], ['contenitore', 1390, 517, 1457, 536], ['contenitore', 608, 375, 672, 360],
        ['silo', 888, 71], ['silo', 863, 100], ['silo', 493, 639], ['silo', 1404, 568],
        ['tubiGrossi', 1128, 41, 1149, 74], ['tubiGrossi', 1304, 946, 1301, 970], ['catasta', 940, 336, 964, 399],
        ['ramoSepolto', 1136, 262, 1150, 238], ['ramo', 1146, 158, 1161, 134], ['tronco', 1164, 198, 1193, 231], ['tronco', 1319, 719, 1322, 753], ['ramo', 1383, 907, 1390, 918], ['tronco', 1395, 895, 1397, 937],
        ['pinoSecco', 973, 188], ['alberoRami', 1009, 203], ['alberoRami', 956, 219], ['pinoSecco', 885, 343], ['alberoRami', 864, 386], ['alberoRami', 1186, 300], ['pinoSecco', 563, 423], ['alberoRami', 542, 453],
        ['alberoRami', 515, 586], ['pinoSecco', 431, 683], ['pinoSecco', 368, 747], ['alberoRami', 365, 803], ['pinoSecco', 372, 870], ['alberoRami', 678, 667], ['alberoRami', 1336, 716], ['pinoSecco', 1261, 824],
        /* cantiere del petrolio, sul lato interno accanto alla pozza (queste non sono sul disegno) */
        ['pozzoPetrolio', 1338, 690, -.5], ['pozzoPetrolio', 1292, 742, .35], ['pozzoPetrolio', 1240, 690, -.2], ['serbatoioOlio', 1283, 672], ['serbatoioOlio', 1262, 658], ['fusti', 1318, 738], ['fusti', 1268, 720], ['fusti', 1350, 744], ['fariCantiere', 1310, 660], ['fariCantiere', 1226, 742], ['ufficioCantiere', 1192, 706, .1], ['bagni', 1196, 738, .1], ['generatore', 1222, 664, .3],
        /* altro cantiere tra il laghetto e il salto in basso */
        ['ufficioCantiere', 812, 756, .08], ['bagni', 852, 752, .08], ['ribaltabile', 772, 800, 1.2], ['generatore', 778, 752, .1], ['fariCantiere', 748, 764], ['fariCantiere', 842, 826], ['tubi', 806, 812, 1.5], ['bobina', 752, 838], ['bobina', 764, 846], ['muletto', 826, 792, .9], ['pallet', 846, 790, .2], ['fusti', 790, 842], ['pallet', 800, 776, 1.4],
        /* container tra il salto in basso e la curva in basso a destra */
        ['contenitore', 1142, 838, .06], ['contenitore', 1180, 848, -.12], ['contenitore', 1212, 812, 1.45], ['contenitore', 1160, 796, .1], ['pallet', 1236, 850, .3], ['muletto', 1190, 818, 2.2],
        /* centro della mappa: la perforazione, con la sua pista sterrata */
        ['trivella', 992, 512, .2], ['compressori', 902, 522, .15], ['serbatoio', 938, 596], ['sfera', 1046, 604], ['ufficioCantiere', 1072, 566, .1], ['contenitore', 1030, 560, .2], ['camion', 1040, 474, -1], ['tubi', 950, 468, .4], ['tubi', 968, 456, .4], ['bobina', 1084, 510], ['bobina', 1094, 520], ['fariCantiere', 1022, 528], ['fariCantiere', 956, 540], ['fusti', 1012, 480], ['bagni', 1106, 548, .1], ['generatore', 962, 486, .5], ['mucchio', 1100, 470], ['mucchio', 880, 470], ['relitto', 850, 590, .7]
      ],
      pts: [[886, 212], [908, 169], [938, 108], [975, 68], [1030, 56], [1082, 85], [1104, 150], [1112, 250], [1121, 345], [1146, 402], [1199, 431], [1258, 416], [1328.8, 382.5], [1359, 361.4], [1392.2, 345.2], [1428.1, 337.2], [1464.8, 340.6], [1498.7, 354.9], [1525.4, 380.1], [1541, 413.4], [1543.9, 450.1], [1537, 486.3], [1526.1, 521.6], [1512.9, 556.1], [1497.5, 589.7], [1481.1, 622.8], [1464.4, 655.8], [1447.5, 688.6], [1430.3, 721.3], [1412.9, 753.9], [1395.4, 786.5], [1378.2, 819.2], [1360.8, 851.7], [1337.5, 880.3], [1306.3, 899.8], [1270.6, 908.7], [1233.7, 910.6], [1196.8, 910.2], [1159.8, 909.8], [1122.9, 909.2], [1085.9, 908.5], [1049, 908], [1012, 907.8], [975.1, 907.8], [938.1, 907.8], [901.2, 908], [864.2, 908.5], [827.3, 909.2], [790.4, 910], [753.4, 911], [716.5, 912], [600, 912], [520, 908], [455, 876], [430, 815], [452, 750], [505, 718], [555, 706], [590, 672], [602, 625], [597.5, 578.3], [597.5, 541.4], [603.4, 505], [618.5, 471.5], [643.4, 444.4], [675.5, 426.4], [711.6, 418.5], [747.1, 408.7], [769.1, 397.7], [797, 373.7], [817.2, 342.8], [835, 310.4], [852.2, 277.7], [869.1, 244.9]].map(q => [790 - q[0], 910 - q[1]]),
      env: { sun: [.68, .8, .04], sunC: [.72, .64, .53], ambS: [.5, .53, .62], ambG: [.4, .36, .33], fog: H(0xf0d9ba), fogR: [92, 278], sky: H(0x8cc3dc), skid: [.1, .1, .13], shSize: 62 },
      road: H(0x444b5a), line: H(0xf3e7cf), edge: H(0xf3e7cf), shoulder: H(0xcfa67a), kA: H(0xa8784e), kB: H(0xb98658), jside: H(0xc99a6b), post: H(0xe2703a),
      flat: H(0xe6c398), flat2: H(0xf0d3ab), steep: H(0xc78f62)
    },
    libeccio: {
      seed: 53, sc: .96, W: 8, LIM: 17.5,
      pts: [[0, 0], [0, 70], [-45, 118], [-110, 105], [-155, 145], [-218, 150], [-262, 108], [-264, 44], [-264, -20], [-228, -70], [-165, -64], [-108, -106], [-38, -104], [0, -58]],
      env: { sun: [-.45, .85, -.45], sunC: [.76, .68, .5], ambS: [.5, .54, .6], ambG: [.36, .38, .3], fog: H(0xd6e6df), fogR: [95, 280], sky: H(0x79bce0), skid: [.3, .22, .15], shSize: 62 },
      road: H(0xcfac7c), line: H(0xb8945f), edge: H(0xf0e2c2), shoulder: H(0xa58a56), kA: H(0x8a6a46), kB: H(0x9b7850), jside: H(0x86a04c), post: H(0xb23a2e),
      flat: H(0x7dab4b), flat2: H(0x90ba56), steep: H(0x9a8a58)
    }
  };
  /* un salto per pista, fatto con cio' che c'e' sul posto. n = campioni di rampa (4 m l'uno), h = altezza del bordo, pw = forma (1 dritta, di piu' = sale alla fine),
     gap = campioni di vuoto, dep = profondita' dell'acqua, lungo = corso d'acqua lungo invece di uno specchio chiuso, petrolio = pozza di greggio e canale = vasca di cemento su misura per il tubo, larghi cosi' oltre la strada.
     Una pista puo' averne piu' d'uno: in quel caso da = punto del giro in cui comincia la rampa; senza da si sceglie da solo il tratto piu' dritto */
  const JUMP = {
    maestrale: { kind: 'travi', n: 7, h: 2.9, pw: 1, gap: 4, dep: 2.6, lungo: 150, water: H(0x2b7f9c), bank: H(0x8d8b84) },
    scirocco: { kind: 'strada', n: 5, h: 2.1, pw: 1.5, gap: 4, dep: 2.1, lungo: 0, water: H(0x35aca8), bank: H(0xb98a52) },
    tramontana: [
      { kind: 'assi', da: .367, n: 5, h: 3, pw: 1, gap: 7, dep: .9, petrolio: 9, lungo: 0, water: H(0x17130f), bank: H(0x5e4733) },
      { kind: 'strada', da: .5445, n: 5, h: 2.6, pw: 1.5, gap: 4, dep: 2.06, canale: 9, lungo: 0, water: H(0xa39b8c), bank: H(0xb7aa98) }
    ],
    libeccio: { kind: 'tronchi', n: 5, h: 2.3, pw: 1.25, gap: 4, dep: 2, lungo: 0, water: H(0x3f93ad), bank: H(0x8f7448) }
  };
  /* ---- curva chiusa ---- */
  const resample = (pts, n) => {
    const M = pts.length, d = [0];
    for (let i = 0; i < M; i++) { const a = pts[i], b = pts[(i + 1) % M]; d.push(d[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
    const L = d[M], N = n || Math.round(L / 4), o = [];
    for (let i = 0, j = 0; i < N; i++) {
      const s = i / N * L; while (d[j + 1] < s) j++;
      const t = (s - d[j]) / (d[j + 1] - d[j] || 1), a = pts[j], b = pts[(j + 1) % M];
      o.push([Q.lerp(a[0], b[0], t), Q.lerp(a[1], b[1], t)]);
    }
    o.L = L; return o;
  };
  /* curvatura con segno del cerchio per tre punti; positiva = sinistra */
  const curv = (a, b, c) => {
    const ux = b[0] - a[0], uz = b[1] - a[1], vx = c[0] - b[0], vz = c[1] - b[1];
    return 2 * (uz * vx - ux * vz) / (Math.hypot(ux, uz) * Math.hypot(vx, vz) * Math.hypot(ux + vx, uz + vz) || 1);
  };
  const spline = (ctl, rmin) => {
    const M = ctl.length, d = [];
    for (let i = 0; i < M; i++) {
      const a = ctl[(i + M - 1) % M], b = ctl[i], c = ctl[(i + 1) % M], e = ctl[(i + 2) % M];
      for (let k = 0; k < 30; k++) {
        const t = k / 30, t2 = t * t, t3 = t2 * t;
        d.push([0, 1].map(j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t3)));
      }
    }
    let p = resample(d);
    for (let it = 0; it < 900; it++) {
      const N = p.length, w = new Float32Array(N); let bad = false;
      for (let i = 0; i < N; i++) if (Math.abs(curv(p[(i + N - 1) % N], p[i], p[(i + 1) % N])) > 1 / (rmin + 1.5)) {
        bad = true; for (let j = -3; j <= 3; j++) w[(i + j + N) % N] = Math.max(w[(i + j + N) % N], .5 - Math.abs(j) * .1);
      }
      if (!bad) break;
      p = p.map((q, i) => {
        if (!w[i]) return q;
        const a = p[(i + N - 1) % N], b = p[(i + 1) % N];
        return [Q.lerp(q[0], (a[0] + b[0]) / 2, w[i]), Q.lerp(q[1], (a[1] + b[1]) / 2, w[i])];
      });
      if (it % 8 === 7) p = resample(p);
    }
    p = resample(p);
    const L = p.L; /* map() crea un nuovo array senza la proprieta' L */
    p.L = L; return p;
  };

  /* rumore a valori, 0..1 */
  const noise = seed => {
    const h = (x, z) => { let n = Math.imul(x, 374761393) + Math.imul(z, 668265263) + seed * 7919; n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 4294967296; };
    return (x, z) => {
      const X = Math.floor(x), Z = Math.floor(z); let u = x - X, v = z - Z; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v);
      return Q.lerp(Q.lerp(h(X, Z), h(X + 1, Z), u), Q.lerp(h(X, Z + 1), h(X + 1, Z + 1), u), v);
    };
  };

  /* ---- elementi di scenario: disegnati nell'origine della trasformazione corrente ---- */
  const WHITE = H(0xf4f1ea), INK = H(0x23262c), STEEL = H(0x7f8790), RUST = H(0x9a5232), WOOD = H(0x8a6848), GLASS = H(0x2f4a63);
  const pick = (l, r) => l[r() * l.length | 0];
  /* cilindro tra due punti qualsiasi */
  const rod = (g, a, b, R, col, n = 4, cap = true, R1 = R) => {
    let wx = b[0] - a[0], wy = b[1] - a[1], wz = b[2] - a[2]; const l = Math.hypot(wx, wy, wz) || 1; wx /= l; wy /= l; wz /= l;
    let ux = Math.abs(wy) > .9 ? 1 : 0, uy = ux ? 0 : 1, uz = 0; /* v = w x u, poi u = v x w: terna destra u, v, w */
    let vx = wy * uz - wz * uy, vy = wz * ux - wx * uz, vz = wx * uy - wy * ux; const m = Math.hypot(vx, vy, vz); vx /= m; vy /= m; vz /= m;
    ux = vy * wz - vz * wy; uy = vz * wx - vx * wz; uz = vx * wy - vy * wx;
    const P = (o, t, r) => { const c = Math.cos(t) * r, s = Math.sin(t) * r; return [o[0] + ux * c + vx * s, o[1] + uy * c + vy * s, o[2] + uz * c + vz * s]; };
    for (let i = 0; i < n; i++) {
      const s = (i + .5) / n * PI2, t = (i + 1.5) / n * PI2, A = P(a, s, R), B = P(a, t, R), C = P(b, t, R1), D = P(b, s, R1);
      g.quad(A, B, C, D, Q.shade(col, i & 1 ? 1 : .94)); if (cap) { g.tri(b, D, C, col); g.tri(a, B, A, col); }
    }
  };
  const gable = (g, y, w, l, h, c, z = 0) => g.loft([[z - l / 2, w / 2, .05, y, y + h], [z + l / 2, w / 2, .05, y, y + h]], c);
  const blob = (g, y, r, h, c) => g.cone(0, y, 0, r * .65, r, h * .4, 7, Q.shade(c, .85)).cone(0, y + h * .4, 0, r, r * .35, h * .6, 7, c);
  const wheels = (g, x, zs, r, w) => { for (const z of zs) for (const s of [-1, 1]) g.wheel(s * x, r, z, r, w, H(0x22242a), H(0xb9b7b0)); };
  const CC = [0xc8432b, 0x2a6fa8, 0x2f8a5b, 0xe39a2d, 0x8c3a35, 0x4a5a6c, 0xd8d4c8, 0x1f5570, 0xb8602e, 0x5b8f9c].map(H);
  /* container lungo x: base y, pareti grecate e porte */
  const CL = 6.02, CW = 2.45, CH = 2.6, CP = 12.2; /* container corti; CP = posto che ne tiene due in fila */
  const container = (g, y, c, top = true, poco = false, porte = true) => { /* senza fondo, e senza tetto se ne ha un altro sopra; poco = meno pezzi, per quelli lontani; porte = false se un altro container le nasconde */
    const X = CL / 2, Z = CW / 2, Y = y + CH - .06, d = Q.shade(c, .8), b = Q.shade(c, .68), u = Q.shade(c, 1.1), k = g.m ? Math.abs(Math.round(g.m[12] * 3.1 + g.m[14] * 7.7 + y * 5)) : 0;
    const F = (s, x0, x1, y0, y1, e, q) => { const z = s * (Z + e), P = [[x0, y + y0, z], [x1, y + y0, z], [x1, y + y1, z], [x0, y + y1, z]]; if (s > 0) g.quad(P[0], P[1], P[2], P[3], q); else g.quad(P[1], P[0], P[3], P[2], q); }; /* riquadri sui fianchi, sulle teste e sul tetto */
    const E = (s, z0, z1, y0, y1, e, q) => { const x = s * (X + e), P = [[x, y + y0, z0], [x, y + y0, z1], [x, y + y1, z1], [x, y + y1, z0]]; if (s < 0) g.quad(P[0], P[1], P[2], P[3], q); else g.quad(P[1], P[0], P[3], P[2], q); };
    const T = (x0, x1, z0, z1, e, q) => g.quad([x0, Y + e, z1], [x1, Y + e, z1], [x1, Y + e, z0], [x0, Y + e, z0], q), H1 = CH - .06, n = poco ? 4 : 7, w = (CL - .5) / n;
    for (const s of [-1, 1]) {
      F(s, -X, X, 0, H1, 0, c); for (let i = 0; i < n; i++) F(s, -X + .25 + (i + .3) * w, -X + .25 + (i + .78) * w, .2, H1 - .17, .015, d); F(s, -X, X, 0, .16, .03, b); F(s, -X, X, H1 - .13, H1, .03, b); for (const v of [-1, 1]) F(s, v > 0 ? X - .17 : -X, v > 0 ? X : -X + .17, 0, H1, .035, b);
      if (!poco) { const x0 = k % 3 === 0 ? -2.7 : k % 3 === 1 ? -.4 : -1.55; if (k % 5) { F(s, x0, x0 + 3.1, 1.2, 1.95, .035, WHITE); F(s, x0 + .2, x0 + 2.3, 1.62, 1.8, .045, b); F(s, x0 + .2, x0 + 2.8, 1.34, 1.46, .045, d); } F(s, 1.4, 2.7, 2.06, 2.28, .035, WHITE); if (k % 4 === 1) { F(s, -2.3, -1.6, .2, .62, .035, RUST); F(s, 1.5, 1.9, .2, .9, .035, RUST); } for (const v of [-1, 1]) for (const h of [0, H1 - .2]) F(s, v > 0 ? X - .24 : -X, v > 0 ? X : -X + .24, h, h + .2, .05, ZINCO); }
      E(s, -Z, Z, 0, H1, 0, c);
    }
    for (const z of [-.95, -.35, .25]) E(1, z, z + .36, .2, H1 - .17, .015, d); E(1, -Z, Z, 0, .16, .03, b); E(1, -Z, Z, H1 - .13, H1, .03, b); /* testa chiusa */
    if (porte) { E(-1, -Z, Z, 0, .14, .03, b); E(-1, -Z, Z, H1 - .13, H1, .03, b); E(-1, -.05, .05, .1, H1 - .1, .03, INK); for (const s of [-1, 1]) { for (const q of [.3, .84]) E(-1, s * q - .045, s * q + .045, .12, H1 - .12, .06, ZINCO); E(-1, s * .57 - .3, s * .57 + .3, 1.02, 1.12, .075, ZINCO); E(-1, s > 0 ? Z - .15 : -Z, s > 0 ? Z : -Z + .15, 0, H1, .04, b); if (!poco) for (const h of [.4, 1.2, 2]) E(-1, s * 1.05 - .1, s * 1.05 + .1, h, h + .13, .06, STEEL); } if (!poco) E(-1, .36, .78, 1.5, 1.9, .05, WHITE); }
    if (top) { T(-X, X, -Z, Z, 0, u); for (let i = 0; i < n; i++) T(-X + .35 + i * w, -X + .35 + (i + .5) * w, -Z + .14, Z - .14, .02, Q.shade(c, 1.2)); for (const s of [-1, 1]) T(-X, X, s > 0 ? Z - .1 : -Z, s > 0 ? Z : -Z + .1, .03, d); if (!poco) { for (const s of [-1, 1]) for (const v of [-1, 1]) T(s > 0 ? X - .25 : -X, s > 0 ? X : -X + .25, v > 0 ? Z - .25 : -Z, v > 0 ? Z : -Z + .25, .045, ZINCO); if (k % 3 === 1) T(-2.4, -1.5, -.5, .2, .035, RUST); } }
  };
  const disco = (g, x, y, z, R, n, c, k = 0) => { for (let i = 0; i < n; i++) { const a = i / n * PI2, b = (i + 1) / n * PI2; g.tri([x, y, z], [x + Math.cos(a) * R, y + Math.sin(a) * R, z], [x + Math.cos(b) * R, y + Math.sin(b) * R, z], c, k); } };
  const ROSSO = H(0xd2342a), GIALLO = H(0xf6bf2a), GOMMA = H(0x2a2c31), CANTIERE = H(0xf0a52a);
  /* ---- pezzi comuni dei modelli. Quelli piatti guardano verso +z: con() li sposta e li gira ---- */
  const CEM = H(0xb7aa98), FERRO_ = H(0x8d5a3c), FL_ = H(0xe2703a), QUAD = (x, y, q) => [.15 + x, 1.75 + y * .6 + q * .8, .62 - y * .8 + q * .6], /* piano del quadrante: x a destra, y in su, q verso chi guarda */ PANNA = H(0xf4efe6), ZINCO = H(0xc9ccd0), SCURO = H(0x33363d), LUCE = H(0xffe2a0);
  const con = (g, x, y, z, a, f, sx = 1, sy = 1, sz = 1) => { const m = g.m, s = Q.M.trs(x, y, z, a, 0, 0, sx, sy, sz); g.m = m ? Q.M.mul(m, s) : s; f(); g.m = m; };
  /* numeri casuali propri del modello, presi dalla posizione: non spostano il resto dello scenario */
  const mio = g => Q.rng(g.m ? 1 + Math.abs(Math.round(g.m[12] * 13.7 + g.m[14] * 91.3)) : 7);
  const doppio = (g, a, b, c, k) => (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]) >= 0 ? g.tri(a, b, c, k) : g.tri(a, c, b, k); /* foglie e lembi: si vedono da tutte e due le parti, con la luce da sopra */
  const finestra = (g, w, h, c = PANNA, lit = 0) => g.box(0, -.07, 0, w + .2, h + .14, .1, c).box(0, 0, .04, w, h, .08, lit ? LUCE : GLASS, lit).box(0, 0, .07, .07, h, .07, c).box(0, h * .56, .07, w, .07, .07, c).box(0, -.15, .13, w + .34, .09, .28, Q.shade(c, .88));
  const porta = (g, w, h, c, tel = PANNA) => { const d = Q.shade(c, .8); g.box(0, 0, 0, w + .26, h + .13, .12, tel).box(0, 0, .04, w, h, .12, c).box(0, h * .55, .09, w * .64, h * .34, .06, d).box(0, h * .1, .09, w * .64, h * .34, .06, d).box(w * .39, h * .46, .13, .09, .09, .1, ZINCO); };
  const portone = (g, w, h, c, tel, n = 9) => { g.box(0, 0, 0, w + .5, h + .28, .14, tel).box(0, 0, .05, w, h, .14, Q.shade(c, .8)); for (let i = 0; i < n; i++) g.box(0, .1 + i * (h - .1) / n, .11, w, h / n * .34, .09, Q.shade(c, i & 1 ? 1.12 : 1)); g.box(0, 0, .15, w, .16, .08, GIALLO); };
  const grecata = (g, w, h, n, c, d = .2) => { for (let i = 0; i < n; i++) g.box(-w / 2 + (i + .5) * w / n, 0, 0, w / n * .48, h, d, c); };
  /* assi verticali accostate */
  const assi = (g, w, h, n, c, d = .05) => { for (let i = 0; i < n; i++) { const a = -w / 2 + i * w / n + .03, b = -w / 2 + (i + 1) * w / n - .03; g.quad([a, 0, d], [b, 0, d], [b, h, d], [a, h, d], Q.shade(c, [1, .9, 1.06, .95][i * 7 % 4])); } };
  const scaletta = (g, y0, y1, w = .6, c = ZINCO) => { for (const s of [-1, 1]) rod(g, [s * w / 2, y0, 0], [s * w / 2, y1, 0], .05, c, 4, false); for (let y = y0 + .3; y < y1; y += .5) rod(g, [-w / 2, y, 0], [w / 2, y, 0], .04, c, 3, false); };
  const ringhiera = (g, P, h, c) => { const su = (p, k) => [p[0], p[1] + k, p[2]]; P.forEach((p, i) => { rod(g, p, su(p, h), .05, c, 4, false); if (i) for (const k of [h * .52, h]) rod(g, su(P[i - 1], k), su(p, k), .045, c, 4, false); }); };
  const giroP = (x, y, z, R, n, a0 = 0, a1 = PI2) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [x + Math.cos(a) * R, y, z + Math.sin(a) * R]; });
  /* tetto a due falde con giunti, colmo e gronde; filari = file di tegole invece dei giunti */
  const tetto = (g, y, w, l, h, c, n, filari = false) => {
    gable(g, y, w, l, h, c); const u = Q.shade(c, 1.14), d = Q.shade(c, .86);
    for (const s of [-1, 1]) {
      if (filari) for (let i = 0; i < n; i++) { const k = (i + .5) / n; rod(g, [s * w / 2 * k, y + h * (1 - k) + .03, -l / 2], [s * w / 2 * k, y + h * (1 - k) + .03, l / 2], .1, i & 1 ? u : d, 4, true); }
      else for (let i = 0; i <= n; i++) { const z = -l / 2 + .05 + i * (l - .1) / n; rod(g, [s * .08, y + h + .02, z], [s * (w / 2 + .02), y + .05, z], .07, u, 4, false); }
      g.box(s * (w / 2 + .06), y - .14, 0, .22, .2, l, PANNA);
    }
    g.box(0, y + h - .05, 0, .55, .16, l + .06, u);
  };
  /* roccia irregolare ad anelli: P = [quota, raggio] dal basso, C = un colore per fascia */
  const masso = (g, q, x, y, z, P, n, C, jit = .16, cima = null) => {
    const lob = Array.from({ length: n }, () => 1 + jit * (q() * 2 - 1)), o = q() * 6, V = P.map(([h, R], k) => lob.map((l, i) => { const a = o + (i + (q() - .5) * .25) / n * PI2, e = R * (l + (q() - .5) * jit * .5); return [x + Math.cos(a) * e, y + h + (k && k < P.length - 1 ? (q() - .5) * jit * R * .35 : 0), z + Math.sin(a) * e]; }));
    for (let k = 0; k + 1 < V.length; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n; g.quad(V[k][j], V[k][i], V[k + 1][i], V[k + 1][j], Q.shade(C[k % C.length], .93 + q() * .13)); }
    const T = V[V.length - 1], m = [0, 1, 2].map(a => T.reduce((s, v) => s + v[a], 0) / n); m[1] += P[P.length - 1][1] * .08; for (let i = 0; i < n; i++) g.tri(m, T[(i + 1) % n], T[i], cima || Q.shade(C[C.length - 1], 1.1));
  };
  /* cabina: vetri, montanti, tetto, lampeggiante; x,y,z = centro in basso */
  const cabina = (g, x, y, z, w, h, l, c) => { g.box(x, y, z, w - .08, h, l - .08, GLASS).box(x, y, z, w, h * .3, l, c).box(x, y + h, z, w + .14, .14, l + .2, c).box(x, y + h + .14, z - l * .15, w * .6, .06, l * .4, Q.shade(c, .8)); for (const a of [-1, 1]) for (const b of [-1, 1]) g.box(x + a * (w / 2 - .05), y, z + b * (l / 2 - .05), .11, h, .11, c); g.box(x, y + h * .62, z + l / 2, w, .07, .06, c).cone(x + w * .25, y + h + .14, z - l * .2, .13, .1, .24, 6, H(0xff9a2a), 1); for (const a of [-1, 1]) g.box(x + a * (w / 2 + .18), y + h * .66, z + l / 2 - .05, .2, .28, .06, INK); g.box(x, y + h - .1, z + l / 2 + .1, w * .7, .12, .12, H(0xffe2a0), 1); };
  const corrimano = (g, x, y, z0, z1, c) => { rod(g, [x, y + .5, z0], [x, y + .5, z1], .04, c, 4, false); for (let i = 0; i < 4; i++) { const z = Q.lerp(z0, z1, i / 3); rod(g, [x, y, z], [x, y + .5, z], .035, c, 4, false); } };
  const pistone = (g, a, b, R) => { const m = [0, 1, 2].map(i => Q.lerp(a[i], b[i], .58)); rod(g, a, m, R, H(0x33363d), 7); rod(g, m, b, R * .55, H(0xd5d8da), 6); };
  const perno = (g, x, y, z, w, R) => rod(g, [x - w, y, z], [x + w, y, z], R, H(0x33363d), 8);
  /* cabina di un camion, fronte verso +z, centro in z; occupa 2,4 x 2,3 e arriva a 3,2 */
  const motrice = (g, z, c, alto = true) => {
    const d = Q.shade(c, .8), f = z + 1.15; g.box(0, .55, z, 2.34, .5, 2.2, SCURO).box(0, 1, z, 2.4, 1.15, 2.3, c).box(0, 2.1, z - .06, 2.28, .95, 2.06, GLASS).box(0, 3.03, z - .05, 2.44, .16, 2.3, c).box(0, 2.93, f + .02, 2.3, .12, .34, d);
    for (const s of [-1, 1]) { for (const b of [-1.08, 0, 1.02]) g.box(s * 1.14, 2.1, z + b - .03, .12, .95, .12, c); g.box(s * .78, .98, f + .02, .48, .28, .1, LUCE, 1).box(s * 1.08, .98, f + .02, .12, .28, .1, H(0xff9a2a), 1).box(s * 1.42, 2, f - .1, .14, .62, .26, INK).box(s * 1.3, 2.5, f - .1, .2, .06, .06, INK).box(s * 1.21, 1.72, z + .1, .05, .08, .24, ZINCO).box(s * 1.21, .45, z + .55, .1, .1, .7, ZINCO).box(s * 1.21, 1.1, z, .03, .1, 2.2, d); rod(g, [s * .55, 2.16, f - .1], [s * .15, 2.5, f - .1], .025, INK, 3, false); }
    for (let i = 0; i < 4; i++) g.box(0, 1.2 + i * .19, f + .01, 1.3, .1, .06, i & 1 ? SCURO : ZINCO); g.box(0, .5, f + .06, 2.44, .34, .2, d).box(0, .58, f + .17, .6, .16, .03, WHITE);
    if (alto) g.frus(0, 3.19, z - .15, 2.2, 1.7, 2.1, .5, .55, c, 0, 0, -.45); for (const s of [-.8, 0, .8]) g.box(s, 3.19, z + .9, .2, .1, .14, LUCE, 1); rod(g, [1.05, 1, z - 1.3], [1.05, 3.5, z - 1.3], .1, ZINCO, 7);
  };
  /* ---- pezzi da capannone: pannelli di cemento prefabbricati, finestre a nastro, portone da carico con pensilina ---- */
  const pannelli = (g, w, h, n, c) => { const q = w / n; for (let i = 0; i < n; i++) { const x = -w / 2 + (i + .5) * q, k = Q.shade(c, [1, .95, 1.03][i * 5 % 3]); g.box(x, 0, 0, q - .09, h * .46, .1, k).box(x, h * .46 + .07, 0, q - .09, h * .54 - .07, .1, Q.shade(k, 1.03)); } };
  const nastro = (g, w, h, n, c = SCURO) => { g.box(0, -.1, 0, w + .2, h + .2, .12, c).box(0, 0, .05, w, h, .08, GLASS); for (let i = 1; i < n; i++) g.box(-w / 2 + i * w / n, 0, .08, .08, h, .08, c); g.box(0, h * .5, .08, w, .06, .07, c); for (let i = 0; i < n; i += 3) g.box(-w / 2 + (i + .5) * w / n, .08, .07, w / n - .2, h * .4, .07, H(0x86a9bd)); };
  const carico = (g, w, h, c, tetto_ = ZINCO) => {
    g.box(0, 0, 0, w + .6, h + .3, .16, SCURO).box(0, 0, .06, w, h, .14, c); for (let i = 1; i < 5; i++) g.box(0, i * h / 5 - .03, .1, w, .07, .1, Q.shade(c, .74)); for (let i = -1; i <= 1; i++) g.box(i * w * .3, h * .64, .1, w * .17, h * .11, .1, GLASS); g.box(0, .25, .12, .5, .1, .1, INK);
    for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) g.box(s * (w / 2 + .16), i * .36, .12, .26, .36, .16, i & 1 ? INK : GIALLO); rod(g, [s * (w / 2 + .1), h + .95, .1], [s * (w / 2 + .1), h + .5, .75], .045, SCURO, 4, false); }
    g.box(0, h + .4, .43, w + .9, .12, .8, tetto_).box(0, h + .34, .83, w + .9, .24, .08, Q.shade(tetto_, .8));
  };
  /* parapetto attorno a un tetto piano, con copertina in lamiera */
  const parapetto = (g, y, w, l, h, c, cima) => { for (const s of [-1, 1]) g.box(s * (w / 2 - .14), y, 0, .28, h, l, c).box(s * (w / 2 - .14), y + h, 0, .4, .1, l + .12, cima).box(0, y, s * (l / 2 - .14), w - .5, h, .28, c).box(0, y + h, s * (l / 2 - .14), w - .5, .1, .4, cima); };

  /* ---- cartelli e oggettini: fronte verso +z (chi arriva); urtati volano via ---- */
  const pal = (g, h) => rod(g, [0, -.2, 0], [0, h, 0], .09, STEEL, 5);
  const freccia = (g, s, x, y, z, k, c) => g.quad([x - s * k, y, z], [x, y + k, z], [x + s * k * .55, y + k, z], [x - s * k * .45, y, z], c).quad([x - s * k, y, z], [x - s * k * .45, y, z], [x + s * k * .55, y - k, z], [x, y - k, z], c);
  const curva = s => g => { for (const x of [-.8, .8]) { rod(g, [x, -.2, -.06], [x, 1.2, -.06], .08, STEEL, 4); } g.box(0, .95, -.06, 2.7, 1.35, .1, WHITE); for (const x of [-.75, .1, .95]) freccia(g, s, x * (s > 0 ? 1 : -1) * s, 1.62, .01, .5, ROSSO); };
  const PR = {
    curvaS: curva(1), curvaD: curva(-1),
    pericolo(g) { pal(g, 2.2); doppio(g, [-1.12, 1.66, .05], [1.12, 1.66, .05], [0, 3.6, .05], STEEL); g.tri([-1.05, 1.7, .08], [1.05, 1.7, .08], [0, 3.5, .08], ROSSO).tri([-.7, 1.9, .12], [.7, 1.9, .12], [0, 3.08, .12], WHITE).box(0, 2.28, .1, .16, .5, .06, INK).box(0, 2.02, .1, .16, .16, .06, INK).box(0, 1.95, -.05, .9, .1, .08, ZINCO).box(0, 2.5, -.05, .5, .1, .08, ZINCO); },
    salto(g) { pal(g, 1.6); for (const k of [1, -1]) con(g, 0, 0, k > 0 ? .03 : 0, k > 0 ? 0 : Math.PI, () => g.quad([0, 1.22, 0], [1.33, 2.55, 0], [0, 3.88, 0], [-1.33, 2.55, 0], k > 0 ? ZINCO : STEEL)); g.quad([0, 1.3, .06], [1.25, 2.55, .06], [0, 3.8, .06], [-1.25, 2.55, .06], INK).quad([0, 1.46, .09], [1.09, 2.55, .09], [0, 3.64, .09], [-1.09, 2.55, .09], GIALLO).tri([-.7, 2.1, .13], [.05, 2.1, .13], [.05, 2.55, .13], INK).quad([.42, 2.1, .13], [.8, 2.1, .13], [.8, 2.28, .13], [.42, 2.28, .13], INK); rod(g, [.12, 2.78, .13], [.5, 2.98, .13], .05, INK, 3); rod(g, [.5, 2.98, .13], [.78, 2.62, .13], .05, INK, 3); for (const y of [2, 3]) g.box(0, y, -.06, .9, .1, .08, ZINCO); },
    limite(g) { pal(g, 2.2); con(g, 0, 0, 0, Math.PI, () => disco(g, 0, 2.6, 0, 1, 16, STEEL)); disco(g, 0, 2.6, .03, 1, 16, ZINCO); disco(g, 0, 2.6, .06, .94, 16, ROSSO); disco(g, 0, 2.6, .09, .7, 16, WHITE); for (const x of [-.3, .3]) { g.box(x, 2.25, .1, .38, .1, .04, INK).box(x, 2.85, .1, .38, .1, .04, INK).box(x + .15, 2.25, .1, .1, .7, .04, INK).box(x - .15, x > 0 ? 2.25 : 2.55, .1, .1, x > 0 ? .7 : .35, .04, INK); } g.box(-.3, 2.52, .1, .38, .1, .04, INK).box(0, 2.3, -.06, .8, .1, .08, ZINCO).box(0, 2.85, -.06, .8, .1, .08, ZINCO); },
    direzione(g) { for (const x of [-1.1, 1.1]) { rod(g, [x, -.2, -.08], [x, 3.05, -.08], .09, STEEL, 6); g.cone(x, -.05, -.08, .22, .16, .16, 7, CEM); } for (const [y, s, c] of [[2.15, 1, H(0x2a5fa0)], [1.25, -1, H(0x2d7a4a)]]) { g.box(0, y, 0, 3, .74, .1, WHITE).box(-s * .03, y + .06, .03, 2.9, .62, .08, c); doppio(g, [s * 1.5, y, 0], [s * 2.12, y + .37, 0], [s * 1.5, y + .74, 0], WHITE); const T = [[s * 1.42, y + .07, .075], [s * 1.98, y + .37, .075], [s * 1.42, y + .67, .075]]; g.tri(T[0], s > 0 ? T[1] : T[2], s > 0 ? T[2] : T[1], c); g.box(-s * .3, y + .4, .07, 1.7, .12, .03, WHITE).box(-s * .5, y + .2, .07, 1.2, .1, .03, WHITE).box(s * 1, y + .26, .07, .3, .22, .03, GIALLO); } },
    lavori(g) { for (const s of [-1, 1]) { rod(g, [s * .7, 0, .3], [s * .1, 1.5, 0], .06, INK, 4); rod(g, [s * .7, 0, -.4], [s * .1, 1.5, 0], .06, INK, 4); g.box(s * .7, 0, -.05, .3, .14, 1, SCURO); } rod(g, [-.45, .6, -.2], [.45, .6, -.2], .04, INK, 4); doppio(g, [-1.02, .45, .33], [1.02, .45, .33], [0, 2.2, .18], ZINCO); g.tri([-.95, .5, .36], [.95, .5, .36], [0, 2.1, .22], ROSSO).tri([-.62, .68, .4], [.62, .68, .4], [0, 1.74, .29], GIALLO).tri([-.3, .78, .43], [.34, .78, .43], [.08, 1.05, .4], INK).box(-.08, 1.02, .38, .12, .3, .04, INK).box(-.08, 1.34, .36, .14, .13, .05, INK).box(0, 2.1, 0, .3, .1, .3, INK).cone(0, 2.2, 0, .15, .12, .24, 7, H(0xff9a2a), 1); },
    transenna(g) { for (const s of [-1.2, 1.2]) { g.box(s, 0, 0, .18, .14, .95, SCURO); rod(g, [s, .1, .38], [s, 1.2, .03], .05, ZINCO, 4); rod(g, [s, .1, -.38], [s, 1.2, -.03], .05, ZINCO, 4); g.cone(s, 1.2, 0, .13, .11, .2, 7, H(0xff9a2a), 1); } for (const y of [.45, .9]) { g.box(0, y - .03, 0, 3.08, .32, .07, ZINCO); for (let i = 0; i < 6; i++) g.box(-1.25 + i * .5, y, 0, .5, .26, .11, i & 1 ? WHITE : ROSSO); } },
    paletto(g) { g.box(0, -.1, 0, .2, 1.05, .14, WHITE).frus(0, .95, 0, .2, .14, .16, .06, .14, WHITE).box(0, .68, 0, .22, .24, .16, INK).box(0, .73, .09, .12, .14, .03, H(0xff8a3a), 1).box(0, .73, -.09, .12, .14, .03, WHITE).box(0, -.1, 0, .32, .14, .26, CEM); },
    pietra(g) { g.frus(0, -.1, 0, .6, .4, .5, .3, .2, H(0xc4c1b6)).box(0, .1, 0, .5, .55, .3, H(0xdeddd6)).frus(0, .65, 0, .5, .3, .34, .2, .24, ROSSO).box(0, .44, .16, .3, .08, .03, INK).box(-.07, .2, .16, .07, .18, .03, INK).box(.08, .2, .16, .12, .18, .03, INK); },
    cono(g) { g.box(0, 0, 0, .72, .07, .72, INK).cone(0, .07, 0, .31, .27, .1, 9, H(0xe0561c)).cone(0, .17, 0, .26, .2, .2, 9, H(0xff6a2a)).cone(0, .37, 0, .205, .16, .15, 9, WHITE).cone(0, .52, 0, .155, .115, .15, 9, H(0xff6a2a)).cone(0, .67, 0, .115, .08, .13, 9, WHITE).cone(0, .8, 0, .075, .045, .18, 9, H(0xff6a2a), 0, INK); },
    barile(g) { const c = H(0x2f77a8); g.cone(0, 0, 0, .42, .42, 1.15, 12, c, 0, H(0x3d8abd)); for (const y of [0, .36, .74, 1.09]) g.cone(0, y, 0, .46, .46, .07, 12, Q.shade(c, .72)); g.cone(.2, 1.15, .1, .07, .07, .05, 6, ZINCO).cone(-.18, 1.15, -.12, .05, .05, .04, 6, ZINCO).box(0, .46, .41, .34, .25, .04, GIALLO).tri([-.1, .5, .435], [.1, .5, .435], [0, .68, .435], INK); },
    bariler(g) { g.cone(0, 0, 0, .42, .42, 1.15, 12, RUST, 0, H(0x8a4a2c)); for (const y of [0, .36, .74, 1.09]) g.cone(0, y, 0, .46, .46, .07, 12, H(0x7a3f26)); g.cone(.2, 1.15, .1, .07, .07, .05, 6, INK).box(.08, .1, .41, .3, .2, .03, H(0xc07a4c)).box(-.14, .5, .4, .22, .18, .03, H(0xc07a4c)).box(0, .82, .41, .4, .2, .03, H(0x6e3820)); },
    cassa(g) { const q = (x, z, s, h, c) => { const d = Q.shade(c, .78); g.box(x, 0, z, s, h, s, d, 0, c); for (const a of [0, 1, 2, 3]) con(g, x, 0, z, a * Math.PI / 2, () => { for (let i = 0; i < 3; i++) g.box(0, .07 + i * (h - .1) / 3, s / 2, s * .8, (h - .1) / 3 - .05, .06, c); for (const k of [-1, 1]) g.box(k * (s / 2 - .07), 0, s / 2 + .02, .14, h, .08, WOOD); rod(g, [-s / 2 + .14, .1, s / 2 + .05], [s / 2 - .14, h - .1, s / 2 + .05], .05, WOOD, 4, false); }); for (let i = 0; i < 4; i++) g.box(x - s / 2 + (i + .5) * s / 4, h, z, s / 4 - .05, .05, s, Q.shade(c, i & 1 ? 1.1 : 1.02)); }; q(0, 0, 1.1, .95, H(0xb98a55)); q(1.15, .25, .8, .7, H(0xa87a48)); },
    gomme(g) { for (let i = 0; i < 3; i++) { const x = i & 1 ? .06 : -.04, y = i * .34; g.cone(x, y, 0, .5, .57, .09, 12, GOMMA).cone(x, y + .09, 0, .57, .57, .12, 12, H(0x23252a)).cone(x, y + .21, 0, .57, .48, .1, 12, GOMMA, 0, H(0x3a3d44)).cone(x, y + .31, 0, .3, .3, .012, 10, H(0x15161a)); for (let k = 0; k < 6; k++) { const a = k / 6 * PI2 + i * .5; g.box(x + Math.cos(a) * .565, y + .1, Math.sin(a) * .565, .07, .1, .07, H(0x44474e)); } } },
    balletta(g) { const c = H(0xe0bc58); g.box(0, 0, 0, 1.5, .8, .85, c, 0, H(0xe8c868)); for (const x of [-.38, .38]) g.box(x, -.01, 0, .05, .83, .88, H(0xa8763a)); for (let i = 0; i < 9; i++) { const a = -.66 + i * .165, h = .1 + i * 37 % 5 * .12, s = i & 1 ? 1 : -1; g.box(a, h, s * .43, .13, .05, .05, Q.shade(c, i % 3 ? .84 : 1.1)); doppio(g, [a, .8, (i % 4 - 1.5) * .2], [a + .05, .8, (i % 4 - 1.5) * .2], [a + .09 * s, .93, (i % 4 - 1.5) * .22], Q.shade(c, .92)); } },
    zucche(g) { for (const [x, z, s] of [[0, 0, .5], [.9, .3, .38], [-.7, .5, .32]]) { for (let i = 0; i < 8; i++) { const a = i / 8 * PI2, u = Math.cos(a) * s * .42, v = Math.sin(a) * s * .42; g.cone(x + u, 0, z + v, s * .4, s * .6, s * .5, 6, i & 1 ? H(0xe5812a) : H(0xd97322)).cone(x + u, s * .5, z + v, s * .6, s * .2, s * .5, 6, i & 1 ? H(0xf09236) : H(0xe5812a)); } rod(g, [x, s * .85, z], [x + .06, s * 1.3, z + .04], .06, H(0x4f7f3f), 5, true, .04); for (const k of [-1, 1]) doppio(g, [x, s * 1.02, z], [x + k * s * .7, s * 1.08, z + .12], [x + k * s * .5, s * .98, z - s * .5], H(0x5f9444)); } },
    bidoni(g) { for (const [x, z] of [[-.4, 0], [.4, .2]]) { g.cone(x, 0, z, .3, .3, .7, 11, H(0xc9d0d5)).cone(x, .7, z, .3, .17, .2, 11, H(0xb7bfc6)).cone(x, .9, z, .17, .17, .06, 11, H(0xa9b1b8)).cone(x, .95, z, .21, .21, .09, 11, H(0xdde2e6)).cone(x, 1.04, z, .09, .07, .06, 7, H(0xb7bfc6)); for (const y of [0, .62]) g.cone(x, y, z, .32, .32, .06, 11, H(0xa9b1b8)); for (const s of [-1, 1]) g.box(x + s * .28, .7, z, .07, .2, .12, H(0x9aa2a9)); } },
    posta(g) { const c = H(0xb23a2e); g.box(0, -.1, 0, .14, 1.3, .14, WOOD).box(0, -.1, 0, .34, .12, .34, CEM).box(0, 1.05, .1, .3, .1, .6, WOOD).box(0, 1.15, .1, .42, .26, .75, c); con(g, 0, 1.41, .1, 0, () => { for (let i = 0; i < 5; i++) { const a = Math.PI * i / 5, b = Math.PI * (i + 1) / 5; g.quad([Math.cos(a) * .21, Math.sin(a) * .19, .375], [Math.cos(a) * .21, Math.sin(a) * .19, -.375], [Math.cos(b) * .21, Math.sin(b) * .19, -.375], [Math.cos(b) * .21, Math.sin(b) * .19, .375], Q.shade(c, .95 + i * .03)).tri([0, 0, .375], [Math.cos(a) * .21, Math.sin(a) * .19, .375], [Math.cos(b) * .21, Math.sin(b) * .19, .375], Q.shade(c, .8)); } }); g.box(0, 1.2, .48, .3, .22, .03, Q.shade(c, .75)).box(0, 1.34, .51, .1, .05, .05, ZINCO).box(.24, 1.3, 0, .04, .4, .06, GIALLO).box(.24, 1.56, .06, .04, .14, .18, GIALLO); },
    teschio(g) { const c = H(0xf3ead6), d = H(0xd9cdb2); g.box(0, -.1, 0, .16, 1.5, .16, WOOD).box(0, .95, 0, .7, .12, .1, WOOD).frus(0, 1.2, .16, .24, .2, .4, .26, .3, d).frus(0, 1.46, .16, .36, .24, .58, .32, .26, c).frus(0, 1.72, .14, .58, .32, .44, .24, .14, c); for (const s of [-1, 1]) { g.box(s * .17, 1.55, .32, .13, .13, .04, INK).box(s * .06, 1.24, .27, .05, .1, .04, INK); rod(g, [s * .24, 1.72, .14], [s * .62, 1.78, .12], .085, d, 6, true, .06); rod(g, [s * .62, 1.78, .12], [s * .88, 2.1, .1], .06, c, 6, true, .015); } for (let i = 0; i < 4; i++) g.box(-.08 + i * .053, 1.15, .24, .035, .07, .04, WHITE); },
    conetto(g) { g.box(0, 0, 0, .5, .05, .5, INK).cone(0, .05, 0, .2, .145, .2, 8, H(0xff6a2a)).cone(0, .25, 0, .145, .105, .13, 8, WHITE).cone(0, .38, 0, .105, .04, .22, 8, H(0xff6a2a), 0, INK); },
    tanica(g) { for (const [x, z, c] of [[-.3, 0, H(0xc8432b)], [.28, .12, H(0x4f7f3a)]]) g.box(x, 0, z, .24, .62, .46, c).box(x, .12, z, .27, .36, .3, Q.shade(c, .82)).box(x, .68, z - .05, .08, .07, .3, INK).cone(x, .62, z + .17, .05, .05, .1, 6, ZINCO); },
    assi(g) { for (let i = 0; i < 5; i++) con(g, (i - 2) * .3, .02 + (i & 1) * .07, (i % 3) * .1, (i - 2) * .09 + .1, () => g.box(0, 0, 0, .24, .07, 2.1 - (i % 3) * .3, i & 1 ? H(0xa8845f) : H(0x967350))); g.box(.1, .1, -.5, 1.5, .1, .16, WOOD); },
    ossetti(g) { const c = H(0xf3ead6), d = H(0xe0d5bb), osso = (x, z, a, l) => con(g, x, .07, z, a, () => { rod(g, [0, 0, -l], [0, 0, l], .055, c, 5, false); for (const s of [-1, 1]) for (const u of [-.06, .06]) g.box(u, -.07, s * l, .1, .13, .12, d); }); osso(-.5, .1, .5, .42); osso(.35, -.45, 2, .5); osso(.6, .5, 1.1, .32); con(g, 0, 0, .25, .5, () => { g.frus(0, 0, 0, .4, .5, .28, .34, .3, c).frus(0, 0, .34, .24, .3, .18, .22, .2, d); for (const s of [-1, 1]) { g.box(s * .11, .14, .25, .1, .1, .04, INK); rod(g, [s * .15, .24, -.05], [s * .42, .4, -.1], .05, d, 5, true, .02); } }); for (let i = 0; i < 3; i++) { const z = -.6 - i * .16; rod(g, [-.15, .05, z], [-.3, .34, z], .035, c, 4, false); rod(g, [-.3, .34, z], [-.05, .5, z], .03, c, 4, false); } },
    staccionata(g) { for (const z of [-1.7, 0, 1.7]) { const h = 1.25 + z * .03; g.box(0, -.2, z, .17, h, .17, WOOD).frus(0, h - .2, z, .17, .17, .05, .05, .1, Q.shade(WOOD, 1.15)).box(.1, .8, z, .05, .05, .05, INK).box(.1, .4, z, .05, .05, .05, INK); } for (const y of [.38, .8]) { rod(g, [.1, y, -2], [.1, y + .06, -.03], .08, H(0xa8845f), 5); rod(g, [.13, y + .03, 0], [.13, y + .01, 2], .07, H(0x967350), 5); } }
  };
  /* sfera a fasce, centrata in x y z */
  const palla = (g, x, y, z, R, c, n = 8, m = 5) => { for (let i = 0; i < m; i++) { const a = Math.PI * (i / m - .5), b = Math.PI * ((i + 1) / m - .5); g.cone(x, y + Math.sin(a) * R, z, Math.max(.001, Math.cos(a) * R), Math.max(.001, Math.cos(b) * R), (Math.sin(b) - Math.sin(a)) * R, n, Q.shade(c, .94 + i / m * .12)); } };
  const S = {
    /* ---- strutture nuove ---- */
    ufficio(g) {
      for (const [y, c] of [[0, H(0xe8e4d8)], [2.7, H(0x2f77a8)]]) {
        const d = Q.shade(c, .86); g.box(0, y, 0, 12, 2.6, 4.6, d, 0, H(0xb8bcbf)).box(0, y, 0, 12.1, .2, 4.7, SCURO).box(0, y + 2.45, 0, 12.16, .16, 4.76, PANNA); con(g, 0, y + .2, -2.3, Math.PI, () => grecata(g, 12, 2.25, 26, c)); for (const s of [-1, 1]) { con(g, s * 6, y + .2, 0, s * Math.PI / 2, () => grecata(g, 4.4, 2.25, 10, c)); for (const v of [-1, 1]) g.box(s * 5.98, y, v * 2.28, .2, 2.6, .2, PANNA); }
        for (let i = -2; i <= 2; i++) { con(g, i * 2.2 + .2, y + 1, 2.32, 0, () => finestra(g, 1.35, 1, PANNA, i === 1 ? 1 : 0)); con(g, i * 2.2 + 1.3, y + .2, 2.3, 0, () => grecata(g, .5, 2.25, 2, c)); } for (const x of [-3.2, 3.6]) g.box(x, y + .25, 2.62, .9, .5, .45, ZINCO).box(x, y + .32, 2.86, .6, .36, .04, SCURO);
      }
      con(g, -5.2, .05, 2.34, 0, () => porta(g, .95, 2.1, H(0x2f6f8f))); g.box(-5.2, 2.35, 2.75, 1.5, .1, .9, H(0xd9532f)).box(-5.2, 0, 2.75, 1.4, .12, .8, CEM).box(1, 5.1, 2.4, 4.6, .5, .1, WHITE).box(1, 5.22, 2.47, 3.6, .24, .04, H(0xd9532f));
      for (let i = 0; i < 9; i++) g.box(6.4, i * .3, -1.8 + i * .4, 1, .1, .46, STEEL); for (const x of [5.95, 6.85]) { rod(g, [x, .05, -2], [x, 2.55, 1.6], .07, SCURO, 4, false); rod(g, [x, 1, -2], [x, 3.5, 1.6], .05, GIALLO, 4, false); for (let i = 0; i < 4; i++) rod(g, [x, i * .82, -1.9 + i * 1.1], [x, i * .82 + .95, -1.9 + i * 1.1], .045, GIALLO, 4, false); } g.box(6.45, 2.6, 1.95, 1.1, .12, .8, STEEL); con(g, 6.03, 2.75, 1.5, Math.PI / 2, () => porta(g, .8, 2, H(0xd9532f)));
      g.box(3.5, 5.4, 0, 1.7, .75, 1.3, ZINCO).box(3.5, 5.5, .67, 1.3, .5, .05, SCURO).cone(3.5, 6.15, 0, .5, .5, .08, 10, SCURO).box(.4, 5.4, -.8, 1, .4, .8, ZINCO); rod(g, [-3, 5.4, 0], [-3, 7.9, 0], .06, INK, 5); rod(g, [-3.5, 7.3, 0], [-2.5, 7.3, 0], .035, INK, 3); rod(g, [-3.35, 7.6, 0], [-2.65, 7.6, 0], .035, INK, 3); con(g, -4.4, 5.8, 0, .6, () => { rod(g, [0, -.4, 0], [0, .1, 0], .07, STEEL, 5); g.cone(0, .05, 0, .12, .55, .26, 10, WHITE, 0, H(0xd5d8da)); rod(g, [0, .2, 0], [.1, .75, .1], .03, INK, 3); });
    },
    serbatoio(g) {
      const c = H(0xe6e4dc), d = Q.shade(c, .87), a = H(0xd9532f); g.cone(0, -.35, 0, 5.3, 5.25, .5, 20, CEM).cone(0, .1, 0, 5, 5, 6.2, 20, c).cone(0, 6.3, 0, 5.05, .5, .9, 20, H(0xcfd2d0)).cone(0, 5, 0, 5.04, 5.04, .7, 20, a); for (const y of [1.5, 2.9, 4.3, 6.2]) g.cone(0, y, 0, 5.07, 5.07, .1, 20, d); for (let i = 0; i < 10; i++) { const t = i / 10 * PI2; rod(g, [Math.cos(t) * 4.95, 6.4, Math.sin(t) * 4.95], [Math.cos(t) * .6, 7.2, Math.sin(t) * .6], .05, d, 3, false); }
      for (let i = 0; i < 17; i++) con(g, 0, i * .38, 0, -i * .176, () => { g.box(0, 0, 5.42, 1, .09, .8, ZINCO); rod(g, [0, 0, 5.8], [0, 1, 5.8], .04, a, 4, false); if (i) { const s = Math.sin(.176) * 5.8, k = Math.cos(.176) * 5.8; for (const h of [.5, 1]) rod(g, [0, h, 5.8], [s, h - .38, k], .04, a, 4, false); } });
      ringhiera(g, giroP(0, 6.3, 0, 4.9, 18), .95, a); g.cone(0, 7.1, 0, .5, .5, .35, 9, STEEL).cone(2, 6.75, 1, .3, .3, .5, 8, ZINCO).cone(2, 7.25, 1, .42, .1, .2, 8, ZINCO);
      rod(g, [4.9, .9, 0], [8, .9, 0], .3, H(0x7d9cc6), 9); for (const x of [5.3, 6.4, 6.85]) rod(g, [x, .9, 0], [x + .12, .9, 0], .44, x < 6 ? STEEL : a, 9); g.cone(6.68, 1.15, 0, .07, .07, .6, 5, INK).cone(6.68, 1.75, 0, .38, .38, .08, 10, a).box(7.5, 0, 0, .5, .7, .8, CEM); con(g, 0, .5, -4.98, Math.PI, () => { rod(g, [0, .6, 0], [0, .6, .16], .6, STEEL, 12); rod(g, [0, .6, .16], [0, .6, .22], .42, ZINCO, 12); });
      con(g, -3.55, 2, 3.55, -Math.PI / 4, () => g.quad([0, -.1, .03], [.75, .65, .03], [0, 1.4, .03], [-.75, .65, .03], GIALLO).box(0, .35, .04, .16, .6, .04, INK));
    },
    guardiola(g) {
      g.box(0, 0, 0, 2.7, .2, 2.7, H(0x8d8b84)).box(0, .2, 0, 2.1, 2.5, 2.1, GLASS).box(0, .2, 0, 2.2, 1, 2.2, WHITE).box(0, .75, 0, 2.24, .18, 2.24, ROSSO).box(0, 2.35, 0, 2.2, .35, 2.2, WHITE); for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(s * 1.04, .2, v * 1.04, .14, 2.5, .14, WHITE); for (const a of [0, 1, 3]) con(g, 0, 0, 0, a * Math.PI / 2, () => g.box(0, 1.2, 1.07, .08, 1.15, .08, WHITE).box(0, 1.14, 1.16, 2.3, .07, .2, ZINCO)); con(g, 0, .2, -1.1, Math.PI, () => porta(g, .85, 2.05, H(0x2f6f8f)));
      g.box(0, 2.7, 0, 3, .2, 3, ROSSO).box(0, 2.9, 0, 2.7, .1, 2.7, Q.shade(ROSSO, .85)).box(.4, 3, -.3, .8, .4, .6, ZINCO).cone(-.8, 3, .6, .14, .12, .22, 8, H(0xff9a2a), 1).box(0, 2.45, 1.16, 1.5, .2, .1, WHITE);
      g.box(1.9, 0, .6, .6, .12, .6, CEM).box(1.9, 0, .6, .42, 1.1, .42, GIALLO).box(1.9, 1.1, .6, .48, .08, .48, INK).box(1.9, .5, .83, .26, .3, .04, INK); for (let i = 0; i < 6; i++) rod(g, [1.9 + i * .18, 1 + i * .75, .6], [1.9 + (i + 1) * .18, 1 + (i + 1) * .75, .6], .09, i & 1 ? WHITE : ROSSO, 6); rod(g, [1.9, 1, .6], [1.72, .4, .6], .13, INK, 6); g.cone(2.98, 5.5, .6, .12, .1, .16, 7, H(0xff4a3a), 1);
    },
    bobina(g, r) {
      const c = pick([H(0x2a2c31), H(0xd9532f), H(0x2f77a8)], r), L1 = H(0xb98a55); for (const s of [-1, 1]) { rod(g, [s * .52, 1.15, 0], [s * .68, 1.15, 0], 1.15, WOOD, 16, false); con(g, s * .68, 1.15, 0, s * Math.PI / 2, () => { disco(g, 0, 0, 0, 1.15, 16, L1); for (let i = -2; i <= 2; i++) { const y = i * .42, l = Math.sqrt(Math.max(0, 1.1 * 1.1 - (Math.abs(y) + .15) ** 2)); g.box(0, y - .15, .01, l * 2, .32, .04, Q.shade(L1, i & 1 ? .9 : 1.06)); } rod(g, [0, 0, 0], [0, 0, .1], .3, STEEL, 9); disco(g, 0, 0, .11, .14, 8, INK); for (let i = 0; i < 6; i++) { const a = i / 6 * PI2; g.box(Math.cos(a) * .72, Math.sin(a) * .72 - .05, .03, .1, .1, .07, ZINCO); } }); con(g, s * .52, 1.15, 0, -s * Math.PI / 2, () => disco(g, 0, 0, 0, 1.15, 16, WOOD)); }
      for (let i = 0; i < 7; i++) rod(g, [-.5 + i * .143, 1.15, 0], [-.5 + (i + 1) * .143, 1.15, 0], i & 1 ? .84 : .8, Q.shade(c, i & 1 ? 1.15 : .95), 14, i === 0 || i === 6); rod(g, [.1, 1.9, .3], [.2, .5, .95], .06, Q.shade(c, 1.2), 5); for (const v of [-1, 1]) g.box(0, 0, v * .62, 1.5, .22, .22, WOOD);
    },
    tubi(g, r) {
      const c = pick([H(0x4f7f9a), H(0xb5b9bc), H(0xc9a24a)], r), d = Q.shade(c, .78); for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) { const x = (i - (3 - y) / 2) * 1.02, h = .5 + y * .88; rod(g, [x, h, -3.4], [x, h, 3.4], .49, c, 10, false); for (const s of [-1, 1]) { rod(g, [x, h, s * 3.2], [x, h, s * 3.42], .515, d, 10); con(g, x, h, s * 3.44, s > 0 ? 0 : Math.PI, () => disco(g, 0, 0, 0, .38, 10, INK)); } }
      for (const z of [-1.9, 1.9]) { for (const s of [-1, 1]) { g.box(s * 2.08, 0, z, .3, .45, .4, WOOD); rod(g, [s * 2.05, .5, z], [s * .5, 3.2, z], .035, GIALLO, 4, false); } rod(g, [-.5, 3.2, z], [0, 3.66, z], .035, GIALLO, 4, false); rod(g, [.5, 3.2, z], [0, 3.66, z], .035, GIALLO, 4, false); }
    },
    torreRadio(g) {
      const c = H(0xd9532f); for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(s * 1.7, -.4, v * 1.7, .9, .65, .9, CEM);
      for (let k = 0; k < 5; k++) { const a = 1.7 - k * .28, b = a - .28, y = k * 3, q = k & 1 ? WHITE : c; for (const [sx, sz, tx, tz] of [[1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1], [1, -1, 1, 1]]) { rod(g, [sx * a, y, sz * a], [sx * b, y + 3, sz * b], .12, q, 5, false); const m = (a + b) / 2; for (const [y0, A, B] of [[y, a, m], [y + 1.5, m, b]]) { rod(g, [sx * A, y0, sz * A], [tx * B, y0 + 1.5, tz * B], .055, q, 3, false); rod(g, [tx * A, y0, tz * A], [sx * B, y0 + 1.5, sz * B], .055, q, 3, false); rod(g, [sx * B, y0 + 1.5, sz * B], [tx * B, y0 + 1.5, tz * B], .065, q, 4, false); } } }
      con(g, 0, 0, .25, 0, () => scaletta(g, 0, 14.9, .5, ZINCO)); g.box(0, 9, 0, 2.5, .12, 2.5, ZINCO).box(0, 15, 0, 1.8, .2, 1.8, INK); for (const [y, e] of [[9.1, 1.2], [15.2, .85]]) ringhiera(g, [[-e, y, -e], [e, y, -e], [e, y, e], [-e, y, e], [-e, y, -e]], .8, c);
      for (const [y, a, R] of [[11.6, .7, .75], [12.7, 3.4, .6], [7.4, 2.1, .7]]) con(g, Math.sin(a) * (1.9 - y * .07), y, Math.cos(a) * (1.9 - y * .07), a, () => { rod(g, [0, 0, -.5], [0, 0, 0], .08, STEEL, 5); rod(g, [0, 0, 0], [0, 0, .32], R * .35, WHITE, 12, false, R); disco(g, 0, 0, .2, R * .8, 12, H(0xd5d8da)); rod(g, [0, 0, .1], [0, 0, .6], .04, INK, 4); });
      for (const a of [0, 2.1, 4.2]) g.box(Math.cos(a) * .7, 15.2, Math.sin(a) * .7, .22, 1.5, .22, WHITE); rod(g, [0, 15.2, 0], [0, 16.6, 0], .1, WHITE, 6); g.box(0, 16.6, 0, .4, .3, .4, H(0xff4a3a), 1).box(2.3, -.1, 0, 1, 1.7, 1.3, ZINCO).box(2.3, 1.6, 0, 1.15, .1, 1.45, SCURO).box(2.82, .3, 0, .05, 1, .8, H(0xa9b1b8));
    },
    motel(g) {
      const c = H(0xefd9b4), a = H(0x2f9a94), R = H(0xd9532f), d = Q.shade(c, .86); g.box(0, -.5, .7, 19.6, .6, 7.6, CEM).box(0, .1, 0, 19, 3.2, 6, c).box(0, .1, 0, 19.06, .5, 6.06, d).box(0, 3.3, .8, 20, .4, 8, a).box(0, 3.42, .8, 20.1, .12, 8.1, PANNA).box(0, 3.7, .8, 19.6, .06, 7.6, H(0xd9cdb2)); for (const z of [-3, 4.6]) g.box(0, 3.7, z, 19.8, .3, .2, a);
      for (let i = 0; i < 5; i++) { const x = -7.4 + i * 3.7; con(g, x, .1, 3.03, 0, () => { porta(g, 1.05, 2.2, i & 1 ? R : a); g.box(0, 2.45, .06, .4, .3, .05, GIALLO).box(.95, 1.9, .12, .18, .3, .2, LUCE, 1).box(0, 0, .5, 1.3, .06, .7, i & 1 ? a : R); }); con(g, x + 1.7, 1, 3.03, 0, () => { finestra(g, 1.4, 1.1, PANNA, i === 2 ? 1 : 0); for (const s of [-1, 1]) g.box(s * .55, .04, .09, .26, 1, .03, i & 1 ? H(0xf0c46a) : H(0xe8a08a)); g.box(0, -.75, .2, .95, .5, .4, ZINCO).box(0, -.68, .41, .75, .34, .03, SCURO); }); rod(g, [x - .9, .1, 4.4], [x - .9, 3.35, 4.4], .1, WHITE, 7); g.box(x - .9, .1, 4.4, .34, .16, .34, d).box(x - .9, 3.1, 4.4, .36, .2, .36, a); }
      for (const s of [-1, 1]) con(g, s * 9.5, 1.2, 0, s * Math.PI / 2, () => finestra(g, 1.6, 1)); con(g, 0, 0, -3, Math.PI, () => { for (let i = 0; i < 5; i++) con(g, -7.4 + i * 3.7, 2, .02, 0, () => finestra(g, .8, .6)); }); g.box(-5, 3.72, -.8, 1.7, .8, 1.3, ZINCO).box(-5, 3.85, -.12, 1.3, .5, .05, SCURO).box(-9.7, 3.7, .8, .24, .3, 7.8, a).box(9.7, 3.7, .8, .24, .3, 7.8, a); for (let i = 1; i < 8; i++) g.box(-9.8 + i * 2.45, 3.755, .8, .09, .05, 7.4, H(0xc4b796)); for (const [x, z] of [[-7.6, 2], [-1.2, 2.4], [5.2, 2]]) g.box(x, 3.74, z, 1.5, .14, 1, WHITE).box(x, 3.88, z, 1.3, .05, .8, H(0xbfe0ee)); rod(g, [-4, 3.85, -1], [2.2, 3.85, -1], .07, STEEL, 5); rod(g, [-8.6, 3.7, -2], [-8.6, 6, -2], .05, INK, 4); for (const y of [5.2, 5.6, 6]) rod(g, [-9.1, y, -2], [-8.1, y, -2], .03, INK, 3); g.box(3, 3.72, -1, 1.7, .8, 1.3, ZINCO).box(3, 3.85, -.32, 1.3, .5, .05, SCURO).cone(0, 3.7, -1.4, .2, .2, .7, 7, STEEL).cone(7, 3.7, -1.4, .2, .2, .7, 7, STEEL);
      g.box(9, .1, 3.5, 1, 1.9, .7, R).box(8.9, .8, 3.87, .65, 1, .04, H(0xbfe0ee), 1).box(9.37, .9, 3.87, .14, .5, .04, INK); for (const z of [3.6, 4.1]) g.box(-9, .45 + (z < 4 ? .25 : 0), z, .9, .08, .35, WOOD);
      rod(g, [11.1, -.2, 4], [11.1, 8.4, 4], .17, STEEL, 7); rod(g, [11.9, -.2, 4], [11.9, 8.4, 4], .17, STEEL, 7); g.box(11.5, -.3, 4, 1.8, .6, 1, CEM).box(11.5, 5.4, 4, 3.6, 2.4, .36, R).box(11.5, 5.3, 4, 3.8, .12, .5, GIALLO).box(11.5, 7.78, 4, 3.8, .12, .5, GIALLO).box(11.5, 4.5, 4, 2.6, .7, .3, a); for (const s of [-1, 1]) con(g, 11.5, 0, 4, s > 0 ? 0 : Math.PI, () => { g.box(0, 6.6, .2, 2.8, .55, .06, H(0xffe9b8), 1).box(0, 5.8, .2, 2, .35, .06, H(0xffd070), 1).box(0, 4.7, .18, 1.9, .28, .05, WHITE); for (let i = 0; i < 9; i++) for (const y of [5.48, 7.5]) g.box(-1.6 + i * .4, y, .19, .14, .14, .08, LUCE, 1); }); freccia(g, 1, 11.5, 8.6, 4, .8, GIALLO); con(g, 11.5, 8.6, 4, Math.PI, () => freccia(g, -1, 0, 0, 0, .8, GIALLO));
    },
    torreAcqua(g) {
      const L1 = H(0xa86a44); for (const x of [-1.7, 1.7]) for (const z of [-1.7, 1.7]) { rod(g, [x, -.4, z], [x * .8, 6.4, z * .8], .17, WOOD, 6); g.box(x, -.4, z, .7, .55, .7, CEM); } for (let a = 0; a < 4; a++) con(g, 0, 0, 0, a * Math.PI / 2, () => { for (const [y, k] of [[.4, 1.66], [3.3, 1.52]]) { rod(g, [-k, y, k], [k * .93, y + 2.7, k * .93], .07, WOOD, 4, false); rod(g, [k, y, k], [-k * .93, y + 2.7, k * .93], .07, WOOD, 4, false); } rod(g, [-1.53, 3.2, 1.53], [1.53, 3.2, 1.53], .1, WOOD, 5, false); });
      g.box(0, 6.3, 0, 4.6, .22, 4.6, WOOD); for (let i = 0; i < 9; i++) g.box(-2.05 + i * .51, 6.5, 0, .45, .07, 4.6, Q.shade(WOOD, i & 1 ? 1.15 : 1.02)); ringhiera(g, [[-2.2, 6.57, -2.2], [0, 6.57, -2.2], [2.2, 6.57, -2.2], [2.2, 6.57, 0], [2.2, 6.57, 2.2], [.5, 6.57, 2.2]], .7, WOOD);
      for (let i = 0; i < 18; i++) { const a = i / 18 * PI2, b = (i + 1) / 18 * PI2, R = 1.95; g.quad([Math.cos(b) * R, 6.57, Math.sin(b) * R], [Math.cos(a) * R, 6.57, Math.sin(a) * R], [Math.cos(a) * R, 9.8, Math.sin(a) * R], [Math.cos(b) * R, 9.8, Math.sin(b) * R], Q.shade(L1, [1, .86, 1.08, .94][i * 7 % 4])); } for (const y of [6.9, 7.7, 8.6, 9.4]) g.cone(0, y, 0, 2, 2, .1, 18, INK); g.cone(0, 9.75, 0, 2.35, 2.3, .1, 14, Q.shade(L1, .7)).cone(0, 9.85, 0, 2.3, 1.1, .8, 14, H(0x6e5644)).cone(0, 10.65, 0, 1.1, 0, .65, 14, H(0x7d6350)).cone(0, 11.2, 0, .1, .06, .25, 6, STEEL);
      con(g, 1.2, 0, 2.12, 0, () => scaletta(g, 0, 9.8, .5, WOOD)); rod(g, [0, 6.4, 0], [0, .2, 0], .15, STEEL, 7); rod(g, [-1.9, 7, .2], [-2.9, 6.4, .3], .13, STEEL, 7, true, .17); g.box(0, 8.1, 2.02, 1.3, .7, .06, PANNA).box(0, 8.3, 2.06, .9, .3, .03, H(0x2f7f86));
    },
    pompaVento(g) {
      for (const [x, z] of [[1, 1], [-1, 1], [-1, -1], [1, -1]]) { rod(g, [x * 1.3, -.4, z * 1.3], [x * .2, 8.6, z * .2], .1, STEEL, 5); g.box(x * 1.3, -.3, z * 1.3, .5, .45, .5, CEM); for (let k = 0; k < 5; k++) { const a = 1.3 - k * .22, b = a - .22, y = k * 1.72; rod(g, [x * a, y, z * a], [-z * b, y + 1.72, x * b], .045, STEEL, 3, false); rod(g, [-z * a, y, x * a], [x * b, y + 1.72, z * b], .045, STEEL, 3, false); rod(g, [x * b, y + 1.72, z * b], [-z * b, y + 1.72, x * b], .05, ZINCO, 3, false); } }
      con(g, 0, 0, .55, 0, () => scaletta(g, 2.2, 8, .4, ZINCO)); g.box(0, 7.7, 0, 1.3, .1, 1.3, WOOD); const R = H(0x8a4a30); g.box(0, 8.5, -.1, .5, .55, 1.1, R).frus(0, 9.05, -.1, .5, 1.1, .2, .9, .16, Q.shade(R, 1.15)); rod(g, [0, 8.75, -.6], [0, 8.75, -2.1], .06, STEEL, 5); for (const s of [1, -1]) { const P = [[0, 8.3, -1.7], [0, 9.3, -1.7], [0, 9.6, -2.9], [0, 8, -2.9]].map(p => [s * .03, p[1], p[2]]); if (s > 0) g.quad(P[0], P[1], P[2], P[3], ROSSO); else g.quad(P[3], P[2], P[1], P[0], ROSSO); }
      rod(g, [0, 8.5, 0], [0, 0, 0], .05, INK, 4, false); g.cone(0, -.2, 0, .3, .22, .9, 8, R); rod(g, [0, .5, 0], [1.4, .75, 0], .07, STEEL, 6); g.cone(2.4, -.1, 0, 1.3, 1.3, .95, 14, ZINCO, 0, H(0x9aa2a9)).cone(2.4, .84, 0, 1.2, 1.2, .025, 14, H(0x4f9fb8)); for (const y of [.15, .5]) g.cone(2.4, y, 0, 1.33, 1.33, .07, 14, STEEL);
    },
    bagni(g) { /* tre bagni chimici in fila */
      for (let i = 0; i < 3; i++) con(g, (i - 1) * 1.5, 0, (i & 1) * .12, 0, () => { const c = i === 1 ? H(0x3f9a6a) : H(0x2f7fb8), d = Q.shade(c, .8); g.box(0, 0, 0, 1.3, .16, 1.3, SCURO).box(0, .16, 0, 1.2, 2.05, 1.2, c).box(0, .24, .61, .84, 1.85, .05, Q.shade(c, 1.15)).box(.3, 1.1, .65, .1, .18, .05, WHITE).box(0, 1.72, .645, .34, .22, .03, WHITE); for (const s of [-1, 1]) { g.box(s * .6, .16, .6, .1, 2.05, .1, d).box(s * .6, .16, -.6, .1, 2.05, .1, d).box(s * .61, 1.75, 0, .04, .22, .7, SCURO); } g.frus(0, 2.2, 0, 1.34, 1.34, 1, 1, .26, WHITE); rod(g, [.42, 2.2, -.42], [.42, 2.85, -.42], .07, PANNA, 6); });
    },
    trivella(g) { /* torre di perforazione: traliccio, piano di lavoro, cabina, rastrelliera delle aste */
      const c = H(0xd9482f), d = WHITE, A = H(0x5f6f86), G = (s, t, u) => { const w = Q.lerp(2.1, .5, u); return [s * w, 2.2 + u * 12.6, t * w]; };
      for (const s of [-1, 1]) for (const t of [-1, 1]) { g.box(s * 2.3, -.5, t * 2.3, .6, 2.5, .6, A); for (let i = 0; i < 6; i++) rod(g, G(s, t, i / 6), G(s, t, (i + 1) / 6), .13, i & 1 ? d : c, 5, false); } g.box(0, 1.9, 0, 6.4, .3, 6.4, STEEL).box(0, 1.6, 0, 6, .3, 6, A);
      for (let i = 0; i < 6; i++) { const u = i / 6, v = (i + 1) / 6, C = i & 1 ? d : c; for (const [a, b] of [[[-1, -1], [1, -1]], [[1, -1], [1, 1]], [[1, 1], [-1, 1]], [[-1, 1], [-1, -1]]]) { rod(g, G(...a, u), G(...b, v), .07, C, 4, false); rod(g, G(...b, u), G(...a, v), .07, C, 4, false); rod(g, G(...a, v), G(...b, v), .08, C, 4, false); } }
      g.box(0, 14.8, 0, 1.5, .35, 1.5, A).box(0, 15.15, 0, .5, .5, 1, GIALLO); rod(g, [0, -.3, 0], [0, 12, 0], .11, ZINCO, 7, false); g.cone(0, 2.2, 0, .6, .45, .45, 10, SCURO); cabina(g, -2.1, 2.2, 2, 1.6, 1.9, 1.7, PANNA); ringhiera(g, [[3.1, 2.2, -3.1], [3.1, 2.2, 0], [3.1, 2.2, 3.1], [0, 2.2, 3.1]], 1, GIALLO); ringhiera(g, [[-3.1, 2.2, .8], [-3.1, 2.2, -3.1], [0, 2.2, -3.1], [3.1, 2.2, -3.1]], 1, GIALLO);
      for (let i = 0; i < 5; i++) { rod(g, [3.9 + i * .3, .5, -2.8], [3.9 + i * .3, .5, 2.8], .13, i & 1 ? H(0x9a5a3a) : ZINCO, 7); } for (const z of [-2, 2]) g.box(4.5, 0, z, 1.8, .36, .3, A);
      g.box(-4.3, 0, -.6, 1.5, 1.3, 3, H(0x2f77a8)).box(-4.3, 1.3, -.6, 1.3, .25, 2.6, SCURO); rod(g, [-4.3, 1.5, .4], [-4.3, 2.6, .4], .1, SCURO, 6); rod(g, [-3.6, .6, -.6], [-2.4, 2, -.6], .13, INK, 6);
    },
    manometro(g) { /* gruppo di misura: recipiente, pompa e il grande quadrante inclinato verso chi guarda (la lancetta si muove a parte) */
      const c = H(0x7d9cc6), a = H(0xf2b92e); g.box(0, -.3, 0, 4.4, .55, 2.6, CEM).box(0, .25, 0, 4.1, .05, 2.3, Q.shade(CEM, 1.1));
      g.cone(-1.35, .3, -.2, .7, .7, 1.5, 12, c).cone(-1.35, 1.8, -.2, .7, .3, .35, 12, Q.shade(c, 1.1)).cone(-1.35, 2.15, -.2, .14, .14, .25, 7, FL_).cone(-1.35, .8, -.2, .74, .74, .12, 12, FL_); rod(g, [-.7, .8, -.3], [.6, .8, -.3], .26, c, 9); rod(g, [.5, .8, -.3], [1.9, .8, -.3], .46, a, 11); rod(g, [1.85, .8, -.3], [2, .8, -.3], .34, SCURO, 9); for (let i = 0; i < 4; i++) rod(g, [.8 + i * .26, .8, -.3], [.86 + i * .26, .8, -.3], .5, Q.shade(a, .8), 11, false); g.box(1.2, .25, -.3, 1.2, .2, .8, SCURO);
      rod(g, [.15, .3, .6], [.15, 1.35, .5], .13, SCURO, 7); const P = QUAD; rod(g, P(0, 0, -.22), P(0, 0, 0), .86, SCURO, 18); const F = (x, y, w, h, t, q, col) => { const s = Math.sin(t), k = Math.cos(t), p = (u, v) => P(x + u * k - v * s, y + u * s + v * k, q); g.quad(p(-w, -h), p(w, -h), p(w, h), p(-w, h), col); };
      for (let i = 0; i < 20; i++) { const u = i / 20 * PI2, v = (i + 1) / 20 * PI2; g.tri(P(0, 0, .02), P(Math.cos(u) * .76, Math.sin(u) * .76, .02), P(Math.cos(v) * .76, Math.sin(v) * .76, .02), WHITE); } for (let i = 0; i <= 8; i++) { const t = 3.9 - i * .59; F(Math.cos(t) * .62, Math.sin(t) * .62, .1, .03, t, .03, i > 5 ? ROSSO : INK); } for (let i = 0; i < 5; i++) { const t = .55 - i * .24; F(Math.cos(t) * .45, Math.sin(t) * .45, .035, .06, t, .03, ROSSO); }
    },
    fusti(g) { /* fusti di greggio su un bancale, uno rovesciato che perde */
      g.box(0, 0, 0, 2.3, .16, 1.5, WOOD); const F = (x, y, z, c) => { g.cone(x, y, z, .36, .36, 1, 10, c); for (const k of [.03, .48, .93]) g.cone(x, y + k, z, .39, .39, .07, 10, Q.shade(c, .75)); g.cone(x + .14, y + 1, z, .06, .06, .05, 5, ZINCO); }; const C = [H(0x26292e), H(0xc8432b), H(0x2f77a8)]; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) F((i - 1) * .76, .16, (j - .5) * .76, C[(i + j) % 3]); F(-.36, 1.18, 0, C[0]); F(.4, 1.18, .05, C[1]);
      rod(g, [1.9, .37, -.3], [1.5, .37, .65], .36, C[2], 10); for (let j = 0; j < 9; j++) { const P = k => { const a = k / 9 * PI2, q = .8 + .15 * Math.sin(a * 2 + 1); return [1.9 + Math.cos(a) * q, .05, .9 + Math.sin(a) * q * .8]; }; g.tri([1.9, .05, .9], P(j + 1), P(j), H(0x1d1813)); }
    },
    serbatoioOlio(g) { /* serbatoio tondo e basso, cupola e scala */
      const c = H(0xe9e4d8); g.cone(0, -.3, 0, 2.5, 2.5, .5, 16, CEM).cone(0, .2, 0, 2.15, 2.15, 3.1, 16, c).cone(0, 1.2, 0, 2.18, 2.18, .45, 16, H(0xc9562e)).cone(0, 3.3, 0, 2.15, 1.5, .5, 16, Q.shade(c, .95)).cone(0, 3.8, 0, 1.5, .3, .25, 16, c).cone(0, 4, 0, .3, .3, .25, 8, SCURO); con(g, 0, 0, 2.2, 0, () => scaletta(g, .2, 3.4, .5, ZINCO)); rod(g, [-2, .7, .8], [-3, .7, 1.2], .18, FERRO_, 8); rod(g, [-3, .7, 1.2], [-3, -.2, 1.2], .18, FERRO_, 8); rod(g, [-2.5, .7, 1], [-2.4, .7, .96], .32, ROSSO, 9);
    },
    generatore(g) { g.box(0, 0, 0, 3.4, .25, 1.7, SCURO).box(0, .25, 0, 3.2, 1.5, 1.5, H(0xf2b92e)).box(0, 1.75, 0, 3.3, .1, 1.6, Q.shade(H(0xf2b92e), .8)); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) g.box(-1.1 + i * .3, .6, s * .76, .18, .8, .05, INK); g.box(1, .7, .77, .7, .7, .05, PANNA); rod(g, [-1, 1.8, 0], [-1, 2.6, 0], .1, SCURO, 7); },
    roulotte(g) {
      const a = H(0x2f9a94), W1 = Q.shade(WHITE, .93); g.loft([[-2.5, 1, .8, .62, 2.35], [-2.2, 1.14, 1, .55, 2.66], [2, 1.14, 1, .55, 2.66], [2.5, 1, .74, .7, 2.2]], WHITE); g.box(0, .5, 0, 2.1, .16, 4.7, INK); for (const s of [-1, 1]) con(g, s * 1.13, 0, 0, s * Math.PI / 2, () => { g.box(0, .95, -.02, 4.4, .38, .08, a).box(0, .84, -.02, 4.4, .07, .08, H(0xe8a93a)); });
      for (const [s, z] of [[1, -1.35], [-1, -1.2], [-1, 1.1]]) con(g, s * 1.07, 1.55, z, s * Math.PI / 2, () => { finestra(g, 1, .66, ZINCO); for (const k of [-1, 1]) g.box(k * .36, .03, .08, .2, .6, .03, H(0xf0c46a)); }); con(g, 1.1, .6, .2, Math.PI / 2, () => porta(g, .72, 1.75, W1, ZINCO)); con(g, 0, 1.45, 2.36, 0, () => finestra(g, 1.1, .55, ZINCO)); g.box(1.45, .2, .2, .6, .14, .7, STEEL);
      const T = [[1.05, 2.5], [2.6, 2.1]]; for (let i = 0; i < 6; i++) { const z = -2.1 + i * .36; g.quad([T[0][0], T[0][1], z + .36], [T[1][0], T[1][1], z + .36], [T[1][0], T[1][1], z], [T[0][0], T[0][1], z], i & 1 ? WHITE : a); } for (const z of [-2.1, .06]) rod(g, [2.55, 0, z], [2.55, 2.1, z], .04, ZINCO, 5);
      g.box(0, 2.66, -.6, .8, .2, .8, W1).box(0, 2.66, 1, .5, .14, .5, ZINCO); for (const s of [-1, 1]) { g.wheel(s * 1.05, .4, 0, .4, .16, INK, STEEL).box(s * 1.06, .78, 0, .2, .1, 1.05, W1).box(s * .8, .8, -2.48, .24, .14, .08, H(0xd2342a), 1); rod(g, [s * .7, .5, 2.4], [0, .5, 3.7], .07, INK, 5); rod(g, [s * .85, .55, -2.2], [s * .85, 0, -2.2], .05, STEEL, 5); } rod(g, [0, .5, 3.7], [0, .5, 4], .09, STEEL, 6); rod(g, [0, 0, 3.4], [0, .7, 3.4], .06, STEEL, 6); for (const x of [-.18, .18]) g.cone(x, .55, 2.75, .16, .16, .5, 9, H(0xe2703a)).cone(x, 1.05, 2.75, .16, .06, .12, 9, H(0xe2703a));
    },
    cartellone(g, r) {
      for (const x of [-3, 0, 3]) { rod(g, [x, -.4, -.25], [x, 6.3, -.25], .17, WOOD, 6); rod(g, [x, 0, -2], [x, 4.4, -.25], .11, WOOD, 5); rod(g, [x, 1.7, -1.35], [x, 1.7, -.25], .08, WOOD, 4, false); g.box(x, -.3, -.25, .6, .4, .6, CEM); } for (const s of [-1, 1]) { rod(g, [s * 3, .2, -.3], [0, 2.5, -.3], .07, WOOD, 4, false); rod(g, [0, .2, -.3], [s * 3, 2.5, -.3], .07, WOOD, 4, false); }
      const c = pick([H(0x2f9a94), H(0xd9532f), H(0xe8a93a)], r), q = (P, k) => g.tri(P[0], P[1], P[2], k); for (let i = 0; i < 6; i++) g.box(0, 2.62 + i * .63, -.05, 8.3, .6, .14, Q.shade(WOOD, i & 1 ? 1 : 1.12)); g.box(0, 2.72, .06, 8, 3.5, .06, c); for (const y of [2.55, 6.3]) g.box(0, y, .05, 8.6, .16, .3, WHITE); for (const s of [-1, 1]) g.box(s * 4.22, 2.55, .05, .16, 3.9, .3, WHITE);
      disco(g, 2, 4.9, .11, 1.25, 16, Q.shade(c, 1.25)); disco(g, 2, 4.9, .13, .95, 16, H(0xffe9a8)); q([[-3.7, 3.1, .15], [1.6, 3.1, .15], [-1.6, 5.3, .15]], Q.shade(c, .6)); q([[-2.15, 4.72, .17], [-1.05, 4.72, .17], [-1.6, 5.3, .17]], H(0xf3ead6)); q([[-.6, 3.1, .18], [3.7, 3.1, .18], [1.7, 4.4, .18]], Q.shade(c, .75)); g.box(0, 2.76, .12, 7.9, .5, .08, Q.shade(c, .5)).box(-1.2, 2.9, .18, 4.4, .2, .03, H(0xffe9a8)).box(2.7, 2.9, .18, 1.6, .2, .03, WHITE).box(-3.3, 5.6, .12, .9, .3, .05, WHITE); for (const s of [-.25, .25]) g.box(3.2 + s * 1.4, 3.3, .2, .1, .5 + s, .04, H(0x3f7f4a)); g.box(3.2, 3.25, .2, .16, .95, .04, H(0x3f7f4a));
      g.box(0, 2.3, .6, 8, .08, .8, WOOD); for (const x of [-3, 0, 3]) { rod(g, [x, 2.3, .95], [x, 2, -.2], .05, STEEL, 4); rod(g, [x, 6.4, 0], [x, 6.75, .9], .05, INK, 4); g.box(x, 6.6, .95, .6, .16, .3, INK).box(x, 6.55, .95, .5, .05, .24, LUCE, 1); } con(g, -3.7, 0, -.35, Math.PI, () => scaletta(g, 0, 6, .5, WOOD));
    },
    casa(g) {
      const c = H(0xdcae78), c1 = Q.shade(c, .94), d = H(0xc79763), T = H(0x2f7f86); g.box(0, -.5, 0, 7.4, 3.9, 6.4, c, 0, d).box(0, -.5, 0, 7.5, .8, 6.5, Q.shade(c, .84)).box(2, 3.3, -1, 3.4, 1.5, 3.8, c1, 0, d); for (const s of [-1, 1]) { g.box(s * 3.58, 3.4, 0, .28, .3, 6.4, c1); g.box(0, 3.4, s * 3.08, 7.4, .3, .28, c1); g.box(2 + s * 1.58, 4.8, -1, .24, .22, 3.8, c).box(2, 4.8, -1 + s * 1.78, 3.4, .22, .24, c); }
      con(g, -1.6, .05, 3.22, 0, () => porta(g, 1.15, 2.1, T, WOOD)); for (const x of [.6, 2.4]) con(g, x, 1.1, 3.22, 0, () => { finestra(g, .85, .85, WOOD); for (const k of [-1, 1]) g.box(k * .68, -.05, .04, .36, .95, .07, T); g.box(0, -.42, .22, 1, .26, .3, H(0xb5603f)); for (let i = 0; i < 4; i++) g.box(-.36 + i * .24, -.16, .24, .16, .18, .16, [H(0xd9532f), H(0x5f9444), H(0xf0c46a), H(0x5f9444)][i]); }); for (const s of [-1, 1]) con(g, s * 3.7, 1.2, -.6, s * Math.PI / 2, () => finestra(g, .8, .8, WOOD)); con(g, 2, 3.75, .92, 0, () => finestra(g, .8, .6, WOOD, 1));
      con(g, 0, 0, -3.2, Math.PI, () => { /* retro */
        for (const x of [-2.3, .2]) con(g, x, 1.2, .02, 0, () => { finestra(g, .85, .85, WOOD, x > 0 ? 1 : 0); for (const k of [-1, 1]) g.box(k * .68, -.05, .04, .36, .95, .07, T); }); con(g, 2.3, .05, .02, 0, () => porta(g, 1, 2, T, WOOD)); for (let i = -3; i <= 3; i++) rod(g, [i, 2.95, -.2], [i, 2.95, .4], .1, WOOD, 6);
        g.box(2.3, 2.3, .4, 1.5, .1, .9, WOOD).box(-1, 0, .35, .9, .6, .5, WOOD); for (let i = 0; i < 6; i++) rod(g, [-1.35 + i * .14, .7, .15], [-1.35 + i * .14, .7, .6], .07, i & 1 ? WOOD : Q.shade(WOOD, 1.2), 5); g.cone(3.3, -.05, .5, .3, .42, .8, 9, H(0xb5603f), 0, INK); rod(g, [-3.2, 0, .1], [-3.2, 3.9, .1], .07, STEEL, 5); for (const [x, y, w] of [[-3, .6, .9], [1.3, 2.3, .8], [.9, .3, .7]]) g.box(x, y, .01, w, .3, .03, d).box(x + .25, y + .3, .01, w * .6, .15, .03, d);
      }); g.box(-1.9, 3.4, 1.2, 1, .06, 1.3, H(0x3a5f8a)).box(-1.9, 3.46, 1.2, .05, .02, 1.3, ZINCO).box(-1.9, 3.46, 1.2, 1, .02, .05, ZINCO);
      for (let i = -3; i <= 3; i++) { rod(g, [i, 2.95, 2.9], [i, 2.95, 3.65], .11, WOOD, 6); if (i > -3 && i < 3) rod(g, [2 + i * .6, 4.45, .7], [2 + i * .6, 4.45, 1.2], .08, WOOD, 5); } for (const x of [-2.9, -.3]) rod(g, [x, 0, 4.9], [x, 2.5, 4.9], .1, WOOD, 6); rod(g, [-3, 2.5, 4.9], [-.2, 2.5, 4.9], .1, WOOD, 6); for (let i = 0; i < 8; i++) rod(g, [-2.9 + i * .37, 2.72, 3.2], [-2.9 + i * .37, 2.58, 5.15], .06, Q.shade(WOOD, 1.15), 4); g.box(-1.6, -.1, 4.1, 2.9, .2, 1.8, H(0xb98a66));
      con(g, -3, 0, .3, 0, () => { rod(g, [-.95, 0, 1.2], [-.75, 4.2, .2], .06, WOOD, 4); rod(g, [-.95, 0, .6], [-.75, 4.2, -.4], .06, WOOD, 4); for (let i = 1; i < 8; i++) { const k = i / 8; rod(g, [-.95 + k * .2, 4.2 * k, 1.2 - k], [-.95 + k * .2, 4.2 * k, .6 - k], .045, WOOD, 3, false); } }); for (const [x, s, k] of [[3.3, .32, H(0xb5603f)], [2.7, .22, T]]) g.cone(x, -.05, 3.8, s * .6, s, s, 9, k).cone(x, s - .05, 3.8, s, s * .6, s * .6, 9, k, 0, INK); g.cone(-2, 3.4, -1.5, .35, .35, .9, 8, c1).cone(-2, 4.3, -1.5, .45, .45, .12, 8, d).cone(-.9, 3.4, 1, .55, .55, .8, 10, STEEL);
    },
    palma(g, r) {
      const h = 4.6 + r() * 2, d = .5 + r() * .8, a = r() * PI2, c = H(0x9a7348), f = Q.mix(H(0x3f8f4a), H(0x64a84c), r()); let p = [0, -.3, 0]; for (let i = 1; i <= 8; i++) { const t = i / 8, q = [Math.cos(a) * d * t * t, h * t, Math.sin(a) * d * t * t], R = .27 - t * .09; rod(g, p, q, R, Q.shade(c, i & 1 ? 1 : .86), 8, false, R + .05); p = q; } for (let i = 0; i < 5; i++) { const b = i * 1.26; g.cone(Math.cos(b) * .2, -.15, Math.sin(b) * .2, .22, .1, .4, 5, Q.shade(c, .8)); } g.cone(p[0], p[1] - .2, p[2], .24, .3, .35, 8, H(0x7f8f45));
      for (let i = 0; i < 8; i++) { const b = i / 8 * PI2 + r() * .3, l = 2.1 + r() * .5, X = Math.cos(b), Z = Math.sin(b), P = [[0, .05, .1], [.3, .42, .34], [.62, .3, .36], [.86, -.2, .24], [1.02, -.95, .02]].map(([k, y, w]) => [[p[0] + X * l * k, p[1] + y, p[2] + Z * l * k], [-Z * w, -.16, X * w]]), g1 = Q.shade(f, i & 1 ? 1 : .92);
        for (let k = 0; k < 4; k++) { const [m, w] = P[k], [n, v] = P[k + 1]; for (const s of [1, -1]) { const A = [m[0] + s * w[0], m[1] + w[1], m[2] + s * w[2]], B = [n[0] + s * v[0], n[1] + v[1], n[2] + s * v[2]], C = Q.shade(g1, s > 0 ? 1 : .86); if (s > 0) g.quad(A, m, n, B, C); else g.quad(m, A, B, n, C); if (k) doppio(g, A, B, [A[0] + s * w[0] * .8 + X * .28, A[1] - .24, A[2] + s * w[2] * .8 + Z * .28], C); } } rod(g, P[1][0], P[3][0], .03, Q.shade(f, 1.3), 3, false); }
      for (let i = 0; i < 5; i++) palla(g, p[0] + Math.cos(i * 1.26) * .27, p[1] - .2 - (i & 1) * .14, p[2] + Math.sin(i * 1.26) * .27, .15, H(0x7a4a2a), 6, 4);
    },
    tenda(g, r) {
      const c = pick([H(0xd9532f), H(0xe8c06a), H(0x2f9a94)], r), n = 12, V = (R, y) => giroP(0, y, 0, R, n, .26, PI2 + .26), A = V(2.2, 0), B = V(1.95, 1.35), C = V(2.45, 1.28), D1 = V(1.15, 2.15), D2 = V(2.5, 1.02); for (let i = 0; i < n; i++) { const k = i & 1 ? WHITE : c, w = i & 1 ? WHITE : H(0xe9dfc8); if (i !== 2) g.quad(A[i + 1], A[i], B[i], B[i + 1], w); g.quad(C[i + 1], C[i], D1[i], D1[i + 1], k).tri(D1[i + 1], D1[i], [0, 3, 0], Q.shade(k, 1.06)); doppio(g, C[i], C[i + 1], [(D2[i][0] + D2[i + 1][0]) / 2, 1, (D2[i][2] + D2[i + 1][2]) / 2], i & 1 ? c : WHITE); }
      g.cone(0, 2.9, 0, .08, .05, .4, 6, WOOD); palla(g, 0, 3.35, 0, .11, GIALLO, 6, 4); for (let i = 0; i < 6; i++) { const a = i / 6 * PI2, X = Math.cos(a), Z = Math.sin(a); rod(g, [X * 2.4, 1.28, Z * 2.4], [X * 3, 0, Z * 3], .025, H(0xd8c8a0), 3, false); g.cone(X * 3, -.1, Z * 3, .06, .04, .35, 4, WOOD); } g.box(.5, .03, 2.1, 1.3, .04, 1.8, H(0xa8352a)).box(.5, .06, 2.1, .9, .03, 1.4, H(0xe8a93a)).box(.5, 0, 1.2, 1.2, 1.35, .06, INK); g.cone(1.9, 0, 2.2, .22, .3, .35, 8, H(0xb5603f)).cone(1.9, .35, 2.2, .3, .16, .25, 8, H(0xb5603f), 0, INK);
    },
    pozzoPetrolio(g) {
      const B = H(0x2f77a8); g.box(0, -.15, 0, 2.5, .4, 7.4, CEM); for (const s of [-1, 1]) g.box(s * .75, .25, 0, .24, .24, 7, ROSSO); for (const z of [-3, -1.2, .6, 2.4]) g.box(0, .25, z, 1.6, .2, .24, Q.shade(ROSSO, .8));
      g.box(0, .48, -2.9, 1.2, .2, 1.3, SCURO); rod(g, [-.5, 1.15, -3], [.55, 1.15, -3], .46, B, 11); for (let i = 0; i < 5; i++) rod(g, [-.4 + i * .2, 1.15, -3], [-.34 + i * .2, 1.15, -3], .5, Q.shade(B, .8), 11); rod(g, [.6, 1.15, -3], [.75, 1.15, -3], .3, INK, 10); g.box(0, .48, -1.6, .9, 1.1, 1, B); rod(g, [.6, 1.2, -1.6], [.76, 1.2, -1.6], .62, INK, 12); for (const y of [-1, 1]) rod(g, [.68, 1.15 + y * .28, -3], [.68, 1.2 + y * .58, -1.6], .035, SCURO, 4, false); for (const s of [-1, 1]) { rod(g, [s * .66, 1.1, -1.6], [s * .66, 1.9, -2.2], .13, ROSSO, 5); g.box(s * .66, 1.5, -2.35, .2, .8, .6, INK); }
      for (const s of [-1, 1]) { rod(g, [s * .8, .4, -.7], [s * .2, 4, .1], .14, ROSSO, 6); rod(g, [s * .8, .4, .9], [s * .2, 4, .1], .14, ROSSO, 6); rod(g, [s * .55, 1.9, -.36], [s * .55, 1.9, .58], .08, ROSSO, 5); rod(g, [s * .68, 1.1, .74], [s * .4, 2.8, -.1], .06, ROSSO, 4, false); } rod(g, [-.55, 1.9, .58], [.55, 1.9, .58], .07, ROSSO, 5); g.box(0, 3.9, .1, .7, .3, .6, SCURO); con(g, 0, 0, .92, 0, () => scaletta(g, .4, 1.9, .5, ZINCO));
      g.cone(0, .1, 3.45, .42, .42, .2, 10, STEEL).cone(0, .3, 3.45, .2, .2, .9, 9, STEEL).cone(0, .7, 3.45, .34, .34, .12, 9, ROSSO).cone(0, 1.2, 3.45, .28, .28, .1, 9, SCURO); rod(g, [0, .9, 3.45], [-.9, .9, 3.45], .1, STEEL, 7); rod(g, [-.9, .9, 3.45], [-.9, 0, 3.45], .1, STEEL, 7); rod(g, [-.45, .9, 3.45], [-.4, .9, 3.45], .24, ROSSO, 8); ringhiera(g, [[1.15, .25, -3.5], [1.15, .25, -1.9], [1.15, .25, -.4]], .9, GIALLO);
    },
    ufficioCantiere(g) {
      const c = CANTIERE, d = Q.shade(c, .82); g.box(0, .3, 0, 7, 2.7, 3, d).box(0, .3, 0, 7.06, .18, 3.06, INK).box(0, 2.98, 0, 7.3, .2, 3.3, WHITE).box(0, 3.18, 0, 7, .08, 3, ZINCO);
      for (const s of [-1, 1]) { con(g, s * 3.5, .45, 0, s * Math.PI / 2, () => grecata(g, 2.9, 2.45, 8, c)); for (const v of [-1, 1]) g.box(s * 3.46, .3, v * 1.46, .2, 2.7, .2, WHITE); } con(g, 0, .45, -1.5, Math.PI, () => grecata(g, 6.8, 2.45, 18, c)); for (const x of [-3.05, -.95, 1, 3.2]) con(g, x, .45, 1.5, 0, () => grecata(g, .55, 2.45, 2, c));
      con(g, -2.1, .45, 1.52, 0, () => porta(g, 1, 2.05, H(0x5a4636))); for (const x of [0, 2.1]) con(g, x, 1.4, 1.52, 0, () => { finestra(g, 1.2, .9, PANNA, 1); g.box(0, .98, .2, 1.5, .08, .4, H(0xd9532f)); });
      for (const x of [-3, 3]) for (const z of [-1, 1]) g.box(x, -.4, z, .6, .72, .6, CEM); for (let i = 0; i < 2; i++) g.box(-2.1, -.1 + i * .2, 2.35 - i * .35, 1.4, .2, .4, WOOD); ringhiera(g, [[-1.35, .1, 2.6], [-1.35, .3, 1.7]], .9, GIALLO);
      g.box(2.6, 3.26, -.5, 1.2, .55, .9, ZINCO).box(2.6, 3.34, -.03, .9, .4, .05, INK).box(-1, 3.26, .3, .5, .2, .5, SCURO); rod(g, [-3, 3.2, -1], [-3, 5, -1], .04, INK, 4); g.box(3.1, 1.9, 1.56, .55, .5, .05, GIALLO).box(-3.55, 0, 2, .6, .9, .5, H(0x2f77a8)).box(-3.55, .9, 2, .66, .08, .56, INK);
    },
    fariCantiere(g) {
      const c = CANTIERE; g.box(0, .25, 0, 1.3, .2, 2, SCURO).box(0, .45, -.1, 1.24, .65, 1.6, c).frus(0, 1.1, -.1, 1.24, 1.6, 1, 1.3, .15, Q.shade(c, .9)); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) g.box(s * .63, .55 + i * .11, -.4, .04, .05, .7, INK); g.box(0, .6, .72, .7, .35, .05, SCURO).box(.2, .7, .75, .12, .12, .03, H(0x58d06a), 1);
      for (const [x, z] of [[-1, .8], [1, .8], [-1, -.9], [1, -.9]]) { rod(g, [x * .6, .35, z], [x * 1.1, .35, z * 1.15], .06, ZINCO, 4); g.box(x * 1.1, 0, z * 1.15, .3, .08, .3, INK); rod(g, [x * 1.1, .05, z * 1.15], [x * 1.1, .5, z * 1.15], .04, INK, 4); }
      for (let i = 0; i < 3; i++) rod(g, [0, 1 + i * 1.75, 0], [0, 2.9 + i * 1.75, 0], .15 - i * .035, i & 1 ? STEEL : ZINCO, 6); g.box(0, 6.2, 0, 2.3, .12, .2, INK); for (const x of [-.8, -.27, .27, .8]) g.box(x, 6.28, .02, .46, .46, .22, SCURO).box(x, 6.33, .14, .38, .36, .05, H(0xfff2c0), 1); for (const s of [-1, 1]) g.wheel(s * .72, .3, 0, .3, .12, INK, STEEL).box(s * .72, .58, 0, .3, .06, .75, INK);
      rod(g, [0, .35, 1], [0, .35, 1.9], .06, STEEL, 4); rod(g, [.1, 6.1, 0], [.18, 1.2, 0], .025, INK, 3, false);
    },
    mucchio(g, r) { r(); const q = mio(g), c = H(0xb98a5c); masso(g, q, 0, -.4, 0, [[0, 2.7], [.55, 2.1], [1.15, 1.4], [1.7, .75], [2.1, .25]], 11, [Q.shade(c, .9), c, Q.shade(c, .96), Q.shade(c, 1.06)], .1); masso(g, q, 1.7, -.4, .8, [[0, 1.6], [.6, 1], [1.3, .2]], 9, [Q.shade(c, .86), Q.shade(c, .95)], .12); for (let i = 0; i < 7; i++) { const a = q() * PI2, R = 2.1 + q() * .8, s = .14 + q() * .2; masso(g, q, Math.cos(a) * R, -.1, Math.sin(a) * R, [[0, s], [s, s * .5]], 5, [Q.shade(c, .8 + q() * .3)]); } },
    ribaltabile(g) {
      const c = CANTIERE, d = Q.shade(c, .82); g.box(0, .6, -.4, 1.5, .35, 7.2, INK); motrice(g, 2.7, c, false);
      g.frus(0, 1.1, -1.2, 2.1, 4.4, 2.7, 5.2, 1.4, d).frus(0, 1.16, -1.2, 2.14, 4.3, 2.72, 5.1, 1.3, c); g.box(0, 2.44, -1.2, 2.86, .14, 5.34, d).box(0, 2.5, 1.7, 2.7, .12, 1, d); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -3.2 + i * .8; rod(g, [s * 1.1, 1.12, -1.2 + (z + 1.2) * .88], [s * 1.4, 2.5, z], .08, d, 4, false); }
      g.box(0, 2.5, -1.2, 2.5, .09, 4.9, H(0x7a6b5b)); con(g, 0, 2.5, -1.2, 0, () => masso(g, mio(g), 0, 0, 0, [[0, 1.2], [.4, .95], [.75, .4]], 10, [H(0x8a7a68), H(0x9a8976)], .1), 1, 1, 1.95); for (const [x, z] of [[.5, .6], [-.6, -2.6], [.3, -3]]) g.box(x, 2.6, z, .35, .25, .3, H(0xa3927e)); pistone(g, [0, .8, .9], [0, 1.6, .2], .16); g.box(0, .7, -4.02, 2.3, .22, .12, d); for (const s of [-1, 1]) g.box(s * .95, .72, -4.1, .3, .16, .06, H(0xd2342a), 1).box(s * 1.02, .95, -1.7, .62, .08, 2.5, INK).box(s * 1.15, .55, .7, .4, .5, 1, ZINCO).box(s * .8, .2, -3.5, .5, .5, .04, SCURO); wheels(g, 1.1, [2.7, -1, -2.4], .55, .24);
    },
    /* cingolo lungo z: suola ad anello con denti, ruote alle estremita' e rulli; s = lato, q = mezza carreggiata, l = mezza lunghezza, h = altezza */
    cingolo(g, s, q, l, h, w) {
      const R = h / 2, D = H(0x3a3d44), n = Math.round(l * 2 / .42), x = s * q; g.box(x, h * .2, 0, w * .62, h * .6, l * 2, H(0x4a4d54));
      g.box(x, 0, 0, w, h * .2, l * 2, INK).box(x, h * .8, 0, w, h * .2, l * 2, INK); for (const z of [-l, l]) g.wheel(x, R, z, R, w * .5, INK, STEEL);
      for (let i = 0; i <= n; i++) g.box(x, h - .02, -l + i * l * 2 / n, w * 1.06, .08, .16, D); for (let i = 0; i < 4; i++) g.wheel(x + s * w * .2, h * .32, -l * .66 + i * l * .44, h * .17, w * .36, D, H(0xb9bcc0));
      for (const z of [-1, 1]) for (const a of [-.6, 0, .6]) g.box(x, R + Math.sin(a) * R * 1.02 - .05, z * (l + Math.cos(a) * R * .98), w * 1.06, .12, .1, D);
    },
    escavatore(g) { for (const s of [-1, 1]) S.cingolo(g, s, 1.2, 1.75, .9, .7); g.box(0, .35, 0, 1.9, .45, 1.9, INK).cone(0, .75, 0, .95, .95, .3, 12, H(0x4a4d54)); },
    autogru(g) { for (const s of [-1, 1]) S.cingolo(g, s, 1.75, 2.7, 1.2, 1); g.box(0, .45, 0, 2.7, .55, 2.6, H(0x4a4d54)).cone(0, .95, 0, 1.25, 1.25, .28, 14, STEEL); for (const z of [-1, 1]) g.box(0, .5, z * 1.5, 2.6, .35, .4, GIALLO); },
    serra(g) {
      const n = 14, V = H(0xdff0ea), V1 = H(0xc6e2da), pr = (a, k, R = 1) => [Math.cos(a) * 3.4 * R, .3 + Math.sin(a) * 2.75 * R, k]; for (const s of [-1, 1]) g.box(s * 3.4, -.3, 0, .3, .65, 14.1, CEM); for (const z of [-7, 7]) for (const s of [-1, 1]) g.box(s * 2.15, -.3, z, 2.5, .65, .25, CEM);
      for (let i = 0; i < n; i++) { const z = -7 + i; for (let j = 0; j < 8; j++) { const a = Math.PI * j / 8, b = Math.PI * (j + 1) / 8; if (i % 4 === 2 && j === 5) { const A = pr(a, z + .06), B = pr(b, z + .06, 1.16), C = pr(b, z + .94, 1.16), D = pr(a, z + .94); g.quad(A, B, C, D, V).quad(D, C, B, A, V1).quad(pr(a, z), pr(b, z), pr(b, z + 1), pr(a, z + 1), SCURO); } else g.quad(pr(a, z), pr(b, z), pr(b, z + 1), pr(a, z + 1), (i * 3 + j * 5) % 7 < 3 ? V : j > 4 ? V1 : H(0xd3eae4)); } }
      for (let i = 0; i <= 7; i++) for (let j = 0; j < 8; j++) rod(g, pr(Math.PI * j / 8, -7 + i * 2, 1.012), pr(Math.PI * (j + 1) / 8, -7 + i * 2, 1.012), .06, WHITE, 4, false); for (const j of [2, 4, 6]) rod(g, pr(Math.PI * j / 8, -7, 1.012), pr(Math.PI * j / 8, 7, 1.012), .055, WHITE, 4);
      for (const s of [-1, 1]) con(g, 0, 0, s * 7.02, s > 0 ? 0 : Math.PI, () => { for (let j = 0; j < 8; j++) { const a = pr(Math.PI * j / 8, 0), b = pr(Math.PI * (j + 1) / 8, 0); g.tri([0, .3, 0], a, b, j & 1 ? V1 : H(0xbfdcd4)); } for (const x of [-1.9, 1.9]) rod(g, [x, .3, .02], [x, 2.55, .02], .05, WHITE, 4, false); rod(g, [-2.95, 1.7, .02], [2.95, 1.7, .02], .05, WHITE, 4, false); }); con(g, 0, 0, 7.05, 0, () => { g.box(0, 0, 0, 1.9, 2.25, .12, WHITE); for (const k of [-1, 1]) g.box(k * .44, .08, .05, .8, 2.05, .1, H(0xa9d0c6)).box(k * .44, 1, .09, .8, .08, .07, WHITE).box(k * .14, .95, .14, .06, .3, .06, ZINCO); });
      for (let i = 0; i < 5; i++) { g.box(4, 0, -5 + i * 1.5, .7, .3, 1.1, WOOD); for (let k = 0; k < 3; k++) g.cone(4, .3, -5.35 + i * 1.5 + k * .35, .2, .05, .4, 5, k & 1 ? H(0x5f9f4a) : H(0x7ab055)); } g.cone(-3.95, 0, 5.5, .42, .42, 1.1, 10, H(0x2f77a8), 0, H(0x4f9fb8)).cone(-3.95, .5, 5.5, .45, .45, .07, 10, INK);
    },
    pozzo(g) {
      const c = H(0xa8a294), q = mio(g); g.cone(0, -.2, 0, 1.12, 1.12, 1.1, 12, Q.shade(c, .7), 0, H(0x35505f)); for (let y = 0; y < 4; y++) for (let i = 0; i < 10; i++) { const a = (i + (y & 1) * .5) / 10 * PI2; con(g, Math.cos(a) * 1.08, -.15 + y * .27, Math.sin(a) * 1.08, Math.PI / 2 - a, () => g.box(0, 0, 0, .64, .25, .28, Q.shade(c, .86 + q() * .26))); } for (let i = 0; i < 12; i++) { const a = i / 12 * PI2; con(g, Math.cos(a) * 1.05, .93, Math.sin(a) * 1.05, Math.PI / 2 - a, () => g.box(0, 0, 0, .56, .12, .42, Q.shade(c, i & 1 ? 1.06 : 1.16))); }
      for (const s of [-1, 1]) { g.box(s * 1.1, 0, 0, .18, 2.85, .18, WOOD); rod(g, [s * 1.1, 2.1, 0], [s * 1.1, 2.75, .7], .06, WOOD, 4); rod(g, [s * 1.1, 2.1, 0], [s * 1.1, 2.75, -.7], .06, WOOD, 4); } tetto(g, 2.75, 3, 2.3, .95, H(0xb23a2e), 6, true); rod(g, [-1.2, 2.2, 0], [1.45, 2.2, 0], .07, STEEL, 6); rod(g, [-.55, 2.2, 0], [.55, 2.2, 0], .17, WOOD, 9); for (let i = 0; i < 6; i++) rod(g, [-.25 + i * .09, 2.2, 0], [-.18 + i * .09, 2.2, 0], .2, H(0xd8c8a0), 8, false); rod(g, [1.45, 2.2, 0], [1.45, 1.75, .1], .05, STEEL, 5); rod(g, [1.45, 1.75, .1], [1.75, 1.75, .1], .06, WOOD, 6);
      rod(g, [0, 2.05, .1], [0, 1.75, .1], .03, H(0xd8c8a0), 4); g.cone(0, 1.2, .1, .2, .27, .42, 10, WOOD, 0, H(0x4f9fb8)).cone(0, 1.27, .1, .23, .23, .05, 10, STEEL).cone(0, 1.5, .1, .28, .28, .05, 10, STEEL); rod(g, [-.25, 1.6, .1], [0, 1.78, .1], .02, STEEL, 3); rod(g, [.25, 1.6, .1], [0, 1.78, .1], .02, STEEL, 3);
    },
    casale(g) {
      const c = H(0xf0e6cf), V = H(0x4f7f5a), T = H(0xb5603f), P = H(0xb0a48c), q = mio(g); g.box(0, -.6, 0, 10, 6, 8, c).box(0, -.6, 0, 10.24, 1.1, 8.24, P); for (const s of [-1, 1]) for (const v of [-1, 1]) for (let i = 0; i < 8; i++) g.box(s * 4.96, .5 + i * .6, v * 3.96, i & 1 ? .5 : .76, .54, i & 1 ? .76 : .5, Q.shade(P, .94 + q() * .2)); gable(g, 5.4, 10, 8.04, 2.64, c); tetto(g, 5.45, 11.4, 9.4, 3, T, 11, true); g.box(0, 2.66, 0, 10.1, .14, 8.1, Q.shade(c, .9));
      con(g, 0, .05, 4.03, 0, () => { porta(g, 1.5, 2.45, V, P); g.box(0, 1.45, .12, .9, .8, .05, GLASS); }); for (const x of [-3, 3]) for (const y of [1, 3.7]) con(g, x, y, 4.03, 0, () => { finestra(g, 1.15, 1.35, WHITE, x > 0 && y < 2 ? 1 : 0); for (const s of [-1, 1]) { g.box(s * .93, -.05, .05, .56, 1.45, .08, V); for (let i = 0; i < 5; i++) g.box(s * .93, .06 + i * .27, .1, .44, .1, .05, Q.shade(V, .8)); } if (y > 2) { g.box(0, -.42, .28, 1.3, .26, .32, T); for (let i = 0; i < 5; i++) g.box(-.48 + i * .24, -.17, .3, .18, .2, .18, i & 1 ? H(0x5f9444) : H(0xd9384a)); } }); con(g, 0, 3.7, 4.03, 0, () => finestra(g, .95, 1.2, WHITE)); con(g, 0, 6.2, 4.06, 0, () => { finestra(g, .7, .7, WHITE); });
      for (const s of [-1, 1]) { for (const z of [-2, 1.6]) for (const y of [1, 3.7]) con(g, s * 5.02, y, z, s * Math.PI / 2, () => { finestra(g, 1, 1.25, WHITE); for (const k of [-1, 1]) g.box(k * .82, -.05, .05, .48, 1.35, .08, V); }); for (const z of [-3.9, 3.9]) rod(g, [s * 5.3, 0, z], [s * 5.3, 5.4, z], .09, H(0xa8704a), 6, false); } con(g, 0, 0, -4.02, Math.PI, () => { for (const x of [-3, 3]) con(g, x, 3.7, 0, 0, () => finestra(g, 1.1, 1.25, WHITE)); con(g, 1.5, .1, 0, 0, () => porta(g, 1, 2.1, V, P)); });
      g.box(3, 6.4, -1, 1, 2.6, 1, H(0xa8553a)); for (let i = 0; i < 6; i++) g.box(3, 6.7 + i * .36, -1, 1.04, .05, 1.04, H(0xd8b090)); g.box(3, 9, -1, 1.3, .2, 1.3, P).box(3, 9.2, -1, .7, .25, .7, INK).box(3, 9.45, -1, 1, .1, 1, T);
      g.box(0, 2.8, 4.85, 3.6, .16, 1.9, WOOD); for (let i = 0; i < 6; i++) rod(g, [-1.85, 3.14 - i * .055, 4.05 + i * .34], [1.85, 3.14 - i * .055, 4.05 + i * .34], .12, Q.shade(T, i & 1 ? 1.12 : .9), 4); for (const s of [-1.5, 1.5]) { g.box(s, .05, 5.5, .2, 2.8, .2, WHITE).box(s, .05, 5.5, .36, .3, .36, P); rod(g, [s, 2.2, 5.5], [s * .6, 2.8, 5.5], .06, WHITE, 4); } g.box(0, -.25, 4.85, 3.5, .32, 1.9, P).box(0, -.3, 5.95, 2, .2, .5, P).box(-1.1, .07, 4.5, .9, .5, .4, WOOD).box(-1.1, .55, 4.35, .9, .5, .08, WOOD); for (const x of [-4.3, -2.9, 2.9, 4.3]) blob(g, -.15, .55, .95, x < 0 ? H(0x5f9444) : H(0x6ea84a));
    },
    pollaio(g) {
      const c = H(0xb23a2e), c1 = Q.shade(c, .82); g.box(0, .7, 0, 3.3, 1.75, 2.5, c1).box(0, .6, 0, 3.5, .14, 2.7, WOOD); for (const [x, z, a, w] of [[0, 1.25, 0, 3.3], [0, -1.25, Math.PI, 3.3], [1.65, 0, Math.PI / 2, 2.5], [-1.65, 0, -Math.PI / 2, 2.5]]) con(g, x, .74, z, a, () => assi(g, w, 1.7, Math.round(w / .3), c)); for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(s * 1.64, .7, v * 1.24, .18, 1.8, .18, WHITE).box(s * 1.4, -.2, v * .95, .2, .95, .2, WOOD); gable(g, 2.42, 3.3, 2.55, .85, c); tetto(g, 2.45, 4.2, 3.2, 1.05, H(0x5b636c), 7);
      con(g, .7, .95, 1.31, 0, () => { g.box(0, 0, 0, .85, 1.15, .07, WHITE).box(0, .06, .03, .65, 1, .07, INK); }); con(g, -.75, 1.25, 1.31, 0, () => finestra(g, .7, .6, WHITE)); con(g, .7, 0, 0, 0, () => { g.quad([-.35, .95, 1.4], [-.35, 0, 2.9], [.35, 0, 2.9], [.35, .95, 1.4], WOOD); for (let i = 0; i < 5; i++) g.box(0, .8 - i * .17, 1.62 + i * .27, .7, .05, .07, Q.shade(WOOD, 1.25)); }); g.box(-1.95, 1, -.2, .6, .7, 1.7, c).frus(-1.95, 1.7, -.2, .7, 1.8, .2, 1.8, .22, H(0x5b636c), 0, .2);
      const gal = (x, z, a, b, giu) => con(g, x, 0, z, a, () => { const d = Q.shade(b, .88); for (const s of [-.07, .07]) rod(g, [s, 0, 0], [s, .2, 0], .02, H(0xe8a93a), 3); g.frus(0, .16, 0, .2, .36, .3, .5, .16, b).frus(0, .32, 0, .3, .5, .16, .3, .14, b).frus(0, .36, -.24, .1, .1, .06, .26, .26, d, 0, 0, -.1); for (const s of [-1, 1]) g.box(s * .15, .24, -.02, .04, .14, .3, d); const y = giu ? .1 : .42, Z = giu ? .4 : .26; rod(g, [0, .36, .2], [0, y + .08, Z], .08, b, 5); g.box(0, y, Z, .14, .18, .15, b).box(0, y + .17, Z, .04, .09, .14, ROSSO).box(0, y - .05, Z + .07, .04, .08, .05, ROSSO).box(0, y + .07, Z + .11, .05, .05, .1, H(0xe8a93a)); }); gal(1.9, 2.6, .5, WHITE, 0); gal(-.6, 3, -.8, H(0xa8603a), 1); gal(-2, 2.2, 1.6, WHITE, 1); g.cone(-.2, 0, 2.3, .4, .4, .1, 9, ZINCO, 0, H(0xe0bc58));
    },
    carro(g) {
      const F1 = H(0xe2c25e), q = mio(g), L1 = H(0x9b7850); for (let i = 0; i < 6; i++) g.box(-.83 + i * .333, .9, 0, .3, .12, 4, Q.shade(WOOD, i & 1 ? 1.12 : 1)); for (const z of [-1.3, 1.3]) { g.box(0, .58, z, 2.2, .16, .2, WOOD); rod(g, [-1.25, .65, z], [1.25, .65, z], .07, STEEL, 6); } for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) g.box(s, 1.04 + i * .24, 0, .08, .19, 4, Q.shade(L1, i & 1 ? .92 : 1.06)); for (const z of [-1.9, -.65, .65, 1.9]) g.box(s * 1.05, .9, z, .1, .95, .14, WOOD); } for (const z of [-1.97, 1.97]) for (let i = 0; i < 2; i++) g.box(0, 1.04 + i * .24, z, 1.9, .19, .08, L1);
      masso(g, q, 0, 1, -.1, [[0, 1], [.45, 1.02], [.85, .8], [1.05, .35]], 10, [Q.shade(F1, .9), F1, Q.shade(F1, 1.08)], .12); con(g, 0, 0, 0, 0, () => { for (const z of [-1.1, 1.05]) masso(g, q, 0, 1, z, [[0, .9], [.4, .88], [.75, .45]], 9, [Q.shade(F1, .94), F1], .14); }); for (let i = 0; i < 12; i++) { const a = q() * PI2, x = Math.cos(a) * .7, z = Math.sin(a) * 1.7; doppio(g, [x, 1.5, z], [x + .07, 1.5, z], [x * 1.4, 1.75 + q() * .2, z * 1.1], Q.shade(F1, .8 + q() * .35)); } rod(g, [.3, 1.6, .6], [.9, 3, 1.3], .035, WOOD, 4);
      for (const z of [-1.3, 1.3]) for (const s of [-1, 1]) con(g, s * 1.17, .65, z, Math.PI / 2, () => { const P = giroP(0, 0, 0, .6, 12).map(p => [p[0], p[2], 0]); for (let i = 0; i < 12; i++) { rod(g, P[i], P[i + 1], .065, H(0xb23a2e), 4, false); if (i % 2 === 0) rod(g, [0, 0, 0], P[i], .035, WOOD, 4, false); } rod(g, [0, 0, -.12], [0, 0, .12], .13, WOOD, 8); }); rod(g, [0, .8, 1.9], [0, .45, 4], .07, WOOD, 5); rod(g, [-.45, .47, 3.85], [.45, .47, 3.85], .05, WOOD, 5);
    },
    arnie(g) { const c = [H(0xf0d060), H(0x7fb0d0), WHITE, H(0xe59a5a)]; for (let i = 0; i < 4; i++) con(g, i * 1.5 - 2.2, 0, 0, 0, () => { const k = c[i], d = Q.shade(k, .84); for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(s * .34, -.1, v * .34, .12, .42, .12, WOOD); g.box(0, .28, .06, 1, .08, 1.12, WOOD).box(0, .36, 0, .9, .44, .9, k).box(0, .8, 0, .94, .04, .94, d).box(0, .84, 0, .9, i & 1 ? .42 : .3, .9, Q.shade(k, 1.05)).box(0, .42, .45, .55, .07, .04, INK).box(0, .58, .46, .3, .07, .05, d).box(0, .98, .46, .3, .07, .05, d); const y = i & 1 ? 1.26 : 1.14; g.box(0, y, 0, 1.06, .1, 1.06, ZINCO).box(.12, y + .1, -.1, .34, .16, .28, H(0xa8a294)); for (let b = 0; b < 3; b++) g.box(-.3 + b * .3, .62 + b * .24, .7 + (b * 7 % 3) * .14, .07, .06, .1, b & 1 ? INK : GIALLO); }); },
    /* ---- porto ---- */
    magazzino(g, r) { /* capannone grande, tetto a dente di sega */
      const w = 16, l = 26, c = pick([H(0xd5d3cb), H(0xc3ccd0), H(0xd9cfba)], r), a = H(0x2f6f8f), t = H(0x7c8894), N = 6, p = (l - .8) / N;
      g.box(0, -.6, 0, w + 1.6, .7, l + 1.6, CEM).box(0, .1, 0, w, 5.9, l, Q.shade(c, .84)).box(0, 5.9, 0, w - .2, .12, l - .2, Q.shade(t, .8));
      for (const s of [-1, 1]) con(g, s * (w / 2 + .02), .1, 0, s * Math.PI / 2, () => { pannelli(g, l, 5.1, 13, c); g.box(0, 5.1, 0, l + .16, .85, .16, a).box(0, 5.95, 0, l + .2, .1, .34, ZINCO); con(g, 0, 4.05, .05, 0, () => nastro(g, l - 2, .8, 22)); for (let i = -2; i <= 2; i++) con(g, i * 5, 0, .05, 0, () => { carico(g, 3.1, 3, i & 1 ? H(0xe6e3da) : H(0xd58a2c)); g.box(2.05, 1.5, .06, .55, .55, .06, WHITE).box(2.05, 1.64, .1, .26, .26, .03, a); }); for (const x of [-l / 2 + .25, l / 2 - .25]) rod(g, [x, 0, .18], [x, 5.1, .18], .11, ZINCO, 6, false); });
      for (const v of [0, Math.PI]) con(g, 0, .1, 0, v, () => con(g, 0, 0, l / 2 + .02, 0, () => { pannelli(g, w, 5.1, 8, c); g.box(0, 5.1, 0, w + .16, .85, .16, a).box(0, 5.95, 0, w + .2, .1, .34, ZINCO);
        if (!v) { carico(g, 5.2, 3.9, H(0x59656f)); con(g, 5.6, 0, .06, 0, () => { g.box(0, 0, 0, 3, 4.6, .14, SCURO); for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) g.box(-.95 + i * .95, .1 + j * 1.5, .05, .82, 1.36, .12, j === 1 && i ? LUCE : GLASS, j === 1 && i ? 1 : 0); g.box(0, 2.6, .7, 3.3, .14, 1.4, a); }); con(g, -5.6, 1.3, .06, 0, () => nastro(g, 3.2, 1.1, 4)); g.box(0, 5.25, .12, 4.6, .5, .05, WHITE).box(-1.5, 5.35, .16, .9, .3, .03, H(0xd58a2c)).box(.6, 5.42, .16, 2.4, .16, .03, a); }
        else { con(g, -3, 4.05, .05, 0, () => nastro(g, 7, .8, 8)); con(g, -5, 0, .06, 0, () => porta(g, 1.1, 2.3, H(0xd9532f))); con(g, 5.8, 0, .25, 0, () => scaletta(g, .3, 6.9, .6, ZINCO)); g.box(1.5, .1, .6, 2.2, 1.6, 1, ZINCO).box(1.5, .4, 1.12, 1.7, 1, .05, SCURO); } }));
      for (let i = 0; i < N; i++) { /* denti: falda in lamiera e vetrata verticale */
        const z0 = -l / 2 + .4 + i * p, z1 = z0 + p, X = w / 2 - .25, y0 = 6, y1 = 8.1; g.quad([-X, y1, z1], [X, y1, z1], [X, y0, z0], [-X, y0, z0], t); g.quad([-X, y0, z1], [X, y0, z1], [X, y1, z1], [-X, y1, z1], GLASS); g.tri([X, y0, z1], [X, y0, z0], [X, y1, z1], c).tri([-X, y0, z0], [-X, y0, z1], [-X, y1, z1], c);
        for (let k = 0; k <= 12; k++) { const x = -X + .1 + k * (2 * X - .2) / 12; rod(g, [x, y0 + .03, z0], [x, y1 + .03, z1], .055, Q.shade(t, 1.18), 4, false); g.box(x, y0 + .1, z1 + .02, .1, y1 - y0 - .15, .08, PANNA); } g.box(0, y1 - .06, z1, 2 * X + .2, .16, .26, PANNA).box(0, 7, z1 + .02, 2 * X, .08, .07, PANNA); for (let k = 0; k < 4; k++) g.box(-X + 1.9 + k * 4, 7.1, z1 + .03, 1.1, .8, .03, H(0x86a9bd));
        if (i & 1) { const x = i % 4 === 1 ? 4 : -4; g.cone(x, 6.9, z0 + p * .5, .5, .5, .9, 9, ZINCO).cone(x, 7.8, z0 + p * .5, .7, .2, .35, 9, STEEL); }
      }
    },
    camion(g, r) {
      const c = pick([H(0xd9532f), H(0x2a6fa8), WHITE], r), k = pick(CC, r); g.box(0, .7, -1.6, 1.3, .32, 11.4, INK).box(0, .92, -2, 2.4, .14, 10.6, SCURO); const k2 = pick(CC, mio(g)); for (const s of [-1, 1]) con(g, 0, 1.06, -2 + s * 2.67, -Math.PI / 2, () => container(g, 0, s > 0 ? k : k2), 5.26 / CL, 1, 1); motrice(g, 5.6, c);
      for (const s of [-1, 1]) { g.box(s * 1.05, .5, 1.1, .5, .55, 1.5, ZINCO).box(s * 1.06, .5, .7, .53, .57, .07, INK).box(s * 1.06, .5, 1.5, .53, .57, .07, INK).box(s * 1.18, .55, -1.9, .06, .4, 4.2, ZINCO).box(s * 1, .35, -7.15, .5, .6, .05, SCURO).box(s * .95, .74, -7.33, .42, .17, .06, H(0xd2342a), 1).box(s * .9, .1, -.1, .12, .8, .14, STEEL).box(s * .9, .05, -.1, .34, .07, .34, STEEL); for (const z of [-5, -6.3, 3.2]) g.box(s * 1.05, 1, z, .46, .06, 1.1, INK); } g.box(0, .5, -7.28, 2.3, .16, .12, ROSSO).box(0, .76, -7.33, .55, .15, .05, WHITE);
      wheels(g, 1.05, [5.6, 3.2, -5, -6.3], .5, .2);
    },
    muletto(g) {
      const c = H(0xf0a52a), d = Q.shade(c, .8); g.box(0, .3, -.25, 1.24, .22, 1.9, INK).box(0, .5, -.95, 1.3, .7, .75, c).frus(0, .35, -1.35, 1.2, .25, 1.05, .15, .75, SCURO).box(0, .5, .35, 1.2, .3, .5, c).box(0, 1.2, -.9, 1.1, .1, .6, d).box(0, 1, -.4, .6, .16, .55, INK).box(0, 1.14, -.68, .6, .55, .14, INK);
      rod(g, [0, .75, .45], [0, 1.3, .2], .04, INK, 4); con(g, 0, 1.3, .2, 0, () => { const V = giroP(0, 0, 0, .2, 8); for (let i = 0; i < 8; i++) rod(g, V[i], V[i + 1], .03, INK, 4, false); });
      for (const s of [-1, 1]) { rod(g, [s * .56, .8, .5], [s * .5, 2.2, .2], .05, INK, 5); rod(g, [s * .56, 1.15, -1.1], [s * .5, 2.2, -.85], .05, INK, 5); g.box(s * .4, .1, .9, .12, 2.7, .16, STEEL).box(s * .26, .1, .98, .08, 2.3, .1, SCURO).box(s * .35, .12, 1.65, .16, .07, 1.35, ZINCO).box(s * .35, .12, 1.02, .16, .7, .08, ZINCO).box(s * .48, .62, .62, .18, .16, .08, LUCE, 1).box(s * .5, .62, -1.45, .16, .12, .05, H(0xd2342a), 1); }
      for (const y of [.2, .7, 1.5, 2.72]) g.box(0, y, .92, .9, .09, .12, SCURO); for (let i = 0; i < 6; i++) g.box(0, 2.2, -.92 + i * .22, 1.15, .07, .08, INK); g.box(0, 2.2, .24, 1.2, .1, .1, INK).cone(0, 2.28, -.6, .1, .08, .18, 7, H(0xff9a2a), 1); wheels(g, .6, [.5, -.9], .33, .14);
      for (const x of [-.45, 0, .45]) g.box(x, .2, 1.75, .14, .1, 1.15, WOOD); g.box(0, .3, 1.75, 1.15, .05, 1.15, H(0xa8825a)).box(0, .35, 1.75, 1.05, .8, 1.05, H(0xc39b63)).box(0, .35, 1.75, .14, .82, 1.07, H(0xe0c48c)).box(.3, .6, 2.29, .3, .22, .02, WHITE);
    },
    pallet(g, r) {
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 1.5, h = .5 + r() * 1.3, c = pick([H(0xc39b63), H(0x3f7fa3), H(0xd8d4c8)], r), n = Math.max(1, Math.round(h / .5)), d = Q.shade(c, .8); for (const z of [-.5, 0, .5]) g.box(x, 0, z, 1.25, .1, .14, WOOD); for (let k = 0; k < 5; k++) g.box(x - .52 + k * .26, .1, 0, .2, .06, 1.2, Q.shade(WOOD, k & 1 ? 1.15 : 1.02));
        for (let y = 0; y < n; y++) for (const s of [-1, 1]) for (const v of [-1, 1]) { const b = h / n; g.box(x + s * .275, .17 + y * b, v * .265, .53, b - .03, .51, Q.shade(c, (s * v > 0) === !(y & 1) ? 1 : .92)).box(x + s * .275, .17 + y * b + b * .3, v * .53, .2, b * .3, .02, (y + i) & 1 ? WHITE : d); } for (const s of [-.28, .28]) g.box(x + s, .16, 0, .05, h + .02, 1.08, d);
      }
    },
    faroTorre(g) {
      g.box(0, 0, 0, 1.5, .3, 1.5, CEM).box(0, .3, 0, 1.2, .5, 1.2, H(0x8d8b84)); for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(s * .42, .8, v * .42, .12, .14, .12, ZINCO); for (let i = 0; i < 4; i++) g.cone(0, .8 + i * 3.75, 0, .3 - i * .04, .27 - i * .04, 3.75, 9, i & 1 ? STEEL : Q.shade(STEEL, 1.08)).cone(0, .8 + i * 3.75, 0, .36 - i * .04, .36 - i * .04, .12, 9, SCURO); con(g, 0, 0, .34, 0, () => scaletta(g, 1.6, 14.8, .42, ZINCO)); g.box(.36, 1.2, 0, .2, .7, .4, GIALLO);
      g.box(0, 14.9, -.15, 2.9, .08, 1.3, ZINCO); ringhiera(g, [[-1.4, 14.98, .45], [-1.4, 14.98, -.75], [1.4, 14.98, -.75], [1.4, 14.98, .45]], .7, GIALLO); g.box(0, 15.6, 0, 3, .3, .3, INK); for (let i = -1; i <= 1; i++) for (const v of [-1, 1]) g.box(i, 15.15, v * .28, .74, .46, .26, SCURO).box(i, 15.2, v * .43, .64, .36, .05, H(0xfff2c0), 1);
    },
    bitta(g) { g.cone(0, 0, 0, .55, .5, .1, 10, SCURO).cone(0, .1, 0, .42, .3, .5, 10, INK).cone(0, .6, 0, .42, .56, .1, 10, H(0xd9a428)).cone(0, .7, 0, .56, .42, .15, 10, H(0xf2b92e)); for (const y of [.18, .3]) { const P = giroP(0, y, 0, .44, 8); for (let i = 0; i < 8; i++) rod(g, P[i], P[i + 1], .06, H(0xd8c8a0), 4, false); } },
    coni(g) { for (let i = -1; i <= 1; i++) con(g, i * 1.6, 0, 0, i, () => PR.cono(g)); },
    gruBanchina(g) { /* gambe su z=0 e z=-7, braccio verso l'acqua (+z) */
      const c = H(0xd9532f), d = Q.shade(c, .82), W2 = WHITE, W3 = Q.shade(WHITE, .88), h = 21;
      for (const x of [-7, 7]) {
        for (const z of [0, -7]) { g.box(x, 0, z, .9, h, .9, c).box(x, .75, z, 1.4, .8, 2.9, INK).box(x, 2.3, z, 1.02, .5, 1.02, GIALLO).box(x, 2.8, z, 1.02, .5, 1.02, INK).box(x, 11, z, 1.1, .3, 1.1, d); for (const k of [-1, -.35, .35, 1]) g.wheel(x, .42, z + k, .4, .3, SCURO, STEEL); g.cone(x, 1.55, z + (z ? -1.1 : 1.1), .16, .14, .25, 7, H(0xff9a2a), 1); }
        g.box(x, 6.5, -3.5, .7, .8, 6.4, c).box(x, h - 1, -3.5, .8, 1, 8, c); rod(g, [x, 7, 0], [x, h - 1, -7], .25, c, 6); rod(g, [x, 7, -7], [x, h - 1, 0], .18, d, 6); con(g, x + Math.sign(x) * .5, 0, -7, Math.sign(x) * Math.PI / 2, () => scaletta(g, 1.5, 20, .6, ZINCO));
        g.box(x * .3, h, 8, .7, 1.1, 38, W2).box(x * .3, h + 1.1, 8, .9, .1, 38, W3); for (let i = 0; i < 12; i++) g.box(x * .3 + Math.sign(x) * .36, h + .1, -9.4 + i * 3.2, .06, .9, .2, W3); ringhiera(g, Array.from({ length: 13 }, (_, i) => [x * .3 + Math.sign(x) * .35, h + 1.2, -10 + i * 3]), .9, c);
      }
      for (let i = 0; i < 9; i++) { const z = -8 + i * 4; rod(g, [-2.1, h + .9, z], [2.1, h + .9, z], .14, W2, 5, false); if (i < 8) { rod(g, [-2.1, h + .9, z], [2.1, h + .9, z + 4], .08, W3, 4, false); rod(g, [2.1, h + .9, z], [-2.1, h + .9, z + 4], .08, W3, 4, false); } } g.box(0, h, 27, 5.2, 1.1, .5, ROSSO).box(-1.5, h + 1.1, 27, .3, .3, .3, H(0xff4a3a), 1).box(1.5, h + 1.1, 27, .3, .3, .3, H(0xff4a3a), 1);
      g.box(0, h - 1, 0, 14, 1, .9, c).box(0, h - 1, -7, 14, 1, .9, c).box(0, 6.5, -7, 14, .8, .7, c); for (const s of [-1, 1]) rod(g, [s * 6.8, h - 1.2, -7], [0, 7.3, -7], .16, d, 6);
      const m = H(0x4a5a6c); g.box(0, h + 1.2, -8, 6, 2.8, 5, Q.shade(m, .9)).box(0, h + 4, -8, 6.4, .2, 5.4, Q.shade(m, 1.2)).box(0, h + 4.2, -7, 1.6, .6, 1.2, ZINCO); for (const s of [-1, 1]) con(g, s * 3, h + 1.3, -8, s * Math.PI / 2, () => { grecata(g, 5, 2.6, 9, m); con(g, 1, .8, .1, 0, () => finestra(g, 1.1, .8, PANNA, s > 0 ? 1 : 0)); }); con(g, 0, h + 1.3, -10.5, Math.PI, () => { grecata(g, 6, 2.6, 10, m); g.box(0, .7, .1, 2, 1.1, .1, SCURO); });
      cabina(g, 3.3, h - 2.4, 4.6, 1.7, 2, 1.8, WHITE); g.box(2.9, h - .4, 4.6, 1.6, .4, .5, c);
      for (const s of [-3, 3]) { rod(g, [s, h, 0], [0, h + 9, -1], .3, c, 6); rod(g, [s, h + 1, -7], [0, h + 9, -1], .18, d, 6); } rod(g, [-1.5, h + 4.5, -.5], [1.5, h + 4.5, -.5], .15, c, 5); g.box(0, h + 8.7, -1, 1.4, .6, 1.2, d).box(0, h + 9.3, -1, .3, .3, .3, H(0xff4a3a), 1); for (const s of [-.35, .35]) { rod(g, [s, h + 9, -1], [s * 5, h + 1, 22], .1, INK, 4); rod(g, [s, h + 9, -1], [s * 5, h + 1, 11], .08, INK, 4); rod(g, [s, h + 9, -1], [s * 5, h + 1, -10], .1, INK, 4); }
    },
    nave(g, r) { /* lunga 104 su z, prua verso +z */
      const c = H(0x1f3f5c), k = H(0x9a3a2c), P = H(0x7c8b8c), B = WHITE, B1 = Q.shade(WHITE, .9), A = H(0xd9532f);
      g.loft([[-52, 7, 8.5, -1, 1.6], [-44, 9.5, 10, -1, 1.6], [30, 9.5, 10, -1, 1.6], [44, 5, 7.5, -1, 1.6], [53, .3, 1.6, -1, 1.6]], k); g.loft([[-52, 8.5, 9, 1.6, 8], [-44, 10, 10, 1.6, 8], [30, 10, 10, 1.6, 8], [44, 7.5, 9, 1.6, 8.8], [55, 1.6, 2.6, 1.6, 10]], c, 0, P);
      for (const s of [-1, 1]) { g.box(s * 10.03, 1.5, -7, .08, .35, 74, WHITE).box(s * 10.04, 7.3, -7, .1, .7, 74, Q.shade(c, 1.3)).box(s * 10.03, 4.2, -6, .08, 1.7, 15, WHITE).box(s * 10.07, 4.55, -6, .05, 1, 12.6, A); for (let i = 0; i < 9; i++) g.box(s * 10.03, 5.7, -40 + i * 7.6, .07, .5, .5, GLASS).box(s * 10.06, 2.3, -40 + i * 7.6, .1, 4.6, .16, Q.shade(c, .85)); ringhiera(g, Array.from({ length: 15 }, (_, i) => [s * 9.8, 8, -44 + i * 5.28]), 1.1, B); con(g, s * 6.6, 5.6, 46.6, s * 1.05, () => { rod(g, [0, 1.2, .3], [0, -.6, .5], .16, INK, 5); rod(g, [-.8, -.3, .5], [0, -.8, .5], .15, INK, 5); rod(g, [.8, -.3, .5], [0, -.8, .5], .15, INK, 5); }); }
      g.box(0, 8, -42, 18, 9, 8, B).box(0, 17, -41, 20, 2.6, 6, B).box(0, 19.6, -41, 20.4, .25, 6.5, B1).box(0, 17.8, -37.95, 19, 1.2, .15, GLASS); for (let i = -6; i <= 6; i++) g.box(i * 1.5, 17.7, -37.85, .16, 1.4, .12, B1); for (const y of [9.4, 11.5, 13.6, 15.5]) { for (let i = -5; i <= 5; i++) g.box(i * 1.5, y, -37.95, .8, .8, .12, i % 4 === 1 ? LUCE : GLASS, i % 4 === 1 ? 1 : 0); g.box(0, y - .5, -37.7, 18.3, .12, .7, B1); for (const s of [-1, 1]) for (let i = 0; i < 4; i++) g.box(s * 9.03, y, -44.6 + i * 1.8, .1, .8, .8, GLASS); }
      for (const s of [-1, 1]) { con(g, s * 9.8, 12.2, -42, 0, () => { g.loft([[-2, .25, .5, 0, 1], [-1.2, .7, .95, -.3, 1], [1.2, .7, .95, -.3, 1], [2, .25, .5, 0, 1]], H(0xff7a2a)); g.frus(0, 1, 0, 1.7, 3.2, .9, 2.2, .6, H(0xff8f3f)); for (const z of [-1.3, 1.3]) rod(g, [-s * .8, 2.4, z], [s * .1, 2.6, z], .1, B, 5); }); ringhiera(g, [[s * 10, 19.8, -44], [s * 10, 19.8, -41], [s * 10, 19.8, -38]], 1, B); }
      g.box(0, 17, -46, 4, 6, 4, A).box(0, 21, -46, 4.1, .9, 4.1, WHITE).box(0, 22.9, -46, 3.6, .5, 3.6, INK); for (const x of [-1, 0, 1]) g.cone(x, 23.2, -46, .35, .3, 1, 8, INK); rod(g, [0, 19.8, -40], [0, 25, -40], .22, B, 7); rod(g, [-1.8, 23, -40], [1.8, 23, -40], .1, B, 5); g.box(0, 22, -39.6, 2.6, .3, .3, B1).box(0, 25, -40, .4, .35, .4, H(0xff4a3a), 1).cone(4, 19.8, -41, .7, .7, .5, 9, B).cone(4, 20.3, -41, .7, .2, .6, 9, B);
      const own = mio(g); for (let z = -32; z < 34; z += 12.9) { for (let i = -3; i <= 3; i++) { const n = 1 + (r() * 3.4 | 0); for (let j = 0; j < n; j++) { const q = pick(CC, r); const q2 = pick(CC, own); for (const s of [-1, 1]) con(g, i * 2.55, 8 + j * CH, z + s * 3.08, Math.PI / 2, () => container(g, 0, s > 0 ? q : q2, j === n - 1, true, s > 0)); } } for (const s of [-1, 1]) g.box(s * 9.3, 8, z + 6.45, .35, 5, .4, B1); g.box(0, 8, z + 6.45, 18.4, .5, .5, B1); }
      g.box(0, 8.8, 43.5, 3, 1, 3, B).box(0, 9.8, 43.5, 2.4, .8, 2, B1); for (const s of [-1, 1]) { rod(g, [s * 1.4 - .5, 9.6, 47], [s * 1.4 + .5, 9.6, 47], .55, SCURO, 10); g.cone(s * 4, 8.7, 41, .35, .35, .8, 8, INK).cone(s * 2.4, 8.9, 50, .35, .35, .8, 8, INK); ringhiera(g, [[s * 8.4, 8.9, 42], [s * 6.4, 9.2, 46], [s * 4.2, 9.6, 50], [s * 2.2, 10, 54]], 1.1, B); } rod(g, [0, 8, 47.8], [0, 17, 47.8], .22, B, 7); rod(g, [-1, 15, 47.8], [1, 15, 47.8], .1, B, 5); g.box(0, 17, 47.8, .4, .35, .4, LUCE, 1);
    },
    rimorchiatore(g) {
      const c = H(0xc8432b), P = H(0x8d6a4c); g.loft([[-7, 2.4, 3, -1, 1.6], [3, 2.8, 3.4, -1, 1.8], [7.5, .4, 1, -1, 2.8]], c, 0, P); for (const s of [-1, 1]) { g.box(s * 3.12, 1.3, -2, .25, .4, 9.6, INK).box(s * 2.95, .1, -2, .1, .2, 9.4, WHITE); ringhiera(g, [[s * 2.8, 1.6, -6.6], [s * 3, 1.65, -3.4], [s * 3.1, 1.7, 0], [s * 3.1, 1.8, 3], [s * 1.9, 2.35, 5.6]], .75, WHITE); }
      g.box(0, 1.6, .4, 3.6, 2.2, 5, WHITE).box(0, 3.75, .4, 3.9, .14, 5.3, Q.shade(WHITE, .85)).box(0, 3.89, 1, 2.9, 1.5, 2.5, GLASS).box(0, 3.89, 1, 3, .5, 2.6, WHITE).box(0, 5.35, 1, 3.5, .18, 3.1, c); for (const s of [-1, 1]) { for (const v of [-1, 0, 1]) g.box(s * 1.44, 3.9, 1 + v * 1.24, .14, 1.46, .14, WHITE); for (const z of [-1.2, .4, 2]) con(g, s * 1.8, 2.7, z, s * Math.PI / 2, () => { rod(g, [0, 0, 0], [0, 0, .07], .33, ZINCO, 10); disco(g, 0, 0, .08, .24, 10, GLASS); }); } for (const x of [-.72, 0, .72]) g.box(x, 4.3, 2.28, .1, 1.05, .1, WHITE); con(g, .9, 1.65, 2.9, 0, () => porta(g, .7, 1.7, H(0x2f6f8f)));
      g.cone(0, 3.85, -1.4, .62, .52, 1.9, 11, H(0xf2b92e)).cone(0, 4.8, -1.4, .6, .58, .4, 11, c).cone(0, 5.7, -1.4, .56, .56, .35, 11, INK); rod(g, [0, 5.5, .4], [0, 8, .4], .1, WHITE, 6); rod(g, [-.8, 7, .4], [.8, 7, .4], .06, WHITE, 4); g.box(0, 8, .4, .24, .24, .24, H(0xff4a3a), 1).box(0, 6.4, .7, 1.1, .16, .16, WHITE).box(.9, 5.53, 2, .4, .34, .3, LUCE, 1);
      rod(g, [-.8, 2.2, -3.6], [.8, 2.2, -3.6], .5, STEEL, 10); for (const s of [-.9, .9]) rod(g, [s, 2.2, -3.6], [s + .1, 2.2, -3.6], .72, INK, 10); g.box(0, 1.55, -3.6, 2.2, .3, 1.2, SCURO); rod(g, [0, 2.5, -3.9], [0, 2.1, -6.6], .07, H(0xd8c8a0), 4); for (const x of [-1.6, 1.6]) g.cone(x, 1.55, -5.8, .22, .22, .6, 8, INK);
      for (let z = -5.4; z < 5; z += 1.75) for (const s of [-1, 1]) g.wheel(s * (z > 3 ? 2.95 : 3.3), .85, z, .55, .2, INK, H(0x15161a)); rod(g, [-.9, 1.6, 7.5], [.9, 1.6, 7.5], .5, INK, 9);
    },
    /* ---- deserto ---- */
    mesa(g, r) { /* raggio circa 17, alta circa 14 */
      for (let i = 0; i < 13; i++) r(); const q = mio(g), C = [H(0xa8482a), H(0xb5532f), H(0xc2683c), H(0xcf7443), H(0xa8482a), H(0xbf6238), H(0xd98a55), H(0xb75a33), H(0xc97a4a), H(0xe0a070)];
      masso(g, q, 0, -2, 0, [[0, 17.2], [2.6, 15.8], [4.9, 14.4], [5.2, 14.9], [7.4, 13.6], [9.2, 12.6], [10.6, 11.9], [11, 12.3], [13, 11.2], [14.8, 10.3], [16, 9.6]], 16, C, .1, H(0xe2a06a)); masso(g, q, q() * 3 - 1.5, 13.6, q() * 3 - 1.5, [[0, 6.2], [.9, 5.5], [1.5, 4.2]], 10, [H(0xb75a33), H(0xcf7443)], .16, H(0xe8b07c));
      for (let i = 0; i < 12; i++) { const a = q() * PI2, s = .7 + q() * 2, R = 14.4 + q() * 1.6; masso(g, q, Math.cos(a) * R, -.9, Math.sin(a) * R, [[0, s * 1.3], [s * .7, s * 1.1], [s * 1.4, s * .5]], 7, [C[i % 10], Q.shade(C[i % 10], 1.08)], .2); } for (let i = 0; i < 4; i++) { const a = q() * PI2, R = 3 + q() * 5; con(g, Math.cos(a) * R, R < 5 ? 15 : 13.9, Math.sin(a) * R, 0, () => g.cone(0, 0, 0, .5, .1, .7, 6, H(0x8a8f4c))); }
    },
    guglia(g, r) {
      const h = 9 + r() * 4; r(); const q = mio(g), c = H(0xc2683c), C = [Q.shade(c, .82), c, Q.shade(c, .9), H(0xcf7a48), Q.shade(c, .86), H(0xb85c34), H(0xd98a55)]; masso(g, q, 0, -1, 0, [[0, 3.8], [h * .1, 3], [h * .25, 2.5], [h * .29, 2.75], [h * .5, 2], [h * .66, 1.55], [h * .78, 1.4], [h * .82, 2.2], [h * .94, 2], [h, 1.3]], 10, C, .13, H(0xe2a06a)); for (let i = 0; i < 6; i++) { const a = q() * PI2, s = .35 + q() * .6, R = 3.1 + q() * .7; masso(g, q, Math.cos(a) * R, -.4, Math.sin(a) * R, [[0, s * 1.2], [s, s * .5]], 6, [C[i]], .2); }
    },
    roccia(g, r, c = H(0xb9653d)) { const s = .8 + r() * 1.1; g.cone(0, -.5, 0, s * 1.25, s * .6, s * 1.1 + .5, 5 + (r() * 2 | 0), c, 0, Q.shade(c, 1.14), r() * 6).cone(s, -.4, s * .4, s * .7, s * .3, s * .6 + .4, 5, Q.shade(c, .9)); },
    cactus(g, r) {
      const c = Q.mix(H(0x4d8a4a), H(0x6a9c4e), r()), h = 3 + r() * 1.8, q = mio(g), F1 = [H(0xf0c46a), H(0xe86a8a), WHITE][q() * 3 | 0];
      const fusto = (x, y, z, R, l, n) => { const P = (k, i) => { const a = i / (n * 2) * PI2, e = R * k[1] * (i & 1 ? .76 : 1); return [x + Math.cos(a) * e, y + k[0], z + Math.sin(a) * e]; }, Z = [[0, .9], [l * .5, 1], [l, .94], [l + R * .6, .62], [l + R * .85, .1]]; for (let k = 0; k < 4; k++) for (let i = 0; i < n * 2; i++) g.quad(P(Z[k], i + 1), P(Z[k], i), P(Z[k + 1], i), P(Z[k + 1], i + 1), Q.shade(c, (i & 1 ? .84 : 1.06) + (k > 1 ? .07 : 0))); g.cone(x, y + l + R * .78, z, .05, .14, .14, 6, F1); };
      fusto(0, -.2, 0, .43, h, 6); for (let i = 0; i < 8; i++) { const a = (i * 5 % 12) / 12 * PI2, y = .5 + i * (h - .8) / 8; g.cone(Math.cos(a) * .42, y, Math.sin(a) * .42, .035, .001, .12, 3, H(0xf0e6c0)); }
      for (const s of r() < .75 ? [-1, 1] : [1]) { const y = h * (.35 + r() * .2), l = 1.3 + r() * .6; rod(g, [0, y, 0], [s * .8, y + .06, 0], .24, c, 8, false); rod(g, [s * .8, y + .06, 0], [s * 1.1, y + .32, 0], .24, Q.shade(c, .94), 8, true); fusto(s * 1.1, y + .2, 0, .27, l - .25, 4); } for (let i = 0; i < 3; i++) { const a = q() * PI2; masso(g, q, Math.cos(a) * .6, -.1, Math.sin(a) * .6, [[0, .2], [.2, .1]], 5, [H(0xb9653d)]); }
    },
    arbusto(g, r) {
      const c = pick([H(0xa39a55), H(0x8a8f4c), H(0xb08a4e)], r), d = Q.shade(c, .84), u = Q.shade(c, 1.12); for (let i = 0; i < 6; i++) { const a = i + r(), e = .7 + r() * .5, h = .7 + r() * .5, X = Math.cos(a), Z = Math.sin(a), p = [X * .15, -.05, Z * .15], q = [Math.cos(a + .5) * .3, -.05, Math.sin(a + .5) * .3], m = [X * e * .5, h * .68, Z * e * .5], m1 = [m[0] - Z * .11, m[1] - .05, m[2] + X * .11], t = [X * e, h, Z * e]; g.tri(p, q, m, c).tri(p, m, q, d).tri(m, m1, t, u).tri(m, t, m1, c); for (const s of [-1, 1]) doppio(g, [m[0] * .7, m[1] * .6, m[2] * .7], [m[0] * .8, m[1] * .8, m[2] * .8], [m[0] + X * .2 - Z * s * .42, m[1] + .22, m[2] + Z * .2 + X * s * .42], i & 1 ? u : c); }
    },
    stazione(g) { /* fronte verso +z */
      const c = H(0xe7d3b0), a = H(0xc8432b), b = H(0x3c8a93), c1 = Q.shade(c, .87); g.box(0, .01, 3, 24, .1, 18, H(0xa79b8c)); for (const x of [-8, 0, 8]) g.box(x, .1, 3, .08, .02, 18, H(0x92877a)); for (let i = 0; i < 6; i++) g.box(-10 + i * 4, .1, 11.4, 2, .025, .3, GIALLO);
      g.box(0, 0, -4, 14, 4, 6, c).box(0, 0, -4, 14.1, .7, 6.1, b).box(0, .7, -4, 14.14, .12, 6.14, WHITE).box(0, 4, -4, 14.8, .5, 6.8, a).box(0, 4.16, -4, 14.9, .14, 6.9, WHITE).box(0, 4.5, -4, 14.3, .05, 6.3, c1); g.box(-3, 4.5, -4.5, 2, .8, 1.5, ZINCO).box(-3, 4.65, -3.72, 1.6, .5, .05, SCURO).cone(3, 4.5, -5, .3, .3, .7, 8, STEEL).cone(3, 5.2, -5, .48, .15, .25, 8, ZINCO);
      con(g, -3, .85, -.98, 0, () => { g.box(0, 0, 0, 5.2, 2, .14, WHITE).box(0, .1, .05, 5, 1.8, .12, GLASS); for (const x of [-1.25, 0, 1.25]) g.box(x, .1, .1, .1, 1.8, .1, WHITE); for (const [x, w, k] of [[-1.9, .8, GIALLO], [.6, .7, WHITE], [1.9, .8, a]]) g.box(x, .3, .12, w, .5, .03, k); }); for (let i = 0; i < 9; i++) { const x = -5.8 + i * .66; g.quad([x, 3.3, -.95], [x, 3, .15], [x + .66, 3, .15], [x + .66, 3.3, -.95], i & 1 ? WHITE : a); doppio(g, [x, 3, .15], [x + .66, 3, .15], [x + .33, 2.78, .17], i & 1 ? WHITE : a); } con(g, 1.3, .1, -.98, 0, () => { porta(g, 1.25, 2.4, H(0x5a4636)); g.box(0, 1.35, .1, .9, .85, .08, GLASS).box(-.2, 1.5, .15, .4, .2, .03, LUCE, 1); }); con(g, 4.8, .1, -.98, 0, () => portone(g, 3, 2.8, b, WHITE, 9)); for (const s of [-1, 1]) con(g, s * 7, 1.6, -4, s * Math.PI / 2, () => { finestra(g, 1.5, 1, WHITE); });
      g.box(0, 4.6, 5.5, 13, .5, 7, WHITE).box(0, 4.5, 5.5, 13.2, .22, 7.2, a).box(0, 5.02, 5.5, 13.2, .14, 7.2, b); for (let i = 0; i < 11; i++) g.box(-6 + i * 1.2, 5.16, 5.5, .14, .07, 6.7, Q.shade(b, 1.22)); for (const z of [2, 9]) g.box(0, 5.14, z, 13.2, .22, .2, WHITE); for (const x of [-6.5, 6.5]) g.box(x, 5.14, 5.5, .2, .22, 7.2, WHITE); g.box(-3.6, 5.16, 5.5, 1.1, .4, 1.1, ZINCO).cone(-3.6, 5.56, 5.5, .36, .36, .06, 9, SCURO).box(3.4, 5.2, 5.5, 2.6, .06, 1.9, WHITE).box(3.4, 5.25, 5.5, 2.2, .03, 1.5, a); g.box(0, 4.68, 9.1, 5, .36, .08, WHITE).box(0, 4.77, 9.15, 3.8, .18, .03, a); for (const x of [-4.5, -1.5, 1.5, 4.5]) for (const z of [3.6, 7.2]) g.box(x, 4.44, z, 1.2, .08, .5, LUCE, 1);
      for (const x of [-4.5, 4.5]) { g.box(x, .1, 5.5, 5.4, .2, 1.5, CEM).box(x, 0, 5.5, .42, 4.6, .42, c).box(x, 0, 5.5, .5, 1, .5, a); for (const k of [x * .55, x * 1.38]) { g.box(k, .3, 5.5, 1, 1.5, .7, a).box(k, .3, 5.5, 1.06, .3, .76, INK).box(k, 1.8, 5.5, 1.06, .1, .76, WHITE).box(k, 1.9, 5.5, .8, .45, .5, WHITE).box(k, 1.95, 5.77, .6, .34, .04, k > 0 ? a : b); for (const s of [-1, 1]) { con(g, k, .3, 5.5, s > 0 ? 0 : Math.PI, () => { g.box(0, .9, .36, .7, .45, .05, SCURO).box(-.1, 1.08, .4, .4, .2, .03, H(0xbfe8c8), 1); const P = [[.5, 1.15, .1], [.72, .7, .14], [.66, .3, .18], [.56, .8, .22]]; for (let i = 0; i < 3; i++) rod(g, P[i], P[i + 1], .04, INK, 4, false); g.box(.55, .8, .2, .1, .3, .2, INK); }); } } for (const s of [-1, 1]) { rod(g, [x + s * 2.9, .1, 5.5], [x + s * 2.9, 1.1, 5.5], .11, GIALLO, 7); } }
      for (const x of [9.6, 10.4]) rod(g, [x, 0, 8], [x, 7, 8], .15, STEEL, 7); g.box(10, .05, 8, 1.8, .4, 1, CEM).box(10, 6, 8, 3.4, 2.2, .4, b).box(10, 5.9, 8, 3.6, .12, .54, WHITE).box(10, 8.15, 8, 3.6, .12, .54, WHITE).box(10, 4, 8, 2.4, 1.7, .3, WHITE); for (const s of [0, Math.PI]) con(g, 10, 0, 8, s, () => { g.box(0, 6.7, .22, 2.6, .8, .06, WHITE).box(0, 6.9, .26, 1.9, .4, .03, a); for (let i = 0; i < 3; i++) g.box(-.5, 4.15 + i * .52, .17, .9, .32, .04, [a, b, H(0xd9a428)][i]).box(.55, 4.15 + i * .52, .17, .7, .32, .04, INK).box(.55, 4.23 + i * .52, .2, .5, .16, .02, LUCE, 1); });
      g.cone(-9, 0, -4, 1.2, 1.2, 2.6, 14, RUST).cone(-9, 2.6, -4, 1.2, .3, .35, 14, Q.shade(RUST, .85)); for (const y of [.5, 1.3, 2.1]) g.cone(-9, y, -4, 1.23, 1.23, .1, 14, Q.shade(RUST, .75)); con(g, -9.5, 0, 0, 0, () => PR.barile(g)); con(g, -8.4, 0, .4, 1, () => PR.bariler(g)); con(g, 8.4, 0, -1.5, .4, () => PR.gomme(g)); g.box(-6.2, .1, -.45, 1.1, 1.5, .8, WHITE).box(-6.2, .9, -.04, .9, .6, .04, H(0xbfe0ee)).box(-6.2, 1.6, -.45, 1.16, .1, .86, b);
    },
    relitto(g, r) {
      const c = pick([RUST, H(0x7a8a80), H(0xa8693e)], r), d = Q.shade(c, .8), R = H(0x7a3f26); g.loft([[-2.1, .82, .78, .22, .74], [-1.4, .9, .86, .14, .84], [1.3, .9, .86, .14, .82], [2.1, .8, .74, .24, .7]], c).box(0, .1, 0, 1.6, .2, 3.9, INK); g.frus(0, .82, -.25, 1.6, 2.15, 1.25, 1.35, .6, INK); for (const s of [-1, 1]) { rod(g, [s * .78, .82, .8], [s * .6, 1.42, .4], .06, c, 4); rod(g, [s * .78, .82, -1.3], [s * .6, 1.42, -.92], .07, c, 4); rod(g, [s * .8, .82, -.2], [s * .62, 1.42, -.2], .06, c, 4); } g.box(0, 1.4, -.26, 1.34, .08, 1.46, d).box(.25, 1.48, -.1, .5, .02, .6, R);
      con(g, 0, .84, .95, 0, () => { g.quad([-.74, .03, 0], [-.7, .75, .85], [.7, .75, .85], [.74, .03, 0], d).quad([.74, 0, 0], [.7, .72, .85], [-.7, .72, .85], [-.74, 0, 0], c); g.box(0, -.08, .5, 1.2, .14, .9, INK).box(-.1, .04, .5, .6, .22, .55, SCURO).cone(-.1, .26, .5, .2, .2, .08, 8, R); });
      for (const s of [-1, 1]) { g.box(s * .58, .42, 2.08, .3, .18, .08, s > 0 ? ZINCO : INK).box(s * .62, .48, -2.1, .26, .14, .06, H(0x8a2a22)).box(s * .9, .3, -.1, .04, .4, .04, INK).box(s * .9, .22, .5, .04, .22, .5, R).box(s * .885, .5, -1.2, .05, .2, .5, R); } g.box(0, .2, 2.12, 1.7, .14, .12, STEEL).box(.1, .16, -2.14, 1.5, .14, .12, STEEL); g.wheel(.95, .25, 1.3, .33, .12, INK, RUST); g.wheel(-.95, .25, -1.3, .33, .12, INK, RUST); g.box(-.85, 0, 1.3, .3, .2, .3, CEM).box(.85, 0, -1.3, .3, .2, .3, CEM); con(g, 1.5, .1, -.6, .5, () => { g.cone(0, -.05, 0, .33, .33, .2, 11, INK).cone(0, .15, 0, .18, .18, .01, 9, RUST); });
    },
    ossa(g) {
      const c = H(0xf3ead6), d = H(0xe0d5bb); for (let i = 0; i < 10; i++) { const z = -2 + i * .42; g.box(0, .34 + i * .016, z, .24, .24, .3, i & 1 ? c : d).frus(0, .58 + i * .016, z, .07, .2, .04, .08, .2, c); } rod(g, [0, .4, -2.1], [.15, .12, -3], .09, d, 5, true, .02); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const z = -1.7 + i * .6, k = 1 - Math.abs(i - 2.5) * .12, P = [[0, .5, z], [s * .5 * k, 1.05 * k, z + .03], [s * .9 * k, .95 * k, z + .05], [s * 1.02 * k, .4, z + .1], [s * .8 * k, -.08, z + .14]]; if (i === 4 && s > 0) P.length = 3; for (let j = 0; j + 1 < P.length; j++) rod(g, P[j], P[j + 1], .08 - j * .008, j & 1 ? d : c, 5, j + 2 === P.length); }
      con(g, 0, 0, 2.55, 0, () => { g.frus(0, .12, .35, .5, 1, .4, .8, .22, d).frus(0, .34, .1, .78, 1.1, .5, .7, .42, c).frus(0, .34, .72, .46, .5, .3, .4, .26, c); for (const s of [-1, 1]) { g.box(s * .3, .48, .3, .16, .18, .2, INK).box(s * .09, .46, .96, .08, .08, .05, INK); rod(g, [s * .3, .62, -.1], [s * .8, .8, -.05], .11, d, 6, true, .08); rod(g, [s * .8, .8, -.05], [s * 1.2, 1.25, .1], .08, c, 6, true, .02); for (let i = 0; i < 3; i++) g.box(s * .18, .28, .5 + i * .13, .06, .1, .08, WHITE); } }); for (const [x, z, a] of [[1.5, -1.4, .5], [-1.6, .8, 2]]) con(g, x, .08, z, a, () => { rod(g, [0, 0, -.4], [0, 0, .4], .06, c, 5); for (const e of [-.42, .42]) for (const s of [-.06, .06]) palla(g, s, 0, e, .09, c, 5, 3); });
    },
    palo(g) { rod(g, [0, -.4, 0], [0, 3.6, 0], .2, WOOD, 7, false, .18); rod(g, [0, 3.6, 0], [0, 7.5, 0], .18, Q.shade(WOOD, .94), 7, true, .14); g.cone(0, 7.5, 0, .17, .05, .12, 7, STEEL).box(0, 6.45, 0, 2.7, .2, .2, WOOD).box(0, 5.7, 0, 1.7, .16, .16, WOOD); for (const s of [-1, 1]) rod(g, [s * .95, 6.48, .08], [0, 5.85, .1], .05, STEEL, 4); for (const s of [-1, 0, 1]) g.cone(s * 1.1, 6.65, 0, .05, .05, .08, 5, STEEL).cone(s * 1.1, 6.71, 0, .13, .09, .1, 7, H(0x8fc7c0)).cone(s * 1.1, 6.8, 0, .1, .05, .12, 7, H(0xa8dbd4)); for (const s of [-.7, .7]) g.cone(s, 5.86, 0, .1, .06, .2, 7, H(0x8fc7c0)); rod(g, [.34, 4.3, .1], [.34, 5.3, .1], .3, H(0x9aa2a9), 9); g.box(.34, 5.3, .1, .2, .14, .2, SCURO); for (let i = 0; i < 6; i++) g.box(i & 1 ? .18 : -.18, 1.2 + i * .45, 0, .22, .05, .06, STEEL); g.box(0, 1.5, .19, .24, .34, .04, GIALLO); },
    cartello(g) {
      const L1 = H(0xe0c48c); for (const s of [-1.6, 1.6]) { rod(g, [s, -.3, 0], [s, 3.9, 0], .13, WOOD, 7); g.cone(s, 3.9, 0, .16, .05, .14, 7, WOOD).box(s, -.1, 0, .6, .25, .6, CEM); rod(g, [s, .2, -.9], [s, 1.9, -.05], .07, WOOD, 5); } for (let i = 0; i < 4; i++) g.box(0, 1.8 + i * .48, .02, 4.6 - (i & 1) * .08, .45, .14, Q.shade(L1, i & 1 ? .93 : 1.03)); g.box(0, 3.72, .02, 4.8, .12, .26, WOOD).box(0, 1.7, .02, 4.8, .12, .26, WOOD).box(0, 2.95, .11, 3.7, .44, .05, H(0xc8432b)).box(0, 3.07, .145, 2.9, .18, .03, H(0xffe9b8)).box(-.5, 2.35, .11, 2.4, .2, .04, H(0x5a4636)).box(1.3, 2.3, .11, .7, .3, .04, H(0x2f7f86)); freccia(g, 1, 1.3, 1.98, .12, .2, H(0xc8432b)); for (const x of [-2.1, 2.1]) for (const y of [1.98, 2.5, 2.95, 3.45]) g.box(x, y, .1, .08, .08, .03, INK);
    },
    /* ---- gasdotto ---- */
    sfera(g) { /* serbatoio sferico su gambe, con passerella */
      const c = H(0xe9e6dd), d = Q.shade(c, .86), a0 = H(0xe2703a), R = 3.5, y = 5, p = (t, k, h) => [Math.cos(t) * k, h, Math.sin(t) * k]; palla(g, 0, y, 0, R, c, 16, 10); g.cone(0, y - .3, 0, R * 1.015, R * 1.015, .6, 16, a0); for (const h of [-1.9, 1.8]) { const q = Math.sqrt(R * R - h * h); g.cone(0, y + h - .05, 0, q * 1.02, q * 1.01, .1, 16, d); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * PI2, b = (i + 1) / 8 * PI2; rod(g, p(a, 3.5, -.4), p(a, 3.4, y), .19, STEEL, 7, false); rod(g, p(a, 3.5, .5), p(b, 3.45, 3.6), .06, STEEL, 4, false); rod(g, p(b, 3.5, .5), p(a, 3.45, 3.6), .06, STEEL, 4, false); rod(g, p(a, 3.47, 3.6), p(b, 3.47, 3.6), .08, STEEL, 4, false); const f = p(a, 3.5, -.3); g.box(f[0], -.4, f[2], .9, .5, .9, CEM); rod(g, p(a, 3.44, 2), p(a, 3.44, 2.5), .21, a0, 7, false); }
      g.cone(0, y + R - .2, 0, 1.3, 1.3, .14, 12, STEEL); ringhiera(g, giroP(0, y + R - .06, 0, 1.25, 10), .8, a0); g.cone(0, y + R, 0, .28, .28, .5, 8, d).cone(0, y + R + .5, 0, .42, .42, .1, 8, STEEL).cone(.6, y + R - .1, .3, .12, .12, .7, 6, a0);
      const sc = i => p(i * .2, 4.1, i * .7); for (let i = 0; i < 13; i++) { const q = sc(i); con(g, q[0], q[1], q[2], -i * .2, () => g.box(0, 0, 0, 1, .08, .62, ZINCO)); if (i) for (const e of [.4, -.4]) { const A = p((i - 1) * .2, 4.1 + e, (i - 1) * .7), B = p(i * .2, 4.1 + e, i * .7); rod(g, A, B, .07, STEEL, 4, false); if (e > 0) { rod(g, [A[0], A[1] + .9, A[2]], [B[0], B[1] + .9, B[2]], .045, a0, 4, false); rod(g, B, [B[0], B[1] + .9, B[2]], .04, a0, 4, false); } } }
      rod(g, [0, 1.6, 0], [0, .4, 0], .32, H(0x7d9cc6), 9); rod(g, [0, .7, 0], [4.4, .7, 0], .3, H(0x7d9cc6), 9); rod(g, [2.2, .7, 0], [2.5, .7, 0], .42, a0, 9); g.cone(2.35, 1, 0, .07, .07, .5, 5, INK).cone(2.35, 1.5, 0, .34, .34, .08, 9, a0);
    },
    colonna(g) {
      const c = H(0x7d9cc6), d = H(0x5f7ea8), a = H(0xe2703a); g.cone(0, -.3, 0, 2.9, 2.7, .8, 14, CEM).cone(0, .5, 0, 2.5, 2.3, .5, 14, d).cone(0, 1, 0, 2.2, 2.2, 10.1, 16, c).cone(0, 11.1, 0, 2.2, 1.7, .6, 16, Q.shade(c, 1.1)).cone(0, 11.7, 0, 1.7, .7, .5, 16, Q.shade(c, 1.16)).cone(0, 12.2, 0, .34, .34, .5, 8, a).cone(0, 12.7, 0, .5, .5, .14, 8, STEEL);
      for (let i = 0; i < 5; i++) g.cone(0, 1.6 + i * 2.25, 0, 2.28, 2.28, .2, 16, d); for (let i = 0; i < 10; i++) { const t = i / 10 * PI2; g.box(Math.cos(t) * 2.45, .5, Math.sin(t) * 2.45, .24, .3, .24, SCURO); }
      con(g, 0, 0, 2.5, 0, () => scaletta(g, 0, 11.6, .6, WHITE)); for (let i = 0; i < 7; i++) { const y = 2.8 + i * 1.3, P = giroP(0, y, 2.5, .55, 5, 0, Math.PI); for (let k = 0; k < 5; k++) rod(g, P[k], P[k + 1], .035, WHITE, 3, false); } for (const x of [-.55, 0, .55]) rod(g, [x, 2.8, 2.5 + (x ? 0 : .55)], [x, 10.6, 2.5 + (x ? 0 : .55)], .03, WHITE, 3, false);
      for (const y of [6.1, 10.8]) { for (let k = 0; k < 7; k++) { const t = .5 + k * .36; con(g, Math.cos(t) * 2.65, y, Math.sin(t) * 2.65, -t, () => g.box(0, 0, 0, .9, .09, 1.02, ZINCO)); } ringhiera(g, giroP(0, y + .09, 0, 3.05, 7, .4, 2.8), .85, a); }
      rod(g, [2.1, 1.4, 0], [3.9, 1.4, 0], .4, d, 9); palla(g, 3.9, 1.4, 0, .44, d, 9, 5); rod(g, [3.9, 1.4, 0], [3.9, -.4, 0], .4, d, 9); rod(g, [2.8, 1.4, 0], [3, 1.4, 0], .54, a, 9); rod(g, [-2.1, 9.6, 0], [-2.9, 9.6, 0], .24, d, 8); rod(g, [-2.9, 9.7, 0], [-2.9, -.3, 0], .24, d, 8); for (const y of [3, 6, 8.6]) rod(g, [-2.1, y, 0], [-2.9, y, 0], .07, STEEL, 4, false); g.box(0, 1.5, -2.3, .9, 1.1, .2, WHITE).box(0, 1.9, -2.42, .5, .4, .06, a);
    },
    compressori(g) { /* centrale di compressione, fronte verso +z */
      const c = H(0x5f7ea8), t = H(0xe9e6dd), t1 = Q.shade(t, .9), a = H(0xe2703a), P = H(0x7d9cc6);
      g.box(0, -.6, 0, 14.5, .9, 8.5, CEM).box(0, .3, 0, 14, 4.2, 8, t1); tetto(g, 4.5, 15, 9, 1.6, c, 9); for (const s of [-1, 1]) { con(g, s * 7, .3, 0, s * Math.PI / 2, () => grecata(g, 8, 4.1, 14, t)); g.box(s * 7.06, .9, 0, .1, .6, 8.1, a); for (const z of [-4, 4]) rod(g, [s * 7.2, 0, z * 1.03], [s * 7.2, 4.4, z * 1.03], .1, PANNA, 6, false); }
      con(g, 0, .3, -4, Math.PI, () => { grecata(g, 14, 4.1, 24, t); g.box(0, .6, .1, 14.1, .6, .1, a); for (const x of [-4, 0, 4]) { g.box(x, 1.7, .12, 2, 1.4, .1, SCURO); for (let i = 0; i < 5; i++) g.box(x, 1.8 + i * .26, .2, 1.8, .1, .1, ZINCO); } }); for (const x of [-6.4, -5.8, -1.3, -.6, .3, 2.7, 6.6]) g.box(x, .3, 4.02, .32, 4.1, .2, t); g.box(0, .9, 4.06, 14.1, .6, .1, a);
      con(g, -3.6, .1, 4.06, 0, () => portone(g, 3.4, 3.4, c, PANNA, 10)); con(g, 1.5, .2, 4.06, 0, () => porta(g, 1.1, 2.2, H(0x2f6f8f))); for (const x of [3.9, 5.5]) con(g, x, 1.9, 4.1, 0, () => finestra(g, 1.1, 1.1, PANNA, x > 5 ? 1 : 0)); g.box(1.5, 2.65, 4.5, 1.7, .1, .9, c).box(-3.6, 3.85, 4.2, 2.6, .42, .1, WHITE).box(-3.6, 3.96, 4.27, 2.1, .18, .04, a); for (const x of [-5.5, -1.6]) g.box(x, 3.9, 4.3, .4, .22, .5, LUCE, 1);
      for (const x of [-4.5, 0, 4.5]) { g.box(x, 4.8, -1.6, 2, 1.1, 2, STEEL).cone(x, 5.6, -1.6, .75, .62, 2.6, 12, ZINCO).cone(x, 8.1, -1.6, .8, .8, .3, 12, INK); for (const y of [6.3, 7.2]) g.cone(x, y, -1.6, .76, .74, .12, 12, a); con(g, x, 0, -.9, 0, () => scaletta(g, 5.9, 8, .5, WHITE)); } for (const x of [-2.2, 2.2]) g.cone(x, 5.4, 1.6, .3, .3, .5, 8, STEEL).cone(x, 5.9, 1.6, .52, .12, .3, 8, ZINCO);
      for (const z of [-2, .4]) { rod(g, [7, 1.3, z], [10, 1.3, z], .55, P, 10); palla(g, 10, 1.3, z, .6, P, 10, 5); rod(g, [10, 1.3, z], [10, -.4, z], .55, P, 10); for (const x of [7.5, 8.35, 8.85]) rod(g, [x, 1.3, z], [x + .12, 1.3, z], .72, x < 8 ? STEEL : a, 10); g.cone(8.67, 1.8, z, .09, .09, .8, 6, INK).cone(8.67, 2.6, z, .5, .5, .1, 10, a).cone(8.67, 2.7, z, .12, .1, .1, 6, INK).box(9.4, -.2, z, .5, 1, 1.3, CEM); rod(g, [10, .1, z], [10, .3, z], .72, STEEL, 10); } g.box(8.3, 0, 2.6, 1.1, 1.6, .7, ZINCO).box(8.3, .9, 2.97, .7, .4, .05, H(0x8fe0a0), 1).box(8.3, .3, 2.97, .8, .4, .05, SCURO);
    },
    fiaccola(g) {
      const a = H(0xe2703a); for (const [x, z] of [[1, 0], [-.5, .87], [-.5, -.87]]) { rod(g, [x * 1.7, -.4, z * 1.7], [x * .4, 11, z * .4], .11, STEEL, 5, false); g.box(x * 1.7, -.4, z * 1.7, .9, .6, .9, CEM); for (let k = 0; k < 6; k++) { const u = 1.66 - k * .213, v = u - .213, e = [x, z], h = [-.5 * x - .87 * z, .87 * x - .5 * z], y = k * 1.83, q = k & 1 ? WHITE : a; rod(g, [e[0] * u, y, e[1] * u], [h[0] * v, y + 1.83, h[1] * v], .05, q, 4, false); rod(g, [h[0] * u, y, h[1] * u], [e[0] * v, y + 1.83, e[1] * v], .05, q, 4, false); rod(g, [e[0] * v, y + 1.83, e[1] * v], [h[0] * v, y + 1.83, h[1] * v], .06, q, 4, false); } }
      for (let i = 0; i < 6; i++) g.cone(0, i * 2.05 - .3, 0, .33 - i * .008, .32 - i * .008, 2.05, 10, i & 1 ? H(0xe9e6dd) : H(0xdcd8cc)); for (let i = 1; i < 6; i++) g.cone(0, i * 2.05 - .38, 0, .42, .42, .14, 10, STEEL); g.cone(0, 10.9, 0, 1, 1, .1, 12, ZINCO); ringhiera(g, giroP(0, 11, 0, .95, 8), .8, a); g.cone(0, 11.9, 0, .42, .5, .5, 10, SCURO).cone(0, 12.3, 0, .5, .64, .6, 10, INK); for (let i = 0; i < 4; i++) { const t = i / 4 * PI2; rod(g, [Math.cos(t) * .5, 12, Math.sin(t) * .5], [Math.cos(t) * .72, 13.1, Math.sin(t) * .72], .05, STEEL, 4); } con(g, 0, 0, .42, 0, () => scaletta(g, 0, 10.9, .45, WHITE)); rod(g, [0, .5, 0], [-2.4, .5, 0], .22, H(0x7d9cc6), 8); g.cone(-1.9, .2, 0, .6, .6, 1.5, 10, H(0xe9e6dd)).cone(-1.9, 1.7, 0, .6, .15, .3, 10, a);
    },
    valvole(g) {
      const c = H(0x7d9cc6), a = H(0xe2703a); g.box(0, -.3, 0, 5.6, .45, 2.4, CEM).box(0, .15, 0, 5.3, .04, 2.1, Q.shade(CEM, 1.1)); rod(g, [-2.6, 1, 0], [2.6, 1, 0], .5, c, 11); for (const x of [-2.6, 2.6]) { palla(g, x, 1, 0, .55, c, 11, 6); rod(g, [x, 1, 0], [x, -.2, 0], .5, c, 11); rod(g, [x, .2, 0], [x, .36, 0], .68, STEEL, 11); }
      for (const x of [-1.5, 0, 1.5]) { for (const s of [-.3, .22]) rod(g, [x + s, 1, 0], [x + s + .08, 1, 0], .68, STEEL, 11); rod(g, [x - .2, 1, 0], [x + .2, 1, 0], .6, INK, 9); g.cone(x, 1.4, 0, .34, .26, .25, 8, SCURO).cone(x, 1.65, 0, .07, .07, .7, 6, ZINCO); const V = giroP(x, 2.3, 0, .52, 10); for (let i = 0; i < 10; i++) rod(g, V[i], V[i + 1], .07, a, 5, false); for (let i = 0; i < 10; i += 2) rod(g, [x, 2.3, 0], V[i], .045, a, 4, false); g.cone(x, 2.24, 0, .11, .1, .16, 7, INK); g.box(x + .75, .1, 0, .34, .5, .8, CEM); }
      for (const x of [-.75, .8]) { rod(g, [x, 1.4, 0], [x, 1.9, 0], .05, ZINCO, 5); con(g, x, 1.95, .03, 0, () => { rod(g, [0, 0, -.05], [0, 0, .05], .2, SCURO, 9); disco(g, 0, 0, .055, .16, 9, WHITE); g.box(.03, 0, .06, .03, .12, .02, ROSSO); }); }
      g.box(3.4, 0, .4, .8, 1.8, .6, H(0xe9e6dd)).box(3.4, 1.8, .4, .95, .1, .76, STEEL).box(3.4, .15, .71, .66, .7, .04, H(0xcfccc2)).box(3.4, 1, .72, .5, .5, .05, SCURO).box(3.3, 1.2, .75, .12, .12, .04, H(0x58d06a), 1).box(3.52, 1.2, .75, .12, .12, .04, H(0xffb13a), 1); ringhiera(g, [[-2.7, .1, -1.1], [-.9, .1, -1.1], [.9, .1, -1.1], [2.7, .1, -1.1]], .95, GIALLO);
    },
    spezzone(g, r) {
      const c = r() < .6 ? H(0x7d9cc6) : H(0xd9a441), d = Q.shade(c, .78), X = r() < .5 ? [-1.1, 1.1] : [0]; for (const x of X) { rod(g, [x, .95, -2.8], [x, .95, 2.8], 1, c, 14, false); for (const s of [-1, 1]) { rod(g, [x, .95, s * 2.5], [x, .95, s * 2.66], 1.16, d, 14); rod(g, [x, .95, s * 2.72], [x, .95, s * 2.86], 1.16, Q.shade(c, .9), 14); con(g, x, .95, s * 2.88, s > 0 ? 0 : Math.PI, () => { disco(g, 0, 0, 0, .84, 14, INK); for (let i = 0; i < 10; i++) { const a = i / 10 * PI2; g.box(Math.cos(a) * 1, Math.sin(a) * 1 - .06, 0, .12, .12, .08, ZINCO); } }); } for (const z of [-.9, .9]) rod(g, [x, .95, z - .03], [x, .95, z + .03], 1.03, d, 14, false); g.box(x, 1.93, 0, .5, .05, 1, WHITE).box(x, 1.97, 0, .3, .03, .6, H(0xe2703a)); }
      for (const z of [-1.8, 1.8]) g.box(0, -.15, z, X.length > 1 ? 4.5 : 2.4, .24, .4, WOOD); for (const s of [-1, 1]) for (const z of [-1.8, 1.8]) g.box(s * (X.length > 1 ? 2 : .9), .05, z, .36, .35, .36, Q.shade(WOOD, 1.15));
    },
    /* gruppetto di container corti per il cantiere: tre affiancati, a volte uno o due anche sopra */
    contenitore(g, r) {
      const C = [H(0x2f6fb0), H(0x5f7ea8), H(0xe2703a), H(0xd8d4c8), H(0x2f8a5b), H(0xc8432b), H(0xe0a23a)], c0 = [0, 1, 2][r() * 3 | 0]; for (let i = 0; i < 24; i++) r(); /* stessi numeri casuali di prima */
      const q = mio(g), su = q() * 3 | 0, c = i => C[(c0 + i * 2 + (q() * 2 | 0)) % C.length];
      for (let i = -1; i <= 1; i++) { const sopra = su === 2 ? i < 1 : su === 1 && i === 0, x = (q() - .5) * .7, gira = q() < .35 ? Math.PI : 0, k = c(i + 1); con(g, x, .1, i * 2.68, gira, () => container(g, 0, k)); if (sopra) { const k2 = c(i + 4); con(g, x + (q() - .5) * .3, .1 + CH, i * 2.68, gira, () => container(g, 0, k2)); } for (const u of [-2.3, 2.3]) g.box(x + u, -.25, i * 2.68, .35, .36, 2.5, WOOD); }
    },
    alberoSecco(g, r) {
      const c = H(0x6b4c3a), h = 2.6 + r() * 1.2, a0 = r() * 6; rod(g, [0, -.3, 0], [.12, h * .3, .03], .3, c, 7, true, .23); rod(g, [.11, h * .27, .02], [.2, h * .6, .1], .22, Q.shade(c, .94), 7, true, .17); rod(g, [.19, h * .57, .09], [0, h, .3], .17, c, 6, true, .09); rod(g, [0, h, .3], [.25, h + .8, .2], .09, c, 4, false, .01); for (let i = 0; i < 4; i++) { const a = a0 + i * 1.57 + .4; rod(g, [Math.cos(a) * .15, .25, Math.sin(a) * .15], [Math.cos(a) * .75, -.12, Math.sin(a) * .75], .14, Q.shade(c, .9), 4, false, .03); }
      for (let i = 0; i < 5; i++) { const a = a0 + i * 1.3, y = h * (.45 + i * .12), l = 1.5 - i * .14, m = [Math.cos(a) * l * .6 + .1, y + .5, Math.sin(a) * l * .6 + .15], e = [Math.cos(a + .35) * l, y + 1.35, Math.sin(a + .35) * l], f = [Math.cos(a - .5) * l * 1.1, y + .9, Math.sin(a - .5) * l * 1.1]; rod(g, [.12, y, .12], m, .1, c, 5, false, .07); rod(g, m, e, .07, c, 4, false, .015); rod(g, m, f, .06, c, 4, false, .015); for (const [p, k] of [[e, .3], [f, -.9]]) { const u = [0, 1, 2].map(j => Q.lerp(m[j], p[j], .5)); rod(g, u, [u[0] + Math.cos(a + k) * .5, u[1] + .45, u[2] + Math.sin(a + k) * .5], .035, c, 3, false, .005); } }
    },
    /* pino morto: fusto dritto e giri di rami corti, piu' lunghi in basso */
    pinoSecco(g, r) {
      const c = pick([H(0x6f5140), H(0x7d6350), H(0x5f4a40)], r), h = 6.6 + r() * 2.2, px = (r() - .5) * .5, pz = (r() - .5) * .5, P = y => [px * y / h, y, pz * y / h];
      rod(g, [0, -.4, 0], P(h * .5), .3, c, 6, false, .2); rod(g, P(h * .5), P(h), .2, c, 5, false, .03);
      for (let y = 1.5, a = r() * 6; y < h - .5; y += .62) { const l = (1 - y / h) * 2.5 + .25; for (let i = 0; i < 3; i++) { a += 2.1 + r() * .5; if (r() < .14) continue; const q = P(y), m = l * (.75 + r() * .4); rod(g, q, [q[0] + Math.cos(a) * m, y - m * .18 + r() * .2, q[2] + Math.sin(a) * m], .075, c, 3, false, .015); } }
    },
    /* albero spoglio che si divide in piu' rami */
    alberoRami(g, r) {
      const c = pick([H(0x6b4c3a), H(0x78604f), H(0x5d4538)], r), h = 1.7 + r() * .7, n = 3 + (r() * 2 | 0), a0 = r() * 6, T = [(r() - .5) * .5, h, (r() - .5) * .5];
      rod(g, [0, -.4, 0], T, .4, c, 6, false, .28);
      for (let i = 0; i < n; i++) {
        const a = a0 + i * PI2 / n + (r() - .5) * .5, l = 1.1 + r() * .6, y = h + 1.5 + r() * .9, m = [T[0] + Math.cos(a) * l, y, T[2] + Math.sin(a) * l]; rod(g, T, m, .2, c, 5, false, .12);
        for (const d of [-.7, .1, .8]) { const b = a + d + (r() - .5) * .3, k = 1 + r() * .7, e = [m[0] + Math.cos(b) * k, y + .9 + r() * 1.1, m[2] + Math.sin(b) * k]; rod(g, m, e, .11, c, 4, false, .05); for (const f of [-.6, .6]) rod(g, e, [e[0] + Math.cos(b + f) * .7, e[1] + .5 + r() * .4, e[2] + Math.sin(b + f) * .7], .05, c, 3, false, .01); }
      }
    },
    /* tronco tagliato, disteso lungo z: corteccia, teste chiare e qualche moncone */
    tronco(g, r) { const c = pick([H(0x7a5a3f), H(0x6b4c3a)], r), R = .52, l = 2.7; rod(g, [0, R - .08, -l], [.1, R - .08, l], R, c, 8, false, R * .86); disco(g, .1, R - .08, l + .01, R * .86, 8, H(0xd9b67e)); rod(g, [0, R - .08, -l], [0, R - .08, -l - .02], R * .98, H(0xd9b67e), 8); for (const [z, s] of [[-1.3, 1], [.5, -1], [1.5, 1]]) rod(g, [s * .3, .7, z], [s * 1, 1.15 + r() * .3, z + .35], .11, c, 5, true, .07); },
    /* ramo caduto, disteso lungo z, senza foglie */
    ramo(g, r) { const c = pick([H(0x7d6350), H(0x6b4c3a)], r), b = [.25, .2, 0], e = [-.1, .3, 2.5]; rod(g, [0, .14, -2.4], b, .2, c, 5, true, .15); rod(g, b, e, .15, c, 5, true, .05); for (const [z, s] of [[-1.3, 1], [-.3, -1], [.7, 1], [1.5, -1]]) { const m = [s * (.8 + r() * .3), .3 + r() * .3, z + .8]; rod(g, [.1, .17, z], m, .09, c, 4, false, .05); rod(g, m, [m[0] + s * .5, m[1] + .25, m[2] + .55], .05, c, 3, false, .01); rod(g, m, [m[0] + s * .1, m[1] - .1, m[2] + .7], .04, c, 3, false, .01); } },
    /* ramo grosso mezzo affondato nella sabbia, lungo z: un capo e il centro sono coperti */
    ramoSepolto(g, r) {
      const c = H(0x7a5f4a), A = H(0xe9c9a0), B = H(0xdfb98d), P = [[-.1, -.7, -3.2], [0, -.16, -2.1], [.2, .4, -.4], [-.05, .14, 1.2], [.15, .5, 3.2]];
      for (let i = 0; i < 4; i++) rod(g, P[i], P[i + 1], .42 - i * .065, Q.shade(c, i & 1 ? 1 : .93), 7, i === 3, .355 - i * .065);
      for (const [x, y, z, s, l] of [[.1, .35, -.5, 1, 1.3], [.1, .3, .2, -1, 1.1], [.05, .35, 1.8, 1, .9], [.05, .35, 2, -1, .8]]) { const m = [x + s * l * .7, y + .2 + r() * .2, z + l * .75]; rod(g, [x, y, z], m, .14, c, 5, false, .08); rod(g, m, [m[0] + s * .35, m[1] + .15, m[2] + .6], .07, c, 4, false, .01); rod(g, m, [m[0] + s * .5, m[1] + .02, m[2] + .15], .05, c, 4, false, .01); }
      for (const [x, z, a, h, k] of [[-.1, -2.5, 1.8, .6, A], [.8, -1, 1.5, .2, A], [-.8, -.8, 1.5, .22, A], [0, 1.15, 1.35, .3, A], [.7, .5, 1.2, .15, B]]) g.cone(x, -.12, z, a, a * .55, h * .6 + .12, 11, Q.shade(k, 1.05), 0, k).cone(x, h * .6, z, a * .55, a * .12, h * .4, 11, k, 0, Q.shade(k, 1.03));
    },
    /* tronchi impilati a piramide, lungo z, tra due coppie di paletti */
    catasta(g, r) { const R = .66, T = [H(0x7a5a3f), H(0x6b4c3a), H(0x866548)]; for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) { const x = (i - (3 - y) / 2) * R * 2.02, h = R - .06 + y * R * 1.75, d = (r() - .5) * .5, q = R * (.9 + r() * .1); rod(g, [x, h, d - 4.2], [x, h, d + 4.2], q, pick(T, r), 8, false); for (const s of [-1, 1]) { rod(g, [x, h, d + s * 4.2], [x, h, d + s * 4.23], q * .97, H(0xd9b67e), 8); rod(g, [x, h, d + s * 4.23], [x, h, d + s * 4.25], q * .5, H(0xc79d63), 6); } } for (const s of [-1, 1]) for (const z of [-2.6, 2.6]) rod(g, [s * R * 4.5, -.4, z], [s * R * 4.3, 1.5, z], .13, WOOD, 5); },
    /* come tubi, ma con tubi piu' larghi */
    tubiGrossi(g, r) { const c = pick([H(0x4f7f9a), H(0xb5b9bc), H(0xc9a24a)], r), R = .69; for (let y = 0; y < 4; y++) for (let i = 0; i < 4 - y; i++) { const x = (i - (3 - y) / 2) * R * 2.06, h = R + y * R * 1.77; rod(g, [x, h, -3.5], [x, h, 3.5], R, c, 10, false); for (const s of [-1, 1]) { rod(g, [x, h, s * 3.3], [x, h, s * 3.52], R * 1.05, Q.shade(c, .8), 10); disco(g, x, h, s * 3.54, R * .8, 10, INK); if (s < 0) for (let k = 0; k < 10; k++) { const a = k / 10 * PI2, b = (k + 1) / 10 * PI2; g.tri([x, h, -3.55], [x + Math.cos(b) * R * .8, h + Math.sin(b) * R * .8, -3.55], [x + Math.cos(a) * R * .8, h + Math.sin(a) * R * .8, -3.55], INK); } } } },
    capannone(g, r) { /* hangar semplice: volta a botte liscia con poche nervature, portone tondo davanti */
      const c = pick([H(0xdfe3e3), H(0xe6dcc6), H(0xd2dadd)], r), a = pick([H(0x2f6f9f), H(0xc9562e)], r), w = 6, l = 9, hh = 5.7, n = 12, P = (i, k = 1) => { const t = i / n * Math.PI; return [-Math.cos(t) * w * k, Math.pow(Math.sin(t), .8) * hh * k]; };
      g.box(0, -1.6, 0, w * 2 + 1.2, 1.7, l * 2 + 1.2, CEM); const arco = (z0, z1, k, col) => { for (let i = 0; i < n; i++) { const [x0, y0] = P(i, k), [x1, y1] = P(i + 1, k); g.quad([x0, y0 + .1, z1], [x1, y1 + .1, z1], [x1, y1 + .1, z0], [x0, y0 + .1, z0], col); } }, faccia = (z, k, col, s) => { for (let i = 0; i < n; i++) { const [x0, y0] = P(i, k), [x1, y1] = P(i + 1, k); s > 0 ? g.tri([0, .1, z], [x1, y1 + .1, z], [x0, y0 + .1, z], col) : g.tri([0, .1, z], [x0, y0 + .1, z], [x1, y1 + .1, z], col); } };
      arco(-l, l, 1, c); for (const z of [-l + .3, -l / 3, l / 3, l - .3]) { arco(z - .3, z + .3, 1.035, a); faccia(z + .3, 1.035, a, 1); faccia(z - .3, 1.035, a, -1); }
      faccia(l + .02, 1, Q.shade(c, .9), 1); faccia(-l - .02, 1, Q.shade(c, .9), -1); faccia(l + .08, .66, Q.shade(c, .7), 1); faccia(l + .12, .6, H(0x66727c), 1); g.box(0, .1, l + .1, .12, 3.3, .08, Q.shade(c, .7)); for (const s of [-1, 1]) g.cone(s * 4.5, 1.6, l + .02, .01, .01, .01, 3, c).box(s * 4.6, 1.3, l + .06, .9, .8, .08, GLASS);
      for (const z of [-5.4, 0, 5.4]) g.cone(0, hh, z, .7, .7, .45, 12, ZINCO).cone(0, hh + .45, z, .85, .2, .35, 12, Q.shade(ZINCO, .9));
    },
    sasso(g, r) { S.roccia(g, r, pick([H(0xd2a47c), H(0xc48f68), H(0xdcb48c)], r)); },
    rupe(g, r) {
      for (let i = 0; i < 9; i++) r(); const q = mio(g), c = [H(0xb98258), H(0xd3a077), H(0xc78f62), H(0xdcae84), H(0xe3bb90), H(0xbd8258), H(0xd8a87c)]; masso(g, q, 0, -1, 0, [[0, 8.6], [1, 8], [1.9, 7.5], [2.3, 7.9], [3.2, 7], [3.9, 6.5], [4.9, 6], [5.3, 6.2], [6.6, 5]], 13, c, .11, H(0xf0d3ab));
      for (let i = 0; i < 9; i++) { const a = q() * PI2, k = .5 + q() * 1.2, R = 7.7 + q() * .9; masso(g, q, Math.cos(a) * R, -.5, Math.sin(a) * R, [[0, k * 1.2], [k * .7, k], [k * 1.25, k * .45]], 7, [c[i % 7], Q.shade(c[i % 7], 1.06)], .2); } for (let i = 0; i < 3; i++) { const a = q() * PI2, k = .4 + q() * .5; masso(g, q, Math.cos(a) * 3, 5.5, Math.sin(a) * 3, [[0, k * 1.2], [k, k * .5]], 6, [c[3]], .2); }
    },
    /* ---- fattoria ---- */
    granaio(g) { /* fronte verso +z */
      const c = H(0xb23a2e), t = H(0x5b636c), t1 = Q.shade(t, 1.18), w = 12, l = 17, c1 = Q.shade(c, .82); g.box(0, -.7, 0, w + .3, 1.2, l + .3, H(0xa8a294)).box(0, .4, 0, w, 5, l, c1); g.loft([[-l / 2, 6, 4, 5.4, 8.4], [l / 2, 6, 4, 5.4, 8.4]], c1); gable(g, 8.4, 8, l, 2, c1);
      for (const s of [-1, 1]) { /* falde del tetto a mansarda */
        const A = [s * 6.5, 5.1], B = [s * 4.1, 8.6], C = [0, 10.8], z = l / 2 + .6, q = (p, o, k) => s > 0 ? g.quad([p[0], p[1], -z], [o[0], o[1], -z], [o[0], o[1], z], [p[0], p[1], z], k) : g.quad([p[0], p[1], z], [o[0], o[1], z], [o[0], o[1], -z], [p[0], p[1], -z], k); q(A, B, t); q(B, C, Q.shade(t, 1.12));
        for (let i = 0; i <= 14; i++) { const u = -z + .1 + i * (2 * z - .2) / 14; rod(g, [A[0], A[1] + .05, u], [B[0], B[1] + .05, u], .07, t1, 4, false); rod(g, [B[0], B[1] + .05, u], [C[0], C[1] + .05, u], .07, t1, 4, false); } rod(g, [B[0], B[1] + .04, -z], [B[0], B[1] + .04, z], .1, t1, 4); for (const v of [-z, z]) { rod(g, [A[0], A[1], v], [B[0], B[1], v], .16, WHITE, 4); rod(g, [B[0], B[1], v], [C[0], C[1], v], .16, WHITE, 4); }
        con(g, s * 6, .5, 0, s * Math.PI / 2, () => { assi(g, l, 4.9, 34, c, .04); for (const u of [-5, 0, 5]) con(g, u, 1.4, .06, 0, () => finestra(g, 1.35, 1.35, WHITE)); }); for (const v of [-1, 1]) g.box(s * 5.98, .4, v * (l / 2 - .02), .36, 5, .36, WHITE);
      }
      for (const v of [0, Math.PI]) con(g, 0, 0, 0, v, () => { const z = l / 2 + .02; con(g, 0, .5, z, 0, () => { for (let i = 0; i < 20; i++) { const a = -6 + i * .6 + .03, b = a + .54, h = x => { const u = Math.abs(x); return (u > 4 ? 4.9 + (6 - u) * 1.5 : 7.9 + (4 - u) * .5) - .05; }; g.quad([a, 0, .03], [b, 0, .03], [b, h(b), .03], [a, h(a), .03], Q.shade(c, [1, .9, 1.06, .95][i * 7 % 4])); } });
        g.box(0, .1, z + .04, 5.4, 4.5, .1, WHITE); for (const s of [-1, 1]) con(g, s * 1.28, .1, z + .1, 0, () => { g.box(0, 0, 0, 2.5, 4.3, .1, c1); assi(g, 2.4, 4.2, 6, Q.shade(c, .92), .06); for (const y of [.02, 2, 4.06]) g.box(0, y, .07, 2.5, .22, .1, WHITE); for (const k of [-1, 1]) g.box(k * 1.15, 0, .07, .2, 4.3, .1, WHITE); for (const y of [.2, 2.2]) { rod(g, [-1.1, y, .1], [1.1, y + 1.85, .1], .07, WHITE, 4); rod(g, [1.1, y, .1], [-1.1, y + 1.85, .1], .07, WHITE, 4); } g.box(-s * .95, 1.9, .16, .1, .5, .1, INK); });
        g.box(0, 6.3, z + .05, 2.1, 2.05, .12, WHITE).box(0, 6.42, z + .1, 1.8, 1.8, .12, v ? c1 : INK); rod(g, [0, 9.9, z - .2], [0, 9.9, z + 1.3], .15, WOOD, 5); rod(g, [0, 9.8, z + 1.1], [0, 8.7, z + 1.1], .04, H(0xd8c8a0), 4); g.box(0, 8.4, z + 1.1, .22, .3, .22, INK); for (const x of [-4.3, 4.3]) { con(g, x, 2, z + .05, 0, () => finestra(g, 1.1, 1.2, WHITE)); g.box(x, 3.9, z + .3, .3, .25, .4, LUCE, 1); } }); g.box(0, 6.5, l / 2 + .25, 1.5, .8, .3, H(0xe0bc58));
      g.box(0, 10.5, 0, 1.6, 1.3, 1.6, WHITE); for (let a = 0; a < 4; a++) con(g, 0, 10.7, 0, a * Math.PI / 2, () => { for (let i = 0; i < 4; i++) g.box(0, .1 + i * .22, .8, 1.1, .1, .1, STEEL); }); g.frus(0, 11.8, 0, 2.1, 2.1, .1, .1, .9, t); rod(g, [0, 12.6, 0], [0, 13.5, 0], .04, INK, 4); rod(g, [-.5, 13.1, 0], [.5, 13.1, 0], .035, INK, 4); doppio(g, [.35, 12.95, 0], [.7, 13.1, 0], [.35, 13.25, 0], INK);
    },
    silo(g) {
      const c = H(0xc4cbd0), d = Q.shade(c, .76); g.cone(0, -.5, 0, 2.55, 2.5, .6, 14, CEM); for (let i = 0; i < 12; i++) g.cone(0, .1 + i * .84, 0, 2.3, 2.3, .76, 16, i & 1 ? c : Q.shade(c, 1.06)).cone(0, .84 + i * .84, 0, 2.35, 2.35, .1, 16, d); for (let i = 0; i < 8; i++) { const a = i / 8 * PI2; g.box(Math.cos(a) * 2.34, .1, Math.sin(a) * 2.34, .14, 10, .14, d); } const R = H(0x8b98a3); g.cone(0, 10.15, 0, 2.5, 1.5, .9, 16, R).cone(0, 11.05, 0, 1.5, .5, .6, 16, Q.shade(R, 1.12)).cone(0, 11.65, 0, .5, .5, .3, 9, STEEL).cone(0, 11.95, 0, .62, .1, .2, 9, ZINCO); for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * PI2; rod(g, [Math.cos(a) * 2.48, 10.18, Math.sin(a) * 2.48], [Math.cos(a) * .55, 11.65, Math.sin(a) * .55], .05, Q.shade(R, .8), 3, false); }
      con(g, 0, 0, 2.6, 0, () => { scaletta(g, .3, 10.3, .55, WHITE); for (let i = 0; i < 6; i++) { const P = giroP(0, 2.8 + i * 1.3, 0, .5, 5, 0, Math.PI); for (let k = 0; k < 5; k++) rod(g, P[k], P[k + 1], .03, WHITE, 3, false); } for (const x of [-.5, 0, .5]) rod(g, [x, 2.8, x ? 0 : .5], [x, 9.3, x ? 0 : .5], .025, WHITE, 3, false); }); ringhiera(g, giroP(0, 10.15, 0, 2.4, 5, .6, 2.6), .8, WHITE); con(g, 2.3, .15, 0, Math.PI / 2, () => porta(g, .8, 1.5, H(0x2f6f8f), d)); rod(g, [-2.1, .5, -1.2], [-2.75, .5, -1.5], .22, STEEL, 8); rod(g, [-2.55, .5, -1.4], [-2.55, 10.9, -1.4], .16, ZINCO, 7); rod(g, [-2.55, 10.9, -1.4], [-.3, 11.8, -.2], .16, ZINCO, 7); g.box(0, 7.2, -2.36, 1.5, 1.1, .08, H(0x2f7f42)).box(0, 7.55, -2.42, 1, .4, .05, WHITE);
    },
    stalla(g) {
      const c = H(0xe9dfc8), L1 = H(0x6f4b34), T = H(0xa8553a), P = H(0xa8a294); g.box(0, -.7, 0, 9, 4.1, 18, c).box(0, -.7, 0, 9.24, 1.3, 18.24, P); gable(g, 3.4, 9, 18.04, 2.25, c); tetto(g, 3.45, 10.4, 19.2, 2.6, T, 9, true); for (let i = -2; i <= 2; i++) g.box(0, 5.9, i * 3.5, .9, .5, 1.5, WOOD).box(0, 6.4, i * 3.5, 1.3, .12, 1.9, Q.shade(T, .85));
      for (const s of [-1, 1]) con(g, s * 4.5, 0, 0, s * Math.PI / 2, () => { for (let i = -2; i <= 2; i++) con(g, i * 3.4, .05, .04, 0, () => { g.box(0, 0, 0, 2.05, 2.5, .1, WHITE).box(0, 0, .03, 1.8, 2.35, .1, INK).box(0, 0, .06, 1.8, 1.2, .12, L1); assi(g, 1.7, 1.15, 5, Q.shade(L1, 1.1), .14); rod(g, [-.85, .1, .18], [.85, 1.1, .18], .05, WHITE, 4); rod(g, [.85, .1, .18], [-.85, 1.1, .18], .05, WHITE, 4); g.box(0, 1.18, .12, 1.85, .1, .14, WHITE).box(-.95, .9, .2, .1, .12, .12, ZINCO); }); for (let i = -2; i < 2; i++) { con(g, i * 3.4 + 1.7, 1.5, .05, 0, () => finestra(g, .8, .7, WHITE)); g.box(i * 3.4 + 1.7, .55, .1, .35, .3, .2, SCURO); } g.box(6.2 * -1.35, 0, .6, 1.2, .6, .6, P).box(6.2 * -1.35, .52, .6, 1, .04, .42, H(0x4f9fb8)); });
      for (const v of [0, Math.PI]) con(g, 0, 0, 0, v, () => { con(g, 0, .05, 9.04, 0, () => { g.box(0, 0, 0, 3.5, 3.15, .1, WHITE); for (const s of [-1, 1]) con(g, s * .8, 0, .05, 0, () => { g.box(0, 0, 0, 1.55, 3, .1, Q.shade(L1, .85)); assi(g, 1.5, 3, 5, L1, .06); for (const y of [.05, 1.4, 2.8]) g.box(0, y, .08, 1.55, .16, .06, WHITE); rod(g, [-s * .7, .2, .1], [s * .7, 1.4, .1], .06, WHITE, 4); rod(g, [s * .7, 1.55, .1], [-s * .7, 2.8, .1], .06, WHITE, 4); g.box(-s * .6, 1.2, .14, .08, .4, .08, INK); }); g.box(0, 4.1, .02, 1, .9, .1, WHITE).box(0, 4.18, .05, .8, .75, .1, INK); for (const x of [-3, 3]) con(g, x, 1.3, 0, 0, () => finestra(g, 1, .9, WHITE, x > 0 && !v ? 1 : 0)); }); });
    },
    trattore(g, r) {
      const c = r() < .5 ? H(0x2f7f42) : H(0xc8432b), d = Q.shade(c, .8), Y = H(0xf2c53a), L1 = H(0x9b7850), F1 = H(0xe2c25e), q = mio(g); g.box(0, .6, .6, .6, .4, 3, SCURO).box(0, .85, 1.15, .95, .7, 1.9, c).frus(0, 1.55, 1.15, .95, 1.9, .7, 1.75, .25, c).box(0, .85, 2.14, .9, .72, .08, SCURO); for (let i = 0; i < 5; i++) { g.box(0, .92 + i * .13, 2.19, .8, .05, .04, ZINCO); for (const s of [-1, 1]) g.box(s * .49, 1, .55 + i * .28, .04, .4, .12, INK); } for (const s of [-1, 1]) g.box(s * .3, 1.3, 2.2, .2, .16, .05, LUCE, 1).box(s * .485, .9, 1.15, .03, .07, 1.8, Y);
      g.box(0, .7, -.6, 1.4, .7, 1.4, d).box(0, 1.4, -.6, 1.22, 1.15, 1.22, GLASS).box(0, 1.35, -.6, 1.3, .2, 1.3, c); for (const s of [-1, 1]) for (const v of [-1, 1]) g.box(s * .61, 1.4, -.6 + v * .61, .1, 1.2, .1, INK); g.box(0, 2.55, -.6, 1.6, .14, 1.6, c).box(0, 2.69, -.6, 1.1, .05, 1.1, Q.shade(c, 1.15)).cone(.5, 2.69, -1, .1, .08, .18, 7, H(0xff9a2a), 1); for (const s of [-.5, .5]) g.box(s, 2.42, .24, .22, .14, .1, LUCE, 1); rod(g, [.3, 1.75, 1.4], [.3, 2.65, 1.4], .07, INK, 7); g.cone(.3, 2.6, 1.4, .09, .07, .16, 7, ZINCO).cone(-.25, 1.78, 1.2, .1, .13, .2, 7, INK);
      for (const s of [-1, 1]) { g.wheel(s * 1, .85, -.7, .82, .26, INK, Y); g.wheel(s * .8, .5, 1.5, .48, .18, INK, Y); for (let i = 0; i < 14; i++) { const a = i / 14 * PI2, y = Math.sin(a), z = Math.cos(a); rod(g, [s * .78, .85 + y * .83, -.7 + z * .83], [s * 1.24, .85 + Math.sin(a + .16) * .83, -.7 + Math.cos(a + .16) * .83], .055, GOMMA, 4); } rod(g, [s * 1.2, .85, -.7], [s * 1.3, .85, -.7], .2, ZINCO, 7); for (let i = 0; i < 4; i++) { const a = .25 + i * .62, b = a + .62, P = (t, x) => [x, .85 + Math.sin(t) * .95, -.7 - Math.cos(t - .1) * .95]; g.quad(P(a, .72), P(b, .72), P(b, 1.3), P(a, 1.3), c).quad(P(a, 1.3), P(b, 1.3), P(b, .72), P(a, .72), d); if (s < 0) { const N = t => [[-.72, P(t, 0)[1], P(t, 0)[2]], [-1.3, P(t, 0)[1], P(t, 0)[2]]], u = N(a), v = N(b); g.quad(u[0], u[1], v[1], v[0], c).quad(v[0], v[1], u[1], u[0], d); } } } g.box(.8, .45, .05, .35, .08, .4, STEEL);
      rod(g, [0, .6, -1.4], [0, .6, -2.4], .07, STEEL, 5); g.box(0, .72, -3.8, 2, .14, 3, WOOD); for (const s of [-1, 1]) { for (let i = 0; i < 3; i++) g.box(s * .98, .88 + i * .28, -3.8, .08, .23, 3, Q.shade(L1, i & 1 ? .92 : 1.06)); for (const z of [-5.2, -3.8, -2.4]) g.box(s * 1.04, .75, z, .08, .98, .12, STEEL); g.box(s * .7, .6, -5.33, .24, .14, .05, H(0xd2342a), 1); g.wheel(s * 1.05, .45, -3.8, .45, .14, INK, Y); } for (const z of [-5.3, -2.3]) for (let i = 0; i < 3; i++) g.box(0, .88 + i * .28, z, 1.95, .23, .08, Q.shade(L1, i & 1 ? .92 : 1.06)); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) g.box(s * .46, .9, -4.75 + i * .95, .86, .95 + q() * .25, .88, Q.shade(F1, .9 + q() * .16)).box(s * .46 - .2, .91, -4.75 + i * .95, .05, 1.06, .9, H(0xa8763a)); g.box(.1, 1.95, -3.8, .9, .4, .85, F1);
    },
    balla(g, r) {
      const c = Q.mix(H(0xdcb54e), H(0xe8c868), r()), q = mio(g); rod(g, [-.74, .9, 0], [.74, .9, 0], .95, c, 16, false); for (const s of [-1, 1]) con(g, s * .74, .9, 0, s * Math.PI / 2, () => { for (let i = 0; i < 4; i++) disco(g, 0, 0, .004 + i * .012, .95 - i * .24, 16 - i * 2, Q.shade(c, i & 1 ? 1.1 : .86)); }); for (const x of [-.5, -.17, .17, .5]) rod(g, [x - .025, .9, 0], [x + .025, .9, 0], .965, Q.shade(c, .74), 16, false); for (let i = 0; i < 14; i++) { const a = q() * PI2, x = (q() - .5) * 1.3, y = .9 + Math.sin(a) * .95, z = Math.cos(a) * .95; doppio(g, [x, y, z], [x + .06, y, z], [x + q() * .2, .9 + Math.sin(a + .15) * 1.07, Math.cos(a + .15) * 1.07], Q.shade(c, .8 + q() * .35)); } for (let i = 0; i < 5; i++) { const a = q() * PI2; doppio(g, [Math.cos(a) * .8, .03, Math.sin(a) * .9], [Math.cos(a) * 1.3, .05, Math.sin(a) * 1.2], [Math.cos(a + .2) * 1.1, .04, Math.sin(a + .2) * 1.1], Q.shade(c, .95)); }
    },
    balle(g, r) { const q = mio(g); for (let y = 0; y < 2; y++) for (let i = 0; i < 3 - y; i++) con(g, (i - (2 - y) / 2) * 2.1, y * 1.02, 0, (q() - .5) * .08, () => { const c = Q.shade(H(0xe0bc58), .92 + r() * .12); g.box(0, 0, 0, 2, 1, 1.3, c, 0, Q.shade(c, 1.07)); for (const x of [-.55, .55]) g.box(x, -.005, 0, .06, 1.02, 1.33, H(0xa8763a)); for (let k = 0; k < 10; k++) { const s = k & 1 ? 1 : -1, x = -.85 + k * .19, h = .1 + q() * .7; g.box(x, h, s * .65, .16, .07, .05, Q.shade(c, .8 + q() * .32)); doppio(g, [x, 1, (q() - .5)], [x + .06, 1, (q() - .5)], [x + .05, 1.14, (q() - .5) * 1.2], Q.shade(c, .9)); } for (const s of [-1, 1]) for (let k = 0; k < 4; k++) g.box(s, .1 + k * .22, (q() - .5) * .8, .05, .1, .3, Q.shade(c, .84 + q() * .2)); }); },
    albero(g, r) {
      const h = 2 + r(), c = Q.mix(H(0x4f8f3f), H(0x6ea84a), r()), R = 2.2 + r() * .7, q = mio(g), L1 = H(0x7a5a42), a0 = q() * 6; rod(g, [0, -.3, 0], [.08, h * .6, .05], .42, L1, 8, true, .29); rod(g, [.07, h * .56, .05], [0, h + .7, 0], .28, Q.shade(L1, .94), 8, false, .2); for (let i = 0; i < 4; i++) { const a = a0 + i * 1.57; rod(g, [Math.cos(a) * .2, .3, Math.sin(a) * .2], [Math.cos(a) * .85, -.15, Math.sin(a) * .85], .17, Q.shade(L1, .9), 5, false, .04); } for (let i = 0; i < 3; i++) { const a = a0 + i * 2.1; rod(g, [0, h * .7, 0], [Math.cos(a) * R * .55, h + .7, Math.sin(a) * R * .55], .13, L1, 5, false, .07); }
      const chioma = (x, y, z, e, k) => masso(g, q, x, y, z, [[0, e * .55], [e * .35, e * .95], [e * .8, e], [e * 1.2, e * .68], [e * 1.45, e * .22]], 7, [Q.shade(k, .78), Q.shade(k, .9), k, Q.shade(k, 1.1)], .15, Q.shade(k, 1.16)); chioma(0, h + .5, 0, R * .78, c); for (let i = 0; i < 4; i++) { const a = a0 + i * 1.57 + q() * .4, e = R * (.42 + q() * .12), d = R * .6; chioma(Math.cos(a) * d, h - .1 + q() * .9, Math.sin(a) * d, e, Q.shade(c, .93 + q() * .14)); } if ((a0 * 10 | 0) % 3 === 0) for (let i = 0; i < 9; i++) { const a = a0 + i * .7, y = h + .4 + q() * 1.3; g.box(Math.cos(a) * R, y, Math.sin(a) * R, .2, .2, .2, H(0xd9384a)); } /* qualche melo */
    },
    cespuglio(g, r) { const R = .8 + r() * .5, h = 1.1 + r() * .4, c = Q.mix(H(0x5a9444), H(0x7bab4c), r()), q = mio(g), F1 = [WHITE, H(0xe86a8a), H(0xf0c46a), c][q() * 4 | 0]; for (const [x, z, k] of [[0, 0, 1], [R * .65, R * .25, .66], [-R * .5, R * .5, .58]]) masso(g, q, x, -.12, z, [[0, R * .7 * k], [h * .35 * k, R * k * .95], [h * .75 * k, R * .7 * k], [h * k, R * .25 * k]], 7, [Q.shade(c, .8), Q.shade(c, .95 + q() * .08), Q.shade(c, 1.1)], .17, Q.shade(c, 1.15)); for (let i = 0; i < 7; i++) { const a = q() * PI2, e = .55 + q() * .35; g.box(Math.cos(a) * R * e, h * (1.02 - e * .6), Math.sin(a) * R * e, .13, .1, .13, F1); } },
    mucca(g, r) {
      const c = r() < .5 ? H(0x3a322e) : H(0x9a6440), q = mio(g), giu = q() < .5, R = H(0xe8b8a8), Z = H(0x4a3f38); g.loft([[-.95, .28, .22, .95, 1.5], [-.75, .4, .34, .8, 1.62], [0, .44, .36, .72, 1.58], [.6, .4, .34, .8, 1.6], [.9, .24, .2, .98, 1.5]], WHITE); for (const [x, y, z, h, l] of [[.395, .98, -.35, .46, .5], [-.395, 1.05, .25, .4, .5], [-.38, .95, -.6, .36, .28], [.385, 1.1, .45, .32, .26]]) g.box(x, y, z, .07, h, l, c).box(x, y + .06, z + .03, .075, h - .14, l + .16, c); g.box(.05, 1.58, -.3, .5, .05, .6, c).box(-.02, 1.58, .5, .44, .05, .34, c);
      for (const x of [-.26, .26]) for (const z of [-.68, .62]) g.box(x, .42, z, .2, .45, .24, WHITE).box(x, .1, z + .01, .14, .36, .15, WHITE).box(x, .36, z + .01, .17, .12, .18, Q.shade(WHITE, .9)).box(x, 0, z + .02, .18, .12, .2, Z); g.frus(0, .6, -.45, .2, .2, .32, .36, .2, R); for (const s of [-.07, .07]) g.box(s, .53, -.45, .05, .09, .05, R); rod(g, [0, 1.5, -.93], [.05, 1.1, -1.08], .035, WHITE, 4); rod(g, [.05, 1.1, -1.08], [.06, .6, -1.03], .03, c, 4); g.cone(.06, .42, -1.03, .03, .08, .2, 5, c);
      const y = giu ? .28 : 1.3, z = giu ? 1.42 : 1.3; rod(g, [0, 1.28, .72], [0, y + .2, z - .12], .24, WHITE, 7, false, .17); con(g, 0, y, z, 0, () => { g.frus(0, 0, .05, .3, .5, .38, .4, .4, c).box(0, .05, .06, .14, .37, .5, WHITE).box(0, -.02, .34, .32, .2, .16, R); for (const s of [-1, 1]) { g.box(s * .07, .06, .425, .05, .05, .02, Z).box(s * .19, .2, .16, .03, .07, .07, INK); rod(g, [s * .17, .3, -.06], [s * .4, .25, -.1], .07, c, 4, true, .03); rod(g, [s * .1, .38, -.02], [s * .2, .55, .03], .04, H(0xe8dcc0), 5, true, .01); } }); if (!giu) g.box(0, 1.05, 1.13, .3, .05, .2, H(0xb23a2e)).box(0, .92, 1.22, .14, .14, .12, H(0xd9a428));
    },
    steccato(g) { for (let i = 0; i <= 4; i++) g.box(-6 + i * 3, -.2, 0, .2, 1.4, .2, WHITE).frus(-6 + i * 3, 1.2, 0, .26, .26, .06, .06, .14, WHITE); for (const y of [.28, .6, .92]) for (let i = 0; i < 4; i++) g.box(-4.5 + i * 3, y, i & 1 ? .03 : -.03, 3.05, .15, .09, Q.shade(WHITE, .94 + (i * 3 + y * 10 | 0) % 3 * .03)); for (let i = 0; i < 4; i++) rod(g, [-5.9 + i * 3, i & 1 ? .95 : .35, .08], [-3.1 + i * 3, i & 1 ? .35 : .95, .08], .055, WHITE, 4, false); for (let i = 0; i < 9; i++) { const x = -5.6 + i * 1.4; doppio(g, [x, -.05, .15], [x + .12, -.05, .15], [x + .1, .32, .2], H(0x6f9f45)); doppio(g, [x + .1, -.05, .1], [x + .2, -.05, .1], [x + .26, .24, .2], H(0x7fb050)); } },
    spaventapasseri(g) {
      const F1 = H(0xe8c868), B = H(0x3f7fa3), K1 = H(0x8a5a36); rod(g, [0, -.2, 0], [0, 2.2, 0], .07, WOOD, 6); rod(g, [-1, 1.52, 0], [1, 1.48, 0], .055, WOOD, 5); g.frus(0, .85, 0, .66, .4, .56, .34, .75, B); for (const s of [-1, 1]) { rod(g, [s * .26, 1.47, 0], [s * .8, 1.45, 0], .14, B, 7, true, .12); g.box(s * .2, .35, 0, .24, .55, .26, H(0x6b5a48)).box(s * .17, .85, .2, .05, .7, .03, K1); for (let i = 0; i < 5; i++) { const a = (i - 2) * .32; rod(g, [s * .78, 1.45, 0], [s * 1.06, 1.45 + Math.sin(a) * .2, Math.cos(i * 2) * .1], .022, F1, 3); rod(g, [s * .2 + (i - 2) * .04, .38, 0], [s * .2 + (i - 2) * .09, .16, (i & 1 ? .1 : -.08)], .022, F1, 3); } } g.box(-.14, 1.02, .2, .2, .2, .03, H(0xd9532f)).box(.1, 1.3, .19, .06, .06, .03, INK).box(.1, 1.1, .2, .06, .06, .03, INK).box(0, .86, 0, .68, .07, .42, K1).frus(0, 1.56, 0, .5, .34, .3, .26, .1, H(0xd9532f));
      palla(g, 0, 1.92, 0, .25, H(0xe8d4a0), 8, 5); for (const s of [-1, 1]) g.box(s * .09, 1.95, .22, .06, .06, .04, INK); g.cone(0, 1.86, .25, .04, .03, .05, 4, H(0xe2703a)).box(0, 1.8, .23, .16, .03, .03, INK).cone(0, 2.08, 0, .52, .47, .05, 11, K1).cone(0, 2.12, 0, .28, .2, .26, 10, K1).cone(0, 2.38, 0, .2, .07, .08, 10, K1).cone(0, 2.13, 0, .29, .28, .07, 10, H(0xd9532f)); con(g, .72, 1.58, 0, .6, () => { g.frus(0, .04, 0, .12, .22, .16, .3, .13, INK).box(0, .15, .15, .12, .12, .12, INK).box(0, .18, .24, .04, .04, .1, H(0xe8a93a)).box(0, .1, -.22, .08, .04, .18, INK); });
    },
    girasoli(g, r) { for (let i = 0; i < 7; i++) { const x = (i % 4 - 1.5) * .9 + r() * .4, z = (i >> 2) * 1.1 - .5 + r() * .4, h = 1.3 + r() * .4, v = H(0x4f8f3f), m = [x + .05, h * .6, z]; rod(g, [x, -.05, z], m, .05, v, 4, false); rod(g, m, [x, h, z + .02], .045, v, 4, false); for (let k = 0; k < 4; k++) { const a = k * 1.9 + i, y = h * (.25 + k * .16), X = Math.cos(a), Z = Math.sin(a), b = [x + X * .3, y + .14, z + Z * .3]; doppio(g, [x, y, z], [b[0] - Z * .12, b[1], b[2] + X * .12], [b[0] + Z * .12, b[1], b[2] - X * .12], v); doppio(g, [b[0] - Z * .12, b[1], b[2] + X * .12], [x + X * .52, y + .02, z + Z * .52], [b[0] + Z * .12, b[1], b[2] - X * .12], Q.shade(v, 1.12)); } for (let k = 0; k < 11; k++) { const a = k / 11 * PI2, b = (k + .5) / 11 * PI2, c = (k + 1) / 11 * PI2; doppio(g, [x + Math.cos(c) * .2, h + .06, z + Math.sin(c) * .2], [x + Math.cos(a) * .2, h + .06, z + Math.sin(a) * .2], [x + Math.cos(b) * .5, h + .1 + (k & 1) * .05, z + Math.sin(b) * .5], k & 1 ? H(0xf2c12e) : H(0xf7d050)); } g.cone(x, h, z, .1, .24, .08, 9, v).cone(x, h + .08, z, .23, .18, .07, 9, H(0x6f4b2a), 0, H(0x54371e)); } }
  };

  /* ingombri: r = raggio per non sovrapporsi, h = altezza che puo' coprire la strada, b = scatola solida [mezza x, mezza z], c = cerchio solido */
  const I = {
    ufficio: { r: 7, h: 5.6, b: [6.1, 2.4] }, serbatoio: { r: 6.4, h: 7.4, c: 5.2 }, guardiola: { r: 2.6, h: 3.4, b: [1.4, 1.4] }, bobina: { r: 1.7, h: 2.3, c: 1.1 }, tubi: { r: 3.9, h: 3.7, b: [2.1, 3.5] }, torreRadio: { r: 2.6, h: 16, c: 1.8 },
    motel: { r: 12, h: 4, b: [9.7, 3.2] }, torreAcqua: { r: 3, h: 11, c: 2.1 }, pompaVento: { r: 3.4, h: 11, c: 1.5 }, roulotte: { r: 3.4, h: 2.9, b: [1.2, 2.6] }, bagni: { r: 2.8, h: 2.9, b: [2.2, .75] }, fusti: { r: 1.9, h: 2.2, b: [1.2, .8] }, serbatoioOlio: { r: 2.9, h: 4.2, c: 2.5 }, generatore: { r: 2.2, h: 2.6, b: [1.7, .85] }, trivella: { r: 6, h: 15, b: [5, 3.3] }, cartellone: { r: 4.8, h: 6.5, b: [4.2, .5] }, casa: { r: 5.5, h: 4.9, b: [3.8, 3.3] }, palma: { r: 1.7, h: 6.4, c: .4 }, tenda: { r: 2.7, h: 3, c: 2.1 }, pozzoPetrolio: { r: 4.6, h: 6, b: [1.3, 3.8] },
    ufficioCantiere: { r: 4.4, h: 3.3, b: [3.6, 1.6] }, fariCantiere: { r: 1.4, h: 6.8, c: .8 }, mucchio: { r: 3.4, h: 1.7, c: 2.2 }, ribaltabile: { r: 4.4, h: 3.2, b: [1.3, 3.8] }, escavatore: { r: 7, h: 4, c: 2.3 }, autogru: { r: 6, h: 5, c: 2.9 },
    serra: { r: 8, h: 3.1, b: [3.5, 7.1] }, pozzo: { r: 1.8, h: 3.7, c: 1.3 }, casale: { r: 8, h: 8.4, b: [5.2, 5.5] }, pollaio: { r: 3.4, h: 3.5, b: [1.8, 1.4] }, carro: { r: 3, h: 2, b: [1.2, 2.1] }, arnie: { r: 3, h: 1.5, b: [2.8, .6] },
    giro: { r: 11, h: 3 },    magazzino: { r: 16, h: 8.5, b: [8, 13] }, camion: { r: 6.5, h: 3.6, b: [1.25, 7] }, muletto: { r: 2, h: 2.3, b: [.7, 1.5] }, pallet: { r: 2.4, h: 1.9, b: [2.2, .65] }, faroTorre: { r: 1.2, h: 16, c: .7 }, bitta: { r: .7, h: .8, c: .5 }, coni: { r: 2, h: .8 },
    mesa: { r: 18, h: 14, c: 16 }, guglia: { r: 4, h: 12, c: 3 }, roccia: { r: 2.2, h: 1.8, c: 1.4 }, cactus: { r: 1.5, h: 4.4, c: .5 }, arbusto: { r: 1.1, h: .9 }, stazione: { r: 14, h: 7, b: [7.4, 9] }, relitto: { r: 2.6, h: 1.5, b: [.95, 2.1] }, ossa: { r: 2.8, h: 1.2 }, cartello: { r: 2.5, h: 3.6, b: [2.3, .2] },
    sfera: { r: 5.4, h: 8.8, c: 4 }, colonna: { r: 4, h: 13, c: 2.7 }, compressori: { r: 11, h: 8.6, b: [8.6, 4.6] }, fiaccola: { r: 2.4, h: 13, c: 1.7 }, valvole: { r: 3.8, h: 2.4, b: [3.6, 1.1] }, spezzone: { r: 3.5, h: 2, b: [2.2, 2.9] },
    contenitore: { r: 6, h: 5.2, b: [3.5, 4] }, alberoSecco: { r: 1.8, h: 4.6, c: .4 }, pinoSecco: { r: 1.7, h: 4.6, c: .45 }, alberoRami: { r: 1.9, h: 4.6, c: .5 }, tronco: { r: 2.5, h: 1, b: [.5, 2.7] }, ramo: { r: 2, h: .6 }, ramoSepolto: { r: 2.4, h: .7 },
    catasta: { r: 4.8, h: 4.8, b: [2.9, 4.3] }, tubiGrossi: { r: 4.2, h: 5, b: [2.9, 3.6] }, capannone: { r: 10.4, h: 6, b: [6.2, 9.2] }, sasso: { r: 2.2, h: 1.8, c: 1.4 }, rupe: { r: 9.6, h: 5.8, c: 8 },
    granaio: { r: 11, h: 11, b: [6.2, 8.8] }, silo: { r: 2.6, h: 11.7, c: 2.4 }, stalla: { r: 10.5, h: 6, b: [4.7, 9.2] }, trattore: { r: 4, h: 2.8, b: [1.2, 3.8] }, balla: { r: 1.5, h: 1.9, c: 1 }, balle: { r: 3.3, h: 2.1, b: [3.1, .7] }, albero: { r: 2.8, h: 6.2, c: .6 }, cespuglio: { r: 1.2, h: 1.4 }, mucca: { r: 1.4, h: 1.8, c: .7 }, steccato: { r: 5.5, h: 1.1 }, spaventapasseri: { r: 1, h: 2.4 }, girasoli: { r: 1.8, h: 1.6 }
  };
  /* near = lungo la pista, far = sul resto del terreno: [nome, peso]; one = pezzi unici [nome, frazione del giro] */
  const DRESS = {
    maestrale: { one: [['magazzino', .1], ['magazzino', .62], ['camion', .05], ['camion', .36], ['camion', .8], ['muletto', .16], ['muletto', .7], ['ufficio', .03], ['ufficio', .5], ['serbatoio', .22], ['serbatoio', .235], ['serbatoio', .92], ['guardiola', .97], ['guardiola', .72], ['torreRadio', .3], ['tubi', .44], ['tubi', .85], ['bobina', .12], ['bobina', .56]], near: [['pallet', 4], ['bobina', 2], ['tubi', 1], ['faroTorre', 3], ['muletto', 1], ['camion', 2]], far: [['magazzino', 3], ['camion', 2], ['pallet', 3], ['faroTorre', 2]], step: 24, n: 70 },
    scirocco: { one: [['stazione', .06], ['mesa', .17], ['mesa', .3], ['mesa', .45], ['mesa', .58], ['mesa', .72], ['mesa', .9], ['guglia', .22], ['guglia', .5], ['relitto', .1], ['relitto', .65], ['ossa', .36], ['cartello', .95], ['motel', .12], ['cartellone', .03], ['cartellone', .4], ['cartellone', .8], ['torreAcqua', .15], ['torreAcqua', .62], ['casa', .27], ['casa', .29], ['casa', .55], ['roulotte', .35], ['roulotte', .77]], near: [['roccia', 4], ['cactus', 5], ['arbusto', 8], ['guglia', .4], ['ossa', .3]], far: [['mesa', 2], ['guglia', 2], ['roccia', 5], ['cactus', 6], ['arbusto', 7]], step: 5, n: 330 },
    tramontana: { one: [['compressori', .519], ['sfera', .443], ['sfera', .42], ['colonna', .595], ['colonna', .576], ['colonna', .231], ['colonna', .069], ['colonna', .051], ['fiaccola', .359], ['fiaccola', .928], ['bagni', .47], ['bagni', .785], ['bagni', .955], ['ufficioCantiere', .129], ['contenitore', .481], ['contenitore', .111], ['contenitore', .74], ['valvole', .548], ['valvole', .267], ['valvole', .005], ['valvole', .823], ['tubiGrossi', .613], ['tubiGrossi', .331], ['tubiGrossi', .085], ['tubiGrossi', .705], ['spezzone', .5], ['spezzone', .387], ['spezzone', .191], ['spezzone', .881], ['camion', .212], ['ribaltabile', .024], ['fariCantiere', .161], ['fariCantiere', .837], ['mucchio', .033], ['relitto', .77], ['torreRadio', .678], ['rupe', .406], ['rupe', .249], ['rupe', .96]], near: [['alberoSecco', 4], ['arbusto', 7], ['sasso', 5], ['ossa', 1.1], ['spezzone', .5]], far: [['rupe', 2.4], ['ossa', 1.1], ['alberoSecco', 5], ['arbusto', 7], ['sasso', 7], ['spezzone', .8], ['contenitore', .4]], step: 5, n: 330 },
    libeccio: { one: [['granaio', .05], ['silo', .075], ['silo', .085], ['stalla', .36], ['granaio', .68], ['silo', .7], ['trattore', .12], ['trattore', .5], ['balle', .2], ['balle', .6], ['spaventapasseri', .3], ['spaventapasseri', .8], ['casale', .16], ['casale', .56], ['serra', .26], ['serra', .92], ['pozzo', .14], ['pozzo', .66], ['pollaio', .4], ['pollaio', .78], ['carro', .09], ['carro', .45], ['arnie', .33], ['arnie', .86]], near: [['balla', 4], ['albero', 3], ['cespuglio', 5], ['girasoli', 2], ['balle', 1]], far: [['albero', 9], ['balla', 5], ['mucca', 4], ['steccato', 3], ['cespuglio', 5], ['stalla', .3]], step: 9, n: 260 }
  };
  const choose = (l, r) => { let t = r() * l.reduce((a, b) => a + b[1], 0); for (const e of l) if ((t -= e[1]) <= 0) return e[0]; return l[0][0]; };
  Q.buildTrack = id => {
    const def = Q.TRACKS.find(t => t.id === id) || Q.TRACKS[0], D = DEF[def.id]; id = def.id;
    const { W, LIM } = D, r = Q.rng(D.seed), nz = noise(D.seed), PORTO = id === 'maestrale', SAND = id === 'scirocco', GAS = id === 'tramontana', FARM = id === 'libeccio';
    const VX = D.vista === undefined ? Math.SQRT1_2 : Math.sin(D.vista), VZ = D.vista === undefined ? Math.SQRT1_2 : Math.cos(D.vista);
    const SG = D.sc, RM = D.rmin || R_MIN, gr = spline(D.pts.map(q => [q[0] * SG, q[1] * SG]), RM), raw = gr.map(q => [q[0] / K, q[1] / K]), N = raw.length, L = gr.L / K, ds = L / N, ix = i => ((i % N) + N) % N;

    /* ---- campioni ---- */
    const p = raw.map((q, i) => {
      const a = raw[ix(i - 1)], b = raw[ix(i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / l, tz = (b[1] - a[1]) / l;
      return { x: q[0], y: 0, z: q[1], tx, tz, k: curv(a, q, b), th: Math.atan2(tx, tz), pitch: 0, line: 0 };
    });
    const minR = 1 / Math.max(...p.map(q => Math.abs(q.k))), OUT = Math.sign(p.reduce((a, q) => a + q.k, 0)) || 1; /* OUT = segno di off sul lato esterno dell'anello */
    const avg = (f, n) => p.map((_, i) => { let s = 0; for (let j = -n; j <= n; j++) s += f(p[ix(i + j)]); return s / (2 * n + 1); });
    avg(q => q.k, 1).forEach((k, i) => p[i].k = k);
    const kn = avg(q => q.k / K, 4), kw = avg(q => q.k / K, 14); /* curvature in misure di gara */
    p.forEach((q, i) => q.line = -W * .6 * Q.clamp(kn[i] * 26 - kw[i] * 11, -1, 1));
    for (let it = 0; it < 3; it++) avg(q => q.line, 2).forEach((v, i) => p[i].line = v);
    let minSep = 1e9;
    for (let i = 0; i < N; i++) for (let j = i + 1; j < N; j++) if (Math.min(j - i, N - j + i) * ds > Math.max(77, 90 * SG) / K) minSep = Math.min(minSep, Math.hypot(p[i].x - p[j].x, p[i].z - p[j].z));
    if (minSep < 2 * W + 12 || minR * K < RM) console.warn('Tracciato ' + id + ': distanza ' + minSep.toFixed(1) + ' m, raggio ' + minR.toFixed(1) + ' m');

    /* distanza dal bordo dell'asfalto */
    const edge = (x, z) => { let d = 1e18; for (const q of p) { const a = q.x - x, b = q.z - z, c = a * a + b * b; if (c < d) d = c; } return Math.sqrt(d) - W; };

    /* ---- terreno: un campo di quote dolce e unico, su cui la strada e' appoggiata ---- */
    const xs = p.map(q => q.x), zs = p.map(q => q.z), G = GAS ? 4 : 8, MG = 78, SEA = -2.6;
    const bounds = { minX: Math.min(...xs) - MG, maxX: Math.max(...xs) + MG, minZ: Math.min(...zs) - MG, maxZ: Math.max(...zs) + MG };
    const qx = Math.ceil(Math.max(...xs) + LIM + 2), qz = Math.ceil(Math.max(...zs) + LIM + 2); /* filo delle banchine */
    let gw = Math.ceil((bounds.maxX - bounds.minX) / G), gh = Math.ceil((bounds.maxZ - bounds.minZ) / G), nx = gw, nzz = gh;
    if (PORTO) {
      nx = Math.ceil((qx - bounds.minX) / G); nzz = Math.ceil((qz - bounds.minZ) / G); gw = nx + 13; gh = nzz + 13;
      bounds.minX = qx - nx * G; bounds.maxX = qx + 13 * G; bounds.minZ = qz - nzz * G; bounds.maxZ = qz + 13 * G;
    }
    /* ---- salti: dove dice da, oppure sul tratto piu' dritto, con spazio per la rincorsa e per atterrare. La strada si interrompe tra i campioni iA e iB ---- */
    /* vuoti nel terreno a pianta convessa: distanza dal bordo (negativa dentro) e taglio di un poligono, che restituisce i pezzi fuori dal vuoto */
    const distanza = planes => (x, z) => { let m = -1e9; for (const q of planes) { const d = x * q[0] + z * q[1] - q[2]; if (d > m) m = d; } return m; };
    const taglio = planes => poly => {
      const out = []; let cur = poly;
      for (const q of planes) {
        const D0 = cur.map(v => v[0] * q[0] + v[2] * q[1] - q[2]), A = [], B = [];
        cur.forEach((v, i) => { const j = (i + 1) % cur.length, a = D0[i], b = D0[j], w = cur[j]; (a > 0 ? A : B).push(v); if (a > 0 !== b > 0) { const u = a / (a - b), m = [0, 1, 2].map(k => Q.lerp(v[k], w[k], u)); A.push(m); B.push(m); } });
        if (A.length > 2) out.push(A); cur = B; if (cur.length < 3) break;
      }
      return out;
    };
    const jumps = [], lato = (i, o) => { const q = p[ix(i)]; return [q.x - q.tz * o, q.z + q.tx * o]; };
    const salti = [].concat(JUMP[id]).map(spec => {
    const J = Object.assign({}, spec, { h: spec.h / K }), RAISED = J.kind === 'strada'; let i0 = 0;
    if (J.da !== undefined) i0 = Math.round(J.da * N); else {
      let bv = 1e9; const n0 = Math.round(44 / K / ds), n1 = Math.round(80 / K / ds), nn = Math.round(72 / K / ds);
      for (let i = nn; i < N - nn; i++) { let m = 0; for (let j = -n0; j <= n1; j++) { const v = Math.abs(p[ix(i + j)].k) * (j < -n0 / 2 || j > n1 * .75 ? .6 : 1); if (v > m) m = v; } if (m < bv) { bv = m; i0 = i; } }
    }
    const iA = i0 + J.n, iB = iA + J.gap, HH = Array.from({ length: J.n + 1 }, (_, k) => J.h * Math.pow(k / J.n, J.pw)), HW = J.kind === 'strada' ? W + 6 : W + 1;
    const S0 = i0 * ds, SL = J.n * ds; jumps.push({ s: i0 * ds, len: J.n * ds, h: J.h, off: 0, hw: HW, sl: (HH[J.n] - HH[J.n - 1]) / ds, x: p[i0].x, z: p[i0].z });
    const fo = o => { const a = Math.abs(o); return J.kind === 'strada' ? 1 - Q.smooth(W + 1, W + 6, a) : a <= HW + .01 ? 1 : 0; };
    const prof = d => { const f = Q.clamp(d / ds, 0, J.n), k = Math.min(J.n - 1, f | 0); return Q.lerp(HH[k], HH[k + 1], f - k); };
    const inRamp = s => { const d = ((s - S0) % L + L) % L; return d <= SL + 1e-6 ? d : -1; };
    const ramp = (s, off) => { const d = inRamp(s); return d < 0 ? 0 : prof(d) * fo(off); };
    const slope = s => { const d = inRamp(s); if (d < 0) return 0; const k = Math.min(J.n - 1, d / ds | 0); return (HH[k + 1] - HH[k]) / ds; };
    /* pianta del vuoto: t = da un bordo (0) all'altro (1), o = distanza dal centro strada */
    const F = (t, o) => { const a = lato(iA, o), b = lato(iB, o); return [Q.lerp(a[0], b[0], t), Q.lerp(a[1], b[1], t)]; };
    const reach = s => {
      let u = W + 10;
      for (; u < J.lungo; u += 3) {
        const c = F(.5, s * u); if (c[0] < bounds.minX - 12 || c[1] < bounds.minZ - 12 || c[0] > bounds.maxX + 12 || c[1] > bounds.maxZ + 12) break;
        if (p.some((q, i) => (i < iA - 14 || i > iB + 14) && Math.hypot(q.x - c[0], q.z - c[1]) < 24)) break;
      }
      return u;
    };
    const LL = J.petrolio || J.canale || 26, U1 = J.lungo ? reach(-1) : W + LL, U2 = J.lungo ? reach(1) : W + LL, w1 = W + (J.petrolio ? 3 : 7);
    const VT = J.canale ? [[0, -U1], [0, U2], [1, U2], [1, -U1]] : J.petrolio ? [[0, -w1], [0, w1], [.1, U2 - 3.4], [.3, U2 - .6], [.52, U2], [.74, U2 - 1], [.91, U2 - 3.8], [1, w1], [1, -w1], [.88, 3.2 - U1], [.68, .5 - U1], [.45, -U1], [.24, 1.2 - U1], [.09, 3.9 - U1]] : J.lungo ? [[0, -U1], [0, U2], [1, U2], [1, -U1]] : [[0, -w1], [0, w1], [.16, U2 - 6], [.38, U2], [.62, U2], [.84, U2 - 6], [1, w1], [1, -w1], [.84, 6 - U1], [.62, -U1], [.38, -U1], [.16, 6 - U1]];
    const VP = VT.map(q => F(q[0], q[1])), VC = F(.5, (U2 - U1) / 2), planes = VP.map((a, i) => {
      const b = VP[(i + 1) % VP.length]; let nx = b[1] - a[1], nz = a[0] - b[0]; const l = Math.hypot(nx, nz); nx /= l; nz /= l;
      if ((VC[0] - a[0]) * nx + (VC[1] - a[1]) * nz > 0) { nx = -nx; nz = -nz; } return [nx, nz, a[0] * nx + a[1] * nz];
    });
    const pitD = distanza(planes), ritaglia = taglio(planes);
    return { J, RAISED, i0, iA, iB, HH, S0, SL, fo, prof, inRamp, ramp, slope, F, U1, U2, VT, VP, VC, planes, pitD, ritaglia };
    });
    const pitD = (x, z) => { let m = 1e9; for (const v of salti) m = Math.min(m, v.pitD(x, z)); return m; }; /* distanza dal vuoto piu' vicino, negativa dentro */
    /* s e' su una rampa, sul vuoto o entro m metri dopo? */
    const sulSalto = (s, m) => salti.some(v => ((s - v.S0) % L + L) % L < v.SL + v.J.gap * ds + m);
    const base = (x, z) => SAND ? nz(x / 150, z / 150) * 7 : GAS ? nz(x / 160, z / 160) * 1.6 : FARM ? nz(x / 150 + 9, z / 150) * 5 : 0;
    const daFoto = q => [(D.foto[0] - q[0]) * SG / K, (D.foto[1] - q[1]) * SG / K]; /* dai punti della foto alle misure al naturale */
    let pond = null, PX = 1, PZ = 1; /* stagno: dove dice lago, allungato di PX e PZ, oppure il posto piu' vicino alla pista tra quelli oltre LIM */
    const pondD = (x, z) => Math.hypot((x - pond[0]) / PX, (z - pond[1]) / PZ);
    if (D.lago) { pond = daFoto(D.lago); PX = D.lago[2] * SG / K / 9.6; PZ = D.lago[3] * SG / K / 9.6; }
    else if (FARM) { const VS = [-60, 45].map(v => v / K); let b = 1e9; for (let x = bounds.minX + 40; x < bounds.maxX - 40; x += 6) for (let z = bounds.minZ + 40; z < bounds.maxZ - 40; z += 6) { const e = edge(x, z), v = e + Math.abs(x - VS[0]) * .2 + Math.abs(z - VS[1]) * .2; if (e > LIM - W + 11 && v < b && pitD(x, z) > 40) { b = v; pond = [x, z]; } } }
    /* gasdotto: rilievo vero. La quota della strada si spande ai lati; fuori, dalla prima curva alla curva tutta a destra, una collina fiancheggia la pista; dentro, un dosso sotto l'incrocio dei tubi */
    const quote = GAS ? p.map((_, i) => { const s = i / N, A = D.quota; let k = A.length - 1; while (A[k][0] > s) k--; const a = A[k], b = A[k + 1] || [1, A[0][1]]; return Q.lerp(a[1], b[1], Q.smooth(a[0], b[0], s)); }) : null;
    const dentro = (x, z) => { let c = false; for (let i = 0, j = N - 1; i < N; j = i++) if (p[i].z > z !== p[j].z > z && x < (p[j].x - p[i].x) * (z - p[i].z) / (p[j].z - p[i].z) + p[i].x) c = !c; return c; };
    const rilievo = (x, z, e) => {
      let a = 0, b = 0; for (let i = 0; i < N; i++) { const d = (p[i].x - x) ** 2 + (p[i].z - z) ** 2 + 16, w = 1 / (d * d); a += w * quote[i]; b += w; }
      const y = a / b, fx = D.foto[0] - x * K / SG, fy = D.foto[1] - z * K / SG;
      return dentro(x, z) ? y + Q.smooth(4, 15, e) * (1.9 * Math.exp(-(((fx - 745) / 95) ** 2) - ((fy - 650) / 75) ** 2) - 1.3 * Q.smooth(1000, 1250, fx) * Q.smooth(560, 760, fy) * Q.smooth(8, 40, e)) : y;
    };
    /* quanto c'e' di collina in quel punto: solo fuori dall'anello, da sopra la prima curva a destra dell'ultima. Comincia con una parete di roccia a E0 metri dall'asfalto */
    const E0 = 3.4, E1 = 4.25, E2 = 5.7, parete = e => e <= E0 ? 0 : e >= E2 ? 1 : e < E1 ? .84 * (e - E0) / (E1 - E0) : .84 + .16 * (e - E1) / (E2 - E1);
    const collina = (x, z) => { if (!GAS || dentro(x, z)) return 0; const fx = D.foto[0] - x * K / SG, fy = D.foto[1] - z * K / SG; return Q.smooth(890, 990, fx) * (1 - Q.smooth(430, 560, fy)); };
    /* il corridoio del tubo che passa sotto il salto in basso: di fianco alla strada il terreno scende fin sotto il fondo della vasca, cosi' il tubo resta orizzontale */
    const canale = GAS ? (() => { const v = salti.find(v => v.J.canale), c = v.F(1 / v.J.gap, 0), a = v.F(1 / v.J.gap, 1), m = v.F(.5, 0), n = [a[0] - c[0], a[1] - c[1]], y = base(c[0], c[1]) + rilievo(c[0], c[1], -W); return { c, n, m, y, v }; })() : null;
    const binari = []; /* x(z), quota(z) e verso di ogni ferrovia */
    const field = (x, z, e) => {
      let y = base(x, z);
      if (SAND) y += Q.smooth(LIM - W + 4, 70, e) * nz(x / 24, z / 24) * 5;
      else if (GAS) { /* senza collina: quella sta in altura */
        y += rilievo(x, z, e) + Q.smooth(LIM - W + 4, 80, e) * nz(x / 30 + 7, z / 30) * 5;
        const q = canale, dx = x - q.c[0], dz = z - q.c[1], o = dx * q.n[0] + dz * q.n[1], d = Math.abs((x - q.m[0]) * q.n[1] - (z - q.m[1]) * q.n[0]), S1 = Q.smooth(W + 3, W + 9.5, Math.abs(o)) * (1 - Q.smooth(7.6, 17, d)) * (o * OUT < 0 ? 1 - Q.smooth(57, 75, Math.abs(o)) : 1);
        return Q.lerp(Q.lerp(rilievo(pond[0], pond[1], 9) + base(pond[0], pond[1]), y, Q.smooth(9, 14, pondD(x, z))), q.y - q.v.J.dep - .4, S1);
      }
      if (pond) y = Q.lerp(base(pond[0], pond[1]), y, Q.smooth(13, 27, pondD(x, z)));
      if (!PORTO) for (const v of salti) y = Q.lerp(base(v.VC[0], v.VC[1]), y, Q.smooth(12, 36, v.pitD(x, z))); /* piano attorno all'acqua */
      return y;
    };
    const altura = e => 4.6 + 2.4 * Q.smooth(19, 32, e), piano = (x, z, y) => { for (const b of binari) y = Q.lerp(b.Y(z), y, Q.smooth(3.2, 13, Math.abs(x - b.X(z)))); return y; };
    if (GAS) for (const [c, amp, y0, passo, verso] of D.ferrovia) { /* il piano dei binari e' il terreno, lisciato: dove serve si scava o si riporta */
      const X = z => (D.foto[0] - c - amp * Math.sin((D.foto[1] - z * K / SG - y0) / passo)) * SG / K, n = Math.ceil((bounds.maxZ - bounds.minZ) / 4) + 1; let Y = Array.from({ length: n }, (_, i) => { const z = bounds.minZ + i * 4, x = X(z), e = edge(x, z); return field(x, z, e) + collina(x, z) * altura(e); });
      for (let it = 0; it < 3; it++) Y = Y.map((_, i) => { let s = 0; for (let k = -6; k <= 6; k++) s += Y[Q.clamp(i + k, 0, n - 1)]; return s / 13; });
      binari.push({ X, verso, Y: z => { const f = Q.clamp((z - bounds.minZ) / 4, 0, n - 1.001), i = f | 0; return Q.lerp(Y[i], Y[i + 1], f - i); } });
    }
    /* il laghetto del gasdotto: uno scavo naturale a sponde verticali */
    const lago = GAS ? (() => { /* riempie l'interno della curva: da ogni parte si ferma a 3 metri dall'asfalto */
      const PT = Array.from({ length: 40 }, (_, i) => { const a = i / 40 * PI2, q = 9.3 + .3 * Math.sin(a * 3 + 1), m = Math.hypot(Math.cos(a) * q * PX, Math.sin(a) * q * PZ), ux = Math.cos(a) * q * PX / m, uz = Math.sin(a) * q * PZ / m; let u = 4; while (u < m && edge(pond[0] + ux * (u + .3), pond[1] + uz * (u + .3)) > 3) u += .3; return [pond[0] + ux * u, pond[1] + uz * u]; });
      const gira = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]), meta = l => { const h = []; for (const q of l) { while (h.length > 1 && gira(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop(); h.push(q); } h.pop(); return h; }, ord = PT.sort((a, b) => a[0] - b[0] || a[1] - b[1]), VP = [...meta(ord), ...meta(ord.slice().reverse())], n = VP.length; /* la pianta deve essere convessa */
      const planes = VP.map((a, i) => { const b = VP[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / l, nz = (a[0] - b[0]) / l; return [nx, nz, a[0] * nx + a[1] * nz]; }); return { VP, planes, pitD: distanza(planes), ritaglia: taglio(planes), dep: 1.9 }; })() : null, vuoti = lago ? [...salti, lago] : salti;
    const gi = (i, j) => j * (gw + 1) + i, hy = new Float32Array((gw + 1) * (gh + 1)), he = new Float32Array(hy.length), ha = new Float32Array(GAS ? hy.length : 0), hb = new Float32Array(ha.length);
    for (let j = 0; j <= gh; j++) for (let i = 0; i <= gw; i++) { const x = bounds.minX + i * G, z = bounds.minZ + j * G, e = he[gi(i, j)] = edge(x, z); hy[gi(i, j)] = field(x, z, e); if (GAS) { const m = collina(x, z), y = hy[gi(i, j)], t = piano(x, z, y + m * altura(e)); if (m > .004) ha[gi(i, j)] = t - y; else hy[gi(i, j)] = t; hb[gi(i, j)] = e + (nz(x / 7 + 40, z / 7) - .5) * 1.7; } } /* ha = quanto si alza la collina, hb = distanza dalla strada, un po' irregolare */
    const ground = (x, z) => {
      const fx = Q.clamp((x - bounds.minX) / G, 0, gw - .001), fz = Q.clamp((z - bounds.minZ) / G, 0, gh - .001), i = fx | 0, j = fz | 0, u = fx - i, v = fz - j;
      const I = (h, a = h[gi(i, j)], b = h[gi(i + 1, j)], c = h[gi(i + 1, j + 1)], d = h[gi(i, j + 1)]) => u > v ? a + (b - a) * u + (c - b) * v : a + (c - d) * u + (d - a) * v;
      return GAS ? I(hy) + I(ha) * parete(I(hb)) : I(hy);
    };
    p.forEach(q => { q.y = ground(q.x, q.z) + LIFT; });
    p.forEach((q, i) => { q.pitch = -Math.atan2(p[ix(i + 1)].y - p[ix(i - 1)].y, 2 * ds); });

    /* ---- interrogazioni ---- */
    const seg = (i, u) => {
      const a = p[i], b = p[ix(i + 1)]; let tx = Q.lerp(a.tx, b.tx, u), tz = Q.lerp(a.tz, b.tz, u); const l = Math.hypot(tx, tz); tx /= l; tz /= l;
      return { x: Q.lerp(a.x, b.x, u), y: Q.lerp(a.y, b.y, u), z: Q.lerp(a.z, b.z, u), tx, tz, th: Math.atan2(tx, tz), k: Q.lerp(a.k, b.k, u), line: Q.lerp(a.line, b.line, u), pitch: Q.lerp(a.pitch, b.pitch, u) };
    };
    const at = s => { const f = (((s % L) + L) % L) / ds, i = Math.floor(f); return seg(i % N, f - i); };
    const locate = (x, z, hint, ds_ = ds, LIM_ = LIM) => {
      let b = 0, bd = 1e18;
      const scan = (a, e) => { for (let j = a; j < e; j++) { const i = ix(j), q = p[i], d = (q.x - x) * (q.x - x) + (q.z - z) * (q.z - z); if (d < bd) { bd = d; b = i; } } };
      if (hint >= 0) scan(hint - 14, hint + 15);
      if (bd > (LIM_ + 8) * (LIM_ + 8)) { bd = 1e18; scan(0, N); }
      let f = b, c;
      for (let it = 0; it < 3; it++) { const i = Math.floor(f); c = seg(ix(i), f - i); const e = ((x - c.x) * c.tx + (z - c.z) * c.tz) / ds_; if (it < 2) f += Q.clamp(e, -1, 1); }
      return { i: ix(Math.floor(f)), s: ((f % N) + N) % N * ds_, off: (z - c.z) * c.tx - (x - c.x) * c.tz, y: c.y, pitch: c.pitch, th: c.th };
    };
    /* quota del suolo sotto un'auto: asfalto rialzato di LIFT, raccordo di due metri, poi terreno */
    const surf = (x, z, l) => ground(x, z) + LIFT * (1 - Q.smooth(W, W + 2.2, Math.abs(l.off)));
    const lift = o => LIFT * (1 - Q.smooth(W, W + 2.2, Math.abs(o)));
    const pos = (s, off, dy = 0) => { const c = at(s), x = c.x - c.tz * off, z = c.z + c.tx * off; return [x, ground(x, z) + lift(off) + dy, z]; };
    const row = (i, off, dy = 0) => { const q = p[ix(i)], x = q.x - q.tz * off, z = q.z + q.tx * off; return [x, ground(x, z) + lift(off) + dy, z]; };
    for (const v of salti) v.YW = ground(v.VC[0], v.VC[1]) - v.J.dep;
    if (lago) lago.YW = Math.min(...lago.VP.map(q => ground(q[0], q[1]))) - lago.dep;
    /* come row e pos, ma sopra la rampa; con soloStrada valgono solo le rampe fatte dalla strada stessa */
    const rowR = (i, o, dy = 0, soloStrada = false) => { const q = row(i, o, dy); for (const v of salti) { const k = i - v.i0; if (k >= 0 && k <= v.J.n && (!soloStrada || v.RAISED)) q[1] += v.HH[k] * v.fo(o); } return q; };
    const posR = (s, o, dy = 0) => { const q = pos(s, o, dy); for (const v of salti) { const d = v.inRamp(s); if (d >= 0) q[1] += v.prof(d) * v.fo(o); } return q; };
    /* quadrilatero girato in modo che la normale guardi verso n */
    const ori = (g, a, b, c, d, col, n, k = 0) => {
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      return (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] >= 0 ? g.quad(a, b, c, d, col, k) : g.quad(d, c, b, a, col, k);
    };
    const start = i => { const s = -(7 + i * 4.5), off = i & 1 ? W * .4 : -W * .4, q = pos(s, off); return { x: q[0], z: q[2], h: at(s).th, s: s + L }; };

    const statics = [], push = (g, noSh) => { for (let i = 0; i < g.v.length; i += 10) { g.v[i] *= K; g.v[i + 1] *= K; g.v[i + 2] *= K; } const m = g.mesh(); if (m) { if (noSh) m.noSh = true; statics.push(m); } };

    /* ---- ostacoli solidi in una griglia da 8 m ---- */
    const solids = new Map(), SC = 8, sk = (i, j) => i * 4096 + j;
    const solid = o => { const R = (o.c || Math.hypot(o.a, o.b)) + 2.5; for (let i = Math.floor((o.x - R) / SC); i <= Math.floor((o.x + R) / SC); i++) for (let j = Math.floor((o.z - R) / SC); j <= Math.floor((o.z + R) / SC); j++) { const k = sk(i, j), l = solids.get(k); if (l) l.push(o); else solids.set(k, [o]); } };
    const solidBox = (x, z, a, b, yaw) => solid({ x, z, a, b, sn: Math.sin(yaw), cs: Math.cos(yaw) });
    /* r fino a 2,5 m: normale di uscita e penetrazione nell'ostacolo piu' profondo */
    const hit = (x, z, rad) => {
      const l = solids.get(sk(Math.floor(x / SC), Math.floor(z / SC))); if (!l) return null;
      let best = null;
      for (const o of l) {
        const dx = x - o.x, dz = z - o.z; let nx0, nz0, over;
        if (o.c) { const d = Math.hypot(dx, dz) || 1e-6; over = o.c + rad - d; nx0 = dx / d; nz0 = dz / d; }
        else {
          const u = dx * o.cs - dz * o.sn, v = dx * o.sn + dz * o.cs, eu = u - Q.clamp(u, -o.a, o.a), ev = v - Q.clamp(v, -o.b, o.b), d = Math.hypot(eu, ev); let nu, nv;
          if (d > 1e-6) { over = rad - d; nu = eu / d; nv = ev / d; }
          else { const pu = o.a - Math.abs(u), pv = o.b - Math.abs(v); if (pu < pv) { over = pu + rad; nu = Math.sign(u) || 1; nv = 0; } else { over = pv + rad; nu = 0; nv = Math.sign(v) || 1; } }
          nx0 = nu * o.cs + nv * o.sn; nz0 = -nu * o.sn + nv * o.cs;
        }
        if (over > 0 && (!best || over > best.over)) best = { nx: nx0, nz: nz0, over };
      }
      return best;
    };

    /* ---- strada ---- */
    if (GAS) for (let i = 0; i < N; i++) { /* la parete della collina e' solida: ci si striscia contro */
      const q = lato(i, OUT * (W + 5)), m = collina(q[0], q[1]); if (m < .12) continue; let o = 2.4; for (; o < 5; o += .1) { const a = lato(i, OUT * (W + o)); if (ground(a[0], a[1]) - ground(...lato(i, OUT * (W + 1.5))) > .25 * m + .1) break; }
      const a = lato(i, OUT * (W + o + 1)), b = lato(i + 1, OUT * (W + o + 1)), c = lato(i - 1, OUT * (W + o + 1)); solidBox(a[0], a[1], 1, Math.hypot(b[0] - c[0], b[1] - c[1]) / 4 + .5, p[i].th);
    }
    const wob = p.map(() => 1.1 + r() * 1.3), wob2 = p.map(() => 1.1 + r() * 1.3), cols = [-W, .35 - W, .7 - W, -W * .55, -.15, .15, W * .55, W - .7, W - .35, W];
    for (let c0 = 0; c0 < N; c0 += 14) {
      const g = new Q.Geo();
      for (let i = c0; i < Math.min(N, c0 + 14); i++) {
        const rc = Q.shade(D.road, .965 + r() * .05), rr = (i, o, dy) => rowR(i, o, dy, true); if (salti.some(v => i >= v.iA && i < v.iB)) continue; /* qui la strada non c'e' */
        const R0 = cols.map(o => rr(i, o)), R1 = cols.map(o => rr(i + 1, o));
        for (let c = 0; c < 9; c++) {
          let col = rc;
          if (c === 1 || c === 7) col = FARM ? Q.shade(D.edge, .92 + r() * .08) : SAND && r() < .2 ? rc : D.edge;
          else if (c === 4) col = !FARM && i % 3 === 0 ? D.line : rc;
          else if (c === 3 || c === 5) col = Q.shade(rc, FARM ? .94 : 1.03);
          g.quad(R0[c], R0[c + 1], R1[c + 1], R1[c], col);
        }
        for (const s of [-1, 1]) { const w = s > 0 ? wob : wob2; g.quad(rr(i, s * W), rr(i, s * (W + w[i]), .03), rr(i + 1, s * (W + w[ix(i + 1)]), .03), rr(i + 1, s * W), Q.shade(D.shoulder, .95 + r() * .08)); }
      }
      push(g, true);
    }
    /* ---- traguardo, piazzole, rampa ---- */
    {
      const g = new Q.Geo(), n = 12;
      for (let a = 0; a < 3; a++) for (let b = 0; b < n; b++) {
        const o0 = -W + 2 * W * b / n, o1 = o0 + 2 * W / n, s = -1.8 + a * 1.2;
        g.quad(pos(s, o0, .05), pos(s, o1, .05), pos(s + 1.2, o1, .05), pos(s + 1.2, o0, .05), (a + b) & 1 ? INK : WHITE);
      }
      for (let i = 0; i < 8; i++) { const s = -(7 + i * 4.5) + 2.6, o = i & 1 ? W * .4 : -W * .4; g.quad(pos(s, o - 1.5, .05), pos(s, o + 1.5, .05), pos(s + .25, o + 1.5, .05), pos(s + .25, o - 1.5, .05), WHITE); }
      /* portale: due montanti e una trave a tacche */
      const wd = W + 4.2, hh = 7.6, A = pos(0, -wd, -.3), B = pos(0, wd, -.3), top = Math.max(A[1], B[1]) + hh;
      for (const q of [A, B]) { /* pilastro a traliccio su plinto; legno nel deserto e in fattoria */
        const leg = SAND || FARM, c = D.post, d = Q.shade(c, .82), H1 = top - q[1]; solid({ x: q[0], z: q[2], c: .7 });
        g.at(q[0], q[1], q[2], at(0).th).box(0, 0, 0, 1.5, .55, 1.5, CEM).box(0, .55, 0, 1.2, .3, 1.2, INK); for (const s of [-1, 1]) for (const v of [-1, 1]) { rod(g, [s * .36, .8, v * .36], [s * .36, H1 + .3, v * .36], leg ? .13 : .09, c, leg ? 6 : 4); g.box(s * .5, .85, v * .5, .12, .1, .12, ZINCO); }
        for (let a = 0; a < 4; a++) con(g, 0, 0, 0, a * Math.PI / 2, () => { for (let i = 0; i < 6; i++) { const y = .9 + i * (H1 - 1) / 6, y1 = .9 + (i + 1) * (H1 - 1) / 6, s = i & 1 ? 1 : -1; rod(g, [s * .36, y, .36], [-s * .36, y1, .36], .05, d, 4, false); rod(g, [-.36, y1, .36], [.36, y1, .36], .05, d, 4, false); } for (let i = 0; i < 5; i++) g.box(0, 1 + i * .3, .43, .74, .3, .05, i & 1 ? INK : GIALLO); }); g.m = null;
      }
      { /* trave a traliccio con pannello a scacchi su due file e faretti */
        const l = Math.hypot(B[0] - A[0], B[2] - A[2]), n = 22, w = l / n; g.at((A[0] + B[0]) / 2, top, (A[2] + B[2]) / 2, Math.atan2(-(B[2] - A[2]), B[0] - A[0]));
        for (const y of [-.52, .52]) for (const v of [-.3, .3]) rod(g, [-l / 2 - .5, y, v], [l / 2 + .5, y, v], .08, D.post, 5); for (let i = 0; i < 16; i++) { const a = -l / 2 + i * l / 16, b = a + l / 16, s = i & 1 ? .52 : -.52; rod(g, [a, s, .3], [b, -s, .3], .05, D.post, 4, false); rod(g, [a, s, -.3], [b, -s, -.3], .05, D.post, 4, false); rod(g, [a, .52, .3], [b, .52, -.3], .05, D.post, 4, false); }
        for (const s of [1, -1]) con(g, 0, 0, 0, s > 0 ? 0 : Math.PI, () => { g.box(0, -.5, .38, l - 1.2, 1, .05, INK); for (let j = 0; j < 2; j++) for (let i = 0; i < n - 1; i++) if (i + j & 1) { const a = -l / 2 + .6 + i * (l - 1.2) / (n - 1), b = a + (l - 1.2) / (n - 1); g.quad([a, j * .48 - .48, .42], [b, j * .48 - .48, .42], [b, j * .48, .42], [a, j * .48, .42], WHITE); } });
        for (let i = 0; i < n - 1; i++) { const a = -l / 2 + .6 + i * (l - 1.2) / (n - 1), b = a + (l - 1.2) / (n - 1); g.quad([a, .62, .42], [b, .62, .42], [b, .62, -.42], [a, .62, -.42], i & 1 ? INK : WHITE); } for (let i = 0; i < 5; i++) for (const v of [-1, 1]) { const x = (i - 2) * l / 6; rod(g, [x, -.52, v * .3], [x, -.72, v * .62], .05, INK, 4); g.box(x, -.95, v * .66, .5, .28, .3, SCURO).box(x, -1, v * .66, .4, .06, .24, LUCE, 1); } g.m = null;
      }
      push(g);
    }
    /* ---- salti: rampa, sponde e acqua ---- */
    for (const { J, RAISED, i0, iA, HH, S0, fo, prof, F, VT, VP, VC, planes, YW } of salti) {
      const g = new Q.Geo(), UP = [0, 1, 0], sA = iA * ds, th = p[iA].th, fwd = [p[iA].tx, 0, p[iA].tz], lat = s => [-p[iA].tz * s, 0, p[iA].tx * s], WOODS = [H(0x9a7348), H(0x86623d), H(0xab8355), H(0x7a5a3a)];
      if (J.kind === 'strada') { /* la strada sale da sola su una duna: scarpate di sabbia ai lati */
        for (let i = i0; i < iA; i++) for (const s of [-1, 1]) { const O = [W + 1, W + 2.6, W + 4.4, W + 6.2]; for (let c = 0; c < 3; c++) ori(g, rowR(i, s * O[c], -.02), rowR(i, s * O[c + 1], -.05), rowR(i + 1, s * O[c + 1], -.05), rowR(i + 1, s * O[c], -.02), Q.mix(D.flat, D.flat2, r()), UP); }
        if (GAS) for (let b = 0; b < 14; b++) { const o = -W + b * W / 7, o1 = o + W / 7; ori(g, posR(sA - .8, o, .05), posR(sA - .8, o1, .05), posR(sA, o1, .05), posR(sA, o, .05), b & 1 ? INK : H(0xf2b92e), UP); } /* bordo a tacche: dall'alto fa vedere dove finisce la rampa */
      } else if (J.kind === 'assi') { /* gasdotto: assi di legno messi per il lungo, paralleli alla strada, su cavalletti di legno */
        const nb = 12, wB = 2 * (W + .6) / nb, BUIO = H(0x33251a), sl = (HH[J.n] - HH[J.n - 1]) / ds;
        const oltre = (o, e, dy) => { const q = posR(sA, o, dy); return [q[0] + fwd[0] * e, q[1] + sl * e, q[2] + fwd[2] * e]; }; /* punto e metri dopo il bordo, lungo la pendenza */
        for (let i = i0; i < iA; i++) {
          ori(g, rowR(i, -W - .5, .03), rowR(i, W + .5, .03), rowR(i + 1, W + .5, .03), rowR(i + 1, -W - .5, .03), BUIO, UP);
          for (const s of [-1, 1]) ori(g, row(i, s * (W - .1)), row(i + 1, s * (W - .1)), rowR(i + 1, s * (W - .1)), rowR(i, s * (W - .1)), BUIO, lat(s));
        }
        for (let b = 0; b < nb; b++) { /* ogni fila e' fatta di assi lunghi circa tre campioni, con le giunte sfalsate; l'ultimo sporge un po' oltre il bordo */
          const o = -W - .6 + b * wB + .06, o1 = o + wB - .12, cut = [i0]; for (let i = i0 + 1 + b % 3; i < iA; i += 3) cut.push(i); cut.push(iA);
          for (let c = 0; c + 1 < cut.length; c++) {
            const col = Q.shade(WOODS[r() * 4 | 0], .92 + r() * .16), dy = .15 + r() * .05, fine = c + 2 === cut.length, e = fine ? .1 + r() * .55 : 0;
            for (let i = cut[c]; i < cut[c + 1]; i++) { const a = i * ds + (i === cut[c] && c ? .1 : 0), z = (i + 1) * ds; ori(g, posR(a, o, dy), posR(a, o1, dy), posR(z, o1, dy), posR(z, o, dy), col, UP); }
            for (const [s, k] of [[cut[c] * ds + .45, 1], [cut[c + 1] * ds - .4, 1]]) for (const u of [.25, .75]) { const m = Q.lerp(o, o1, u); ori(g, posR(s, m - .07, dy + .02), posR(s, m + .07, dy + .02), posR(s + .14 * k, m + .07, dy + .02), posR(s + .14 * k, m - .07, dy + .02), BUIO, UP); } /* chiodi */
            if (fine) { ori(g, oltre(o, 0, dy), oltre(o1, 0, dy), oltre(o1, e, dy), oltre(o, e, dy), col, UP); ori(g, oltre(o, e, dy), oltre(o1, e, dy), oltre(o1, e, dy - .22), oltre(o, e, dy - .22), Q.shade(col, .72), fwd); }
          }
        }
        for (const s of [-1, 1]) for (let i = i0; i < iA; i++) ori(g, rowR(i, s * (W + .58), -.12), rowR(i + 1, s * (W + .58), -.12), rowR(i + 1, s * (W + .58), .17), rowR(i, s * (W + .58), .17), WOODS[1], lat(s)); /* bordo laterale */
        for (let i = i0 + 1; i < iA; i++) { /* l'ultimo appoggio, sotto il bordo, e' il tubo del gasdotto. Cavalletti: ritti, traversa che sporge e croci di rinforzo */
          const q = 0, P = (o, dy) => { const v = pos(i * ds - q, o), h = prof((i - i0) * ds - q); v[1] += dy === null ? -.3 : h + dy; return v; };
          rod(g, P(-W - 1.1, -.12), P(W + 1.1, -.12), .17, WOODS[3], 4);
          for (let k = 0; k <= 4; k++) { const o = -W - .3 + k * (2 * W + .6) / 4; rod(g, P(o, null), P(o, -.1), .19, WOODS[k % 2], 4); if (k < 4 && i > i0 + 2) { const o1 = o + (2 * W + .6) / 4; rod(g, P(o, null), P(o1, -.25), .1, WOODS[2], 4, false); rod(g, P(o1, null), P(o, -.25), .1, WOODS[2], 4, false); } }
          if (i > i0 + 1) for (const s of [-1, 1]) rod(g, row(i - 1, s * (W + .75), -.1), rowR(i, s * (W + .75), -.15), .11, WOODS[2], 4, false);
        }
      } else if (J.kind === 'travi') { /* porto: travi di legno e ferro su due container messi di traverso */
        const nb = 13, wB = 2 * (W + .6) / nb;
        for (let i = i0; i < iA; i++) {
          ori(g, rowR(i, -W - .5, .05), rowR(i, W + .5, .05), rowR(i + 1, W + .5, .05), rowR(i + 1, -W - .5, .05), INK, UP);
          for (let b = 0; b < nb; b++) { const o = -W - .6 + b * wB + .07, o1 = o + wB - .14, c = b % 4 === 1 ? H(0x8b939c) : WOODS[(b * 7 + (i - i0 >> 2)) % 4]; ori(g, rowR(i, o, .16), rowR(i, o1, .16), rowR(i + 1, o1, .16), rowR(i + 1, o, .16), Q.shade(c, .93 + r() * .1), UP); }
          for (const s of [-1, 1]) {
            const o = s * (W + .55), a = rowR(i, o, .16), b = rowR(i + 1, o, .16); ori(g, rowR(i, o, -.2), rowR(i + 1, o, -.2), b, a, WOODS[1], lat(s));
            ori(g, row(i, s * (W - .1)), row(i + 1, s * (W - .1)), rowR(i + 1, s * (W - .1)), rowR(i, s * (W - .1)), H(0x3d3630), lat(s));
            if (i > i0 && i < iA - 0) { const f = row(i, o, -.1), t = rowR(i, o); rod(g, f, t, .13, WOODS[0]); rod(g, f, rowR(i + 1, o), .09, H(0x8b939c)); }
          }
        }
        { const q = pos(sA - CW / 2 - .05, 0); const l = (2 * W + 1) / 3; g.m = Q.M.trs(q[0], 0, q[2], th + Math.PI, 0, 0, 1, (J.h - .2) / CH, 1); for (let i = -1; i <= 1; i++) con(g, i * l, 0, 0, 0, () => container(g, .02, CC[[0, 1, 3][i + 1]]), (l - .06) / CL, 1, 1); g.m = null; } /* tre in fila sotto la rampa */
        for (let b = 0; b < nb; b++) { const o = -W - .6 + b * wB, o1 = o + wB; ori(g, posR(sA - .7, o, .19), posR(sA - .7, o1, .19), posR(sA, o1, .19), posR(sA, o, .19), b & 1 ? INK : D.edge, UP); }
      } else { /* tronchi affiancati sopra una catasta di balle di fieno */
        const HAY = H(0xe0bc58);
        for (let d = .4; d < J.n * ds - .1; d += .74) { let o = -W - .9 - r() * .5; for (let k = 0; k < 3; k++) { const o1 = k < 2 ? -W + (k + 1) * W * .667 + (r() - .5) * 2 : W + .9 + r() * .5, s = S0 + d; rod(g, pos(s, o, prof(d) - .28), pos(s, o1, prof(d) - .28), .4, WOODS[r() * 4 | 0], 6, true); o = o1; } }
        for (let d = 7; d < J.n * ds; d += 1.95) for (const s of [-1, 1]) for (let y = 0; y + .5 < prof(d) - .3; y += .92) { const q = pos(S0 + d + .4, s * (W - .1), y - .1); g.at(q[0], q[1], q[2], th).box(0, 0, 0, 1.5, .9, 1.85, Q.shade(HAY, .88 + r() * .2)); g.m = null; }
        for (let o = -W + .6; o < W; o += 1.98) for (let y = 0; y < J.h - .7; y += .92) { const q = pos(sA - .75, o + (y ? .4 : 0), y - .1); g.at(q[0], q[1], q[2], th).box(0, 0, 0, 1.9, .9, 1.3, Q.shade(HAY, .88 + r() * .2)); g.m = null; }
      }
      /* sponde: dal ciglio fino sotto il pelo dell'acqua */
      const cy = VC, w = new Q.Geo();
      VT.forEach((a, e) => {
        const b = VT[(e + 1) % VT.length]; if (J.canale && a[0] !== b[0]) return; const A = VP[e], B = VP[(e + 1) % VP.length], pl = planes[e], len = Math.hypot(B[0] - A[0], B[1] - A[1]), m = Math.max(1, Math.round(len / 3)), inn = [-pl[0], .3, -pl[1]], lip = a[0] === 0 && b[0] === 0, far_ = a[0] === 1 && b[0] === 1;
        const P = u => { const x = Q.lerp(A[0], B[0], u), z = Q.lerp(A[1], B[1], u), o = Q.lerp(a[1], b[1], u), road = lip || far_; return { x, z, o, y: ground(x, z) + (road ? lift(o) : 0) + (lip && RAISED ? J.h * fo(o) : 0) - .01 }; };
        for (let k = 0, ins0 = 0; k < m; k++) {
          const q = P(k / m), q1 = P((k + 1) / m), on = (lip || far_) && Math.abs(q.o + q1.o) / 2 < W + 1, ins = PORTO ? 0 : J.canale ? .08 : J.petrolio && !on ? 1 : on ? .5 : 2.2, dn = v => [v.x - pl[0] * ins, YW - .5, v.z - pl[1] * ins], c = Q.shade(J.bank, .9 + r() * .14);
          ori(g, [q.x, q.y, q.z], [q1.x, q1.y, q1.z], dn(q1), dn(q), c, inn);
          if (J.canale) { const o0 = v => [v.x + pl[0] * .55, v.y + .06, v.z + pl[1] * .55], su = v => [v.x, v.y + .06, v.z]; if (far_ || !on) { ori(g, su(q), su(q1), o0(q1), o0(q), on ? k & 1 ? INK : H(0xf2b92e) : Q.shade(CEM, 1.06), UP); } }
          if (GAS && k && ins !== ins0) { const T = [q.x, q.y, q.z], A1 = dn(q), B1 = [q.x - pl[0] * ins0, YW - .5, q.z - pl[1] * ins0]; g.tri(T, A1, B1, c).tri(T, B1, A1, c); } ins0 = ins; /* chiude la fessura dove la sponda cambia pendenza */
          if (PORTO && !(on && lip)) { const ou = v => [v.x + pl[0] * .6, v.y + .07, v.z + pl[1] * .6]; if (!on) ori(g, [q.x, q.y + .07, q.z], [q1.x, q1.y + .07, q1.z], ou(q1), ou(q), k & 1 ? INK : D.edge, UP); if (!on && k % 4 === 2 && Math.abs(q.o) > W + 4) { g.at(q.x + pl[0] * 1.3, q.y, q.z + pl[1] * 1.3); S.bitta(g); g.m = null; } }
        }
        const liq = J.petrolio ? 5 : J.canale ? 0 : 3, fondo = J.water, t0 = [cy[0], YW, cy[1]], t1 = [A[0], YW, A[1]], t2 = [B[0], YW, B[1]]; (t1[2] - t0[2]) * (t2[0] - t0[0]) - (t1[0] - t0[0]) * (t2[2] - t0[2]) > 0 ? w.tri(t0, t1, t2, fondo, liq) : w.tri(t0, t2, t1, fondo, liq);
      });
      if (J.canale) { const A = F(0, VT[1][1]), B = F(1, VT[1][1]), C = F(1, VT[0][1]), E = F(0, VT[0][1]), y = q => [q[0], YW, q[1]]; ori(w, y(A), y(B), y(C), y(E), J.water, UP); }
      push(g); push(w, true);
    }

    /* ---- terreno a blocchi, forato dove passa l'acqua ---- */
    const terra = (g, v, col) => { for (const q of vuoti.reduce((l, b) => l.flatMap(t => t.every(a => b.pitD(a[0], a[2]) > 12) ? [t] : b.ritaglia(t)), [v])) for (let i = 1; i < q.length - 1; i++) g.tri(q[0], q[i], q[i + 1], col); };
    for (let J = 0; J < gh; J += 8) for (let K = 0; K < gw; K += 8) {
      const g = new Q.Geo(), w = new Q.Geo();
      for (let j = J; j < Math.min(gh, J + 8); j++) for (let i = K; i < Math.min(gw, K + 8); i++) {
        const P = (a, b) => [bounds.minX + a * G, hy[gi(a, b)] + (GAS ? ha[gi(a, b)] * parete(hb[gi(a, b)]) : 0), bounds.minZ + b * G, gi(a, b)], a = P(i, j), b = P(i + 1, j), c = P(i + 1, j + 1), d = P(i, j + 1);
        if (PORTO) {
          if (i >= nx || j >= nzz) { for (const q of [a, b, c, d]) q[1] = SEA; w.quad(a, d, c, b, Q.mix(H(0x2b7f9c), H(0x246d8c), r()), 3); }
          else terra(g, [a, d, c, b], Q.mix(D.flat, D.flat2, r() * .7 + ((i >> 1) + (j >> 1) & 1) * .3));
          continue;
        }
        const pat = nz(a[0] / 26 + 3, a[2] / 26 + 3);
        for (const t of [[a, c, b], [a, d, c]]) {
          const st = Math.max(t[0][1], t[1][1], t[2][1]) - Math.min(t[0][1], t[1][1], t[2][1]);
          let col = Q.mix(D.flat, D.flat2, Q.clamp(pat * 1.3 - .3 + r() * .35, 0, 1)); if (GAS) col = Q.mix(col, Q.shade(D.steep, .88 + r() * .1), .95 * Q.smooth(.6, 1.9, st)); else if (st > 4.2) col = Q.shade(D.steep, .94 + r() * .1);
          if (GAS) { /* dove passa la parete il triangolo si taglia lungo il piede, lo spigolo e il ciglio */
            const e = t.map(q => hb[q[3]]), m = Math.max(...t.map(q => ha[q[3]])); if (m > .01 && Math.min(...e) < E2 && Math.max(...e) > E0) {
              let cur = t.map((q, i) => [q[0], q[2], hy[q[3]], ha[q[3]], e[i]]); const poni = (q, c) => { if (q.length > 2) terra(g, q.map(v => [v[0], v[2] + v[3] * parete(v[4]), v[1]]), c); }, R1 = Q.shade(D.steep, .8 + r() * .2), R2 = Q.shade(D.steep, 1 + r() * .12), C = [D.flat, R1, R2];
              [E0, E1, E2].forEach((lim, k) => { const A = [], B = []; cur.forEach((v, i) => { const w = cur[(i + 1) % cur.length], a = v[4] - lim, b = w[4] - lim; (a <= 0 ? A : B).push(v); if (a <= 0 !== b <= 0) { const u = a / (a - b), x = v.map((q, j) => Q.lerp(q, w[j], u)); A.push(x); B.push(x); } }); poni(A, C[k]); cur = B; }); poni(cur, Q.mix(D.flat, D.flat2, r())); continue;
            }
          }
          terra(g, t, col);
        }
      }
      push(g, PORTO); push(w, true);
    }

    /* ---- scenari a blocchi di 64 m, per scartare quelli fuori vista ---- */
    /* la camera non ruota: dei modelli fermi si tolgono i triangoli piccoli girati dall'altra parte, che non si vedono mai. I grandi restano, per le ombre */
    const OX = -VX * Math.cos(.84), OY = Math.sin(.84), OZ = -VZ * Math.cos(.84), rifila = (g, da) => {
      const v = g.v; let w = da; for (let i = da; i < v.length; i += 30) {
        if (v[i + 3] * OX + v[i + 4] * OY + v[i + 5] * OZ < -.44) { const ax = v[i + 10] - v[i], ay = v[i + 11] - v[i + 1], az = v[i + 12] - v[i + 2], bx = v[i + 20] - v[i], by = v[i + 21] - v[i + 1], bz = v[i + 22] - v[i + 2]; if (Math.hypot(ay * bz - az * by, az * bx - ax * bz, ax * by - ay * bx) < 2.4) continue; }
        if (w !== i) for (let k = 0; k < 30; k++) v[w + k] = v[i + k]; w += 30;
      }
      v.length = w;
    };
    const cells = new Map(), placed = [], alti = [], gas = [], anim = [], extra = [], props = []; let last = null, FUOCO = null;
    const parte = f => { const g = new Q.Geo(); f(g); g.m = null; const m = g.mesh(); if (m) extra.push(m); return m; };
    const cell = (x, z) => { const k = Math.floor(x / 64) + ',' + Math.floor(z / 64); let g = cells.get(k); if (!g) cells.set(k, g = new Q.Geo()); return g; };
    for (const v of salti) for (let i = v.i0; i <= v.iB + 1; i++) for (const s of [-1, 1]) { const q = lato(i, s * (W + 3)); placed.push([q[0], q[1], 3.4]); } /* fianchi delle rampe liberi */
    /* scorciatoia: rampetta di tronchi sul bordo interno della curva. Da x,z (inizio) verso th; corridoio di volo sgombro */
    const rampette = [];
    if (D.scorciatoia) {
      const c = D.scorciatoia, m = daFoto(c.da), t = daFoto(c.a), th = Math.atan2(t[0] - m[0], t[1] - m[1]), len = c.len / K, R = { th, len, hw: c.hw / K, h: c.h / K, sn: Math.sin(th), cs: Math.cos(th) };
      R.x = m[0] - R.sn * len / 2; R.z = m[1] - R.cs * len / 2; rampette.push(R);
      for (let a = -8; a < Math.hypot(t[0] - R.x, t[1] - R.z); a += 3) placed.push([R.x + R.sn * a, R.z + R.cs * a, a > len ? 8 : 4.2]);
    }

    const libero = (x, z, rad) => { if (lago && lago.pitD(x, z) < rad + .35) return false; for (const o of placed) { const a = o[0] - x, b = o[1] - z, c = o[2] + rad; if (a * a + b * b < c * c) return false; } return true; };
    const piano8 = (x, z, rad) => { if (!GAS || rad < 2) return true; let a = 1e9, b = -1e9; for (let i = 0; i < 9; i++) { const u = i < 8 ? rad * .95 : 0, y = ground(x + Math.cos(i * PI2 / 8) * u, z + Math.sin(i * PI2 / 8) * u); a = Math.min(a, y); b = Math.max(b, y); } return b - a < .55 + rad * .055; }; /* la base non deve sporgere da una scarpata ne' finirci dentro */
    const free = (x, z, rad) => pitD(x, z) > rad * .7 + 1.5 && libero(x, z, rad) && !(GAS && edge(x, z) < 7 + rad && collina(x, z) > .05) && piano8(x, z, rad); /* il ciglio della collina resta pulito */
    /* un oggetto alto h non deve coprire l'asfalto visto dalla camera, che guarda verso +x +z dall'alto */
    const clear = (x, z, h) => { for (let t = 2; t <= h * .92; t += 2) if (edge(x + VX * t, z + VZ * t) < -.4) return false; return true; };
    const fits = (n, x, z, yaw) => {
      const o = I[n], s = Math.sin(yaw), c = Math.cos(yaw), pts = [];
      if (x < bounds.minX + 12 || z < bounds.minZ + 12 || x > (PORTO ? qx - 14 : bounds.maxX - 12) - (o.b ? 8 : 0) || z > (PORTO ? qz - 14 : bounds.maxZ - 12) - (o.b ? 8 : 0)) return false;
      if (o.b) for (const u of [-1, 0, 1]) for (const v of [-1, -.5, 0, .5, 1]) pts.push([x + c * u * o.b[0] + s * v * o.b[1], z - s * u * o.b[0] + c * v * o.b[1]]);
      else { const q = o.c || o.r * .6; for (let i = 0; i < 6; i++) pts.push([x + Math.cos(i * PI2 / 6) * q, z + Math.sin(i * PI2 / 6) * q]); }
      const gap = o.b || o.c ? 3.3 : 1.4;
      for (const q of pts) if (edge(q[0], q[1]) < gap || !clear(q[0], q[1], o.h)) return false;
      return true;
    };
    const put = (n, x, z, yaw) => {
      const o = I[n], g = cell(x, z); placed.push([x, z, o.r]); if (o.h > 3.5) alti.push([x, z, (o.b ? Math.hypot(...o.b) : o.c || o.r * .7) + .7, ground(x, z) + o.h]); last = { x, z, yaw, y: ground(x, z) }; if (S[n]) { const da = g.v.length; g.at(x, last.y, z, yaw); S[n](g, r); g.m = null; rifila(g, da); }
      if (o.b) solidBox(x, z, o.b[0], o.b[1], yaw); else if (o.c) solid({ x, z, c: o.c });
    };
    const flank = { camion: 1, relitto: 1, trattore: 1, roulotte: 1, tubi: 1, tubiGrossi: 1, spezzone: 1, contenitore: 0, ribaltabile: 1, carro: 1, serra: 1, giro: 1, pozzoPetrolio: 1 }; /* parcheggiati di fianco alla strada */
    /* pezzo unico: il primo posto libero vicino al punto voluto, di preferenza sul lato lontano dalla camera */
    const mark = (n, fr, gaps = [4, 6, 9, 13, 18]) => {
      const o = I[n], dep = o.b ? o.b[flank[n] ? 0 : 1] : o.c || o.r * .6;
      for (let t = 0; t < 60; t += 6) for (const m of t ? [t, -t] : [0]) {
        const q = at(fr * L + m), fs = -q.tz * VX + q.tx * VZ > 0 ? 1 : -1;
        for (const side of [fs, -fs]) for (const gap of gaps) {
          const off = side * (W + gap + dep), x = q.x - q.tz * off, z = q.z + q.tx * off, yaw = Math.atan2(q.tz * side, -q.tx * side) + (flank[n] ? Math.PI / 2 : 0);
          if (free(x, z, o.r) && fits(n, x, z, yaw)) { put(n, x, z, yaw); return true; }
        }
      }
      return false;
    };

    /* ---- gasdotto: le tubazioni segnate a mano. Corrono poco sopra il terreno su selle e cavalletti, salgono piano per scavalcare strada e binari, e a ogni curva o incrocio c'e' una giunzione ---- */
    const giunti = []; /* dove lavorano i saldatori */
    if (GAS) {
      const PIPE = H(0x7d9cc6), OCRA = H(0xd9a441), FL = H(0xe2703a), FERRO = H(0x8d5a3c), R = .92, BASSO = 1.55, Tb = D.tubi, inn = -OUT, pw = q => daFoto(q);
      const flangia = (g, a, b, R, u) => { const k = .17 / Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), P = t => [0, 1, 2].map(i => Q.lerp(a[i], b[i], t)); for (const s of [-1, 1]) rod(g, P(u + s * k - k * .42), P(u + s * k + k * .42), R * 1.22, FL, 10); rod(g, P(u - k * .6), P(u + k * .6), R * 1.1, SCURO, 9, false); }; /* due dischi e guarnizione */
      const volante = (g, x, y, z) => { g.at(x, y, z).cone(0, -.05, 0, .32, .24, .3, 8, SCURO).cone(0, .25, 0, .08, .08, .65, 6, ZINCO).cone(0, .84, 0, .13, .1, .16, 7, INK); const V = giroP(0, .9, 0, .56, 10); for (let i = 0; i < 10; i++) { rod(g, V[i], V[i + 1], .075, FL, 5, false); if (!(i & 1)) rod(g, [0, .9, 0], V[i], .05, FL, 4, false); } g.m = null; };
      const railD = (x, z) => Math.min(...binari.map(b => Math.abs(x - b.X(z)))), railY = (x, z) => binari.reduce((m, b) => Math.abs(x - b.X(z)) < Math.abs(x - m.X(z)) ? b : m).Y(z), dentroB = (x, z) => x > bounds.minX + 1 && x < bounds.maxX - 1 && z > bounds.minZ + 1 && z < bounds.maxZ - 1;
      /* da una spezzata [x, z, quota fissa?] ai punti di appoggio: dove passa sopra strada (se alta) o binari la quota e' imposta, e prima e dopo si sale piano */
      const stendi = (V, alta = -1, pend = .24, livello) => {
        const P = [];
        for (let i = 0; i + 1 < V.length; i++) {
          const a = V[i], b = V[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]), at2 = u => [Q.lerp(a[0], b[0], u / l), Q.lerp(a[1], b[1], u / l)], T = [{ u: 0, v: i, y: a[2] }]; let dal = -1, top = 0;
          for (let u = 0; u <= l; u += .5) {
            const [x, z] = at2(u), st = alta === i && edge(x, z) < (collina(x, z) > .3 ? 7.5 : 3), bi = railD(x, z) < 5.6; if (st || bi) { if (dal < 0) { dal = u; top = -1e9; } top = Math.max(top, (bi ? railY(x, z) + .5 : ground(x, z) + LIFT) + 4.7 + R); }
            else if (dal >= 0) { T.push({ u: dal, su: top }, { u, su: top, arco: 1 }); dal = -1; }
          }
          for (let k = 0, M = T.length; k < M; k++) { const s = T[k], e = k + 1 < M ? T[k + 1].u : l; if (k + 1 < M && T[k + 1].arco) { P.push(s); continue; } const n = Math.max(1, Math.round((e - s.u) / 8.5)); P.push(s); for (let j = 1; j < n; j++) P.push({ u: Q.lerp(s.u, e, j / n) }); }
          for (const q of P) if (q.x === undefined) { [q.x, q.z] = at2(q.u); }
        }
        const z = V[V.length - 1]; P.push({ x: z[0], z: z[1], v: V.length - 1, y: z[2] });
        const n = P.length, D2 = (a, b) => Math.hypot(a.x - b.x, a.z - b.z); for (const q of P) { q.g = ground(q.x, q.z); if (livello !== undefined) q.y = livello; q.fisso = q.y !== undefined; if (!q.fisso) q.y = q.g + BASSO; }
        for (let it = 0; it < 4; it++) { const Y = P.map(q => q.y); for (let i = 1; i < n - 1; i++) if (!P[i].fisso) P[i].y = Math.max((Y[i - 1] + 2 * Y[i] + Y[i + 1]) / 4, P[i].g + R + .3); }
        for (let i = 0; i + 1 < n; i++) for (const t of [.25, .5, .75]) { const a = P[i], b = P[i + 1], m = ground(Q.lerp(a.x, b.x, t), Q.lerp(a.z, b.z, t)) + R * .8 - Q.lerp(a.y, b.y, t); if (m > 0 && !a.sotto) { if (!a.fisso) a.y += m; if (!b.fisso) b.y += m; } }
        const alza = (i, y) => { if (!P[i].fisso && P[i].y < y) P[i].y = y; for (const s of [-1, 1]) for (let j = i + s, d = 0; j >= 0 && j < n; j += s) { d += D2(P[j], P[j - s]); const w = y - d * pend; if (P[j].fisso || w <= P[j].y) break; P[j].y = w; } };
        P.forEach((q, i) => { if (q.su) alza(i, q.su); });
        return P;
      };
      /* appoggio sotto un punto del tubo: sella di cemento se e' basso, cavalletto d'acciaio con croci se e' alto */
      const sostegno = (q, d) => {
        const g = cell(q.x, q.z), yaw = Math.atan2(d[0], d[2]), h = q.y - R - q.g, W2 = (a, b, y) => [q.x + d[2] * a + d[0] * b, y, q.z - d[0] * a + d[2] * b]; if (h < .2) return;
        const da = g.v.length; rod(g, W2(0, -.16, q.y), W2(0, .16, q.y), R * 1.06, SCURO, 10, false);
        if (h < 1.5) {
          g.at(q.x, q.g - .5, q.z, yaw).box(0, 0, 0, R * 3, .5 + Math.min(.45, h * .6), 1.3, CEM); g.box(0, .5 + Math.min(.45, h * .6), 0, R * 1.9, Math.max(.1, h * .55), .5, FERRO); for (const s of [-1, 1]) g.box(s * R * .98, .5 + Math.min(.45, h * .6), 0, .18, h * .5 + R * .75, .62, FERRO).box(s * R * 1.3, .5 + Math.min(.45, h * .6), .42, .12, .14, .12, ZINCO).box(s * R * 1.3, .5 + Math.min(.45, h * .6), -.42, .12, .14, .12, ZINCO); g.m = null;
          solid({ x: q.x, z: q.z, c: R + .35 });
        } else {
          const y1 = q.y - R - .12, wb = Math.min(2.5, 1.2 + h * .24), F0 = (s, v) => { const c = W2(s * wb, v * 1.05, 0); c[1] = ground(c[0], c[2]) - .3; return c; }, F1 = (s, v) => W2(s * R * .85, v * .6, y1), m = (a, b, t) => [0, 1, 2].map(i => Q.lerp(a[i], b[i], t));
          for (const s of [-1, 1]) for (const v of [-1, 1]) { const a = F0(s, v), b = F1(s, v); rod(g, a, b, .15, FERRO, 5, false); g.at(a[0], a[1] - .2, a[2], yaw).box(0, 0, 0, .95, .75, .95, CEM); g.m = null; }
          const piani = h > 3.4 ? [0.05, .5, .98] : [.05, .98]; for (let k = 0; k + 1 < piani.length; k++) for (const v of [-1, 1]) { const t0 = piani[k], t1 = piani[k + 1]; rod(g, m(F0(-1, v), F1(-1, v), t0), m(F0(1, v), F1(1, v), t1), .08, FERRO, 4, false); rod(g, m(F0(1, v), F1(1, v), t0), m(F0(-1, v), F1(-1, v), t1), .08, FERRO, 4, false); rod(g, m(F0(-1, v), F1(-1, v), t1), m(F0(1, v), F1(1, v), t1), .1, FERRO, 4, false); rod(g, m(F0(v, -1), F1(v, -1), t0), m(F0(v, 1), F1(v, 1), t1), .07, FERRO, 4, false); }
          g.at(q.x, y1 - .1, q.z, yaw).box(0, 0, 0, R * 2.5, .24, 1.5, FERRO); for (const s of [-1, 1]) g.box(s * R * .95, .24, 0, .2, .55, .6, FERRO); for (let i = 0; i < 4; i++) g.box((i - 1.5) * R * .62, .02, .77, R * .31, .2, .04, i & 1 ? INK : GIALLO); g.m = null;
          for (const s of [-1, 1]) { const c = W2(s * wb, 0, 0); solid({ x: c[0], z: c[2], c: .9 }); }
        }
        placed.push([q.x, q.z, 2.6]); rifila(g, da);
      };
      /* giunzione: nodo sferico con un manicotto flangiato per ogni tubo, su telaio e basamento, con volante in cima; grande = incrocio, con quadro e scaletta */
      const giunzione = (q, dirs, grande) => {
        const g = cell(q.x, q.z), h = q.y - q.g, RR = R * (grande ? 1.5 : 1.34), da = g.v.length, o = [q.x, q.y, q.z], V = (d, u) => [o[0] + d[0] * u, o[1] + d[1] * u, o[2] + d[2] * u], b = grande ? 2.5 : 2.05; palla(g, q.x, q.y, q.z, RR, OCRA, 12, 7);
        for (const d of dirs) { rod(g, o, V(d, 2.5), R * 1.17, OCRA, 11, false); rod(g, V(d, RR * .8), V(d, RR + .18), R * 1.34, Q.shade(OCRA, .8), 11); flangia(g, o, V(d, 2.5), R * 1.08, .94); const s = Math.hypot(d[0], d[2]) || 1, n = [d[2] / s, 0, -d[0] / s]; for (let i = 0; i < 10; i++) { const a = i / 10 * PI2, u = V(d, 2.72), c = Math.cos(a) * R * 1.2, w = Math.sin(a) * R * 1.2; g.at(u[0] + n[0] * c, u[1] + w - .06, u[2] + n[2] * c).box(0, 0, 0, .14, .14, .14, ZINCO); g.m = null; } }
        const a0 = Math.atan2(dirs[0][0], dirs[0][2]); g.at(q.x, q.g - .5, q.z, a0).box(0, 0, 0, b * 2, .8, b * 2, CEM).box(0, .8, 0, b * 1.3, .12, b * 1.3, SCURO); for (const s of [-1, 1]) for (const v of [-1, 1]) { rod(g, [s * b * .78, .75, v * b * .78], [s * RR * .6, .5 + h - RR * .55, v * RR * .6], .14, FERRO, 5, false); g.box(s * b * .78, .78, v * b * .78, .5, .12, .5, ZINCO); } for (const s of [-1, 1]) { rod(g, [s * b * .7, 1, b * .7], [s * b * .7, 1, -b * .7], .09, FERRO, 4, false); rod(g, [b * .7, 1, s * b * .7], [-b * .7, 1, s * b * .7], .09, FERRO, 4, false); } g.m = null;
        rod(g, [q.x, q.y + RR * .8, q.z], [q.x, q.y + RR + .3, q.z], .42, SCURO, 9); volante(g, q.x, q.y + RR + .3, q.z);
        if (grande) { const a = a0 + Math.PI / 4, x = q.x + Math.sin(a) * 4.1, z = q.z + Math.cos(a) * 4.1, y = ground(x, z); g.at(x, y - .2, z, -.15).box(0, 0, 0, 1.9, .45, 1.1, CEM).box(0, .45, 0, 1.5, 1.9, .7, PANNA).box(0, 2.35, 0, 1.7, .1, .9, FL).box(-.37, .6, -.37, .66, 1.6, .05, ZINCO).box(.37, .6, -.37, .66, 1.6, .05, ZINCO).box(0, 1.75, -.41, .5, .3, .04, GIALLO); g.m = null; solid({ x, z, c: 1.1 }); placed.push([x, z, 1.8]); }
        solid({ x: q.x, z: q.z, c: b * .95 }); placed.push([q.x, q.z, b + 1.4]); giunti.push([q.x, q.y + RR * .5, q.z]); rifila(g, da);
      };
      const verso = (a, b) => { const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
      /* disegna i tratti tra i punti: manicotti saldati, una flangia per giunto, corpo solido solo dove e' basso e fuori strada */
      const posa = (P, { col = PIPE, rami = {}, liscio } = {}) => {
        for (let i = 0; i + 1 < P.length; i++) {
          const a = P[i], b = P[i + 1], A = [a.x, a.y, a.z], B = [b.x, b.y, b.z], l = Math.hypot(b.x - a.x, b.z - a.z), n = Math.max(1, Math.round(l / 9)), yaw = Math.atan2(b.x - a.x, b.z - a.z), L3 = t => [0, 1, 2].map(j => Q.lerp(A[j], B[j], t));
          for (let k = 0; k < n; k++) { const p0 = L3(k / n), p1 = L3((k + 1) / n), g = cell((p0[0] + p1[0]) / 2, (p0[2] + p1[2]) / 2), C = t => [0, 1, 2].map(j => Q.lerp(p0[j], p1[j], t)); rod(g, p0, p1, R, Q.shade(col, (i + k) & 1 ? 1 : .955), 11, false); for (const t of [.34, .67]) rod(g, C(t), C(t + .014), R * 1.035, Q.shade(col, .8), 11, false); if (k && !(liscio && liscio(p0[0], p0[2]))) flangia(g, p0, p1, R, .01); }
          const pieni = Math.max(1, Math.round(l / 2)); for (let k = 0; k < pieni; k++) { const c = L3((k + .5) / pieni); placed.push([c[0], c[2], 1.9]); alti.push([c[0], c[2], R, c[1] + R]); if (c[1] - R - ground(c[0], c[2]) < 1.7 && edge(c[0], c[2]) > 2.6 && pitD(c[0], c[2]) > 1 && !a.sotto) solidBox(c[0], c[2], R + .05, l / pieni / 2 + .05, yaw); }
        }
        P.forEach((q, i) => {
          const a = P[i - 1], b = P[i + 1], d = []; if (a) d.push(verso(q, a)); if (b) d.push(verso(q, b)); const r0 = q.v !== undefined && rami[q.v] || [], gomito = a && b ? Math.acos(Q.clamp(-(d[0][0] * d[1][0] + d[0][2] * d[1][2]) / (Math.hypot(d[0][0], d[0][2]) * Math.hypot(d[1][0], d[1][2])), -1, 1)) : 0;
          if (r0.length || gomito > .12 && q.v !== undefined) return giunzione(q, d.concat(r0), r0.length > 0);
          const g = cell(q.x, q.z); if (a && b) { palla(g, q.x, q.y, q.z, R * 1.005, col, 11, 6); flangia(g, [q.x, q.y, q.z], [b.x, b.y, b.z], R, Math.min(.2, .5 / Math.hypot(b.x - q.x, b.z - q.z))); if (!q.nudo && edge(q.x, q.z) > 2.3 && pitD(q.x, q.z) > .5) { /* se il cavalletto capita su una scarpata si sposta lungo il tubo, al massimo di 5 metri */
            const su = u => { const e = u < 0 ? a : b, l = Math.hypot(e.x - q.x, e.z - q.z), t = Math.min(.9, Math.abs(u) / l), x = Q.lerp(q.x, e.x, t), z = Q.lerp(q.z, e.z, t); return { x, z, y: Q.lerp(q.y, e.y, t), g: ground(x, z) }; }, scarto = c => { let m = 1e9, M = -1e9; for (let i = 0; i < 8; i++) { const y = ground(c.x + Math.cos(i * PI2 / 8) * 2.9, c.z + Math.sin(i * PI2 / 8) * 2.9); m = Math.min(m, y); M = Math.max(M, y); } return M - m; };
            let c = null; for (const u of [0, 1, -1, 2, -2, 3, -3, 4, -4, 5, -5]) { const w = su(u); if ((u === 0 || edge(w.x, w.z) > 2.3 && pitD(w.x, w.z) > .5) && scarto(w) < 1) { c = w; break; } } if (!c && !(collina(q.x, q.z) > .05 && edge(q.x, q.z) < 9)) c = q; /* fuori dalla collina la sella segue il pendio */ if (c) sostegno(c, verso(a, b)); } }
        });
      };
      const fuori = (a, d) => { let [x, z] = a; while (dentroB(x + d[0] * 2, z + d[1] * 2)) { x += d[0] * 2; z += d[1] * 2; } return [x, z]; }, unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
      const [v0, v1] = salti, nodo = pw(Tb.nodo), t2 = pw(Tb.t2), yE = v1.YW + R + .14, nE = canale.n.map(v => v * inn), lungoE = o => [canale.c[0] + nE[0] * o, canale.c[1] + nE[1] * o], t1 = lungoE((pw(Tb.t1)[1] - canale.c[1]) / nE[1]);
      /* da sinistra, sopra la strada, all'incrocio, poi a destra fin sotto il bordo della rampa di assi e via. Sotto la rampa il tubo regge i tronchi */
      const lab = o => { const q = lato(v0.iA, o), s = p[ix(v0.iA)]; return [q[0] - s.tx * .35, q[1] - s.tz * .35]; }, yl = (() => { const q = lab(0); return ground(q[0], q[1]) + LIFT + v0.J.h - .04 - R; })(), e0 = lab(inn * (W + 2.4)), e1 = lab(-inn * (W + 2.4)), gomitoD = lab(inn * (W + 20));
      const C = stendi([fuori(nodo, unit(nodo, pw(Tb.sinistra))), nodo, [...t1, yE], t2, gomitoD, [...e0, yl], [...e1, yl], fuori(e1, unit(e0, e1))], 0), qui = v => C.find(q => q.v === v);
      const ang = pw(Tb.angolo), A = stendi([fuori(ang, unit(ang, pw(Tb.alto))), ang, pw(Tb.bordo[0]), pw(Tb.bordo[1]), [...nodo, qui(1).y]], 0);
      /* il primo ramo verso il basso: tutto alla stessa quota, dritto. Al salto passa nella vasca di cemento fatta per lui: le auto lo saltano */
      const E = stendi([[...t1, yE], fuori(lungoE(0), [-nE[0], -nE[1]])], -1, 0, yE);
      /* il secondo: prima della rampa va sotto terra e riesce dall'altra parte */
      const giu = unit(t2, pw([1034, 852])), lungoF = u => [t2[0] + giu[0] * u, t2[1] + giu[1] * u], eF = u => edge(...lungoF(u)); let u0 = 20, u3 = 0; while (eF(u0) > 12) u0 += .5; u3 = u0 + 2; while (eF(u3) < 11) u3 += .5;
      const suolo = (u, dy) => { const q = lungoF(u); return [...q, ground(q[0], q[1]) + dy]; }, P1 = stendi([[...t2, qui(3).y], suolo(u0, BASSO)]), P2 = stendi([suolo(u3, BASSO), fuori(lungoF(u3), giu)]);
      posa(C, { liscio: (x, z) => Math.hypot(x - lab(0)[0], z - lab(0)[1]) < W + 1, rami: { 1: [verso(A[A.length - 1], A[A.length - 2])], 2: [verso(E[0], E[1])], 3: [verso(P1[0], P1[1])] } }); posa(A); posa(E, { col: Q.mix(PIPE, H(0xdfe6ee), .22) }); posa(P1, { col: OCRA }); posa(P2, { col: OCRA });
      for (const [u, s] of [[u0, 1], [u3, -1]]) { /* curva verso il basso e collare di cemento dove entra nel terreno */
        const a = suolo(u, BASSO), b = suolo(u + s * 3.2, -1.5), g = cell(a[0], a[1]), X = [a[0], a[2], a[1]], Y = [b[0], b[2], b[1]], m = [0, 1, 2].map(i => Q.lerp(X[i], Y[i], .6)), yaw = Math.atan2(giu[0] * s, giu[1] * s); palla(g, ...X, R * 1.02, OCRA, 11, 6); rod(g, X, Y, R, OCRA, 11, false); flangia(g, X, Y, R, .2); g.at(m[0], ground(m[0], m[2]) - .5, m[2], yaw).box(0, 0, 0, R * 3.6, .8, R * 3.4, CEM).box(0, .8, -R * 1.9, R * 3.6, .12, .3, GIALLO); g.m = null; solid({ x: a[0], z: a[1], c: R + .2 }); solid({ x: m[0], z: m[2], c: R * 1.9 }); placed.push([a[0], a[1], 2.6], [m[0], m[2], 3]); sostegno({ x: a[0], y: a[2], z: a[1], g: ground(a[0], a[1]) }, [giu[0], 0, giu[1]]);
      }
      { /* sotto la rampa di assi: selle e cunei, e tre fasce che legano i tronchi al tubo */
        const g = cell(...lab(0)), d = [e1[0] - e0[0], e1[1] - e0[1]], yaw = Math.atan2(d[0], d[1]); for (let i = 0; i <= 6; i++) { const x = Q.lerp(e0[0], e1[0], i / 6), z = Q.lerp(e0[1], e1[1], i / 6), y = ground(x, z); g.at(x, y - .4, z, yaw).box(0, 0, 0, R * 2.3, .52, 1.1, CEM); for (const s of [-1, 1]) g.box(s * R * .9, .5, 0, .3, .5, .7, H(0x86623d)); g.m = null; rod(g, [x - d[0] * .004, yl, z - d[1] * .004], [x + d[0] * .004, yl, z + d[1] * .004], R * 1.05, SCURO, 11, false); }
      }
      { /* nella vasca: selle sotto il tubo e griglie di scolo */
        const g = cell(...canale.c), yaw = Math.atan2(nE[0], nE[1]); for (let o = -15; o <= 15; o += 3.75) { const q = lungoE(o); g.at(q[0], v1.YW - .05, q[1], yaw).box(0, 0, 0, R * 2.3, .5, .8, CEM); for (const s of [-1, 1]) g.box(s * R * 1, .4, 0, .2, .7, .7, FERRO); g.m = null; rod(g, [q[0] - nE[0] * .14, yE, q[1] - nE[1] * .14], [q[0] + nE[0] * .14, yE, q[1] + nE[1] * .14], R * 1.05, SCURO, 11, false); }
      }
      { /* nella vasca, dopo il tubo: due gruppi di valvole e in mezzo quello con il manometro, tutti attaccati alla condotta */
        const yw = v1.YW, yV = Math.atan2(-nE[1], nE[0]), sud = nE[1] < 0 ? nE : nE.map(v => -v), yM = Math.atan2(sud[0], sud[1]), Fm = o => v1.F(.69, o * inn), g = cell(...Fm(0)), m = Fm(0);
        for (const o of [-8.6, 8.6]) { const q = Fm(o); g.at(q[0], yw + .25, q[1], yV); S.valvole(g); g.m = null; for (const s of [-2.6, 2.6]) { const a = lungoE(o + s), b = Fm(o + s); rod(g, [a[0], yw + 1.25, a[1]], [b[0], yw + 1.25, b[1]], .4, Q.shade(PIPE, .96), 9, false); flangia(g, [a[0], yw + 1.25, a[1]], [b[0], yw + 1.25, b[1]], .42, .42); } }
        g.at(m[0], yw + .28, m[1], yM); S.manometro(g); g.m = null; const ax = lungoE(1.35), bx = Fm(1.35); rod(g, [ax[0], yw + 1, ax[1]], [bx[0], yw + 1, bx[1]], .34, PIPE, 9, false); flangia(g, [ax[0], yw + 1, ax[1]], [bx[0], yw + 1, bx[1]], .36, .4);
        const ago = parte(g => { const P = (x, y, q) => [x, y, q]; g.tri(P(-.05, -.14, 0), P(.05, -.14, 0), P(0, .58, 0), ROSSO); g.tri(P(-.05, -.14, 0), P(0, .58, 0), P(.05, -.14, 0), ROSSO); rod(g, [0, 0, -.01], [0, 0, .05], .09, INK, 8); }), base0 = Q.M.mul(Q.M.trs(m[0], yw + .28, m[1], yM), Q.M.trs(...QUAD(0, 0, .05), 0, -.9273));
        anim.push({ x: m[0], z: m[1], r: 2, f: t => ({ mesh: ago, m: Q.M.mul(base0, Q.M.trs(0, 0, 0, 0, 0, .5 - 1.1 * Math.sin(t * .6) - .12 * Math.sin(t * 7.3))) }) });
      }
      { /* pozza di greggio: bolle che gonfiano e scoppiano, sbuffi di gas, fusti che galleggiano, macchie sulla riva */
        const NERO = H(0x1d1813), y = v0.YW, bolla = parte(g => { const m = 4, n = 10, P = (i, j) => { const a = i / m * Math.PI / 2, b = j / n * PI2; return [Math.cos(a) * Math.cos(b), Math.sin(a), Math.cos(a) * Math.sin(b)]; }; for (let i = 0; i < m; i++) for (let j = 0; j < n; j++) g.quad(P(i, j + 1), P(i, j), P(i + 1, j), P(i + 1, j + 1), i > 1 && j > 5 && j < 8 ? H(0x8a7f86) : Q.shade(H(0x2c2521), 1 + i * .16)); });
        const anello = parte(g => { for (let j = 0; j < 14; j++) { const a = j / 14 * PI2, b = (j + 1) / 14 * PI2; g.quad([Math.cos(b) * .84, 0, Math.sin(b) * .84], [Math.cos(a) * .84, 0, Math.sin(a) * .84], [Math.cos(a), 0, Math.sin(a)], [Math.cos(b), 0, Math.sin(b)], H(0x5b5058)); } });
        for (let i = 0; i < 15; i++) { const c = v0.F(.14 + .72 * ((i * .618) % 1), ((i * .382 + .13) % 1 - .5) * 2 * (v0.U1 - 4.5)), per = 2.1 + (i % 5) * .55, ph = i * 1.37, R0 = .45 + (i * 7 % 6) * .13, at3 = t => ((t + ph) % per) / per; if (v0.pitD(c[0], c[1]) > -1.6) continue;
          anim.push({ x: c[0], z: c[1], r: 2, f: t => { const u = at3(t), s = u < .62 ? R0 * Math.pow(u / .62, .6) : .001; return { mesh: bolla, m: Q.M.trs(c[0], y - .05, c[1], ph, 0, 0, s, s * (.55 + .5 * Math.min(1, u / .62)), s) }; } }); if (i % 2 === 0) anim.push({ x: c[0], z: c[1], r: 2, f: t => { const u = at3(t), s = u > .62 ? R0 * (1 + 3 * (u - .62)) : .001; return { mesh: anello, m: Q.M.trs(c[0], y + .03, c[1], 0, 0, 0, s, 1, s) }; } });
          if (i % 2 === 1) gas.push([c[0], y, c[1]]); }
        const g = new Q.Geo(); for (const [t, o, a] of [[.3, inn * (W + 3), .5], [.62, -inn * (W + 2), 2.1], [.5, inn * (W + 5.5), 1.3]]) { const c = v0.F(t, o); rod(g, [c[0] - Math.sin(a) * .6, y + .05, c[1] - Math.cos(a) * .6], [c[0] + Math.sin(a) * .6, y + .2, c[1] + Math.cos(a) * .6], .44, o * inn > 0 ? H(0x2f77a8) : H(0xc8432b), 11); }
        { const n = 44, c = v0.VC, O = [], orlo = (i, k) => { const a = i / n * PI2, d = [Math.cos(a), Math.sin(a)]; if (!O[i % n]) { let u = 3; while (v0.pitD(c[0] + d[0] * u, c[1] + d[1] * u) < .02) u += .1; O[i % n] = u; } const u = O[i % n] + k * (.5 + 1.5 * nz(i % n * .45 + 9, 3)), x = c[0] + d[0] * u, z = c[1] + d[1] * u; return [x, ground(x, z) + .05, z]; }; /* riva imbrattata */
          for (let i = 0; i < n; i++) { const a = orlo(i, 0), b = orlo(i + 1, 0), q = orlo(i + 1, 1), e = orlo(i, 1); if ([a, b, q, e].some(v => edge(v[0], v[2]) < 1.4)) continue; ori(g, a, b, q, e, NERO, [0, 1, 0]); } }
        push(g);
      }

      /* ---- ferrovia del cantiere: un binario a destra di tutto e uno a sinistra, con i treni che portano tubi, sabbia e carburante ---- */
      const MASS = H(0x9b8a7a), TRAV = H(0x6b4a34), ROT = H(0xaeb4ba), BIN = .78;
      for (const b of binari) {
        const Pz = (z, o, y) => [b.X(z) + o, b.Y(z) + y, z]; for (let z = bounds.minZ; z < bounds.maxZ - 4; z += 4) {
          const g = cell(b.X(z), z + 2), z1 = z + 4; g.quad(Pz(z1, -1.75, .34), Pz(z1, 1.75, .34), Pz(z, 1.75, .34), Pz(z, -1.75, .34), Q.shade(MASS, .96 + r() * .08)); for (const s of [-1, 1]) ori(g, Pz(z, s * 1.75, .34), Pz(z1, s * 1.75, .34), Pz(z1, s * 3, -.35), Pz(z, s * 3, -.35), Q.shade(MASS, .86 + r() * .1), [s, 1, 0]);
          for (let k = 0; k < 3; k++) { const q = Pz(z + .6 + k * 1.33, 0, .3); g.at(q[0], q[1], q[2], Math.atan(b.X(z1) - b.X(z)) / 4).box(0, 0, 0, 2.5, .17, .42, Q.shade(TRAV, .9 + r() * .2)); g.m = null; }
          for (const s of [-1, 1]) { const o = s * BIN; g.quad(Pz(z1, o - .07, .66), Pz(z1, o + .07, .66), Pz(z, o + .07, .66), Pz(z, o - .07, .66), ROT); for (const e of [-1, 1]) ori(g, Pz(z, o + e * .07, .66), Pz(z1, o + e * .07, .66), Pz(z1, o + e * .1, .44), Pz(z, o + e * .1, .44), Q.shade(FERRO, .8), [e, 0, 0]); }
        }
        for (let z = bounds.minZ + 10; z < bounds.maxZ; z += 6) placed.push([b.X(z), z, 2.6]);
      }
      const carrello = (g, z) => { g.box(0, .3, z, 1.5, .25, 1.9, INK); for (const s of [-1, 1]) { g.box(s * 1, .32, z, .14, .34, 2.3, H(0x4a4d54)).box(s * 1.02, .2, z, .16, .2, .7, SCURO); for (const v of [-.68, .68]) { g.wheel(s * BIN, .4, z + v, .4, .14, H(0x4a4d54), STEEL); g.box(s * 1.08, .32, z + v, .1, .2, .2, ZINCO); } } };
      const telaio = (g, l, c) => { g.box(0, .72, 0, 2.3, .22, l, INK).box(0, .9, 0, 2.5, .2, l, c); for (const s of [-1, 1]) { g.box(s * 1.2, .55, 0, .12, .42, l - 3, c); rod(g, [0, .8, s * l / 2], [0, .8, s * (l / 2 + .5)], .12, SCURO, 6); g.box(0, .66, s * (l / 2 + .42), .34, .3, .2, SCURO); for (const o of [-.8, .8]) { rod(g, [o, .82, s * l / 2], [o, .82, s * (l / 2 + .22)], .09, SCURO, 6); rod(g, [o, .82, s * (l / 2 + .22)], [o, .82, s * (l / 2 + .28)], .2, ZINCO, 8); } } carrello(g, l / 2 - 1.9); carrello(g, 1.9 - l / 2); };
      const LOCO = H(0xe2702c), loco = parte(g => { /* locomotore diesel da cantiere, cabina in testa e cofano lungo */
        const c = LOCO, d = Q.shade(c, .8); telaio(g, 10, INK); g.box(0, 1.1, 0, 2.5, .12, 9.9, STEEL).box(0, 1.2, -1.5, 1.7, 1.75, 6.6, c).box(0, 2.95, -1.5, 1.4, .16, 6.4, d).box(0, 1.2, 4.3, 1.9, 1.2, 1.1, c).box(0, .35, 0, 1.9, .5, 2.4, H(0x3a3d44)); cabina(g, 0, 1.2, 2.75, 2.4, 2.25, 2, PANNA); g.box(0, 1.2, 2.75, 2.46, .7, 2.06, c);
        for (const s of [-1, 1]) { for (let i = 0; i < 9; i++) g.box(s * .87, 1.5, -4.3 + i * .42, .05, 1.05, .26, i % 3 === 2 ? d : INK); g.box(s * .87, 1.35, .6, .05, 1.3, 1.1, d).box(s * .9, 2.05, -.3, .04, .22, 1.2, PANNA); corrimano(g, s * 1.17, 1.2, -4.8, 1.5, GIALLO); g.box(s * 1.2, .5, 4.7, .3, .1, .5, STEEL).box(s * 1.2, .8, 4.7, .3, .1, .5, STEEL); }
        for (const z of [-3.6, -2.2]) { g.cone(0, 3.1, z, .55, .55, .12, 10, INK); for (let i = 0; i < 4; i++) g.box(0, 3.22, z, .9, .03, .07, STEEL); } g.cone(0, 3.1, -.6, .2, .16, .5, 8, INK).box(.5, 3.1, .6, .3, .2, .8, d); for (const e of [[4.88, 1], [-4.83, -1]]) for (let i = 0; i < 6; i++) g.box(-.8 + i * .32, 1.25, e[0], .17, .4, .05, i & 1 ? INK : H(0xf6bf2a)); for (const s of [-.6, .6]) g.box(s, 1.95, 4.87, .32, .26, .06, LUCE, 1); g.box(0, 3.72, 3.2, .8, .16, .3, H(0xf3a33a), 1);
      }), pianale = parte(g => { /* tre tubi del gasdotto tra i piantoni */
        telaio(g, 8.4, H(0x5f6f86)); for (const z of [-3.4, -1.2, 1.2, 3.4]) for (const s of [-1, 1]) g.box(s * 1.17, 1.1, z, .14, 1.5, .18, FERRO); for (const z of [-2.6, 0, 2.6]) g.box(0, 1.1, z, 2.3, .16, .3, TRAV);
        for (const [x, y] of [[-.56, 1.8], [.56, 1.8], [0, 2.72]]) { rod(g, [x, y, -4], [x, y, 4], .54, PIPE, 10, false); for (const s of [-1, 1]) { rod(g, [x, y, s * 3.75], [x, y, s * 4], .58, FL, 10, true); rod(g, [x, y, s * 4], [x, y, s * 4.02], .42, INK, 9); } } for (const z of [-1.9, 1.9]) { const V = [[-1.16, 1.25], [-1.1, 2.1], [-.42, 3.2], [.42, 3.2], [1.1, 2.1], [1.16, 1.25]]; for (let i = 0; i < 5; i++) rod(g, [V[i][0], V[i][1], z], [V[i + 1][0], V[i + 1][1], z], .05, GIALLO, 4, false); }
      }), cisterna = parte(g => {
        telaio(g, 8, H(0x4a4d54)); const c = PANNA, y = 2.2; rod(g, [0, y, -3.5], [0, y, 3.5], 1.12, c, 14, false); for (const s of [-1, 1]) { rod(g, [0, y, s * 3.5], [0, y, s * 3.85], 1.12, Q.shade(c, .93), 14, true, .7); g.box(0, 1.05, s * 2.5, 1.9, .5, .5, FERRO); } for (const z of [-2.4, -.8, .8, 2.4]) rod(g, [0, y, z - .05], [0, y, z + .05], 1.15, z < 0 ? FL : Q.shade(c, .8), 14, false);
        g.cone(0, y + 1, 0, .5, .46, .42, 10, c).cone(0, y + 1.42, 0, .54, .5, .09, 10, SCURO).box(0, y + 1.08, 1.7, .9, .07, 2.3, STEEL).box(0, y + 1.08, -1.7, .9, .07, 2.3, STEEL); for (const s of [-1, 1]) { rod(g, [s * .95, 1.1, .25], [s * .42, y + 1.2, .25], .05, STEEL, 4, false); rod(g, [s * .95, 1.1, -.25], [s * .42, y + 1.2, -.25], .05, STEEL, 4, false); for (let i = 1; i < 6; i++) { const x = s * (1.22 - (i > 3 ? (i - 3) * .28 : 0)); rod(g, [x, 1.1 + i * .4, -.25], [x, 1.1 + i * .4, .25], .04, STEEL, 4, false); } g.box(s * 1.13, y - .25, 2.05, .04, .5, 1.1, H(0xd8492f)); }
      }), tramoggia = parte(g => { /* sabbia di scavo */
        const c = H(0x4f7f6a); telaio(g, 7.2, c); g.frus(0, 1.1, 0, 1.7, 5.4, 2.5, 6.8, 1.45, c); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = -2.6 + i * 1.04; rod(g, [s * .9, 1.12, z], [s * 1.3, 2.55, z * 1.2], .07, Q.shade(c, .78), 4, false); } for (const [x, z, w, l] of [[-1.25, 0, .16, 6.9], [1.25, 0, .16, 6.9], [0, 3.4, 2.5, .16], [0, -3.4, 2.5, .16]]) g.box(x, 2.5, z, w, .2, l, Q.shade(c, 1.15)); for (let i = 0; i < 3; i++) g.cone((i - 1) * .12, 2.5, -2.1 + i * 2.1, 1.12, .16, .85 + .12 * (i & 1), 8, Q.shade(H(0xd9a870), 1 - i * .04)); g.box(0, .5, 0, 1.1, .5, 1.6, INK);
      }), cassone = parte(g => { telaio(g, 7.4, H(0x5f6f86)); con(g, 0, 0, 0, Math.PI / 2, () => container(g, 1.12, CC[3])); for (const s of [-1, 1]) for (const z of [-2.7, 2.7]) g.box(s * 1.2, 1.1, z, .2, .25, .25, GIALLO); });
      const TR = [[loco, 10], [pianale, 8.4], [pianale, 8.4], [cisterna, 8], [tramoggia, 7.2], [tramoggia, 7.2], [cassone, 7.4], [cisterna, 8]];
      for (const b of binari) { /* il treno entra da un capo del terreno ed esce dall'altro; fuori vista non si disegna */
        const via = bounds.maxZ - bounds.minZ, PASSO = 138, nT = Math.ceil((via + 75) / PASSO), giroT = nT * PASSO; /* un treno ogni 14 secondi circa */
        for (let T = 0; T < nT; T++) { const pezzi = T % 3 === 1 ? [TR[0], TR[4], TR[5], TR[3], TR[6]] : T % 3 === 2 ? [TR[0], TR[1], TR[2], TR[6], TR[6], TR[7]] : TR; let die = T * PASSO;
        for (const [mesh, l] of pezzi) {
          const o = die + l / 2; die += l + 1; if (!mesh) continue;
          const z = t => { const u = (((t * 9.5 + via * .45 - o) % giroT) + giroT) % giroT; return b.verso > 0 ? bounds.minZ + u : bounds.maxZ - u; }, dentroT = v => v > bounds.minZ + 5 && v < bounds.maxZ - 5;
          anim.push({ x: 0, z: 0, r: 8, dove: t => { const v = z(t); return dentroT(v) ? { x: b.X(v) * K, z: v * K } : null; }, f: t => { const v = z(t), a = v - 2.6, c = v + 2.6, dx = (b.X(c) - b.X(a)) / 5.2, dy = (b.Y(c) - b.Y(a)) / 5.2; return { mesh, m: Q.M.trs(b.X(v), (b.Y(a) + b.Y(c)) / 2 + .66, v, Math.atan(dx) + (b.verso > 0 ? 0 : Math.PI), -Math.atan(dy) * b.verso) }; } });
        }
        }
      }
    }

    /* oggetti del disegno: nel punto segnato o, se li' non ci stanno (bordo strada, vuoto, acqua), nel posto libero piu' vicino */
    const inn_ = R => { let b = null, m = 1e18; for (const q of p) { const d = (q.x - R.x) ** 2 + (q.z - R.z) ** 2; if (d < m) { m = d; b = q; } } return Math.sign(-(R.x - b.x) * b.tz + (R.z - b.z) * b.tx) || 1; }; /* da che parte della strada sta la rampetta */
    if (D.sterrata) D.sterrata.map(daFoto).forEach((q, i, A) => { if (i) for (let u = 0; u < 1; u += .2) placed.push([Q.lerp(A[i - 1][0], q[0], u), Q.lerp(A[i - 1][1], q[1], u), 2]); }); /* la pista di servizio resta sgombra */
    const segnati = [], mezzi = {}, spazioGru = o => { for (const a of [-1.05, -.5, 0, .5, 1.05]) placed.push([o.x + Math.sin(o.yaw + Math.PI + a) * 8.6, o.z + Math.cos(o.yaw + Math.PI + a) * 8.6, 3.6]); }; /* dove passa il tubo appeso */
    if (D.oggetti) {
      const piedi = [];
      for (const s of [-1, 1]) { const q = pos(0, s * (W + 4.2)); piedi.push([q[0], q[2], 2.2]); } /* e il portale */
      for (const o of D.oggetti) {
        const n = o[0], e = I[n], a = daFoto([o[1], o[2]]), b = o.length > 4 ? daFoto([o[3], o[4]]) : a, x0 = (a[0] + b[0]) / 2, z0 = (a[1] + b[1]) / 2, dx = b[0] - a[0], dz = b[1] - a[1]; let yaw = o[3];
        if (o.length > 4) yaw = n === 'contenitore' ? Math.atan2(-dz, dx) : Math.atan2(dx, dz); else if (yaw === undefined) { let m = 1e18; for (const q of p) { const d = (q.x - x0) ** 2 + (q.z - z0) ** 2; if (d < m) { m = d; yaw = Math.atan2(q.x - x0, q.z - z0); } } }
        let ok = false;
        for (let d = 0; d < 22 && !ok; d += .75) for (let k = 0; k < (d ? 20 : 1) && !ok; k++) {
          const x = x0 + Math.cos(k / 20 * PI2) * d, z = z0 + Math.sin(k / 20 * PI2) * d;
          if (!free(x, z, e.r) || piedi.some(q => Math.hypot(q[0] - x, q[1] - z) < e.r + q[2]) || pond && pondD(x, z) < 11.5 || !fits(n, x, z, yaw)) continue;
          put(n, x, z, yaw); segnati.push({ n, x, z, via: d }); (mezzi[n] = mezzi[n] || []).push(last); ok = true;
        }
        if (ok && n === 'escavatore') placed.push([last.x + Math.sin(yaw + Math.PI + .95) * 6, last.z + Math.cos(yaw + Math.PI + .95) * 6, 7]); if (ok && n === 'autogru') spazioGru(last); /* spazio per il braccio */
        if (!ok) console.warn('Gasdotto: nessun posto per ' + n + ' ' + o[1] + ',' + o[2]);
      }
    }

    if (GAS) { /* segni a terra: ruote nella sabbia alla scorciatoia, pista di servizio, chiazze di greggio attorno alle pompe */
      const UP = [0, 1, 0], g = new Q.Geo(), alto = (x, z, dy) => { const e = edge(x, z); return [x, ground(x, z) + (e < 2.3 ? lift(W + Math.max(-W, e)) : 0) + dy, z]; }, R = rampette[0], inS = inn_(R), ammorbidisci = P => { for (let n = 0; n < 3; n++) P = P.flatMap((a, i) => { if (!i) return [a]; const b = P[i - 1], m = u => [Q.lerp(b[0], a[0], u), Q.lerp(b[1], a[1], u)]; return i === P.length - 1 ? [m(.25), a] : [m(.25), m(.75)]; }); return P; };
      const solchi = (V, letto, corsie) => { /* letto = larghezza della sabbia battuta; corsie = [scarto, passo] di ogni passaggio */
        const P = ammorbidisci(V), Q1 = [P[0]]; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / .9)); for (let j = 1; j <= n; j++) Q1.push([Q.lerp(a[0], b[0], j / n), Q.lerp(a[1], b[1], j / n)]); }
        const nor = Q1.map((q, i) => { const a = Q1[Math.max(0, i - 1)], b = Q1[Math.min(Q1.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[1] - a[1]) / l, (a[0] - b[0]) / l]; }), M = Q1.length - 1;
        const nastro = (off, w, col, dy, suStrada) => { for (let i = 0; i < M; i++) { const q = Q1[i], st = edge(q[0], q[1]) < .4; if (st && !suStrada || pitD(q[0], q[1]) < 1) continue; const H1 = (j, s) => { const a = Q1[j], m = nor[j], cod = Q.smooth(0, 5, j) * Q.smooth(0, 5, M - j), o = off(j) + s * w(j) * cod / 2; return alto(a[0] + m[0] * o, a[1] + m[1] * o, dy); }; ori(g, H1(i, -1), H1(i, 1), H1(i + 1, 1), H1(i + 1, -1), st ? Q.mix(D.road, D.flat2, .42) : col(i), UP); } };
        nastro(() => 0, j => letto * (.86 + .28 * nz(j / 5 + 3, letto)), () => Q.shade(D.flat, .93), .035, false);
        corsie.forEach(([sc, ph], n) => { for (const s of [-1, 1]) nastro(j => s * .78 + sc * Math.sin(j / M * 3.1 + ph), () => .4, i => Q.shade(D.flat, (n ? .8 : .72) + (i & 1) * .05), .05 + n * .012, true); });
      };
      { const P = (a, b = 0) => [R.x + R.sn * a - R.cs * b, R.z + R.cs * a + R.sn * b], vic = q => { let b = 0, m = 1e18; p.forEach((c, i) => { const d = (c.x - q[0]) ** 2 + (c.z - q[1]) ** 2; if (d < m) { m = d; b = i; } }); return b * ds; }, sE = vic(P(0)); let aU = R.len + 6; while (aU < 70 && edge(...P(aU)) > .4) aU += .5; const sU = vic(P(aU)), st = (s, o) => { const q = pos(s, o); return [q[0], q[2]]; };
        solchi([st(sE - 15, inS * W * .35), st(sE - 9, inS * W * .55), P(-4.5), P(-1.2), P(-.2)], 4.6, [[.15, 0], [.7, 1.2], [-.6, .4]]);
        solchi([P(R.len + 1.4), P(R.len + 6), P(Q.lerp(R.len, aU, .55)), P(aU - 2), st(sU + 7, inS * W * .5), st(sU + 15, inS * W * .3)], 4.8, [[.2, 0], [.9, .5], [-.8, .2]]); }
      solchi(D.sterrata.map(daFoto), 5, [[.1, 0], [.6, .8]]);
      const chiazza = (x, z, R0, ph) => { const n = 14, V = k => { const a = k / n * PI2, q = R0 * (1 + .22 * Math.sin(a * 2 + ph) + .14 * Math.sin(a * 3 + ph * 2)); return [x + Math.cos(a) * q, z + Math.sin(a) * q]; }, A = (q, dy) => [q[0], ground(q[0], q[1]) + dy, q[1]]; for (let k = 0; k <= n; k++) { const q = V(k); if (edge(q[0], q[1]) < 1.2 || pitD(q[0], q[1]) < .6) return; } const c = [x, z], M = (q, u) => [Q.lerp(x, q[0], u), Q.lerp(z, q[1], u)];
        for (let k = 0; k < n; k++) { const a = V(k), b = V(k + 1), a1 = M(a, .55), b1 = M(b, .55), a2 = M(a, 1.14), b2 = M(b, 1.14); ori(g, A(a1, .07), A(b1, .07), A(b, .07), A(a, .07), H(0x17130f), UP, 5); ori(g, A(c, .07), A(c, .07), A(b1, .07), A(a1, .07), H(0x17130f), UP, 5); ori(g, A(a, .055), A(b, .055), A(b2, .055), A(a2, .055), H(0x7d6247), UP); } };
      (mezzi.pozzoPetrolio || []).forEach((o, i) => { const s = Math.sin(o.yaw), c = Math.cos(o.yaw); chiazza(o.x + s * 3.9, o.z + c * 3.9, 1.7, i); chiazza(o.x + c * 3.2 - s * 1, o.z - s * 3.2 - c, .9, i + 2); chiazza(o.x - c * 3.4 - s * 3.6, o.z + s * 3.4 - c * 3.6, .65, i + 4); });
      (mezzi.serbatoioOlio || []).forEach((o, i) => chiazza(o.x + Math.sin(o.yaw) * 3.4 - 1, o.z + Math.cos(o.yaw) * 3.4, 1.05, i + 1)); (mezzi.fusti || []).forEach((o, i) => chiazza(o.x - 2.1, o.z + 1.3, .8, i + 3));
      const Z = (mezzi.pozzoPetrolio || []).slice(0, 3), cx = Z.reduce((a, o) => a + o.x, 0) / 3, cz = Z.reduce((a, o) => a + o.z, 0) / 3; for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 3 + i * 1.45; chiazza(cx + Math.cos(a) * q, cz + Math.sin(a) * q, .5 + (i * 5 % 4) * .28, i * 1.7); }
      push(g, true);
    }

    if (PORTO) {
      const g = new Q.Geo(), c = H(0x8d8b84), y = .06;
      /* banchine: parete, ciglio giallo e nero, parabordi, bitte */
      const wallZ = (x0, x1) => { g.quad([x0, 0, qz], [x1, 0, qz], [x1, SEA - 1, qz], [x0, SEA - 1, qz], c); }, wallX = (z0, z1) => { g.quad([qx, 0, z1], [qx, 0, z0], [qx, SEA - 1, z0], [qx, SEA - 1, z1], c); };
      for (let i = 0; i < nx; i++) { const x = bounds.minX + i * G; wallZ(x, x + G); for (let k = 0; k < 4; k++) g.quad([x + k * 2, y, qz - .7], [x + k * 2, y, qz], [x + k * 2 + 2, y, qz], [x + k * 2 + 2, y, qz - .7], k & 1 ? INK : D.edge); if (i % 2) { g.at(x, 0, qz - 1.6); S.bitta(g); g.m = null; solid({ x, z: qz - 1.6, c: .5 }); } }
      for (let j = 0; j < nzz; j++) { const z = bounds.minZ + j * G; wallX(z, z + G); for (let k = 0; k < 4; k++) g.quad([qx - .7, y, z + k * 2], [qx - .7, y, z + k * 2 + 2], [qx, y, z + k * 2 + 2], [qx, y, z + k * 2], k & 1 ? INK : D.edge); if (j % 2) { g.at(qx - 1.6, 0, z); S.bitta(g); g.m = null; solid({ x: qx - 1.6, z, c: .5 }); } }
      push(g);
      /* gru di banchina con carrello in movimento */
      const tr = new Q.Geo(); tr.box(0, 20.2, 0, 3, .7, 2.4, H(0x3a4450)).box(0, 20.9, 0, 3.3, .1, 2.7, ZINCO); for (const s of [-1, 1]) { rod(tr, [s * .9 - .5, 20.5, 0], [s * .9 + .5, 20.5, 0], .5, SCURO, 9); for (const z of [-.9, .9]) tr.wheel(s * 2, 21, z, .3, .15, INK, STEEL); tr.box(s * 2.8, 12.9, 0, .5, .4, 2.5, H(0xf2b92e)).box(s * 2.8, 12.75, 1.1, .3, .3, .25, INK).box(s * 2.8, 12.75, -1.1, .3, .3, .25, INK).box(s * 1.7, 13.3, 0, .6, .25, .9, H(0xf2b92e)); }
      tr.box(0, 13, .55, 5.7, .32, .3, H(0xf2b92e)).box(0, 13, -.55, 5.7, .32, .3, H(0xf2b92e)).box(0, 13.25, 0, 1.6, .6, 1.5, INK).box(0, 13.4, .78, 1, .3, .05, GIALLO); for (let i = 0; i < 4; i++) tr.box(-2.1 + i * 1.4, 13.33, .55, .5, .02, .3, INK); for (const sx of [-1.9, 1.9]) for (const sz of [-.6, .6]) rod(tr, [sx, 13.4, sz], [sx * .5, 20.2, sz], .05, INK, 4, false);
      tr.at(0, 0, 0); container(tr, 10.3, CC[1]); tr.m = null; const trolley = tr.mesh(); if (trolley) extra.push(trolley);
      const crane = (x, z, yaw, ph) => {
        const k = cell(x, z), da = k.v.length, s = Math.sin(yaw), co = Math.cos(yaw); k.at(x, 0, z, yaw); S.gruBanchina(k); k.m = null; rifila(k, da);
        for (const a of [-7, 7]) for (const b of [0, -7]) solid({ x: x + co * a + s * b, z: z - s * a + co * b, c: 1 });
        if (trolley) anim.push({ x, z, r: 30, f: t => { const u = 9 + 13 * Math.sin(t * .22 + ph); return { mesh: trolley, m: Q.M.trs(x + s * u, 0, z + co * u, yaw) }; } });
      };
      let a = 0; for (let x = Math.min(...xs) + 30; x < qx - 50; x += 62) crane(x, qz - 3, 0, a++ * 1.7);
      for (let z = Math.min(...zs) + 60; z < qz - 50; z += 62) crane(qx - 3, z, Math.PI / 2, a++ * 1.7);
      const topX = p.reduce((m, q) => q.z > m.z ? q : m).x, topZ = p.reduce((m, q) => q.x > m.x ? q : m).z;
      const ship = (x, z, yaw) => { const k = new Q.Geo(); k.at(x, SEA, z, yaw); S.nave(k, r); k.m = null; rifila(k, 0); push(k); };
      ship(topX + 8, qz + 13, Math.PI / 2); ship(qx + 13, topZ - 12, 0);
      for (const [x, z, h] of [[topX - 74, qz + 6, Math.PI / 2], [topX + 88, qz + 7, -Math.PI / 2], [qx + 7, topZ + 66, 0], [qx + 40, topZ + 90, 2.4]]) { const k = cell(x, z), da = k.v.length; k.at(x, SEA, z, h); S.rimorchiatore(k); k.m = null; rifila(k, da); }
    }

    if (SAND || GAS) { /* linea telefonica sul lato esterno */
      let prev = null; const passi = []; for (let s = L * (GAS ? .077 : .52); s < L * (GAS ? .368 : .97); s += 27) passi.push([s, OUT * (W + 7)]);
      if (GAS) { /* i pali stanno in cima alla collina; tra le posizioni possibili si prende la fila i cui cavi non toccano niente */
        const OF = [8.5, 10.5, 13, 16, 19, 22, 26], punta = (s, o) => { const q = pos(s, o); return [q[0], q[1] + 6.85, q[2]]; }, urti = (a, b) => { let n = 0; for (let i = 0; i <= 14; i++) { const u = i / 14, x = Q.lerp(a[0], b[0], u), z = Q.lerp(a[2], b[2], u), y = Q.lerp(a[1], b[1], u) - 3.2 * u * (1 - u) - .7; for (const t of alti) if (y < t[3] && Math.hypot(t[0] - x, t[1] - z) < t[2] + 1.5) n++; } return n; };
        let fila = null; const strati = []; for (const [s] of passi) { const ora = []; for (const e of OF) for (const d of [0, 5, -5]) { const o = OUT * (W + e), q = punta(s + d, o); if (!libero(q[0], q[2], 1) || edge(q[0], q[2]) < 8) continue; let m = { c: e * .1, via: [] }; if (fila) { m = null; for (const f of fila) { const l = Math.hypot(f.q[0] - q[0], f.q[2] - q[2]), c = f.c + (strati.length - f.n) * 2 + (l < 17 ? 30 : l > 52 ? 20 : 0) + urti(f.q, q) * 50 + Math.abs(f.e - e) * .25 + e * .1; if (!m || c < m.c) m = { c, via: f.via }; } } ora.push({ c: m.c, q, e, n: strati.length + 1, via: [...m.via, [s + d, o]] }); } if (ora.length) { strati.push(ora); fila = strati.slice(-3).flat(); } } fila = strati[strati.length - 1]; /* si puo' anche saltare un palo, se verrebbero troppo vicini */
        const best = fila.reduce((a, b) => b.c < a.c ? b : a); passi.splice(0, passi.length, ...best.via); if (best.c > 50) console.warn('Gasdotto: cavi vicini a qualcosa ' + best.c.toFixed(0));
        for (let i = 1; i < passi.length; i++) { const a = punta(...passi[i - 1]), b = punta(...passi[i]), m = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2]) / 3); for (let j = 1; j < m; j++) placed.push([Q.lerp(a[0], b[0], j / m), Q.lerp(a[2], b[2], j / m), 1.3]); }
      }
      for (const [n, [s, o]] of passi.entries()) {
        const q = pos(s, o), g = cell(q[0], q[2]); let h = at(s).th; if (GAS) { /* i bracci a meta' tra il cavo che arriva e quello che parte */
          const a = pos(...passi[Math.max(0, n - 1)]), b = pos(...passi[Math.min(passi.length - 1, n + 1)]), v = (u, w) => { const x = w[0] - u[0], z = w[2] - u[2], l = Math.hypot(x, z) || 1; return [x / l, z / l]; }, d = v(a, q), e = v(q, b); h = Math.atan2(d[0] + e[0], d[1] + e[1]);
        }
        if (pitD(q[0], q[2]) < 2) continue; const da = g.v.length; g.at(q[0], q[1], q[2], h); S.palo(g); g.m = null; rifila(g, da); placed.push([q[0], q[2], .8]); solid({ x: q[0], z: q[2], c: .35 });
        const tip = [-1.1, 1.1].map(u => [q[0] + Math.cos(h) * u, q[1] + 6.85, q[2] - Math.sin(h) * u]);
        if (prev) for (let k = 0; k < 2; k++) for (let i = 0; i < 4; i++) { const f = u => { const a = prev[k], b = tip[k]; return [Q.lerp(a[0], b[0], u), Q.lerp(a[1], b[1], u) - 3.2 * u * (1 - u), Q.lerp(a[2], b[2], u)]; }; rod(g, f(i / 4), f((i + 1) / 4), .05, INK, 3, false); }
        prev = tip;
      }
    }

    if (lago) { /* sponda netta di roccia su due fasce, acqua in fondo, qualche masso sul prato di sabbia attorno */
      const g = new Q.Geo(), w = new Q.Geo(), n = lago.VP.length, [cx, cz] = pond, ROC = [Q.shade(D.steep, .82), Q.shade(D.steep, 1.04)], y2 = lago.YW;
      lago.VP.forEach((a, i) => { const b = lago.VP[(i + 1) % n], q = lago.planes[i], P = (v, t, j) => { const h = ground(v[0], v[1]), k = (lago.VP.indexOf(v) * 7 % 5) * .07; return [v[0] + (cx - v[0]) * t * (1 + k), j ? j < 2 ? Q.lerp(h, y2, .42 + k) : y2 - .3 : h, v[1] + (cz - v[1]) * t * (1 + k)]; }, N1 = [-q[0], .2, -q[1]];
        ori(g, P(a, 0, 0), P(b, 0, 0), P(b, .014, 1), P(a, .014, 1), Q.shade(ROC[1], .94 + r() * .12), N1); ori(g, P(a, .014, 1), P(b, .014, 1), P(b, .05, 2), P(a, .05, 2), Q.shade(ROC[0], .92 + r() * .14), N1);
        const t0 = [cx, y2, cz], t1 = [a[0], y2, a[1]], t2 = [b[0], y2, b[1]]; (t1[2] - t0[2]) * (t2[0] - t0[0]) - (t1[0] - t0[0]) * (t2[2] - t0[2]) > 0 ? w.tri(t0, t1, t2, H(0x46b3bd), 3) : w.tri(t0, t2, t1, H(0x46b3bd), 3);
        if (i % 3 === 1) { const x = a[0] + q[0] * 2.2, z = a[1] + q[1] * 2.2; if (edge(x, z) > 3) { g.at(x, ground(x, z), z); S.sasso(g, r); g.m = null; } } });
      push(w, true); push(g);
    } else if (pond) {
      const [x, z] = pond, y = ground(x, z) + .07, g = new Q.Geo(), b = new Q.Geo(), n = D.lago ? 22 : 14, R = i => 8.6 + 1.3 * Math.sin(i / n * PI2 * 2 + 1) + .7 * Math.sin(i / n * PI2 * 3), P = (i, k = 0) => [x + Math.cos(i / n * PI2) * (R(i) * PX + k), y, z + Math.sin(i / n * PI2) * (R(i) * PZ + k)];
      for (let i = 0; i < n; i++) {
        g.tri([x, y, z], P(i + 1), P(i), GAS ? H(0x46b3bd) : H(0x3f93ad), 3); b.quad(P(i, -.1), P(i + 1, -.1), P(i + 1, 1.6), P(i, 1.6), GAS ? H(0xc99a6b) : H(0xb79a66));
        if (GAS && i % 3 === 0) { const q = P(i, 1.6); b.at(q[0], q[1], q[2]); S.sasso(b, r); b.m = null; } else if (!GAS && i % 2) { const q = P(i, .9); b.at(q[0], q[1], q[2]); for (let k = 0; k < 5; k++) b.cone((r() - .5) * 1.4, -.1, (r() - .5) * 1.4, .08, 0, 1 + r() * .7, 3, H(0x6f8f3f)); b.cone(.8, -.2, .3, .5, .3, .5, 5, H(0xa8a294)); b.m = null; }
      }
      push(g, true); push(b); placed.push([x, z, 12]);
    }
    for (const c of rampette) { /* tronchi per il lungo, appoggiati su tronchi di traverso */
      const g = new Q.Geo(), T = [H(0x9a7348), H(0x86623d), H(0xab8355), H(0x7a5a3a)], P = (a, b, y) => { const x = c.x + c.sn * a - c.cs * b, z = c.z + c.cs * a + c.sn * b; return [x, ground(x, z) + y, z]; }, q = a => c.h * a / c.len, n = 7, R = c.hw / n;
      for (let i = 0; i < n; i++) { const b = -c.hw + R * (2 * i + 1), e = r() * .5, col = T[(i * 3 + 1) % 4]; for (let k = 0; k < 4; k++) { const a0 = k ? c.len * k / 4 : -.5 - r() * .3, a1 = k < 3 ? c.len * (k + 1) / 4 : c.len + e; rod(g, P(a0, b, q(a0) - R + .06), P(a1, b, q(a1) - R + .06), R * 1.04, col, 8, true); } const f = P(c.len + e, b, q(c.len + e) - R + .06); rod(g, f, [f[0] + c.sn * .03, f[1], f[2] + c.cs * .03], R * .72, H(0xd9b67e), 8); }
      for (const u of [.45, .72, .97]) { const a = c.len * u, top = q(a) - 2 * R; for (let y = top - .26; y > -.3; y -= .5) rod(g, P(a, -c.hw - .5, y), P(a, c.hw + .5, y), .27, T[3], 7); for (const s of [-1, 1]) rod(g, P(a, s * (c.hw + .25), -.4), P(a, s * (c.hw + .25), q(a) + .35), .15, T[0], 5); }
      push(g);
    }

    /* ---- macchinari al lavoro e parti che si muovono ---- */
    {
      const M = Q.M, { F, U1, U2, iA, VP, planes, YW } = salti[0], anima = (x, z, R, mesh, f) => { if (mesh) anim.push({ x, z, r: R, f: t => ({ mesh, m: f(t) }) }); };
      /* mezzo che va avanti e indietro, dove le auto non arrivano */
      const giro = (fr, mesh, amp, vel) => { if (!mark('giro', fr, [LIM - W + 3, LIM - W + 6, LIM - W + 10, LIM - W + 15])) return; const q0 = last; anima(q0.x, q0.z, 20, mesh, t => { const a = t * vel + fr * 40, u = Math.sin(a) * amp, h = q0.yaw + Math.PI * (1 - Q.smooth(-.3, .3, Math.cos(a))), x = q0.x + Math.sin(q0.yaw) * u, z = q0.z + Math.cos(q0.yaw) * u; return M.trs(x, ground(x, z) + .03, z, h); }); };
      const ventola = parte(g => { for (let i = 0; i < 12; i++) { const a = i / 12 * PI2, c = Math.cos(a), s = Math.sin(a), p = (u, v, z) => [c * u - s * v, s * u + c * v, z]; g.quad(p(.4, -.1, 0), p(2.1, -.36, .12), p(2.1, .36, -.12), p(.4, .1, 0), i % 3 ? WHITE : ROSSO).quad(p(.4, .1, -.01), p(2.1, .36, -.13), p(2.1, -.36, .11), p(.4, -.1, -.01), i % 3 ? ZINCO : Q.shade(ROSSO, .8)); const b = (i + 1) / 12 * PI2; for (const R of [1.15, 1.95]) rod(g, [c * R, s * R, 0], [Math.cos(b) * R, Math.sin(b) * R, 0], .03, STEEL, 3, false); rod(g, [c * .3, s * .3, .02], [c * 2, s * 2, .02], .03, STEEL, 3, false); } rod(g, [0, 0, -.2], [0, 0, .16], .32, STEEL, 9); g.at(0, 0, .16); disco(g, 0, 0, .02, .2, 8, ROSSO); g.m = null; });
      const pompaVento = fr => { if (mark('pompaVento', fr)) { const o = last, x = o.x + Math.sin(o.yaw) * .55, z = o.z + Math.cos(o.yaw) * .55; anima(x, z, 6, ventola, t => M.trs(x, o.y + 8.8, z, o.yaw + Math.sin(t * .13) * .25, 0, t * 1.7)); } };
      const trave = SAND || GAS ? parte(g => { /* bilanciere: trave a doppia T, testa curva con le funi, contrappesi */
        const d = Q.shade(ROSSO, .82); g.box(0, -.2, .1, .2, .6, 6.8, d).box(0, .34, .1, .56, .12, 6.8, ROSSO).box(0, -.26, .1, .56, .12, 6.8, ROSSO); for (let i = 0; i < 8; i++) g.box(0, -.16, -2.8 + i * .82, .5, .5, .07, d); perno(g, 0, -.1, .1, .42, .24);
        const P = [[1.05, 3.2], [.55, 3.68], [0, 3.84], [-.55, 3.72], [-1.05, 3.35]]; for (let i = 0; i < 4; i++) { const [a, b] = P[i], [e, f] = P[i + 1]; for (const s of [-1, 1]) { const A = [s * .26, a, b], B = [s * .26, e, f], C = [s * .26, 0, 2.9]; doppio(g, A, B, C, ROSSO); } g.quad([-.26, e, f], [.26, e, f], [.26, a, b], [-.26, a, b], i & 1 ? GIALLO : ROSSO); } for (const s of [-.16, .16]) rod(g, [s, .1, 3.86], [s, -2.3, 3.8], .035, STEEL, 4, false); g.box(0, -2.4, 3.8, .5, .14, .2, SCURO); rod(g, [0, -2.4, 3.8], [0, -3.1, 3.8], .05, ZINCO, 5);
        for (const s of [-1, 1]) g.box(s * .42, -.62, -3, .3, 1.2, 1, INK).box(s * .58, -.3, -3, .04, .5, .5, GIALLO); g.box(0, .46, -1.2, .4, .3, .5, d);
      }) : null;
      const pompaPetrolio = fr => { if (mark('pozzoPetrolio', fr)) { const o = last; anima(o.x, o.z, 7, trave, t => M.mul(M.trs(o.x, o.y + 4.2, o.z, o.yaw), M.trs(0, 0, 0, 0, .3 * Math.sin(t * 1.5 + fr * 30)))); } };
      if (GAS) {
        const casa = parte(g => {
          const c = CANTIERE, d = Q.shade(c, .8); g.box(0, 0, -.45, 2.7, .3, 3.5, INK).box(0, .25, -.9, 2.66, .85, 2.5, c).box(.72, .25, .75, 1.2, .5, 1, c).frus(0, 1.1, -1.15, 2.6, 1.9, 2.3, 1.6, .34, c);
          g.frus(0, .1, -2.35, 2.72, .7, 2.5, .5, 1.25, H(0x3a3d44)); for (let i = 0; i < 5; i++) g.box(-1.08 + i * .54, .35, -2.73, .26, .5, .06, i & 1 ? INK : H(0xf6bf2a));
          for (const s of [-1, 1]) { for (let i = 0; i < 5; i++) g.box(s * 1.34, .5 + i * .1, -1.35, .05, .05, 1, INK); g.box(s * 1.34, .33, -.1, .04, .14, 1.3, WHITE); }
          for (let i = 0; i < 5; i++) g.box(.35, 1.43, -1.7 + i * .2, 1, .05, .1, INK); g.box(-.6, 1.43, -1.5, .7, .08, .7, d); rod(g, [-.95, 1.3, -1.85], [-.95, 2.05, -1.85], .1, H(0x33363d), 7); g.cone(-.95, 2.03, -1.85, .14, .1, .1, 7, INK);
          cabina(g, -.78, .3, .55, 1.12, 2.15, 1.6, c); corrimano(g, 1.25, .72, .3, 1.2, INK); corrimano(g, 1.2, 1.4, -1.9, -.5, INK); perno(g, .35, .8, 1.1, .5, .2); for (const s of [0, .7]) g.box(s, .35, 1.15, .12, .75, .6, d); g.box(-1.5, -.15, .6, .3, .08, .7, STEEL);
        });
        const faiBraccio = (m, l) => parte(g => {
          const c = CANTIERE, k = m * .42; rod(g, [.35, 0, 0], [.35, k, m], .25, c, 4, true, .4); rod(g, [.35, k, m], [.35, .3, l], .4, Q.shade(c, .97), 4, true, .22);
          perno(g, .35, 0, 0, .42, .2); perno(g, .35, k, m, .44, .2); perno(g, .35, .3, l, .4, .19); for (const s of [-1, 1]) { pistone(g, [.35 + s * .42, -.35, .45], [.35 + s * .42, k * .86, m * .93], .15); g.box(.35 + s * .33, Q.lerp(k, .3, .45), Q.lerp(m, l, .42), .03, .16, .9, WHITE); rod(g, [.35 + s * .12, k + .42, m], [.35 + s * .12, .55, l - .1], .045, INK, 4, false); }
          pistone(g, [.35, k + .55, m + .1], [.35, .95, l - .15], .17); g.box(.35, k + .3, m, .3, .4, .35, c).box(.35, k * .5 + .3, m * .5, .24, .16, .3, H(0xffe2a0), 1);
        });
        const braccio = faiBraccio(2.6, 5), lungo = D.oggetti ? faiBraccio(3.9, 7.6) : null, avam = parte(g => {
          const c = CANTIERE, F = H(0x4a4d54); rod(g, [.35, .1, -.6], [.35, 0, 2.5], .27, c, 4, true, .17); perno(g, .35, .15, -.5, .34, .14); perno(g, .35, 0, 2.45, .5, .15); pistone(g, [.35, .5, -.1], [.35, .32, 2], .13); for (const s of [-.24, .24]) rod(g, [.35 + s, .32, 2], [.35 + s, -.35, 2.95], .07, STEEL, 5);
          /* benna: schiena curva, fianchi, denti */
          const P = [[-.05, 2.35], [-.5, 2.2], [-.95, 2.35], [-1.15, 2.75], [-1.1, 3.25]]; for (let i = 0; i < 4; i++) { const [y0, z0] = P[i], [y1, z1] = P[i + 1]; for (const e of [0, .09]) { const q = [[-.4, y0, z0 + e], [1.1, y0, z0 + e], [1.1, y1, z1 + e], [-.4, y1, z1 + e]]; g.quad(...q, i & 1 ? F : INK); g.quad(...q.reverse(), i & 1 ? F : INK); } }
          for (const x of [-.4, 1.1]) for (let i = 0; i < 4; i++) { const a = [x, P[i][0], P[i][1]], b = [x, P[i + 1][0], P[i + 1][1]], o = [x, -.1, 3]; g.tri(a, b, o, STEEL).tri(b, a, o, STEEL); } for (let i = 0; i < 5; i++) g.box(-.3 + i * .325, -1.2, 3.35, .15, .13, .36, H(0xd5d8da)); g.cone(.35, -.95, 2.8, .55, .3, .5, 7, H(0xb98a5c));
        });
        const scava = (o, ph, l) => { /* l = lunghezza del braccio */
          const k = cell(o.x, o.z), per = 9, mesh = l > 5 ? lungo : braccio; for (const [a, d] of [[0, l + 1.6], [1.9, l + 1.4]]) { const x = o.x + Math.sin(o.yaw + Math.PI + a) * d, z = o.z + Math.cos(o.yaw + Math.PI + a) * d; if (edge(x, z) > 2) { k.at(x, ground(x, z), z); S.mucchio(k, r); k.m = null; } }
          const moto = t => { const u = ((t + ph) % per) / per, sw = Q.smooth(.32, .48, u) - Q.smooth(.68, .86, u), al = Q.smooth(.2, .34, u) - Q.smooth(.84, .98, u), cu = Q.smooth(.05, .28, u) - Q.smooth(.5, .62, u), B = M.trs(o.x, o.y + 1, o.z, o.yaw + Math.PI + 1.9 * sw); return [B, M.mul(B, M.trs(0, .8, 1.1, 0, -.15 - .45 * al)), -.1 + cu * .75]; };
          anima(o.x, o.z, l + 5, casa, t => moto(t)[0]); anima(o.x, o.z, l + 5, mesh, t => moto(t)[1]); anima(o.x, o.z, l + 5, avam, t => { const m = moto(t); return M.mul(m[1], M.trs(0, .3, l, 0, 1.25 + m[2])); });
        };
        for (const fr of [.144, .476, .655]) if (mark('escavatore', fr, [6, 9, 13, 18])) scava(last, fr * 60, 5);
        for (const o of mezzi.escavatore || []) scava(o, 3, 7.6);
        /* autogru cingolata: la torretta gira e il braccio cala un tubo */
        const torretta = parte(g => {
          const c = GIALLO, d = Q.shade(c, .8), A = [.5, .9, 1.4], B = [.5, 11.6, 8.6], p = (t, k, h) => [A[0] + k * (1 - t * .5), Q.lerp(A[1], B[1], t) + h * (1 - t * .5), Q.lerp(A[2], B[2], t) - h * (1 - t * .5)];
          g.box(0, 0, -.6, 3, .3, 4.5, INK).box(0, .25, -.9, 2.96, 1.3, 3.7, c).frus(0, 1.55, -1, 2.8, 3.4, 2.5, 3.1, .25, c); for (let i = 0; i < 3; i++) g.box(0, .1 + i * .55, -3.1, 3.3, .48, 1, i & 1 ? H(0x4a4d54) : H(0x33363d)); for (let i = 0; i < 6; i++) g.box(-1.35 + i * .54, .68, -3.62, .28, .42, .05, i & 1 ? INK : H(0xf6bf2a)); /* zavorre */
          for (const s of [-1, 1]) { for (let i = 0; i < 6; i++) g.box(s * 1.49, .5 + i * .13, -1.7, .05, .06, 1.3, INK); g.box(s * 1.49, .4, .1, .04, .22, 1.5, WHITE); g.box(s * 1.68, .2, -.7, .4, .08, 3.6, STEEL); corrimano(g, s * 1.84, .28, -2.4, 1, INK); }
          for (let i = 0; i < 6; i++) g.box(-.6, 1.8, -2.1 + i * .22, 1.1, .05, .12, INK); rod(g, [-1.1, 1.7, -2.3], [-1.1, 2.6, -2.3], .11, H(0x33363d), 7); perno(g, .5, 1.95, -.6, .6, .36); for (const s of [-.62, .62]) g.cone(.5 + s, 1.95, -.6, 0, 0, .01, 3, INK).box(.5 + s, 1.7, -.6, .1, .7, .8, d); /* argano */
          cabina(g, -1.02, .5, 1.3, 1.2, 2.1, 1.6, c); perno(g, .5, .9, 1.35, .75, .22);
          for (const s of [-.42, .42]) for (const h of [-.32, .32]) rod(g, p(0, s, h), p(1, s, h), .1, c, 4);
          for (let i = 0; i < 10; i++) { const u = i / 10, v = (i + 1) / 10, s = i & 1 ? .42 : -.42, q = i & 1 ? .32 : -.32; for (const h of [-.32, .32]) rod(g, p(u, s, h), p(v, -s, h), .05, d, 3, false); for (const k of [-.42, .42]) rod(g, p(u, k, q), p(v, k, -q), .05, d, 3, false); }
          for (const h of [-.32, .32]) for (const s of [-.42, .42]) rod(g, p(.9, s, h), p(1, s, h), .12, ROSSO, 4); g.wheel(B[0], B[1], B[2], .42, .14, H(0x33363d), c); g.box(B[0], B[1] + .35, B[2], .2, .25, .2, H(0xff5a3a), 1);
          for (const s of [-.5, .5]) { rod(g, [.5 + s, 1.6, -2.4], [.5 + s * .6, 4.1, -2.2], .12, c, 4); rod(g, [.5 + s, 1.6, -.9], [.5 + s * .6, 4.1, -2.2], .08, d, 4); rod(g, [.5 + s * .6, 4.1, -2.2], [B[0] + s * .3, B[1], B[2]], .045, INK, 3, false); } perno(g, .5, 4.1, -2.2, .4, .16); rod(g, [.5, 2.2, -.6], B, .04, INK, 3, false);
        });
        /* bozzello con uncino, due brache e un tubo grosso: l'origine e' dove finisce il cavo */
        const cavo = parte(g => { for (const s of [-.14, .14]) rod(g, [s, -1, 0], [s, 0, 0], .05, INK, 3, false); }), carico = parte(g => {
          const U = H(0xe2452c), T = H(0x7d9cc6), y = -4.75, R = 1.12, l = 3.3;
          g.box(0, -.85, 0, .75, .85, .5, GIALLO).box(0, -.62, 0, .8, .14, .54, INK).box(0, -.32, 0, .8, .14, .54, INK); for (const z of [-.3, .3]) rod(g, [0, -.42, z - .03], [0, -.42, z + .03], .24, STEEL, 8); rod(g, [0, -1.15, 0], [0, -.85, 0], .2, STEEL, 8);
          const C = [0, -1.95], q = .66, n = 11, pt = i => { const a = Math.PI / 2 - i / n * Math.PI * 1.24; return [C[0] + Math.cos(a) * q, C[1] + Math.sin(a) * q, 0]; }; rod(g, [0, -1.1, 0], pt(0), .17, U, 7); for (let i = 0; i < n; i++) { const w = k => .17 + .07 * Math.sin(Math.PI * Math.min(1, k / n * 1.25)) - (k > n - 3 ? (k - n + 3) * .045 : 0); rod(g, pt(i), pt(i + 1), w(i), U, 7, true, w(i + 1)); }
          rod(g, pt(n), [pt(n)[0] - .3, pt(n)[1] + .36, 0], .13, U, 6, true, .02); /* punta dell'uncino */
          const F = [0, C[1] - q + .15]; for (const s of [-1, 1]) { for (const z of [-1, 1]) rod(g, [F[0], F[1], 0], [s * 1.9, y + .2, z * R * .98], .06, INK, 4, false); rod(g, [s * 1.9 - .12, y, 0], [s * 1.9 + .12, y, 0], R * 1.045, H(0xf6bf2a), 12, false); }
          rod(g, [-l, y, 0], [l, y, 0], R, T, 12, false); for (const s of [-1, 1]) { rod(g, [s * (l - .28), y, 0], [s * l, y, 0], R * 1.08, Q.shade(T, .8), 12); const N = 12; for (let i = 0; i < N; i++) { const a = i / N * PI2, b = (i + 1) / N * PI2, u = [s * (l + .02), y + Math.cos(a) * R * .88, Math.sin(a) * R * .88], v = [s * (l + .02), y + Math.cos(b) * R * .88, Math.sin(b) * R * .88]; if (s > 0) g.tri([s * (l + .02), y, 0], u, v, INK); else g.tri([s * (l + .02), y, 0], v, u, INK); } }
        });
        for (const o of mezzi.pozzoPetrolio || []) { const ph = o.x; anima(o.x, o.z, 7, trave, t => M.mul(M.trs(o.x, o.y + 4.2, o.z, o.yaw), M.trs(0, 0, 0, 0, .3 * Math.sin(t * 1.5 + ph)))); }
        const gru = (o, ph) => {
          const m = t => { const y = o.yaw + Math.PI + 1.05 * Math.sin(t * .19 + ph), s = Math.sin(y), c = Math.cos(y); return [y, o.x + c * .5 + s * 8.6, o.z - s * .5 + c * 8.6, 3.1 + 1.9 * Math.sin(t * .43 + ph)]; }, H0 = o.y + 1.2;
          anima(o.x, o.z, 14, torretta, t => M.trs(o.x, H0, o.z, m(t)[0])); anima(o.x, o.z, 14, cavo, t => { const q = m(t); return M.trs(q[1], H0 + 11.6, q[2], 0, 0, 0, 1, q[3], 1); }); anima(o.x, o.z, 14, carico, t => { const q = m(t); return M.trs(q[1], H0 + 11.6 - q[3], q[2], q[0] + .35 * Math.sin(t * .5 + ph)); });
        };
        for (const fr of [.073, .701]) if (mark('autogru', fr, [6, 9, 13, 17])) { spazioGru(last); gru(last, fr * 50); }
        for (const o of mezzi.autogru || []) gru(o, 1);
        for (const fr of [.784]) pompaPetrolio(fr);
        const ruspa = parte(g => {
          const c = CANTIERE, d = Q.shade(c, .8); for (const s of [-1, 1]) S.cingolo(g, s, 1.15, 1.5, 1, .62); g.box(0, .45, 0, 1.75, .5, 3.4, INK).box(0, .9, .95, 1.5, .95, 1.9, c).frus(0, 1.85, .95, 1.5, 1.9, 1.25, 1.6, .16, c); for (let i = 0; i < 5; i++) { g.box(0, 1.05 + i * .15, 1.92, 1.2, .07, .06, INK); for (const s of [-1, 1]) g.box(s * .76, 1.15, .4 + i * .24, .05, .5, .12, INK); }
          rod(g, [.4, 1.9, .9], [.4, 2.75, .9], .1, H(0x33363d), 7); g.cone(-.35, 2, .8, .16, .16, .35, 7, INK); cabina(g, 0, 1, -.8, 1.55, 1.9, 1.5, c); for (const s of [-1, 1]) g.box(s * 1.15, 1.05, -.1, .6, .08, 2.9, d);
          /* lama concava con spigolo, bracci e pistoni; ripper dietro */
          const P = [[0, 3.05], [.25, 2.82], [.75, 2.72], [1.2, 2.8], [1.5, 2.98]]; for (let i = 0; i < 4; i++) { const [a, z0] = P[i], [b, z1] = P[i + 1]; g.quad([-1.95, a, z0], [1.95, a, z0], [1.95, b, z1], [-1.95, b, z1], i ? c : H(0xd5d8da)).quad([1.95, a, z0 - .14], [-1.95, a, z0 - .14], [-1.95, b, z1 - .14], [1.95, b, z1 - .14], d); } g.box(0, 1.46, 2.9, 3.9, .1, .22, d); for (const s of [-1, 1]) { g.box(s * 1.95, 0, 2.86, .1, 1.5, .5, d); rod(g, [s * 1.6, .45, .2], [s * 1.6, .45, 2.75], .13, c, 4); pistone(g, [s * .6, 1.5, 1.7], [s * .6, .95, 2.7], .1); }
          g.box(0, .7, -2.05, 1.6, .3, .5, d); for (const x of [-.6, 0, .6]) { g.box(x, .1, -2.2, .16, .9, .25, H(0x33363d)); rod(g, [x, .15, -2.2], [x, -.1, -1.95], .09, STEEL, 4, true, .02); }
        });
        giro(.313, ruspa, 7, .5); giro(.762, ruspa, 7, .45);
        /* scintille dei saldatori sulle condotte */
        const lampo = parte(g => g.box(0, 0, 0, .5, .5, .5, H(0xdff2ff), 1)); giunti.forEach((c, i) => { if (i % 3 === 2) return; const f = i * .37 + .1; anima(c[0], c[2], 4, lampo, t => { const on = Math.sin(t * .9 + f * 90) > 0 && Math.sin(t * 61 + f * 7) * Math.sin(t * 37) > .1; const s = on ? .6 + .7 * Math.abs(Math.sin(t * 83)) : .001; return M.trs(c[0], c[1], c[2], t * 9, 0, 0, s); }); });
      } else if (PORTO) {
        const mul = parte(g => S.muletto(g)), cam = parte(g => S.camion(g, r)); giro(.1, mul, 7, .5); giro(.4, mul, 7, .6); giro(.66, cam, 7, .3); giro(.88, mul, 7, .55);
        for (const [o, h] of [[-W - 22, 0], [W + 24, 2], [-W - 50, 1]]) if (o > -U1 + 8 && o < U2 - 8) { const c = F(.5, o), k = parte(g => S.rimorchiatore(g)); anima(c[0], c[1], 9, k, t => M.trs(c[0], YW + .1 * Math.sin(t * 1.1 + h), c[1], p[iA].th + Math.PI / 2 + (h & 1 ? Math.PI : 0), .02 * Math.sin(t * .8 + h), .03 * Math.sin(t * 1.3 + h), .8)); }
      } else if (SAND) {
        for (const fr of [.2, .42, .69]) pompaPetrolio(fr);
        pompaVento(.32); pompaVento(.84);
        for (let i = 0; i < 26; i++) { const s = i & 1 ? 1 : -1, t = r(), o = s * (W + 9 + r() * 22), q = F(t < .5 ? -.12 - r() * .35 : 1.12 + r() * .35, o), n = i % 9 === 4 ? 'tenda' : 'palma'; if (free(q[0], q[1], I[n].r * .6) && fits(n, q[0], q[1], 0)) put(n, q[0], q[1], r() * 6); }
      } else {
        const tra = parte(g => S.trattore(g, r)); giro(.24, tra, 8, .3); giro(.52, tra, 8, .34); giro(.74, tra, 8, .3); pompaVento(.18); pompaVento(.6); pompaVento(.95);
      }
      if (!PORTO && !GAS) { /* canne e sassi sulle rive */
        const g = new Q.Geo(); VP.forEach((a, e) => { const b = VP[(e + 1) % VP.length], n = planes[e]; for (let k = 0; k < 6; k++) { const u = r(), x = Q.lerp(a[0], b[0], u) + n[0] * (.6 + r()), z = Q.lerp(a[1], b[1], u) + n[1] * (.6 + r()); if (edge(x, z) < 2.4) continue; g.at(x, ground(x, z), z); if (k < 4) for (let j = 0; j < 5; j++) g.cone((r() - .5) * 1.5, -.2, (r() - .5) * 1.5, .09, 0, 1 + r() * .9, 3, SAND ? H(0x7f9a4a) : H(0x5f8a3f)); else g.cone(0, -.3, 0, .7, .4, .8, 6, SAND ? H(0xb9653d) : H(0xa8a294)); g.m = null; } }); push(g);
      }
    }

    /* ---- cartelli stradali e oggettini sul ciglio: si buttano giu' passandoci sopra ---- */
    {
      const GRANDI = /curva|pericolo|salto|limite|direzione/, reti = {}, metti = (n, s, off, giraY = Math.PI, bordo = .5, rag = .5) => {
        const c = at(s), x = c.x - c.tz * off, z = c.z + c.tx * off; if (GAS && n !== 'paletto' && n !== 'conetto' && collina(x, z) > .05 || pitD(x, z) < 1.6 || edge(x, z) < bordo || sulSalto(s, 2) || !libero(x, z, rag)) return false;
        if (!reti[n]) reti[n] = parte(g => { g.at(0, 0, 0, 0, GRANDI.test(n) ? 1.45 : 1.2); PR[n](g, r); }); props.push({ x, y: ground(x, z) + (GAS && off * off < (W + 2) ** 2 ? lift(off) : 0), z, yaw: c.th + giraY, k: K, mesh: reti[n] }); placed.push([x, z, 1.1]); return true;
      };
      for (const j of jumps) for (const d of [58, 30]) for (const s of [-1, 1]) metti('salto', j.s - d, s * (W + 2.4));
      metti('limite', 34, -W - 2.4); metti('direzione', 62, W + 3); metti('limite', L * .55, W + 2.4); metti('direzione', L * .47, -W - 3);
      for (let i = 0; i < N; i++) { /* prima di ogni curva stretta: pericolo; lungo l'esterno: frecce */
        const k = kn[i], k0 = kn[ix(i - 1)]; if (Math.abs(k) < .019 || Math.abs(k0) >= .019) continue;
        const t = Math.sign(k); metti('pericolo', (i - 9) * ds, W + 2.4); /* off positivo = destra; curva a sinistra (k > 0) = esterno a destra */
        for (let j = 2; j < 15; j += 3) if (Math.abs(kn[ix(i + j)]) > .0155 && Math.sign(kn[ix(i + j)]) === t) metti(t > 0 ? 'curvaS' : 'curvaD', (i + j) * ds, t * (W + 2.6));
      }
      const V = { maestrale: ['cono', 'cono', 'barile', 'cassa', 'gomme', 'transenna'], scirocco: ['bariler', 'gomme', 'teschio', 'cassa', 'bariler'], tramontana: ['cono', 'lavori', 'transenna', 'bariler', 'barile', 'gomme', 'cassa', 'tanica', 'ossetti', 'assi', 'ossetti', 'tanica'], libeccio: ['balletta', 'balletta', 'zucche', 'bidoni', 'cassa', 'posta'] }[id];
      for (let s = 20; s < L - 10; s += GAS ? 9 + r() * 8 : 17 + r() * 14) { const n = V[r() * V.length | 0], o = (r() < .5 ? -1 : 1) * (W + 1.9 + r() * 2.2), m = n === 'cono' || n === 'balletta' ? 3 : n === 'barile' || n === 'bariler' ? 2 : 1; for (let j = 0; j < m; j++) metti(n, s + j * 2.3, o + (r() - .5) * .8, n === 'balletta' ? r() * 6 : Math.PI + (r() - .5) * .5); }
      for (let s = 12; s < L; s += 26) for (const o of [-1, 1]) metti('paletto', s, o * (W + 1)); for (let s = 100; s < L; s += 100) metti('pietra', s + 6, W + 1.6);
      if (GAS) { /* staccionate leggere, dentro e fuori dalle curve: cedono all'urto. Fitte all'interno della curva della scorciatoia e tra la strada e il laghetto */
        for (let s = 12; s < L - 8; s += 4.7) { const k = kn[ix(Math.round(s / ds))], f = s / L, l = Math.sign(k); if (Math.abs(k) > .0085) { if (nz(s / 44, 9) > .33) metti('staccionata', s, l * (W + 4.4)); if (nz(s / 40, 21) > .5) metti('staccionata', s, -l * (W + 1.9)); } }
        const inS = inn_(rampette[0]); for (let s = L * .635; s < L * .945; s += 4.7) { const f = s / L; if (f < .745 && nz(s / 26, 5) > .3) metti('staccionata', s, inS * (W + 1.9)); else if (f > .8) { const R = rampette[0], q = pos(s, inS * (W + 1.9)), dx = q[0] - R.x, dz = q[2] - R.z, a = dx * R.sn + dz * R.cs, b = dz * R.sn - dx * R.cs; if (a < -14 || Math.abs(b) > 4.6) metti('staccionata', s, inS * (W + 1.9), Math.PI, .5, -2.4); } } /* resta aperto dove si imbocca la rampetta e dove si rientra */
        /* coni piccoli: gruppetti sul ciglio, e ogni tanto uno o due sul bordo dell'asfalto */
        for (let s = 26, i = 0; s < L - 12; s += 21 + nz(s, 3) * 16, i++) { const l = i % 2 ? 1 : -1, n = 2 + i % 3, dentroS = i % 3 === 1; for (let j = 0; j < n; j++) metti('conetto', s + j * 1.9 + nz(s + j, 7), l * (dentroS ? W - .9 + j * .35 : W + .5 + nz(j * 3.1, s) * 1.6), j * 1.3, dentroS ? -1.3 : .2); }
      }
    }

    /* ---- la strada nell'ambiente: rattoppi, binari, sabbia e paglia sull'asfalto ---- */
    {
      const g = new Q.Geo(), via = s => !sulSalto(s, 6 + 1e-9) && !salti.some(v => ((s - v.S0) % L + L) % L >= L - 8) && s > 6 && s < L - 32;
      const macchia = (s, o, l, w, c, dy = .035) => { const n = Math.max(1, Math.round(l / 3)); for (let i = 0; i < n; i++) g.quad(pos(s + l * i / n, o - w / 2, dy), pos(s + l * i / n, o + w / 2, dy), pos(s + l * (i + 1) / n, o + w / 2, dy), pos(s + l * (i + 1) / n, o - w / 2, dy), c); };
      const lingua = (s, side, l, f, c, dy = .075) => { const n = 8, q = []; for (let i = 0; i <= n; i++) q.push(W - f * Math.sin(Math.PI * i / n) * (.8 + r() * .3)); for (let i = 0; i < n; i++) { const a = s + l * i / n, b = s + l * (i + 1) / n; for (const [e, e1, y, y1] of [[0, W, dy, dy], [W, W + 1.2, dy, .12], [W + 1.2, W + 2.6, .12, .03]]) g.quad(pos(a, side * (e || q[i]), y), pos(a, side * e1, y1), pos(b, side * e1, y1), pos(b, side * (e || q[i + 1]), y), Q.shade(c, .98 + r() * .03)); } };
      const N1 = L / 13 | 0; for (let i = 0; i < N1; i++) {
        const s = 8 + r() * (L - 56), o = (r() - .5) * W * 1.5; if (!via(s) || !via(s + 9)) continue;
        if (!FARM && i % 3 === 0) macchia(s, o, 3 + r() * 5, 2 + r() * 2.4, Q.shade(D.road, r() < .5 ? .86 : 1.1));
        if (PORTO && i % 4 === 1) { const q = pos(s, o, .04); for (let k = 0; k < 9; k++) { const a = k / 9 * PI2, b = (k + 1) / 9 * PI2; g.tri(q, [q[0] + Math.cos(a) * .8, q[1], q[2] + Math.sin(a) * .8], [q[0] + Math.cos(b) * .8, q[1], q[2] + Math.sin(b) * .8], k & 1 ? H(0x6c727b) : H(0x5f656e)); } }
        if (!PORTO && i % 3) lingua(s, r() < .5 ? -1 : 1, 5 + r() * 8, .8 + r() * 1.7, SAND || GAS ? D.flat2 : D.flat);
        if (FARM && i % 2) macchia(s, o, 1 + r() * 2, .4 + r() * .8, H(0xe6cb7a), .045);
      }
      if (FARM) for (const o of [-W * .62, -W * .36, W * .36, W * .62]) for (let s = 6; s < L - 44; s += 4) if (via(s) && via(s + 4)) macchia(s, o, 4, .75, Q.shade(D.road, .9), .03); /* solchi delle ruote */
      if (PORTO) for (const s0 of [L * .27, L * .52, L * .93]) for (const d of [0, 1.5]) { if (!via(s0)) continue; for (let o = -W - 11; o < W + 11; o += 2) { if (!d && Math.abs(o) > W + 1) { const q = lato(Math.round(s0 / ds), o); placed.push([q[0], q[1], 2]); } g.quad(pos(s0 + d, o, .05), pos(s0 + d, o + 2, .05), pos(s0 + d + .14, o + 2, .05), pos(s0 + d + .14, o, .05), H(0xaab1b8)).quad(pos(s0 + d - .22, o, .04), pos(s0 + d - .22, o + 2, .04), pos(s0 + d, o + 2, .04), pos(s0 + d, o, .04), INK); } }
      push(g, true);
    }

    const dress = DRESS[id];    for (const o of dress.one) {
      if (!mark(o[0], o[1])) continue;
      if (o[0] === 'fiaccola') { const c = last, m = FUOCO || (FUOCO = parte(g => g.cone(0, 0, 0, .5, .95, .9, 7, H(0xffd23a), 1).cone(0, .9, 0, .95, .5, 1.2, 7, H(0xff8a22), 1).cone(0, 2.1, 0, .5, 0, 1.5, 7, H(0xe8361c), 1))); anim.push({ x: c.x, z: c.z, r: 4, f: t => ({ mesh: m, m: Q.M.trs(c.x, c.y + 12.8, c.z, t * 2, .1 * Math.sin(t * 5), .12 * Math.sin(t * 3.7), 1 + .12 * Math.sin(t * 17), 1 + .28 * Math.sin(t * 11 + c.x), 1) }) }); }
      if (o[0] === 'compressori') { const c = last, m = parte(g => palla(g, 0, 0, 0, .8, H(0xf4efe6), 6, 4)), s = Math.sin(c.yaw), k = Math.cos(c.yaw); for (let i = 0; i < 6; i++) { const lx = (i % 3 - 1) * 4.5, x = c.x + k * lx - s * 1.6, z = c.z - s * lx - k * 1.6; anim.push({ x, z, r: 6, f: t => { const u = (t * .22 + i * .31) % 1; return { mesh: m, m: Q.M.trs(x + u * 2.6, c.y + 8.6 + u * 5, z + u * 1.2, i + u * 2, 0, 0, Math.sin(Math.PI * Math.min(1, u * 1.15 + .02)) * (.6 + u) + .001) }; } }); } }
    }

    if (PORTO) { /* piazzali: file di container alte quanto permette la vista sulla strada */
      let row_ = 0;
      const stacks = [];
      for (let z = bounds.minZ + 14; z < qz - 15; z += CW + .2) {
        if (++row_ % 5 === 0) { z += 5.5; continue; }
        let n = 0;
        for (let x = bounds.minX + 16; x < qx - 21; x += CP + .5) {
          if (++n % 4 === 0) { x -= CP * .35; continue; }
          if (nz(x / 48 + 4, z / 48) < .36) continue;
          const e = edge(x, z); if (e < 3.3 || e > 78 || !free(x, z, 5)) continue;
          let ok = true, cap = Math.min(4, 1 + (nz(x / 22, z / 9 + 40) * 3.4 + r() * 1.3 | 0));
          const C = []; for (const u of [-1, -.5, 0, .5, 1]) for (const v of [-1, 1]) C.push([x + u * CP / 2, z + v * CW / 2]);
          for (const q of C) if (edge(q[0], q[1]) < 3.3) { ok = false; break; } if (!ok) continue;
          while (cap > 0 && C.some(q => !clear(q[0], q[1], cap * CH))) cap--;
          const g = cell(x, z);
          if (!cap || r() < .1) { const y = .05, a = CP / 2, b = CW / 2; g.quad([x - .08, y, z - b], [x - .08, y, z + b], [x + .08, y, z + b], [x + .08, y, z - b], WHITE); for (const s of [-1, 1]) g.quad([x - a, y, z + s * b - .08], [x - a, y, z + s * b + .08], [x + a, y, z + s * b + .08], [x + a, y, z + s * b - .08], WHITE).quad([x + s * a - .08, y, z - b], [x + s * a - .08, y, z + b], [x + s * a + .08, y, z + b], [x + s * a + .08, y, z - b], WHITE); continue; }
          const da = g.v.length; g.at(x - 3.09, 0, z); for (let k = 0; k < cap; k++) container(g, k * CH, pick(CC, r), k === cap - 1, k < cap - 1);
          g.at(x + 3.09, 0, z); const own = mio(g), m = Math.max(1, cap - (own() < .4 ? 1 : 0)); for (let k = 0; k < m; k++) container(g, k * CH, pick(CC, own), k === m - 1, k < m - 1, false); g.m = null; rifila(g, da); /* il secondo della coppia, a volte una fila piu' basso */
          solidBox(x, z, CP / 2, CW / 2, 0); stacks.push([x - 3.5, z, 2.6], [x + 3.5, z, 2.6]);
        }
      }
      placed.push(...stacks);
    }

    let crop = () => 0;
    if (FARM) { /* appezzamenti: 1 prato falciato, 2 grano, 3 arato, 4 ortaggi */
      const PX = 58, PZ = 46, ty = [0, 1, 2, 3, 2, 4, 3, 2, 1, 4], hash = (a, b) => (nz(a * 7.3 + 100, b * 5.9 + 60) * 997 | 0);
      crop = (x, z) => ty[hash(Math.floor(x / PX), Math.floor(z / PZ)) % ty.length];
      for (let I0 = Math.floor(bounds.minX / PX); I0 <= bounds.maxX / PX; I0++) for (let J0 = Math.floor(bounds.minZ / PZ); J0 <= bounds.maxZ / PZ; J0++) {
        const h = hash(I0, J0), t = ty[h % ty.length]; if (!t) continue; const alt = h & 1, sw = t === 1 ? 4.5 : t === 4 ? 2.6 : 3, sl = 6, A = (alt ? PZ : PX) - 4, B = (alt ? PX : PZ) - 4;
        for (let i = 0; (i + 1) * sw <= A; i++) for (let j = 0; (j + 1) * sl <= B; j++) {
          const lx = 2 + i * sw, lz = 2 + j * sl, C = (u, v, y) => { const x = I0 * PX + (alt ? lz + v : lx + u), z = J0 * PZ + (alt ? lx + u : lz + v); return [x, ground(x, z) + y, z]; }, m = C(sw / 2, sl / 2, 0), e = edge(m[0], m[2]);
          if (e < 5 || e > 66 || m[0] < bounds.minX + 4 || m[2] < bounds.minZ + 4 || m[0] > bounds.maxX - 4 || m[2] > bounds.maxZ - 4 || !free(m[0], m[2], 1.6)) continue;
          const g = cell(m[0], m[2]), q = (a, b, c, d, col) => alt ? g.quad(d, c, b, a, col) : g.quad(a, b, c, d, col);
          if (t === 2 || t === 4) {
            const y = t === 2 ? .85 + r() * .15 : .4, w = t === 2 ? sw * .86 : sw * .5, c = t === 2 ? Q.mix(H(0xe0b84a), H(0xecca66), r()) : i % 3 ? H(0x4f8f45) : H(0x86a84a), c2 = Q.shade(c, .82), s = t === 2 ? sl : sl * .94;
            if (t === 4) q(C(0, 0, .06), C(0, sl, .06), C(sw, sl, .06), C(sw, 0, .06), H(0x8b6a48));
            q(C(0, 0, y), C(0, s, y), C(w, s, y), C(w, 0, y), c); q(C(0, 0, 0), C(0, s, 0), C(0, s, y), C(0, 0, y), c2); q(C(w, 0, 0), C(w, 0, y), C(w, s, y), C(w, s, 0), c2); q(C(0, 0, 0), C(0, 0, y), C(w, 0, y), C(w, 0, 0), c2); q(C(0, s, 0), C(w, s, 0), C(w, s, y), C(0, s, y), c2);
          } else q(C(0, 0, .07), C(0, sl, .07), C(sw, sl, .07), C(sw, 0, .07), t === 1 ? (i & 1 ? H(0x9cc45e) : H(0x86b24e)) : (i & 1 ? H(0x7f5c3f) : H(0x936d4b)));
        }
      }
    }

    for (let i = 0; i < N; i += Math.max(1, Math.round(dress.step / ds))) for (const s of [-1, 1]) {
      if (r() > .72) continue;
      const n = choose(dress.near, r), o = I[n], q = row(i, s * (W + (o.b || o.c ? 3.4 : 1.6) + o.r * .8 + r() * r() * 15)), yaw = flank[n] ? p[i].th : r() * PI2;
      if (crop(q[0], q[2]) < 2 && free(q[0], q[2], o.r) && fits(n, q[0], q[2], yaw)) put(n, q[0], q[2], yaw);
    }
    for (let i = 0, t = 0; i < dress.n && t < dress.n * 9; t++) {
      const x = Q.lerp(bounds.minX + 14, bounds.maxX - 14, r()), z = Q.lerp(bounds.minZ + 14, bounds.maxZ - 14, r()), n = choose(dress.far, r), e = edge(x, z), yaw = PORTO ? (r() * 4 | 0) * Math.PI / 2 : r() * PI2;
      if (e < 6 || e > 66 || crop(x, z) > 1 || !free(x, z, I[n].r) || !fits(n, x, z, yaw)) continue;
      if (n === 'steccato' && e < LIM - W + 3) continue;
      put(n, x, z, yaw); i++;
    }
    if (GAS) { /* cespugli secchi che il vento fa rotolare: ognuno ha un percorso libero che attraversa la pista. Non urtano le auto */
      const RT = .8, palla1 = parte(g => { const q = Q.rng(5); for (let i = 0; i < 17; i++) { const a = q() * PI2, b = q() * Math.PI, R0 = RT * (.55 + q() * .45), u = [Math.cos(a), 0, Math.sin(a)], v = [-Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], n = 9, arco = 4 + q() * 2.3, P = k => { const t = k / n * arco, e = R0 * (1 + .12 * Math.sin(t * 3 + i)); return [0, 1, 2].map(j => (u[j] * Math.cos(t) + v[j] * Math.sin(t)) * e); }, c = Q.mix(H(0x8a6a3e), H(0xc9a566), q()); for (let k = 0; k < n; k++) { rod(g, P(k), P(k + 1), .032, c, 3, false); if (k % 3 === 1) { const s = P(k); rod(g, s, s.map(z => z * (1.18 + q() * .12)), .022, c, 3, false); } } } });
      for (let i = 0, t = 0; i < 22 && t < 1400; t++) {
        const s0 = (t * .618 % 1) * L, c = at(s0), dir = .9 + (r() - .5) * 1.5, sx = Math.sin(dir), cz = Math.cos(dir), M = 19 + r() * 14, jo = (r() - .5) * 14, Y = [], saltoQui = sulSalto(s0, 14); if (saltoQui) continue; let va = true;
        for (let u = -M; u <= M && va; u++) { const x = c.x + sx * (u + jo), z = c.z + cz * (u + jo), e = edge(x, z), y = ground(x, z) + (e < 2.3 ? lift(W + Math.max(-W, e)) : 0); if (x < bounds.minX + 6 || z < bounds.minZ + 6 || x > bounds.maxX - 6 || z > bounds.maxZ - 6 || pitD(x, z) < 3 || lago.pitD(x, z) < 1.5 || Y.length && Math.abs(y - Y[Y.length - 1]) > .4 || e > 1 && !libero(x, z, -.9)) va = false; Y.push(y); }
        if (!va) continue; const vel = 4.5 + r() * 2.5, dur = 2 * M / vel, giro = dur + 12 + r() * 16, ph = r() * giro, x0 = c.x + sx * (jo - M), z0 = c.z + cz * (jo - M), dove = t => { const q = (t + ph) % giro; return q < dur ? q * vel : -1; }; i++;
        anim.push({ x: c.x, z: c.z, r: 2, tipo: 'cespuglio', dove: t => { const d = dove(t); return d < 0 ? null : { x: (x0 + sx * d) * K, z: (z0 + cz * d) * K }; }, f: t => { const d = Math.max(0, dove(t)), j = Math.min(Y.length - 2, d | 0), y = Q.lerp(Y[j], Y[j + 1], Math.min(1, d - j)), sc = Math.max(.001, Q.smooth(0, 3, d) * (1 - Q.smooth(2 * M - 3, 2 * M, d))), b = Math.abs(Math.sin(d * .42 + ph)) * (.5 + .45 * Math.sin(d * .17 + ph)); return { mesh: palla1, m: Q.M.trs(x0 + sx * d, y + RT * sc * .9 + b, z0 + cz * d, dir + .2 * Math.sin(d * .2), d / RT, 0, sc) }; } });
      }
    }
    for (const g of cells.values()) push(g);

    /* ---- da misure al naturale a misure di gara ---- */
    const inizio = Array.from({ length: 8 }, (_, i) => { const q = start(i); return { x: q.x * K, z: q.z * K, h: q.h, s: q.s * K }; });
    for (const q of p) { q.x *= K; q.y *= K; q.z *= K; q.k /= K; q.line *= K; }
    for (const q of props) { q.x *= K; q.y *= K; q.z *= K; }
    for (const a of anim) { const f = a.f; a.x *= K; a.z *= K; a.r = (a.r || 0) * K; a.f = t => { const o = f(t), m = o.m; for (let i = 0; i < 15; i++) if ((i & 3) < 3) m[i] *= K; return o; }; }
    for (const j of jumps) for (const k of ['s', 'len', 'h', 'hw', 'x', 'z']) j[k] *= K;
    /* p e' gia' ingrandita: seg e locate lavorano direttamente in misure di gara */
    const LG = L * K, dG = ds * K, WG = W * K, LMG = LIM * K, varchi = salti.map(v => ({ s0: v.iA * dG, s1: v.iB * dG, dep: v.J.dep * K, col: v.J.water, petrolio: !!v.J.petrolio, secco: !!v.J.canale }));
    const laguna = lago ? { lago: true, dep: lago.dep * K, col: H(0x46b3bd) } : null;
    return {
      id, def, env: D.env, vista: D.vista === undefined ? VISTA : D.vista, N, L: LG, ds: dG, p, W: WG, LIM: LMG, statics, anim, props, jumps, bounds: Object.fromEntries(Object.entries(bounds).map(([k, v]) => [k, v * K])), minR: minR * K, minSep: minSep * K,
      segnati: segnati.map(o => ({ n: o.n, x: o.x * K, z: o.z * K, via: o.via * K })), /* oggetti del disegno, con quanto sono stati scostati */
      rampette: rampette.map(c => ({ x: c.x * K, z: c.z * K, th: c.th, len: c.len * K, hw: c.hw * K, h: c.h * K })),
      /* rampetta sotto quel punto (o la sabbia battuta subito prima): quota, pendenza, direzione */
      rampetta: rampette.length ? (x, z) => { for (const c of rampette) { const dx = x / K - c.x, dz = z / K - c.z, a = dx * c.sn + dz * c.cs, b = dz * c.sn - dx * c.cs; if (Math.abs(b) <= c.hw + .3 && a > -8 && a <= c.len) return { h: Math.max(0, a / c.len) * c.h * K, sl: a > 0 ? c.h / c.len : 0, th: c.th }; } return null; } : null,
      /* attorno alla scorciatoia: libera = nessun rientro forzato in pista, imbocco = davanti alla rampetta, dove la derapata non segue piu' la strada */
      libera: rampette.length ? (x, z) => { for (const c of rampette) { const dx = x - c.x * K, dz = z - c.z * K, a = dx * c.sn + dz * c.cs, b = dz * c.sn - dx * c.cs; if (Math.hypot(a - Q.clamp(a, -12, 90), b) < 70) return true; } return false; } : null,
      imbocco: rampette.length ? (x, z) => { for (const c of rampette) { const dx = x - c.x * K, dz = z - c.z * K, a = dx * c.sn + dz * c.cs, b = dz * c.sn - dx * c.cs; if (a > -26 && a < c.len * K && Math.abs(b) < 6) return true; } return false; } : null,
      /* sabbia molle tra la rampetta e la strada: chi salta corto, o taglia senza saltare, affonda. Con il nitro acceso ci si passa sopra */
      molle: rampette.length ? (x, z) => { for (const c of rampette) { const dx = x / K - c.x, dz = z / K - c.z, a = (dx * c.sn + dz * c.cs) * K, b = (dz * c.sn - dx * c.cs) * K; if (a > c.len * K && a < 62 && Math.abs(b) < 11) return true; } return false; } : null,
      gas: gas.map(q => q.map(v => v * K)),
      varchi, /* un vuoto per salto, in ordine lungo il giro */
      ramp: (s, off) => { for (const v of salti) { const d = v.inRamp(s / K); if (d >= 0) return v.prof(d) * v.fo(off / K) * K; } return 0; },
      slope: s => { for (const v of salti) if (v.inRamp(s / K) >= 0) return v.slope(s / K); return 0; },
      pit: (x, z) => { const i = salti.findIndex(v => v.pitD(x / K, z / K) < 0); return i >= 0 ? varchi[i] : lago && lago.pitD(x / K, z / K) < 0 ? laguna : null; }, /* il vuoto sotto quel punto */
      start: i => inizio[i],
      at: s => { const f = (((s % LG) + LG) % LG) / dG, i = Math.floor(f); return seg(i % N, f - i); },
      locate: (x, z, hint) => locate(x, z, hint, dG, LMG),
      surf: (x, z, l) => (ground(x / K, z / K) + LIFT * (1 - Q.smooth(W, W + 2.2, Math.abs(l.off) / K))) * K,
      hit: (x, z, rad) => { const h = hit(x / K, z / K, rad / K); if (h) h.over *= K; return h; },
      free() { statics.concat(extra).forEach(Q.R.free); statics.length = extra.length = anim.length = props.length = 0; }
    };
  };
})();