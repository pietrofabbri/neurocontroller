// Flusso del sensore vero: collegamento -> controllo del segnale -> calibrazione -> gioco o vista dal vivo.
// Segue web/03-pulizia-del-segnale.md (L1) e il protocollo v1 di neurocontroller/protocol.py, con blocchi dimezzati
// (30 s invece di 60 s, 'web-v1-30s'): il d' si stima su meno finestre, quindi e' meno stabile (web/05, sez. 2c).
// NIENTE e' verificato su EEG vero: tutto viene misurato e mostrato. Dati grezzi solo in memoria (V-05),
// scaricabili solo con un clic dell'utente.
import { SerialSource, RateMeter, serialSupported } from './serial.mjs';
import { signalQuality } from './quality.mjs';
import { drawScope } from './view.mjs';

const COMUNE = 'Resta fermo/a, non parlare, non serrare la mascella. Tieni lo sguardo sul punto fisso (il segno + sullo schermo).';
export const BLOCCHI = [
  { key: 'relax_1', ruolo: 'relax', titolo: 'Rilassamento a occhi aperti (1)', durata: 30, istr: COMUNE + ' Respira lentamente: 4 secondi per inspirare, 6 per espirare. Lascia andare i pensieri.' },
  { key: 'focus_1', ruolo: 'focus', titolo: 'Calcolo mentale: sottrazioni (1)', durata: 30, istr: COMUNE + ' Parti da 1000 e sottrai 7 di seguito, a mente (993, 986, 979…). Se sbagli, riparti da dove ricordi. NON dire i numeri ad alta voce.' },
  { key: 'relax_2', ruolo: 'relax', titolo: 'Rilassamento a occhi aperti (2)', durata: 30, istr: COMUNE + ' Come prima: respiro lento, 4 secondi dentro e 6 fuori.' },
  { key: 'focus_2', ruolo: 'focus', titolo: 'Calcolo mentale: moltiplicazioni (2)', durata: 30, problemi: true, istr: COMUNE + ' Compariranno delle moltiplicazioni: calcolale a mente, senza dire il risultato. Non importa se non fai in tempo.' },
];
const TRIM = 4, PAUSA = 6, CHECK_S = 6;   // blocchi di 30 s (dimezzati il 10/10/2026): 26 s utili dopo l'assestamento
// SOLO PER LE PROVE AUTOMATICHE: ?calib=12 accorcia i blocchi (con il sensore vero non si usa).
const CALIB_PROVA = +(new URLSearchParams(typeof location !== 'undefined' ? location.search : '').get('calib') || 0);
const durataBlocco = (b) => (CALIB_PROVA >= 10 ? CALIB_PROVA : b.durata);
const PAUSA_VERA = () => (CALIB_PROVA >= 10 ? 2 : PAUSA);

export function sensoreDisponibile() { return serialSupported(); }

export class FlussoSensore {
  constructor($, { onGioca, onEsci }) {
    this.$ = $; this.onGioca = onGioca; this.onEsci = onEsci;
    this.src = null; this.worker = null; this.fase = 'inizio'; this.raw = []; this.rate = new RateMeter();
    this.checkBuf = []; this.fs = 250; this.adcMax = 1023; this.profilo = null; this.timer = null; this.ultimoStato = null; this.onda = []; this.ultimoDato = 0;
    const el = $;
    el('s-ok').onchange = () => { el('s-collega').disabled = !el('s-ok').checked || !serialSupported(); };
    el('s-collega').onclick = () => { this.$('s-collega').disabled = true; this.collega(); };
    el('s-calibra').onclick = () => this.calibra();
    el('s-gioca').onclick = () => { clearInterval(this.timer); this.fase = 'gioco'; this.onGioca(this); };
    el('s-live').onclick = () => this.vistaLive();
    el('s-scarica').onclick = () => this.scarica();
    el('s-esci').onclick = () => { this.chiudi(); this.onEsci(); };
  }
  msg(t, cls = '') { const m = this.$('s-msg'); m.textContent = t; m.className = 'msg ' + cls; }
  // Si gioca sempre: con il profilo che c'e', o anche senza. Solo la modalita' severa (per la ricerca) chiede un profilo affidabile.
  mostraGioca() {
    const buono = this.profilo && this.profilo.level === 'affidabile', b = this.$('s-gioca');
    b.hidden = !!this.severo && !buono;
    b.textContent = this.profilo && !this.profilo.errore ? 'Gioca' : this.src ? 'Gioca senza calibrare' : 'Gioca senza sensore';
    b.className = this.profilo && !this.profilo.errore ? 'primario' : ''; this.$('s-calibra').className = this.profilo ? '' : 'primario';
  }
  fineGioco() {                                       // la partita aveva preso i messaggi del worker: tornano qui
    this.fase = this.profilo ? 'profilo' : 'pronto-calib'; if (this.worker) this.worker.onmessage = (e) => this.daWorker(e.data);
  }
  mostraBatteria() {
    const b = this.$('s-batt'); b.textContent = '';
    if (navigator.getBattery) navigator.getBattery().then((bt) => {
      b.textContent = bt.charging ? '⚠ Il computer risulta COLLEGATO al caricatore: scollegalo.' : 'Batteria: ' + Math.round(bt.level * 100) + '%, non in carica. ✓';
      this.carica = bt.charging;
    }).catch(() => {});
  }
  apri() {
    this.$('s-ok').checked = false; this.$('s-collega').disabled = true; this.msg(''); this.mostraGioca();
    for (const id of ['s-check', 's-calib', 's-esito', 's-scope', 's-calibra', 's-live', 's-scarica']) this.$(id).hidden = true;
    this.$('s-collega').textContent = 'Collega l\'Arduino'; this.$('s-calibra').textContent = 'Calibra (3 minuti)'; this.$('s-live').textContent = 'Guarda il segnale';
    this.$('s-conn').textContent = serialSupported() ? '' : 'Questo browser non supporta la porta seriale: usa Chrome o Edge sul computer.';
    this.mostraBatteria();
  }
  async collega() {
    if (this.carica) { this.$('s-collega').disabled = false; this.msg('Scollega il caricatore, poi riprova.', 'err'); this.mostraBatteria(); return; }
    clearInterval(this.timer); if (this.src) { try { await this.src._shut(); } catch (e) { /* gia' chiusa */ } this.src = null; } if (this.worker) this.worker.terminate();
    this.checkAll = null; this.profilo = null; this.msg('Cerco il sensore…');
    try {
      this.worker = new Worker(new URL('./worker.mjs', import.meta.url), { type: 'module' });
      this.worker.onmessage = (e) => this.daWorker(e.data);
      this.src = new SerialSource({ protocol: 'auto', channel: +this.$('s-canale').value, onData: (a, t, all) => this.dati(a, t, all), onError: (e) => this.msg('Errore della porta: ' + e.message, 'err'),
        onClose: () => { if (this.fase !== 'chiuso') this.msg('La porta seriale si è chiusa (cavo scollegato?).', 'err'); } });
      await this.src.connect();
    } catch (e) { this.msg(e.name === 'NotFoundError' ? 'Nessuna porta scelta.' : 'Non riesco ad aprire la porta: ' + e.message, 'err'); this.src = null; this.$('s-collega').disabled = false; return; }
    this.$('s-conn').textContent = 'Formato rilevato: ' + this.src.protocol + ' a ' + this.src.baud + ' baud';
    this.fase = 'check'; this.checkBuf = []; this.rate = new RateMeter(); this.raw = []; this.tCheck = performance.now();
    this.$('s-collega').disabled = true; this.$('s-check').hidden = false;
    this.$('s-check').innerHTML = 'Controllo del segnale: stai <b>fermo/a, occhi aperti, a riposo</b> per ' + CHECK_S + ' secondi…';
    this.timer = setInterval(() => this.tickCheck(), 500);
  }
  dati(arr, tMs, all) {
    this.raw.push(arr); this.ultimoDato = tMs;
    if (this.fase === 'check') {
      this.rate.add(arr.length, tMs); for (const v of arr) this.checkBuf.push(v);
      if (all) { this.checkAll = this.checkAll || all.map(() => []); all.forEach((a, c) => { for (const v of a) this.checkAll[c].push(v); }); }
    }
    else if (this.worker && (this.fase === 'calib' || this.fase === 'gioco' || this.fase === 'live')) this.worker.postMessage({ type: 'campioni', data: arr });
    const st = this.src.stats;
    this.$('s-conn').textContent = (st.protocol === 'chords' ? 'Pacchetti: ' + st.packets + ' · persi: ' + st.lost : 'Righe valide: ' + this.src.good + ' · scartate: ' + this.src.bad) + (st.board ? ' · scheda ' + st.board : '');
  }
  tickCheck() {
    const el = this.$('s-check');
    if (this.src.good === 0 && performance.now() - this.tCheck > 3000) {
      const st = this.src.stats, t = st.text.replace(/</g, '&lt;').slice(0, 120);
      el.innerHTML = '<span class="sem bad">nessun dato</span> Tentativi: ' + (st.tried.join(' · ') || '—') + (t ? '; testo ricevuto: «' + t + '»' : '') +
        '. ' + (st.bytes === 0 ? 'Non arriva nulla: porta sbagliata, porta occupata (chiudi il monitor seriale dell\'Arduino IDE) o cavo.' : 'Arrivano byte ma non in un formato riconosciuto (righe di testo con un numero, a 9600 baud; oppure pacchetti C7 7C … 01 a 115200): controlla il firmware caricato.');
      if (this.$('s-collega').disabled) { this.$('s-collega').disabled = false; this.$('s-collega').textContent = 'Ricollega'; this.msg('Dal sensore non arriva nulla. Puoi ricollegarlo o giocare con il tasto.', 'err'); }
      return;
    }
    if (performance.now() - this.tCheck < CHECK_S * 1000) return;
    clearInterval(this.timer);
    const x = this.checkBuf, fsM = this.rate.fs;
    let mx = -Infinity; for (const v of x) if (v > mx) mx = v;
    this.adcMax = mx > 16383 ? 65535 : mx > 4095 ? 16383 : mx > 1023 ? 4095 : 1023;
    const q = signalQuality(x, fsM || 250, 0, this.adcMax);
    const dev = fsM ? Math.abs(fsM - 250) / 250 : 1;
    const probs = q.problems.slice();
    if (!fsM || fsM < 60) probs.push('frequenza di campionamento misurata troppo bassa (' + Math.round(fsM) + ' campioni/s)');
    else if (dev > 0.10) probs.push('frequenza misurata ' + Math.round(fsM) + ' campioni/s, diversa dai 250 attesi: la uso così com\'è, ma verifica il firmware');
    if (this.src.stats.protocol === 'ascii' && this.src.baud <= 19200) probs.push('a ' + this.src.baud + ' baud la porta limita la velocità e i campioni non sono a intervalli regolari: meglio caricare sull\'Arduino lo sketch provaBCI.ino (115200 baud, 250 campioni/s)');
    const grave = !q.ok || !fsM || fsM < 60;
    this.fs = fsM >= 60 ? fsM : 250;
    el.innerHTML = '<div><span class="sem ' + (grave ? 'bad' : probs.length ? 'warn' : 'ok') + '">' + (grave ? 'segnale da sistemare' : probs.length ? 'segnale così così' : 'segnale buono') + '</span></div>' +
      (probs.length ? '<ul>' + probs.map((p) => '<li>' + p + '</li>').join('') + '</ul>' : '') +
      '<details><summary>Numeri del segnale</summary><div class="nota">' + (this.src.stats.protocol === 'chords' ? 'Pacchetti persi ' + this.src.stats.lost + ' su ' + this.src.stats.packets + ' · ' + this.canali() : 'Formato testo, un valore per riga a ' + this.src.baud + ' baud') +
      ' · frequenza ' + Math.round(fsM) + ' campioni/s · deviazione standard ' + q.std.toFixed(1) + ' · sul fondo scala ' + Math.round(100 * q.clipFraction) + '% · rete a 50 Hz ' + q.mainsRatio.toFixed(2) + '. Controllo grossolano: dice se ha senso procedere, non che sia EEG.</div></details>';
    this.fase = 'pronto-calib';
    this.$('s-calibra').hidden = false; this.$('s-calibra').disabled = !fsM;
    this.$('s-scarica').hidden = false;
    this.worker.postMessage({ type: 'calibra-inizio', fs: this.fs }); this.mostraGioca();
    this.$('s-collega').disabled = !grave; if (grave) this.$('s-collega').textContent = 'Ricollega';
    this.msg(grave ? 'Il segnale ha problemi: prova a sistemarli e ricollega. Se non si risolve, puoi calibrare lo stesso o giocare con il tasto.' : 'Il segnale arriva. La calibrazione insegna al gioco a riconoscere i tuoi due stati.');
  }
  canali() {
    if (!this.checkAll) return '';
    const sd = (a) => { const m = a.reduce((x, y) => x + y, 0) / a.length; return Math.sqrt(a.reduce((x, y) => x + (y - m) ** 2, 0) / a.length); };
    return 'canali (variazione): ' + this.checkAll.map((a, c) => 'A' + c + (c === this.src.channel ? '★' : '') + ' ' + sd(a).toFixed(1)).join(' · ') + ' (★ = usato)';
  }
  calibra() {
    this.fase = 'calib'; this.idx = -1; this.profilo = null; this.$('s-gioca').hidden = true; this.$('s-esito').hidden = true; this.$('s-scope').hidden = true; this.$('s-calibra').hidden = true; this.$('s-live').hidden = true; this.$('s-calib').hidden = false;
    this.worker.postMessage({ type: 'calibra-inizio', fs: this.fs });
    this.prossimoBlocco();
  }
  prossimoBlocco() {
    this.idx++;
    if (this.idx >= BLOCCHI.length) return this.finisciCalibrazione();
    const b = BLOCCHI[this.idx];
    this.$('s-blocco').textContent = 'Blocco ' + (this.idx + 1) + ' di ' + BLOCCHI.length + ' · ' + b.titolo;
    this.$('s-istr').textContent = b.istr; this.$('s-punto').textContent = '·';
    this.worker.postMessage({ type: 'blocco', ruolo: null });
    this.t0 = performance.now(); this.stadio = 'pausa'; this.ultimoProb = 0;
    clearInterval(this.timer); this.timer = setInterval(() => this.tickCalib(), 200);
  }
  tickCalib() {
    const b = BLOCCHI[this.idx], t = (performance.now() - this.t0) / 1000;
    if (performance.now() - this.ultimoDato > 3000) { this.$('s-tempo').textContent = 'Non arrivano più dati dal sensore. Controlla il cavo e ricollega.'; clearInterval(this.timer); this.fase = 'pronto-calib'; this.$('s-calib').hidden = true; this.$('s-calibra').hidden = false; this.$('s-collega').disabled = false; this.$('s-collega').textContent = 'Ricollega'; this.msg('Il sensore ha smesso di rispondere. Ricollegalo, oppure gioca con il tasto.', 'err'); this.mostraGioca(); return; }
    if (this.stadio === 'pausa') {
      this.$('s-tempo').textContent = 'Preparati… si parte tra ' + Math.max(0, Math.ceil(PAUSA_VERA() - t)) + ' s'; this.$('s-barra').style.width = '0%';
      if (t >= PAUSA_VERA()) { this.stadio = 'blocco'; this.t0 = performance.now(); this.worker.postMessage({ type: 'blocco', ruolo: null }); this.trimmed = false; }
      return;
    }
    if (!this.trimmed && t >= TRIM) { this.trimmed = true; this.worker.postMessage({ type: 'blocco', ruolo: b.ruolo }); }
    this.$('s-barra').style.width = Math.min(100, 100 * t / durataBlocco(b)) + '%';
    this.$('s-tempo').textContent = (this.trimmed ? 'Registro… ' : 'Assestamento… ') + Math.max(0, Math.ceil(durataBlocco(b) - t)) + ' s';
    if (b.problemi) { if (t - this.ultimoProb >= 7) { this.ultimoProb = t; const a = 13 + Math.floor(Math.random() * 35), c = 3 + Math.floor(Math.random() * 7); this.$('s-punto').textContent = a + ' × ' + c; } }
    else this.$('s-punto').textContent = '+';
    if (t >= durataBlocco(b)) { this.worker.postMessage({ type: 'blocco', ruolo: null }); this.prossimoBlocco(); }
  }
  finisciCalibrazione() {
    clearInterval(this.timer); this.$('s-calib').hidden = true; this.$('s-punto').textContent = '+';
    this.worker.postMessage({ type: 'calibra-fine' });
    this.msg('Calcolo il profilo…');
  }
  daWorker(m) {
    if (m.type === 'profilo') {
      this.profilo = m; const el = this.$('s-esito'); el.hidden = false;
      this.fase = 'profilo'; this.msg(''); this.$('s-calibra').hidden = false; this.$('s-calibra').textContent = 'Ripeti la calibrazione'; this.mostraGioca();
      if (m.errore) {
        el.innerHTML = '<div><span class="sem bad">calibrazione non riuscita</span></div><div>Il segnale era troppo disturbato (' + m.errore + '). Controlla il contatto degli elettrodi e riprova. ' + (this.severo ? '' : 'Puoi anche giocare subito: guida il tasto.') + '</div>'; return;
      }
      const cosa = { affidabile: ['ok', 'ti riconosco bene', 'Quando il segnale è pulito guida il sensore da solo.'],
        debole: ['warn', 'ti riconosco a metà', 'Sensore e tasto guidano insieme, metà e metà.'],
        'non affidabile': ['bad', 'non ti riconosco', 'Il tuo segnale da rilassato e da concentrato si somiglia troppo: guida il tasto. Puoi riprovare la calibrazione.'] }[m.level];
      el.innerHTML = '<div><span class="sem ' + cosa[0] + '">' + cosa[1] + '</span></div><div>' + (this.severo && m.level !== 'affidabile' ? 'Senza l\'aiuto del tasto serve un profilo affidabile: riprova, oppure riaccendi l\'aiuto nelle opzioni per la ricerca.' : cosa[2]) + '</div>' +
        '<details><summary>Numeri della calibrazione</summary><div class="nota">Profilo ' + m.level + ' · separazione d′ ' + m.dprime.toFixed(2) + ' · accuratezza bilanciata ' + Math.round(100 * m.accuracy) + '% · finestre pulite ' + m.windows.relaxClean + '/' + m.windows.relax + ' (rilassato) e ' + m.windows.focusClean + '/' + m.windows.focus + ' (concentrato). Soglie euristiche, mai validate su più persone.</div></details>';
      this.$('s-live').hidden = false;
      this.$('s-scarica').hidden = false;
    } else if (m.type === 'stato') { this.ultimoStato = m; if (this.fase === 'live') this.aggiornaLive(); }
    else if (m.type === 'onda') { for (const v of m.campioni) this.onda.push(v); if (this.onda.length > 750) this.onda.splice(0, this.onda.length - 750); if (this.fase === 'live') drawScope(this.$('s-scope').getContext('2d'), 560, 150, this.onda, this.ultimoStato); }
  }
  vistaLive() {
    if (!this.profilo || this.profilo.errore) {
      this.msg('Prima serve una calibrazione: la vista dal vivo usa il tuo profilo.', 'err'); return;
    }
    this.fase = this.fase === 'live' ? 'profilo' : 'live';
    this.$('s-scope').hidden = this.fase !== 'live'; this.$('s-live').textContent = this.fase === 'live' ? 'Nascondi il segnale' : 'Guarda il segnale';
    if (this.fase !== 'live') this.msg('');
  }
  aggiornaLive() {
    const s = this.ultimoStato; this.msg('Stato (stima): ' + s.state + ' · punteggio ' + s.score.toFixed(2) + ' · qualità ' + s.quality + ' · rumore ' + s.rms.toFixed(1));
  }
  scarica() {
    const tot = this.raw.reduce((a, c) => a + c.length, 0);
    if (!tot) { this.msg('Nessun dato da scaricare.', 'err'); return; }
    const righe = []; for (const c of this.raw) for (const v of c) righe.push(v);
    const blob = new Blob([righe.join('\n') + '\n'], { type: 'text/csv' });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = 'registrazione-sensore.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    this.msg('Scaricati ' + tot + ' campioni (un valore per riga, frequenza misurata ' + Math.round(this.fs) + ' campioni/s). Non metterli nel repository (dati fisiologici).', 'ok');
  }
  chiudi() {
    this.fase = 'chiuso'; clearInterval(this.timer);
    if (this.src) this.src.close();
    if (this.worker) { this.worker.terminate(); this.worker = null; }
    this.src = null; this.raw = []; this.profilo = null;
  }
}
