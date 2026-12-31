'use strict';
/* Quattroventi - auto, livree e oggetti: modelli originali */

Q.CARS = [
  { id: 'grillo', name: 'Grillo', desc: 'Utilitaria squadrata: leggera, scatta subito e gira in un fazzoletto.', price: 0,
    stats: { vel: .42, acc: .72, man: .70, vela: .45 } },
  { id: 'cinghiale', name: 'Cinghiale', desc: 'Pick-up alto da terra: robusto, spinge via chi lo affianca.', price: 1500,
    stats: { vel: .58, acc: .58, man: .42, vela: .50 } },
  { id: 'lince', name: 'Lince', desc: 'Berlina da rally: precisa, pronta in ogni curva.', price: 2600,
    stats: { vel: .64, acc: .74, man: .66, vela: .55 } },
  { id: 'toro', name: 'Toro', desc: 'Muscle car dal cofano lungo: tanta spinta, coda che scappa.', price: 3800,
    stats: { vel: .82, acc: .68, man: .38, vela: .68 } },
  { id: 'rondine', name: 'Rondine', desc: 'Coupé sportiva con alettone: velocissima, chiede mani delicate.', price: 5200,
    stats: { vel: .92, acc: .62, man: .54, vela: .55 } },
  { id: 'medusa', name: 'Medusa', desc: 'Cuneo a motore centrale: in derapata riempie il nitro in un attimo.', price: 6800,
    stats: { vel: .76, acc: .66, man: .66, vela: .95 } }
];

Q.LIVERIES = [
  { name: 'Corallo', c1: Q.hex(0xff5a3c), c2: Q.hex(0xf3e9d2) },
  { name: 'Verde mare', c1: Q.hex(0x1fa39a), c2: Q.hex(0xffc53a) },
  { name: 'Limone', c1: Q.hex(0xffc53a), c2: Q.hex(0x23406b) },
  { name: 'Inchiostro', c1: Q.hex(0x2b4a7d), c2: Q.hex(0xff7a4d) },
  { name: 'Calce', c1: Q.hex(0xf4efe2), c2: Q.hex(0x2d7fc1) },
  { name: 'Fico', c1: Q.hex(0x7a4a9c), c2: Q.hex(0xb9dd6a) },
  { name: 'Salina', c1: Q.hex(0xf08fa6), c2: Q.hex(0x3b4660) },
  { name: 'Pineta', c1: Q.hex(0x4f8f3f), c2: Q.hex(0xf6d9a8) }
];

Q.Models = (() => {
  const T = {}, cars = {};
  const W = [1, 1, 1], GLASS = Q.hex(0x141b27), DARK = Q.hex(0x262a33),
    MID = Q.hex(0x4a505c), TYRE = Q.hex(0x1d1f26), RIM = Q.hex(0xd9d4c4), IVORY = Q.hex(0xf5ecd4),
    LAMP = [1, .95, .72], TAIL = [1, .22, .16];

  /* ruote davanti, ruote dietro (fisse nella scocca) e scarico; le forme stanno in carmesh.js */
  const SC = 1.35, FIT = { /* SC: un poco piu' grandi del vero, per leggerle bene dall'alto */
    grillo: { front: [[.73, .31, 1.08], [-.73, .31, 1.08]], rear: [[.73, -1.08], [-.73, -1.08]], exhaust: [[.42, .3, -1.86], [-.42, .3, -1.86]], tubi: [.42] },
    cinghiale: { front: [[.86, .44, 1.34], [-.86, .44, 1.34]], rear: [[.86, -1.34], [-.86, -1.34]], exhaust: [[.5, .42, -2.4], [-.5, .42, -2.4]], tubi: [-.5] },
    lince: { front: [[.8, .34, 1.28], [-.8, .34, 1.28]], rear: [[.8, -1.28], [-.8, -1.28]], exhaust: [[.46, .34, -2.2], [-.46, .34, -2.2]], tubi: [-.46] },
    toro: { front: [[.84, .36, 1.4], [-.84, .36, 1.4]], rear: [[.84, -1.4], [-.84, -1.4]], exhaust: [[.56, .36, -2.4], [-.56, .36, -2.4]] },
    rondine: { front: [[.8, .34, 1.28], [-.8, .34, 1.28]], rear: [[.8, -1.28], [-.8, -1.28]], exhaust: [[.48, .34, -2.2], [-.48, .34, -2.2]] },
    medusa: { front: [[.84, .35, 1.3], [-.84, .35, 1.3]], rear: [[.84, -1.3], [-.84, -1.3]], exhaust: [[.48, .42, -2.26], [-.48, .42, -2.26]], tubi: [.48, -.48] }
  };
  /* materiali dei modelli: colore e tipo (2 e 4 prendono i colori della livrea) */
  const MAT = {
    T1: [W, 2], T1s: [[.8, .8, .83], 2], T2: [W, 4], VE: [GLASS, 0], SC: [DARK, 0], GR: [MID, 0], GO: [TYRE, 0], CE: [RIM, 0],
    ME: [Q.hex(0x9aa3ad), 0], AV: [IVORY, 0], LE: [Q.hex(0xb98a54), 0], LU: [LAMP, 1], CO: [TAIL, 1], AR: [Q.hex(0xf2931e), 0]
  };
  const build = (parts, f) => {
    const g = new Q.Geo();
    for (const id in parts) {
      const v = parts[id][0], f = parts[id][1], col = MAT[id][0], k = MAT[id][1];
      const P = i => [v[i * 3] * SC / 1000, v[i * 3 + 1] * SC / 1000, v[i * 3 + 2] * SC / 1000];
      for (let i = 0; i < f.length; i += 3) g.tri(P(f[i]), P(f[i + 1]), P(f[i + 2]), col, k);
    }
    /* terminali aggiunti: ogni auto ha due scarichi, uno per lato, da cui escono le due fiamme del nitro */
    if (f) for (const x of f.tubi || []) { const e = f.exhaust[0]; g.box(x * SC, (e[1] - .06) * SC, (e[2] + .12) * SC, .13 * SC, .12 * SC, .26 * SC, Q.hex(0x9aa3ad)); }
    return g.mesh();
  };



  /* pedana dell'officina: disco di cemento, cima a y=0 */
  const props = () => {
    const g = new Q.Geo(), n = 32, R = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
    g.cone(0, -.5, 0, 5.2, 5, .5, n, Q.hex(0x3a414c), 0, Q.hex(0x59616d));
    for (let i = 0; i < n; i++) { const a = i / n * 6.28319, b = (i + 1) / n * 6.28319; g.quad(R(a, 4.6, .015), R(b, 4.6, .015), R(b, 4.75, .015), R(a, 4.75, .015), Q.hex(0xd9d4c4)); }
    T.pedana = g.mesh();
  };
  /* gabbiano: corpo e un'ala sola, usata due volte */
  const gull = () => {
    const g = new Q.Geo(), w = Q.hex(0xf7f5ee), d = Q.hex(0x5d6673), a = new Q.Geo();
    g.box(0, -.13, 0, .26, .24, .95, w); g.box(0, -.02, .58, .18, .2, .26, w); g.box(0, .02, .76, .07, .07, .16, Q.hex(0xf2a03a)); g.box(0, -.02, -.62, .3, .05, .34, w);
    /* ala piegata: sale fino al gomito, poi scende all'indietro verso la punta scura */
    const e = Q.hex(0xb4bcc5), wing = (p, c) => { for (let i = 1; i < p.length - 1; i++) { a.tri(p[0], p[i], p[i + 1], c); a.tri(p[0], p[i + 1], p[i], c); } };
    wing([[0, 0, .26], [.72, .2, .34], [.72, .2, -.04], [0, 0, -.2]], w); wing([[.72, .2, .34], [1.3, .1, .02], [1.24, .1, -.2], [.72, .2, -.04]], e); wing([[1.3, .1, .02], [1.66, .02, -.34], [1.24, .1, -.2]], d);
    T.gabbiano = g.mesh(); T.ala = a.mesh();
  };
  T.init = () => {
    if (T.ready) return;
    for (const id in FIT) {
      const c = Q.CARMESH[id], f = FIT[id], up = p => p.map(v => v * SC);
      cars[id] = { body: build(c.body, f), wheel: build(c.wheel), front: f.front.map(up), rear: f.rear.map(up), exhaust: f.exhaust.map(up) };
    }
    Q.CARMESH = null;
    props(); gull();
    T.ready = true;
  };
  T.car = id => cars[id] || cars.grillo;
  return T;
})();
