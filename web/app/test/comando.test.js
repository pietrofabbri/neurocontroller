'use strict';
const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/core.js');
const DT = 1 / 60;
/** Fa scorrere il comando per 'sec' secondi; stima(t) da' la stima del sensore ogni mezzo secondo, o null se tace. */
function scorri(k, sec, premuto, stima) {
  let r, n = 0;
  for (let i = 0; i < sec * 60; i++) { if (stima && i % 30 === 0) { const m = stima(n++); if (m) k.ricevi(m); } r = k.passo(DT, premuto); }
  return r;
}
const pulita = (score) => () => ({ score, quality: 'pulita', reason: '' });

test('peso del profilo: affidabile intero, debole a meta\', non affidabile o assente zero (V-12)', () => {
  assert.strictEqual(C.pesoProfilo({ level: 'affidabile', dprime: 2 }), 1);
  assert.strictEqual(C.pesoProfilo({ level: 'debole', dprime: 1 }), C.COMANDO.pesoDebole);
  assert.strictEqual(C.pesoProfilo({ level: 'non affidabile', dprime: 0.2 }), 0);
  assert.strictEqual(C.pesoProfilo(null), 0);
});
test('solo tasto: premuto porta a +1, lasciato a -1, il sensore non conta', () => {
  const k = new C.Comando('tasto');
  assert.ok(scorri(k, 3, true, pulita(-1)).s > 0.95);
  assert.ok(scorri(k, 3, false, pulita(1)).s < -0.95);
  assert.strictEqual(k.quota(), 0);
});
test('misto con segnale pulito: guida il sensore, il tasto quasi non conta', () => {
  const k = new C.Comando('misto', 1), r = scorri(k, 10, true, pulita(-0.8));
  assert.ok(Math.abs(r.s + 0.8) < 0.05, String(r.s)); assert.ok(r.peso > 0.98); assert.ok(k.quota() > 80);
});
test('misto con segnale sporco: peso zero, comanda il tasto e il gioco non si ferma (V-11)', () => {
  const k = new C.Comando('misto', 1); scorri(k, 6, false, pulita(-0.9));
  const r = scorri(k, 3, true, () => ({ score: -1, quality: 'scartata', reason: 'ampiezza' }));
  assert.strictEqual(r.peso, 0); assert.ok(r.s > 0.9, 'il valore del segnale sporco non entra'); assert.strictEqual(r.qualita, 'pulita');
  assert.ok(k.st.tSporco > 2.5 && k.st.tAmpiezza > 2.5);
});
test('misto: anche le stime dubbie non pesano', () => {
  const k = new C.Comando('misto', 1), r = scorri(k, 4, true, () => ({ score: -1, quality: 'dubbia', reason: 'vicino_soglia' }));
  assert.strictEqual(r.peso, 0); assert.ok(r.s > 0.9); assert.ok(k.st.tDubbio > 3);
});
test('misto: sensore muto o staccato, entro pochi secondi comanda il tasto', () => {
  const k = new C.Comando('misto', 1); scorri(k, 5, false, pulita(-0.9));
  const r = scorri(k, 5, true, null);
  assert.strictEqual(k.vivo(), false); assert.strictEqual(r.peso, 0); assert.ok(r.s > 0.9);
  const mai = new C.Comando('misto', 1); assert.ok(scorri(mai, 3, true, null).s > 0.9); assert.strictEqual(mai.quota(), 0);
});
test('misto: profilo debole mescola a meta\', profilo inutile lascia tutto al tasto', () => {
  const d = scorri(new C.Comando('misto', 0.5), 10, true, pulita(-1)); assert.ok(Math.abs(d.peso - 0.5) < 0.02 && Math.abs(d.s) < 0.05);
  const z = new C.Comando('misto', 0); assert.ok(scorri(z, 4, true, pulita(-1)).s > 0.95); assert.strictEqual(z.quota(), 0);
});
test('solo sensore: il segnale sporco resta segnato e non da\' punti', () => {
  const k = new C.Comando('sensore'), r = scorri(k, 2, true, () => ({ score: 1, quality: 'scartata', reason: 'entrambi' }));
  assert.strictEqual(r.qualita, 'scartata'); assert.strictEqual(r.motivo, 'entrambi');
  const p = new C.Partita({ durata: 10, seme: 1 }); p.passo(1, { s: r.s, qualita: r.qualita }); assert.strictEqual(p.profondita, 0);
  assert.strictEqual(scorri(new C.Comando('sensore'), 1, true, null).qualita, 'scartata', 'senza stime non si inventa un segnale');
});
test('il pilota finisce una partita con qualunque sensore: mai ferma, in tutte le difficolta\'', () => {
  const casi = { buono: (b) => ({ score: b, quality: 'pulita', reason: '' }), sporco: () => ({ score: 0.3, quality: 'scartata', reason: 'ampiezza' }), muto: () => null };
  for (const diff of Object.keys(C.DIFFICOLTA)) for (const nome of Object.keys(casi)) {
    const p = new C.Partita({ durata: 60, seme: 11, difficolta: diff }), k = new C.Comando('misto', 1); let i = 0;
    while (!p.finita) { const g = C.pilota(p), m = i % 30 === 0 ? casi[nome](g.bersaglio) : null; if (m) k.ricevi(m);
      const r = k.passo(DT, k.sTasto < g.bersaglio); p.passo(DT, { sterzo: g.sterzo, s: r.s, qualita: r.qualita, motivo: r.motivo, agio: r.agio }); i++; }
    assert.ok(p.profondita > 60, diff + ' ' + nome + ' ' + p.profondita); assert.strictEqual(p.st.tSospeso, 0);
  }
});
test('difficolta\': senza opzione valgono le regole piu\' strette; facile perdona di piu\'', () => {
  assert.strictEqual(new C.Partita({ seme: 1 }).difficolta, 'difficile');
  const c = (d) => C.coerenza('compatto', 0.4, C.DIFFICOLTA[d].larghezza);
  assert.ok(c('facile') > c('normale') && c('normale') > c('difficile'));
  assert.ok(C.DIFFICOLTA.facile.ostacoli < C.DIFFICOLTA.difficile.ostacoli);
});
/** Partita sul mondo della guida, con gli ostacoli dati. */
function inProva(rocce, opz) { const m = new C.MondoGuida(); m.rocce = rocce.map((o, i) => ({ id: i + 1, x: 0, rx: 0.2, ry: 0.4, ...o })); return new C.Partita({ durata: 60, mondo: m, ...opz }); }
const scava = (p, sec) => { const ev = []; for (let i = 0; i < sec * 60; i++) ev.push(...p.passo(DT, { s: -0.9 })); return ev; };
test('scudo: assorbe un urto solo, poi si torna vulnerabili', () => {
  const p = inProva([{ tipo: 'scudo', y: 2 }, { tipo: 'roccia', y: 5 }, { tipo: 'roccia', y: 9 }]), ev = scava(p, 12);
  assert.deepStrictEqual(ev.filter((e) => /scudo|urto/.test(e)), ['scudo', 'scudo-rotto', 'urto']);
  assert.strictEqual(p.st.scudiUsati, 1); assert.strictEqual(p.st.urti, 1); assert.strictEqual(p.scudo, false);
});
test('slancio: cresce in sintonia, da\' velocita\', si azzera con un urto', () => {
  const p = inProva([]); scava(p, 1); const v1 = p.ultimo.vel; scava(p, 14); assert.ok(p.slancio > 0.95 && p.ultimo.vel > v1 * 1.15);
  const q = inProva([{ tipo: 'roccia', y: 6 }]); while (!q.st.urti) scava(q, 0.1); assert.ok(q.slancio < 0.05);
});
test('zone: crescono con la profondita\' e avvisano una volta sola', () => {
  assert.strictEqual(C.zonaA(0), 0); assert.strictEqual(C.zonaA(C.ZONE[2].da), 2); assert.strictEqual(C.zonaA(1e5), C.ZONE.length - 1);
  const p = inProva([]); p.profondita = C.ZONE[1].da - 0.5; assert.strictEqual(scava(p, 3).filter((e) => e === 'zona').length, 1);
});
test('mondo della guida: il terreno cambia solo quando lo dice la lezione', () => {
  const m = new C.MondoGuida(); assert.strictEqual(m.tipoA(500), 'soffice');
  m.cambia('compatto', 8); m.cambia('compatto', 12); assert.strictEqual(m.tipoA(7), 'soffice'); assert.strictEqual(m.tipoA(9), 'compatto'); assert.strictEqual(m.strati.length, 2);
});
test('stelle e punto debole', () => {
  const p = new C.Partita({ durata: 60, seme: 1 }); p.profondita = 30; assert.strictEqual(p.stelle(), 0); p.profondita = 150; assert.strictEqual(p.stelle(), 3);
  assert.strictEqual(p.puntoDebole(), null); p.st.perTipo = { duro: { t: 10, c: 2 }, medio: { t: 10, c: 8 }, soffice: { t: 1, c: 0 } }; assert.strictEqual(p.puntoDebole().tipo, 'duro');
});
