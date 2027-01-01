'use strict';
/* Quattroventi - parametri di guida, letti dalla gara a ogni passo e modificabili mentre si gioca */
Q.Tune = (() => {
  const d = (k, name, min, max, step, val, unit = '') => ({ k, name, min, max, step, val, unit });
  const DEF = [
    d('vmax', 'Velocità massima di base', 24, 60, .5, 40.5, 'm/s'),
    d('acc', 'Accelerazione di base', 8, 50, .5, 22.5, 'm/s²'),
    d('yawG', 'Sterzo con un tocco breve', .5, 3, .05, 1.2, 'rad/s'),
    d('yawV', 'Sterzo in tenuta ad alta velocità', .3, 1.5, .05, .8, 'rad/s'),
    d('yawD', 'Sterzo in derapata fuori curva', .3, 2.4, .05, .55, 'rad/s'),
    d('aiuto', 'Aiuto a seguire la curva in derapata', 0, 1, .05, .85, 'x'),
    d('largo', 'Quanto si allarga in derapata', 0, 1.2, .05, .1, 'x'),
    d('slipMax', 'Angolo di derapata', .3, .9, .01, .72, 'rad'),
    d('coda', 'Prontezza del retro in entrata', 3, 16, .1, 5.2),
    d('perno', 'Punto fermo davanti al centro', 0, 4, .1, 2.4, 'm'),
    d('lose', 'Velocità persa derapando', 0, .4, .01, .16, 'x'),
    d('hold', 'Attesa prima della derapata', 0, .5, .01, .12, 's'),
    d('align', 'Prontezza del retro in uscita', 1, 14, .1, 5),
    d('grip', 'Prontezza della rotta in derapata', 1, 16, .1, 8),
    d('charge', 'Carica del nitro in derapata', .02, .5, .005, .16, 'al s'),
    d('block', 'Pausa della carica dopo un urto', 0, 2, .05, .5, 's'),
    d('nitroV', 'Spinta del nitro', .1, .8, .01, .31, 'x'),
    d('nitroT', 'Durata di una tacca di nitro', .3, 3, .05, 1.2, 's'),
    d('nitroA', 'Accelerazione del nitro', 5, 60, 1, 26, 'm/s²'),
    d('rough', 'Velocità fuori strada', .3, 1, .01, .6, 'x'),
    d('wall', 'Velocità persa contro un ostacolo', .1, .95, .01, .55, 'x'),
    d('grav', 'Gravità nei salti', 6, 30, .5, 20, 'm/s²'),
    d('ai', 'Velocità dei rivali', .7, 1.3, .01, 1, 'x'),
    d('lead', 'Anticipo della camera', 0, 1, .01, .22, 's'),
    d('camD', 'Distanza della camera', 50, 150, 1, 116, 'm')
  ];
  const D = {}, P = {};
  for (const e of DEF) D[e.k] = P[e.k] = e.val;
  Object.freeze(D);
  return {
    DEF, P, D,
    set(k, v) {
      const e = DEF.find(x => x.k === k); v = +v;
      if (!e || !isFinite(v)) return false;
      P[k] = Q.clamp(v, e.min, e.max); return true;
    },
    reset() { Object.assign(P, D); },
    text() { return JSON.stringify(P, null, 2); },
    isDefault() { return DEF.every(e => Math.abs(P[e.k] - e.val) < 1e-9); }
  };
})();
