// Schermate e ciclo di gioco. Le regole sono in core.js (senza DOM, provate con Node), il disegno in view.mjs.
import { Music, PRESET, norm, livelloPercussioni, daEnergia, energiaDi, accordo } from './music.mjs';
import * as api from './api.mjs';
import { Scena, TERRE, drawScope, disegnaRiepilogo } from './view.mjs';
import { Ingressi } from './ingressi.mjs';
import { FlussoSensore, sensoreDisponibile } from './sensore.mjs';
import * as archivio from './archivio_ui.mjs';

const core = window.NC.core, { clamp } = core, $ = (id) => document.getElementById(id);
const scegli = (nome) => document.querySelector('input[name=' + nome + ']:checked').value;
const memoria = { leggi(k, d) { try { return JSON.parse(localStorage.getItem('talpa.' + k)) ?? d; } catch (e) { return d; } }, scrivi(k, v) { try { localStorage.setItem('talpa.' + k, JSON.stringify(v)); } catch (e) { /* niente memoria: si gioca lo stesso */ } } };
const prova = new URLSearchParams(location.search);     // ?durata=20 e ?calib=14 servono solo alle prove automatiche

const S = { schermata: 'home', fase: 'idle', game: null, comando: null, mente: null, worker: null, flusso: null, music: new Music(), onda: [], ultimoStato: null,
  serie: [], serieT: 0, menteT: 0, riga: null, pronto: null, deriva: null, percN: 0, percTot: 0, conf: null, lezione: null, prev: performance.now(), A: 'P01', B: 'P01' };
window.__S = S;                                          // per le prove automatiche
const scena = new Scena($('mondo')), vol = $('vol');
const ing = new Ingressi({ tela: $('mondo'), tastoMente: $('t-mente'), tastoTurbo: $('t-turbo'), attivo: () => S.schermata === 'gioco', comando: premuto, corsia: () => scena.corsia });

/* ------------------------------------------------------------------ schermate */
function mostra(nome) {
  S.schermata = nome;
  for (const id of ['home', 'gioco', 'fine', 'sensore']) $(id).hidden = id !== nome;
  sistemaScena();
  if (nome === 'home') { vetrina(); recordHome(); }
}
function sistemaScena() {
  const largo = innerWidth > 760;
  scena.centro = S.schermata === 'home' && largo ? 0.5 + 225 / innerWidth : 0.5;
  scena.margineTesto = S.schermata === 'home' && largo ? 470 : 16;
  scena.misura();
  if (S.schermata === 'home' && !largo) scena.yTalpa = innerHeight * 0.16;
}
addEventListener('resize', () => { scena.W = 0; sistemaScena(); if (S.schermata === 'fine') disegnaRiepilogo($('riepilogo'), S.serie); });
const msgHome = (t, cls = '') => { $('home-msg').textContent = t; $('home-msg').className = 'msg ' + cls; };

/* ------------------------------------------------------------------ inizio */
const SPIEGA = {
  tasto1: 'Tieni premuto Spazio per concentrarti, lascialo per rilassarti. La terra ti dice che cosa serve.',
  tasto2: 'Uno guida con le frecce e sceglie la musica. L\'altro ascolta e usa Spazio: premuto è concentrato, lasciato è rilassato.',
  sensore1: 'Il sensore EEG guida quando il segnale è pulito. Quando non lo è, comanda il tasto e la partita continua.',
  sensore2: 'Uno guida e sceglie la musica, l\'altro porta il sensore. Se il segnale si sporca, comanda il tasto e si continua.',
  computer1: 'Una mente simulata segue la musica che scegli tu. Serve a provare il gioco: nessun cervello è misurato.',
};
SPIEGA.computer2 = SPIEGA.computer1;
const TOCCO = matchMedia('(pointer: coarse)').matches;
function spiega() {
  const m = scegli('mente'); let t = SPIEGA[m + scegli('persone')];
  if (TOCCO) t = t.replace('premuto Spazio', 'premuto il tasto grande').replace('usa Spazio', 'usa il tasto grande').replace('con le frecce', 'con il dito');
  $('spiega').textContent = t; recordHome();
}
const chiaveRecord = (c) => [c.durata, c.difficolta, c.persone].join('-');
function recordHome() {
  const r = memoria.leggi('record', {})[[scegli('durata'), scegli('difficolta'), scegli('persone')].join('-')];
  $('record').textContent = r ? 'Il tuo record con queste scelte: ' + r.toFixed(0) + ' m' : '';
}
for (const r of document.querySelectorAll('#scelte input[type=radio]')) r.onchange = () => { memoria.scrivi('scelte', Object.fromEntries(['persone', 'mente', 'durata', 'difficolta'].map((n) => [n, scegli(n)]))); spiega(); };
for (const [n, v] of Object.entries(memoria.leggi('scelte', {}))) { const r = document.querySelector('input[name=' + n + '][value="' + v + '"]'); if (r) r.checked = true; }
if (!sensoreDisponibile()) { const r = document.querySelector('input[value=sensore]'); r.disabled = true; $('l-sensore').title = 'Serve Chrome o Edge su un computer'; if (r.checked) document.querySelector('input[value=tasto]').checked = true; }
for (const id of ['o-tre', 'o-severo']) { $(id).checked = memoria.leggi(id, false); $(id).onchange = () => memoria.scrivi(id, $(id).checked); }
vol.value = memoria.leggi('volume', 0.5); vol.oninput = () => { S.music.setVolume(+vol.value); memoria.scrivi('volume', +vol.value); };

// Un clic e non l'invio del modulo: dentro una cornice isolata (sandbox) l'invio e' vietato e non partirebbe nulla.
$('scelte').onsubmit = (e) => e.preventDefault();
$('avvia').onclick = async () => {
  msgHome('');
  const mente = scegli('mente'), persone = +scegli('persone');
  S.conf = { persone, mente, durata: +(prova.get('durata') || scegli('durata')), difficolta: scegli('difficolta'), severo: $('o-severo').checked, persona: $('o-persona').value, tre: $('o-tre').checked };
  S.conf.musica = persone === 1 && mente !== 'computer' ? 'automatica' : S.conf.tre ? 'tre-cursori' : 'un-cursore';
  try { [S.A, S.B] = await archivio.coppia(persone); } catch (x) { S.A = S.B = 'P01'; }
  if (mente !== 'sensore') { avviaPartita(); return; }
  if (!S.flusso) S.flusso = new FlussoSensore($, { onGioca: () => avviaPartita(), onEsci: () => { S.flusso = null; mostra('home'); } });
  S.flusso.severo = S.conf.severo; S.flusso.apri(); mostra('sensore');
};
$('guida').onclick = () => avviaGuida();
$('apri-archivio').onclick = () => { archivio.aggiorna().catch(() => {}); $('archivio').showModal(); };
$('apri-aiuto').onclick = () => $('aiuto').showModal();
for (const b of document.querySelectorAll('.chiudi')) b.onclick = () => b.closest('dialog').close();

/* ------------------------------------------------------------------ musica */
const CURSORI = ['tempo', 'densita', 'morbidezza'], ETI = { tempo: (v) => Math.round(v) + ' bpm', densita: (v) => Math.round(v * 100) + '%', morbidezza: (v) => Math.round(v * 100) + '%' };
for (const k of CURSORI) $('r-' + k).oninput = (e) => S.music.set({ [k]: +e.target.value });
$('r-energia').oninput = (e) => S.music.set(daEnergia(+e.target.value));
function mostraMusica(b) {
  if ($('musica').hidden) return;
  const p = S.music.p, bene = accordo(p, b) > 0.5;
  if (S.conf.musica === 'tre-cursori') for (const k of CURSORI) { $('r-' + k).value = p[k]; $('v-' + k).textContent = ETI[k](p[k]); }
  else $('r-energia').value = energiaDi(p);
  testo('mus-esito', bene ? 'Musica giusta: si scava meglio' : energiaDi(p) < (b / 0.9 + 1) / 2 ? 'Serve più energia' : 'Serve più calma'); $('mus-esito').classList.toggle('si', bene);
}

/* ------------------------------------------------------------------ partita */
function nuovaPartita(opz) {
  S.game = new core.Partita(opz); S.serie = []; S.serieT = S.menteT = 0; S.ultimoStato = null; S.onda = []; S.pronto = null; S.riga = null; S.percN = S.percTot = 0; S.lezione = null;
  ing.azzera(); scena.pezzi = []; scena.scritte = []; scena.fascia = null; scena.buio = 0;
}
function avviaPartita() {
  const c = S.conf, seme = (Math.random() * 2 ** 31) | 0; fermaWorker();
  nuovaPartita({ durata: c.durata, seme, difficolta: c.difficolta });
  c.sens = c.mente === 'sensore' && !!(S.flusso && S.flusso.src);       // sensore scelto ma mai collegato: e' una partita con il tasto
  const modo = c.sens ? (c.severo ? 'sensore' : 'misto') : c.mente === 'sensore' ? 'tasto' : c.mente;
  S.comando = new core.Comando(modo, S.flusso ? core.pesoProfilo(S.flusso.profilo) : 0);
  S.mente = modo === 'computer' ? new core.Mente(c.persona, seme + 3) : null;
  S.deriva = c.musica === 'tre-cursori' ? new core.Deriva(seme) : null;
  $('badge-sim').hidden = modo !== 'computer'; $('sensore-chip').hidden = !c.sens; $('cofano').hidden = modo === 'tasto';
  $('musica').hidden = c.musica === 'automatica'; $('mus-uno').hidden = c.musica !== 'un-cursore'; $('mus-tre').hidden = c.musica !== 'tre-cursori';
  $('t-mente').hidden = modo === 'computer' || modo === 'sensore';
  $('gioco').classList.remove('guida');
  S.music.set(c.musica === 'automatica' ? daEnergia(0) : PRESET.neutro); suona();
  mostra('gioco'); velo('Pronti…'); S.fase = 'attesa';
  if (modo === 'computer') {
    S.worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
    S.worker.onmessage = daWorker; S.worker.onerror = (e) => velo('Non riesco a far partire la mente simulata.<small>' + (e.message || '') + ' Premi Esc e scegli «Un tasto».</small>');
    S.worker.postMessage({ type: 'avvia', persona: c.persona, seed: seme });
  } else {
    if (S.flusso) { S.worker = S.flusso.worker; if (S.worker) S.worker.onmessage = daWorker; S.flusso.fase = 'gioco'; }
    setTimeout(() => { if (S.fase === 'attesa' && S.schermata === 'gioco') via(); }, 900);
  }
}
function suona() { S.music.stop(); try { S.music.start(+vol.value); } catch (e) { /* senza audio si gioca lo stesso */ } }
function via() { S.fase = 'corsa'; velo(''); annuncia('Via!'); }
function velo(html) { $('overlay').hidden = !html; $('overlay-testo').innerHTML = html; }
function annuncia(t) { const a = $('annuncio'); a.textContent = t; a.classList.remove('si'); void a.offsetWidth; a.classList.add('si'); }
const testo = (id, t) => { const e = $(id); if (e.textContent !== t) e.textContent = t; };

function daWorker(e) {
  const m = e.data;
  if (m.type === 'pronto') S.pronto = m;
  else if (m.type === 'stato') { S.ultimoStato = m; if (S.comando) S.comando.ricevi(m); if (S.fase === 'attesa') via(); }
  else if (m.type === 'onda') { for (const v of m.campioni) S.onda.push(v); if (S.onda.length > 750) S.onda.splice(0, S.onda.length - 750); if ($('cofano').open && S.schermata === 'gioco') drawScope($('scope').getContext('2d'), 280, 150, S.onda, S.ultimoStato); }
}
function fermaWorker() { if (S.worker && !S.flusso) { S.worker.postMessage({ type: 'ferma' }); S.worker.terminate(); } S.worker = null; }

/* ------------------------------------------------------------------ un solo ciclo per tutto */
function ciclo(now) {
  requestAnimationFrame(ciclo);
  const dt = Math.min(0.05, Math.max(0, (now - S.prev) / 1000)); S.prev = now;
  if (S.schermata === 'home' || S.schermata === 'sensore') { muoviVetrina(dt); return; }
  if (S.schermata !== 'gioco' || !S.game) return;
  const i = ing.leggi(S.game.x);
  if (S.fase === 'corsa') passoGioco(dt, i); else if (S.fase === 'guida') passoGuida(dt, i);
  if (S.schermata === 'gioco') disegna(S.fase === 'pausa' ? 0 : dt, i);
}
function passoGioco(dt, i) {
  const g = S.game, c = S.conf, tipo = g.mondo.tipoA(g.profondita + 0.3), b = core.bersaglioTerreno(tipo), pm = S.music.p;
  if (c.musica === 'automatica') { const e = (core.bersaglioTerreno(g.mondo.tipoA(g.profondita + 2)) / 0.9 + 1) / 2, ora = energiaDi(pm); S.music.set(daEnergia(ora + (e - ora) * Math.min(1, dt * 1.5))); }
  else if (c.musica === 'un-cursore') { if (i.musica) S.music.set(daEnergia(clamp(energiaDi(pm) + i.musica * dt * 0.75, 0, 1))); }
  else {
    const k = ing.tasti, v = S.deriva.passo(dt), d = (piu, meno) => ((k.has(piu) ? 1 : 0) - (k.has(meno) ? 1 : 0)) * dt * 0.8;
    S.music.set({ tempo: pm.tempo + (v[0] + d('KeyQ', 'KeyA')) * 80, densita: pm.densita + v[1] + d('KeyW', 'KeyS'), morbidezza: pm.morbidezza + v[2] + d('KeyE', 'KeyD') });
  }
  if (S.mente) { const s = S.mente.passo(dt, norm(S.music.p), 0); S.menteT += dt; if (S.menteT >= 0.1) { S.menteT = 0; S.worker.postMessage({ type: 'mente', u: (s + 1) / 2 }); } }
  const m = S.comando.passo(dt, i.mente);
  const ev = g.passo(dt, { sterzo: i.sterzo, turbo: i.turbo, s: m.s, qualita: m.qualita, motivo: m.motivo, agio: m.agio, accordo: c.musica === 'automatica' ? 0 : accordo(S.music.p, b) });
  S.ora = m; S.serieT += dt;
  if (S.serieT >= 1) {
    S.serieT -= 1; const p = S.music.p, u = g.ultimo, q = S.comando.modo === 'tasto' ? 'pulita' : S.comando.vivo() && S.ultimoStato ? S.ultimoStato.quality : 'scartata';
    S.serie.push({ t: +g.t.toFixed(1), depth_m: +g.profondita.toFixed(2), terrain: u.tipo, state: u.stato, score_b: +m.s.toFixed(3), quality: { pulita: 1, dubbia: 0.5, scartata: 0 }[q], coherence: +u.c.toFixed(3),
      tempo: +p.tempo.toFixed(1), density: +p.densita.toFixed(3), softness: +p.morbidezza.toFixed(3), reason: q === 'pulita' ? '' : m.motivo || (q === 'dubbia' ? 'vicino_soglia' : ''), sensor_weight: S.comando.modo === 'tasto' ? null : +m.peso.toFixed(3) });
    S.percTot++; if (livelloPercussioni(p) > 0) S.percN++;
  }
  reazioni(ev);
  if (ev.includes('fine')) finePartita();
}
function reazioni(ev) {
  for (const e of ev) {
    if (['urto', 'gemma', 'scudo', 'scudo-rotto'].includes(e)) { scena.evento(e, S.game); S.music.effetto(e); if (e === 'urto' && navigator.vibrate) navigator.vibrate(120); }
    if (e === 'zona') { annuncia(core.ZONE[S.game.zona].nome); S.music.effetto('zona'); }
  }
}

const COLORE = (t) => TERRE[t].chiaro;
/** Che cosa deve fare B adesso, detto con il comando che sta usando. */
function invito(b, peso, modo) {
  if (modo === 'computer') return b >= 0.6 ? 'Musica energica' : b > 0.1 ? 'Musica vivace' : b < -0.6 ? 'Musica calma' : b < -0.1 ? 'Musica tranquilla' : 'Musica a metà';
  if (modo === 'sensore' || peso > 0.5) return b >= 0.6 ? 'Concentrati' : b > 0.1 ? 'Concentrati un po\'' : b < -0.6 ? 'Rilassati' : b < -0.1 ? 'Rilassati un po\'' : 'Resta a metà';
  return b >= 0.6 ? 'Tieni premuto' : b > 0.1 ? 'Premi a lungo, lascia poco' : b < -0.6 ? 'Lascia il tasto' : b < -0.1 ? 'Premi poco, lascia a lungo' : 'Premi a piccoli colpi';
}
function disegna(dt, i) {
  const g = S.game, tipo = g.mondo.tipoA(g.profondita + 0.3), b = core.bersaglioTerreno(tipo), m = S.ora || { s: -0.2, peso: 0, qualita: 'pulita' };
  scena.disegna(g, dt, { mente: { s: m.s, bersaglio: b, larghezza: g.diff.larghezza * (1 + (m.agio || 0)), peso: m.peso, disturbo: m.qualita !== 'pulita' }, sterzo: i.sterzo });
  const rest = Math.max(0, Math.ceil(g.durata - g.t));
  testo('h-tempo', Math.floor(rest / 60) + ':' + String(rest % 60).padStart(2, '0')); $('h-tempo').classList.toggle('poco', rest <= 10);
  testo('h-prof', g.profondita.toFixed(0) + ' m'); testo('h-zona', core.ZONE[g.zona].nome); testo('h-gemme', String(g.st.gemme)); $('h-scudo').hidden = !g.scudo;
  if (S.fase === 'guida' || S.lezione) return;
  testo('h-terreno', TERRE[tipo].nome); testo('h-richiesto', invito(b, m.peso, S.comando.modo)); $('consiglio').style.setProperty('--colore', COLORE(tipo));
  mostraMusica(b);
  if (!$('sensore-chip').hidden) statoSensore(m);
  if ($('cofano').open && S.ultimoStato) { const u = S.ultimoStato; testo('c-E', u.E.toFixed(2)); testo('c-rms', u.rms.toFixed(1)); testo('c-hf', (u.hfRatio * 100).toFixed(1) + '%'); }
}
function statoSensore(m) {
  const c = S.comando, severo = c.modo === 'sensore', q = S.ultimoStato && S.ultimoStato.quality, resto = severo ? 'la talpa aspetta' : 'guida il tasto';
  const t = !S.flusso || !S.flusso.profilo || S.flusso.profilo.errore ? 'Sensore non calibrato: guida il tasto' : !c.vivo() ? 'Il sensore non risponde: ' + resto
    : c.pesoMax === 0 ? 'Il sensore non ti riconosce bene: guida il tasto'
    : q !== 'pulita' ? (S.ultimoStato.reason === 'alta_freq' ? 'Muscoli tesi' : S.ultimoStato.reason === 'ampiezza' ? 'Movimento' : 'Segnale disturbato') + ': ' + resto : c.pesoMax < 1 ? 'Guidano insieme sensore e tasto' : 'Guida il sensore';
  testo('sensore-testo', t); $('sensore-chip').classList.toggle('tasto', m.peso < 0.25);
}

/* ------------------------------------------------------------------ vetrina: la talpa gioca da sola dietro la schermata iniziale */
let vet = null;
function vetrina() { fermaWorker(); S.game = null; vet = { g: new core.Partita({ durata: 900, difficolta: 'normale' }), s: -0.5 }; scena.pezzi = []; scena.scritte = []; scena.fascia = null; scena.buio = 0; }
function muoviVetrina(dt) {
  if (vet.g.finita) vetrina();
  const p = core.pilota(vet.g, 1); vet.s += (p.bersaglio - vet.s) * Math.min(1, dt * 1.6);
  if (!scena.quieta) for (const e of vet.g.passo(dt, { sterzo: p.sterzo, s: vet.s })) if (e !== 'urto') scena.evento(e, vet.g);
  scena.disegna(vet.g, dt, { mente: { s: vet.s, bersaglio: core.bersaglioTerreno(vet.g.mondo.tipoA(vet.g.profondita + 0.3)), larghezza: vet.g.diff.larghezza, peso: 0 }, sterzo: p.sterzo });
}

/* ------------------------------------------------------------------ guida: si impara facendo, un gesto alla volta */
const PASSI = [
  { t: TOCCO ? 'Trascina il dito a destra e a sinistra' : 'Muoviti con le frecce ← →', s: 'Guidi tu la talpa', tipo: 'soffice', fatto: (l, g) => { l.min = Math.min(l.min, g.x); l.max = Math.max(l.max, g.x); return l.max - l.min > 0.5; } },
  { t: 'Terra azzurra: lascia il tasto', s: 'Il cerchietto va a sinistra, verso la calma. Quando è nella fascia chiara, la talpa corre', tipo: 'soffice', fatto: (l) => l.bene > 2.5 },
  { t: TOCCO ? 'Terra rossa: tieni premuto il tasto grande' : 'Terra rossa: tieni premuto Spazio', s: 'Il cerchietto va a destra, verso la concentrazione', tipo: 'compatto', fatto: (l) => l.bene > 2.5 },
  { t: 'Terra gialla: premi a piccoli colpi', s: 'Qui serve stare a metà. Tieni il cerchietto nella fascia chiara', tipo: 'medio', fatto: (l) => l.bene > 2.5 },
  { t: 'Schiva le rocce e prendi la gemma', s: 'Un urto ferma la talpa. Una gemma vale 80 punti', tipo: 'soffice', oggetti: true, fatto: (l, g) => g.profondita > l.y + 13 },
];
function avviaGuida() {
  fermaWorker(); S.conf = { persone: 1, mente: 'tasto', musica: 'automatica', durata: 120, difficolta: 'facile' };
  const mondo = new core.MondoGuida(); nuovaPartita({ durata: 3600, seme: 1, difficolta: 'facile', mondo });
  S.comando = new core.Comando('tasto'); S.lezione = { n: -1 }; S.ora = null;
  for (const id of ['badge-sim', 'sensore-chip', 'cofano', 'musica']) $(id).hidden = true; $('t-mente').hidden = false;
  $('gioco').classList.add('guida'); S.music.set(daEnergia(0.1)); suona(); mostra('gioco'); velo(''); S.fase = 'guida'; prossimaLezione();
}
function prossimaLezione() {
  const l = S.lezione, g = S.game; l.n++; l.bene = 0; l.min = l.max = g.x; l.y = g.profondita; l.attesa = 0;
  if (l.n >= PASSI.length) { memoria.scrivi('guida', true); S.fase = 'idle'; S.music.effetto('zona'); velo('Sai giocare!<small>Ora scendi più a fondo che puoi in due minuti.</small>'); setTimeout(() => { if (S.schermata === 'gioco' && S.lezione) { S.lezione = null; avviaPartitaDopoGuida(); } }, 1900); return; }
  const p = PASSI[l.n]; g.mondo.cambia(p.tipo, g.profondita + (l.n ? 1.6 : 0));
  if (p.oggetti) [[-0.35, 5, 'roccia'], [0.4, 7.4, 'roccia'], [-0.1, 9.6, 'gemma'], [0.05, 11.6, 'roccia']].forEach(([x, y, tipo]) => g.mondo._aggiungi({ tipo, x, y: g.profondita + y, rx: tipo === 'gemma' ? 0.07 : 0.13, ry: tipo === 'gemma' ? 0.3 : 0.5 }));
  testo('h-richiesto', p.t); testo('h-terreno', p.s); if (l.n) S.music.effetto('gemma');
}
function avviaPartitaDopoGuida() { S.conf = { persone: 1, mente: 'tasto', musica: 'automatica', durata: +(prova.get('durata') || 120), difficolta: 'facile', persona: 'tipica' }; archivio.coppia(1).then(([a, b]) => { S.A = a; S.B = b; }).catch(() => {}).finally(avviaPartita); }
function passoGuida(dt, i) {
  const g = S.game, l = S.lezione, p = PASSI[l.n], m = S.comando.passo(dt, i.mente); S.ora = m;
  const e = (core.bersaglioTerreno(g.mondo.tipoA(g.profondita + 0.3)) / 0.9 + 1) / 2, ora = energiaDi(S.music.p); S.music.set(daEnergia(ora + (e - ora) * Math.min(1, dt * 1.5)));
  reazioni(g.passo(dt, { sterzo: i.sterzo, turbo: false, s: m.s, qualita: 'pulita' }));
  if (g.ultimo.tipo === p.tipo && g.ultimo.c >= 0.5) l.bene += dt;
  if (p.fatto(l, g)) prossimaLezione();
}

/* ------------------------------------------------------------------ fine */
const STELLA = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 1.8l3.1 6.6 7.1.9-5.2 5 1.3 7.1L12 17.9l-6.3 3.5L7 14.3l-5.2-5 7.1-.9z"/></svg>';
function finePartita() {
  S.fase = 'fine'; S.music.effetto('fine'); const suono = S.music; setTimeout(() => { if (S.fase === 'fine') suono.stop(); }, 1100);
  if (S.flusso) S.flusso.fineGioco(); fermaWorker();
  const g = S.game, st = g.st, c = S.conf, k = S.comando, ks = k.st, ser = S.serie, sens = c.sens, fl = S.flusso, prof = sens ? fl && fl.profilo : S.pronto;
  const media = (q) => (ser.length ? ser.reduce((a, r) => a + r[q], 0) / ser.length : null), num = (id) => ($(id).value === '' ? null : Number($(id).value)), sporco = Math.min(g.t, ks.tSporco + ks.tDubbio);
  const src = sens && fl && fl.src, coer = st.sommaC / (st.tAttivo || 1);
  S.riga = {
    player_a: S.A, player_b: S.B, source: sens ? 'sensore' : 'simulata', seed: g.seme, duration_s: +g.t.toFixed(1), depth_m: +g.profondita.toFixed(2), gems: st.gemme, rocks_hit: st.urti,
    coherent_s: +st.tCoerente.toFixed(1), incoherent_s: +st.tIncoerente.toFixed(1), neutral_s: +st.tNeutro.toFixed(1), artifact_s: +sporco.toFixed(1), quality_pct: +(100 * (1 - sporco / Math.max(g.t, 1e-9))).toFixed(1), score: g.punti(), series: ser,
    app_version: core.CFG.versione, duration_planned_s: g.durata, coherence_mean: +coer.toFixed(3), turbo_s: +st.tTurbo.toFixed(1), dubious_s: +ks.tDubbio.toFixed(1), artifact_amp_s: +ks.tAmpiezza.toFixed(1), artifact_hf_s: +ks.tAltaFreq.toFixed(1), terrain_changes: st.cambiTerreno,
    tempo_mean: ser.length ? +media('tempo').toFixed(1) : null, density_mean: ser.length ? +media('density').toFixed(3) : null, softness_mean: ser.length ? +media('softness').toFixed(3) : null, percussion_pct: S.percTot ? +(100 * S.percN / S.percTot).toFixed(1) : null,
    signal_fs_hz: sens ? (src ? +fl.fs.toFixed(1) : null) : k.modo === 'computer' ? 250 : null, sensor_format: src && ['ascii', 'chords'].includes(src.protocol) ? src.protocol : null, sensor_baud: src ? src.baud : null,
    profile_level: prof && prof.level ? prof.level : null, profile_dprime: prof && Number.isFinite(prof.dprime) ? +prof.dprime.toFixed(3) : null, profile_accuracy: prof && Number.isFinite(prof.accuracy) ? +prof.accuracy.toFixed(3) : null,
    calib_protocol: k.modo === 'computer' ? 'simulata-rapida' : prof && !prof.errore ? 'web-v1-30s' : null, b_sleep_h: num('c-sonno'), b_caffeine_3h: num('c-caffe'), b_fatigue: num('c-stanchezza'),
    b_control: k.modo, sensor_share_pct: sens ? +k.quota().toFixed(1) : null, n_people: c.persone, difficulty: g.difficolta, music_mode: c.musica,
  };
  // record sullo stesso dispositivo, separato per durata, difficolta' e numero di persone
  const rec = memoria.leggi('record', {}), ch = chiaveRecord(c), prima = rec[ch] || 0, nuovo = g.profondita > prima; if (nuovo) { rec[ch] = +g.profondita.toFixed(1); memoria.scrivi('record', rec); }
  mostra('fine');
  const n = g.stelle(); $('f-stelle').innerHTML = STELLA.repeat(3); [...$('f-stelle').children].forEach((s, i) => s.classList.toggle('si', i < n)); $('f-stelle').setAttribute('aria-label', n + ' stelle su 3');
  testo('f-titolo', g.profondita.toFixed(0) + ' metri sotto terra');
  testo('f-record', (prima && nuovo ? 'Nuovo record! Prima era ' + prima.toFixed(0) + ' m.' : prima ? 'Il record è ' + prima.toFixed(0) + ' m.' : 'È il tuo primo record.') + ' Sei arrivato qui: ' + core.ZONE[g.zona].nome + '.');
  testo('f-punti', String(g.punti())); testo('f-coer', Math.round(100 * coer) + '%'); testo('f-gemme', String(st.gemme)); testo('f-urti', String(st.urti));
  $('f-quota-riga').hidden = !sens; testo('f-quota', Math.round(k.quota()) + '%');
  testo('f-consiglio', consiglio(g, k, sens)); $('f-raw').hidden = !(fl && fl.raw && fl.raw.length); $('f-altro').open = false;
  testo('f-dettagli', 'In sintonia ' + Math.round(st.tCoerente) + ' s, fuori ' + Math.round(st.tNeutro + st.tIncoerente) + ' s, fermo per gli urti ' + Math.round(st.tStordito) + ' s. ' +
    (k.modo === 'tasto' ? 'La mente era comandata dal tasto: nessun segnale misurato. ' : 'Segnale non pulito per ' + Math.round(sporco) + ' s (ampiezza ' + Math.round(ks.tAmpiezza) + ' s, muscoli ' + Math.round(ks.tAltaFreq) + ' s, dubbio ' + Math.round(ks.tDubbio) + ' s, nessun dato ' + Math.round(ks.tAssente) + ' s). ') +
    'Nel grafico: la linea è la discesa, i colori sono i terreni, le barre gialle in basso i momenti in sintonia' + (k.modo === 'computer' ? '. Segnale simulato.' : '.'));
  disegnaRiepilogo($('riepilogo'), ser); $('f-ancora').focus({ preventScroll: true }); salva();
}
/** Un solo consiglio: quello che farebbe guadagnare di piu'. */
function consiglio(g, k, sens) {
  const st = g.st, d = g.puntoDebole();
  if (sens && k.quota() < 25 && k.modo === 'misto') return k.pesoMax === 0 ? 'Il sensore non distingue ancora bene i tuoi due stati: riprova la calibrazione con gli elettrodi ben fermi. Intanto il tasto basta per giocare.' : 'Il sensore ha guidato poco: tieni ferma la testa e rilassa la mascella, così il segnale si pulisce.';
  if (st.tStordito > g.t * 0.12) return 'Gli urti ti sono costati ' + Math.round(st.tStordito) + ' secondi. Guarda più in basso e spostati prima.';
  if (d && d.media < 0.6) return 'Il tuo punto debole è la ' + TERRE[d.tipo].nome.toLowerCase() + ': ' + { compatto: 'comincia a concentrarti appena la vedi arrivare.', duro: 'premi a lungo e lascia solo per un attimo.', medio: 'premi a piccoli colpi regolari.', morbido: 'pochi colpi brevi, poi lascia.', soffice: 'lascia andare prima di entrarci.' }[d.tipo];
  if (st.tTurbo < g.t * 0.1) return 'Ottima sintonia. Nei tratti liberi prova a scavare più veloce' + (TOCCO ? '.' : ' con la freccia in giù.');
  return 'Ottima discesa. Prova una difficoltà più alta o una partita più lunga.';
}
async function salva() {
  const m = $('f-salvataggio'); m.className = 'msg'; m.textContent = 'Salvo…'; $('f-riprova').hidden = true;
  try { const id = await api.salvaPartita(S.riga); m.className = 'msg ok'; m.textContent = 'Salvata come partita ' + id + (api.modoAttuale() === 'server' ? ' nel database di questo computer.' : ' in questo browser.'); }
  catch (e) { m.className = 'msg err'; m.textContent = 'Non sono riuscito a salvare: ' + e.message; $('f-riprova').hidden = false; }
}
$('f-riprova').onclick = salva; $('f-raw').onclick = () => S.flusso && S.flusso.scarica();
$('f-ancora').onclick = () => avviaPartita();
$('f-home').onclick = () => { chiudiSensore(); mostra('home'); };
function chiudiSensore() { if (S.flusso) { S.flusso.chiudi(); S.flusso = null; S.worker = null; } }

/* ------------------------------------------------------------------ pausa e tasti singoli */
let primaPausa = 'corsa';
function pausa(si) {
  if (si && !['corsa', 'guida'].includes(S.fase)) return; if (!si && S.fase !== 'pausa') return;
  if (si) { primaPausa = S.fase; S.fase = 'pausa'; } else { S.fase = primaPausa; S.prev = performance.now(); }
  $('pausa').hidden = !si; S.music.pausa(si); ing.azzera(); if (si) $('p-continua').focus(); else if (document.activeElement) document.activeElement.blur();
}
$('b-pausa').onclick = () => (S.fase === 'attesa' || S.fase === 'idle' ? esci() : pausa(true)); $('p-continua').onclick = () => pausa(false); $('p-esci').onclick = esci;
document.addEventListener('visibilitychange', () => { if (document.hidden) pausa(true); });
function esci() { S.fase = 'idle'; $('pausa').hidden = true; velo(''); S.music.stop(); S.lezione = null; fermaWorker(); chiudiSensore(); mostra('home'); }
function premuto(codice) {
  if (codice === 'Escape' || codice === 'KeyP') { if (S.fase === 'pausa') pausa(false); else if (S.fase === 'attesa' || S.fase === 'idle') esci(); else pausa(true); }
  if (codice === 'KeyM') { vol.value = +vol.value ? 0 : 0.5; vol.oninput(); }
  if (codice === 'KeyJ' && S.conf && S.conf.mente === 'computer' && S.worker) S.worker.postMessage({ type: 'mascella', s: 3 });   // prova: un disturbo muscolare finto
}

spiega(); mostra('home'); archivio.aggiorna().catch(() => {});
if (!memoria.leggi('guida', false) && !Object.keys(memoria.leggi('record', {})).length) $('guida').textContent = 'Impara in un minuto';
document.fonts && document.fonts.load('800 20px Grandstander').catch(() => {});
requestAnimationFrame(ciclo);
