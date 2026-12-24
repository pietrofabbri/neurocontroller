// La scena: terra, tunnel, ostacoli, talpa e arco della mente. Solo disegno: nessuna regola del gioco (core.js).
// Un colore, un significato: azzurro = calma, rosso mattone = concentrazione. La terra e l'arco usano la stessa scala,
// e ogni terreno ha anche una trama e un nome (V-20: mai solo il colore).

export const TERRE = {
  soffice:  { base: '#4796a0', chiaro: '#6db4ba', scuro: '#33747f', nome: 'Terra soffice' },
  morbido:  { base: '#7da77f', chiaro: '#a0c49c', scuro: '#5d8763', nome: 'Terra morbida' },
  medio:    { base: '#d3ac62', chiaro: '#e8c98a', scuro: '#ad8743', nome: 'Terra media' },
  duro:     { base: '#d07a45', chiaro: '#e69a68', scuro: '#a65a2f', nome: 'Terra dura' },
  compatto: { base: '#a3432f', chiaro: '#c4614a', scuro: '#7c2f21', nome: 'Terra compatta' },
};
const ORDINE = ['soffice', 'morbido', 'medio', 'duro', 'compatto'];
const NOTTE = '#1d1528', TUNNEL = '#2a1c33', PANNA = '#fff3dc', GIALLO = '#ffc94a';
const TAU = Math.PI * 2;
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const caso = (n) => { const s = Math.sin(n * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };   // ripetibile: stesso n, stesso valore

/* ------------------------------------------------------------------ trame dei terreni (disegnate una volta sola) */
function trama(tipo) {
  const N = 240, c = document.createElement('canvas'); c.width = c.height = N;
  const g = c.getContext('2d'), t = TERRE[tipo], k = ORDINE.indexOf(tipo);
  g.fillStyle = t.base; g.fillRect(0, 0, N, N);
  // ripete il disegno sui bordi, cosi' la piastrella non ha giunture
  const giro = (x, y, r, f) => { for (const dx of [-N, 0, N]) for (const dy of [-N, 0, N]) if (x + dx > -r && x + dx < N + r && y + dy > -r && y + dy < N + r) { g.save(); g.translate(x + dx, y + dy); f(); g.restore(); } };
  if (k === 0) for (let i = 0; i < 46; i++) {                    // bolle rade e tonde
    const r = 2 + caso(i) * 8; g.fillStyle = i % 3 ? t.chiaro : t.scuro; g.globalAlpha = i % 3 ? 0.35 : 0.3;
    giro(caso(i + 50) * N, caso(i + 90) * N, r, () => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); });
  } else if (k === 1) for (let i = 0; i < 40; i++) {             // foglioline
    const a = caso(i + 200) * TAU; g.fillStyle = i % 2 ? t.chiaro : t.scuro; g.globalAlpha = 0.42;
    giro(caso(i + 250) * N, caso(i + 290) * N, 12, () => { g.rotate(a); g.beginPath(); g.moveTo(-9, 0); g.quadraticCurveTo(0, -6, 9, 0); g.quadraticCurveTo(0, 6, -9, 0); g.fill(); });
  } else if (k === 2) {                                           // onde lente
    g.lineWidth = 4; g.lineCap = 'round';
    for (let r = 0; r < 6; r++) { g.strokeStyle = r % 2 ? t.chiaro : t.scuro; g.globalAlpha = 0.4; g.beginPath(); for (let x = -4; x <= N + 4; x += 4) { const y = 20 + r * 40 + Math.sin(x / N * TAU * 2 + r) * 7; if (x > -4) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
  } else if (k === 3) for (let r = 0; r < 6; r++) for (let q = 0; q < 4; q++) {   // blocchi
    const w = 46 + caso(r * 7 + q) * 10, y = r * 40 + 6, x = q * 60 + (r % 2 ? 30 : 0);
    g.fillStyle = (r + q) % 3 ? t.scuro : t.chiaro; g.globalAlpha = 0.34;
    for (const dx of [-N, 0]) { g.beginPath(); g.roundRect(x + dx, y, w, 28, 6); g.fill(); }
  } else for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) {               // schegge fitte
    const x = q * 40, y = r * 40, su = (r + q) % 2;
    g.fillStyle = su ? t.scuro : t.chiaro; g.globalAlpha = su ? 0.55 : 0.28;
    g.beginPath(); g.moveTo(x + 4, y + (su ? 36 : 4)); g.lineTo(x + 36, y + (su ? 36 : 4)); g.lineTo(x + 8 + caso(r * 9 + q) * 24, y + (su ? 6 : 34)); g.closePath(); g.fill();
  }
  return c;
}

/* ------------------------------------------------------------------ reperti sullo sfondo, uno stile per zona */
const DECORI = {
  radici(g, r, n) { g.lineWidth = r * 0.12; g.lineCap = 'round'; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo((i - 1) * r * 0.4, -r); g.bezierCurveTo((i - 1) * r, -r * 0.2, (caso(n + i) - 0.5) * r * 2, r * 0.2, (i - 1) * r * 0.8, r); g.stroke(); } },
  ossa(g, r, n) {
    if (caso(n) < 0.5) { g.lineWidth = r * 0.16; g.beginPath(); for (let a = 0; a < 13; a += 0.25) { const q = r * (0.12 + a / 13 * 0.78), x = Math.cos(a) * q, y = Math.sin(a) * q; if (a) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); return; }
    g.lineCap = 'round'; g.lineWidth = r * 0.28; g.beginPath(); g.moveTo(-r * 0.6, 0); g.lineTo(r * 0.6, 0); g.stroke();
    for (const [x, y] of [[-0.7, -0.17], [-0.7, 0.17], [0.7, -0.17], [0.7, 0.17]]) { g.beginPath(); g.arc(x * r, y * r, r * 0.22, 0, TAU); g.fill(); }
  },
  cristalli(g, r, n) { for (let i = 0; i < 4; i++) { const a = -0.9 + i * 0.6, h = r * (0.7 + caso(n + i) * 0.6); g.save(); g.rotate(a); g.beginPath(); g.moveTo(-r * 0.16, 0); g.lineTo(-r * 0.16, -h * 0.7); g.lineTo(0, -h); g.lineTo(r * 0.16, -h * 0.7); g.lineTo(r * 0.16, 0); g.closePath(); g.fill(); g.restore(); } },
  citta(g, r, n) {
    if (caso(n) < 0.5) { for (const x of [-0.8, 0.45]) { g.fillRect(x * r, -r * 0.5, r * 0.35, r * 1.3); g.fillRect(x * r - r * 0.1, -r * 0.62, r * 0.55, r * 0.16); } g.beginPath(); g.moveTo(-r, -r * 0.66); g.lineTo(0, -r * 1.1); g.lineTo(r, -r * 0.66); g.closePath(); g.fill(); return; }
    g.beginPath(); g.moveTo(-r * 0.2, -r * 0.8); g.lineTo(r * 0.2, -r * 0.8); g.quadraticCurveTo(r * 0.1, -r * 0.5, r * 0.5, -r * 0.1); g.quadraticCurveTo(r * 0.6, r * 0.5, r * 0.15, r * 0.9); g.lineTo(-r * 0.15, r * 0.9); g.quadraticCurveTo(-r * 0.6, r * 0.5, -r * 0.5, -r * 0.1); g.quadraticCurveTo(-r * 0.1, -r * 0.5, -r * 0.2, -r * 0.8); g.fill();
  },
  lava(g, r, n) { g.lineWidth = r * 0.16; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-r, -r * 0.6); for (let i = 1; i < 6; i++) g.lineTo(-r + i * r * 0.4, (caso(n + i) - 0.5) * r * 1.5); g.stroke(); },
  cuore(g, r) { for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.beginPath(); g.moveTo(r * 0.35, 0); g.lineTo(r, -r * 0.1); g.lineTo(r, r * 0.1); g.closePath(); g.fill(); } g.beginPath(); g.arc(0, 0, r * 0.24, 0, TAU); g.fill(); },
};
const TINTA = { radici: ['#3b2a35', 0.3], ossa: ['#fff3dc', 0.3], cristalli: ['#d6fbff', 0.38], citta: ['#2a1c33', 0.3], lava: ['#ffd05a', 0.75], cuore: ['#fff0a8', 0.55] };
const BUIO = { radici: 0.12, ossa: 0.32, cristalli: 0.44, citta: 0.5, lava: 0.46, cuore: 0.34 };

/* ------------------------------------------------------------------ la talpa */
// s: stato mentale -1..+1 (cambia l'espressione). r: raggio. t: secondi.
export function disegnaTalpa(g, r, t, { s = 0, stordita = false, scava = true, turbo = false, scudo = false, sterzo = 0 } = {}) {
  g.save(); g.rotate(clamp(sterzo, -1, 1) * -0.16);
  if (scudo) { g.strokeStyle = '#9ff3ff'; g.globalAlpha = 0.65 + Math.sin(t * 5) * 0.2; g.lineWidth = r * 0.12; g.beginPath(); g.arc(0, 0, r * 1.62, 0, TAU); g.stroke(); g.globalAlpha = 0.14; g.fillStyle = '#9ff3ff'; g.fill(); g.globalAlpha = 1; }
  const p = scava ? Math.sin(t * (turbo ? 26 : 15)) : 0;
  for (const l of [-1, 1]) {                                       // zampe-pala, alternate
    g.save(); g.translate(l * r * 0.86, r * 0.5 + l * p * r * 0.2); g.rotate(l * (-0.35 + p * l * 0.22));
    g.fillStyle = '#f2a0a3'; g.beginPath(); g.ellipse(0, 0, r * 0.36, r * 0.29, 0, 0, TAU); g.fill();
    g.fillStyle = PANNA; for (let i = -1; i <= 1; i++) { g.beginPath(); g.moveTo(i * r * 0.2 - r * 0.08, r * 0.2); g.lineTo(i * r * 0.2 + r * 0.08, r * 0.2); g.lineTo(i * r * 0.22, r * 0.52); g.closePath(); g.fill(); }
    g.restore();
  }
  g.fillStyle = '#4b3a5c'; g.beginPath(); g.moveTo(-r * 0.95, r * 0.25); g.bezierCurveTo(-r * 1.02, -r * 1.15, r * 1.02, -r * 1.15, r * 0.95, r * 0.25); g.bezierCurveTo(r * 0.95, r * 1.12, -r * 0.95, r * 1.12, -r * 0.95, r * 0.25); g.fill();
  g.fillStyle = '#6a567d'; g.beginPath(); g.ellipse(0, r * 0.5, r * 0.56, r * 0.4, 0, 0, TAU); g.fill();
  // occhi: socchiusi quando e' calma, decisi quando e' concentrata
  const ex = r * 0.38, ey = -r * 0.04; g.lineCap = 'round';
  if (stordita) { g.strokeStyle = PANNA; g.lineWidth = r * 0.1; for (const l of [-1, 1]) { g.beginPath(); g.moveTo(l * ex - r * 0.13, ey - r * 0.13); g.lineTo(l * ex + r * 0.13, ey + r * 0.13); g.moveTo(l * ex + r * 0.13, ey - r * 0.13); g.lineTo(l * ex - r * 0.13, ey + r * 0.13); g.stroke(); } }
  else {
    const ap = clamp(0.62 + s * 0.55, 0.0, 1);
    for (const l of [-1, 1]) {
      if (ap < 0.22) { g.strokeStyle = PANNA; g.lineWidth = r * 0.09; g.beginPath(); g.arc(l * ex, ey - r * 0.05, r * 0.17, 0.25, Math.PI - 0.25); g.stroke(); continue; }
      g.fillStyle = PANNA; g.beginPath(); g.ellipse(l * ex, ey, r * 0.2, r * 0.22 * ap + r * 0.02, 0, 0, TAU); g.fill();
      g.fillStyle = NOTTE; g.beginPath(); g.arc(l * ex, ey + r * 0.03, r * 0.1 * Math.min(1, ap + 0.2), 0, TAU); g.fill();
      if (s > 0.35) { g.strokeStyle = '#2e2239'; g.lineWidth = r * 0.12; g.beginPath(); g.moveTo(l * (ex + r * 0.24), ey - r * 0.34); g.lineTo(l * (ex - r * 0.22), ey - r * 0.2); g.stroke(); }
    }
  }
  g.fillStyle = '#f2a0a3'; g.beginPath(); g.ellipse(0, r * 0.36, r * 0.25, r * 0.19, 0, 0, TAU); g.fill();
  g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(-r * 0.08, r * 0.3, r * 0.08, r * 0.045, 0, 0, TAU); g.fill();
  // elmetto con la lampada
  g.fillStyle = GIALLO; g.beginPath(); g.arc(0, -r * 0.42, r * 0.68, Math.PI, 0); g.closePath(); g.fill();
  g.fillStyle = '#e39d22'; g.beginPath(); g.roundRect(-r * 0.84, -r * 0.5, r * 1.68, r * 0.17, r * 0.08); g.fill(); g.fillRect(-r * 0.09, -r * 1.1, r * 0.18, r * 0.36);
  g.fillStyle = '#5a4470'; g.beginPath(); g.arc(0, -r * 0.62, r * 0.24, 0, TAU); g.fill();
  g.fillStyle = '#fffbe4'; g.beginPath(); g.arc(0, -r * 0.62, r * 0.16, 0, TAU); g.fill();
  g.restore();
}

/* ------------------------------------------------------------------ la scena */
export class Scena {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.trame = {};
    for (const t of ORDINE) this.trame[t] = this.g.createPattern(trama(t), 'repeat');
    this.pezzi = []; this.scritte = []; this.scossa = 0; this.lampo = 0; this.t = 0; this.sterzo = 0;
    this.quieta = typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.misura();
  }
  misura() {
    const w = this.c.clientWidth || innerWidth, h = this.c.clientHeight || innerHeight, d = Math.min(2, window.devicePixelRatio || 1);
    this.yTalpa = h * (h > w ? 0.37 : h < 560 ? 0.48 : 0.36);   // sempre: la schermata iniziale del telefono la sposta
    if (this.W === w && this.H === h && this.d === d) return;
    this.W = w; this.H = h; this.d = d; this.c.width = Math.round(w * d); this.c.height = Math.round(h * d);
    this.corsia = Math.min(w * 0.46, h * 0.62); this.ppm = clamp(h / 15.5, 34, 62);
    this.rTalpa = clamp(this.corsia * 0.082, 20, 40); this.cx = (this.centro || 0.5) * w;
  }
  /** Reazioni agli eventi di Partita.passo. */
  evento(tipo, game, testo) {
    const x = game.x, y = game.profondita;
    const sbuffo = (n, col, v) => { for (let i = 0; i < n; i++) { const a = Math.random() * TAU, q = v * (0.4 + Math.random()); this.pezzi.push({ x, y, vx: Math.cos(a) * q, vy: Math.sin(a) * q - 1, v: 0.8, r: 2 + Math.random() * 5, col }); } };
    if (tipo === 'urto') { this.scossa = 1; sbuffo(18, '#fff3dc', 3.2); this.scrivi('Ahi!', game, '#ffd9c9'); }
    if (tipo === 'gemma') { sbuffo(16, '#8ff5e6', 3); this.scrivi('+80', game, '#b6fff3'); }
    if (tipo === 'scudo') { sbuffo(14, '#9ff3ff', 2.6); this.scrivi('Scudo!', game, '#c9f7ff'); }
    if (tipo === 'scudo-rotto') { this.scossa = 0.5; sbuffo(26, '#9ff3ff', 4); this.scrivi('Salvo!', game, '#c9f7ff'); }
    if (testo) this.scrivi(testo, game, PANNA);
  }
  scrivi(testo, game, col) { this.scritte.push({ testo, x: game.x, y: game.profondita, v: 1, col }); }

  /** mente: null (niente arco) oppure { s, bersaglio, larghezza, peso, disturbo } */
  disegna(game, dt, { mente = null, sterzo = 0 } = {}) {
    const g = this.g, { W, H, d, ppm, corsia } = this; this.t += dt; const t = this.t;
    this.cx += ((this.centro || 0.5) * W - this.cx) * Math.min(1, dt * 3); const cx = this.cx, prof = game.profondita, y0 = this.yTalpa, yDi = (m) => y0 + (m - prof) * ppm, xDi = (x) => cx + x * corsia;
    g.setTransform(d, 0, 0, d, 0, 0);
    this.scossa = Math.max(0, this.scossa - dt * 2.6);
    if (this.scossa && !this.quieta) g.translate(Math.sin(t * 90) * 7 * this.scossa, Math.cos(t * 77) * 5 * this.scossa);
    const dMin = prof - y0 / ppm - 1, dMax = prof + (H - y0) / ppm + 1;
    this._cielo(g, yDi(0), t);
    this._strati(g, game, dMin, dMax, yDi);
    this._decori(g, game, dMin, dMax, yDi);
    this._bordi(g, dMin, dMax, yDi, xDi);
    this._tunnel(g, game, yDi, xDi);
    for (const o of game.mondo.rocceTra(dMin, dMax)) if (!game._rotte[o.id] && !(game._rocceColpite[o.id] && (o.tipo === 'gemma' || o.tipo === 'scudo'))) this._ostacolo(g, game, o, yDi, xDi, t);
    // la luce della lampada: buio che cresce scendendo, con un cerchio chiaro intorno alla talpa
    const zona = ZONE_CHIAVI[game.zona] || 'radici', meta = prof < 3 ? 0 : BUIO[zona]; this.buio = (this.buio || 0) + (meta - (this.buio || 0)) * Math.min(1, dt * 0.8);
    const px = xDi(game.x);
    if (this.buio > 0.01) {
      const R = Math.max(W, H) * 0.95, l = g.createRadialGradient(px, y0 + 90, corsia * 0.35, px, y0 + 90, R);
      l.addColorStop(0, 'rgba(24,14,36,0)'); l.addColorStop(0.45, 'rgba(24,14,36,' + (this.buio * 0.55).toFixed(3) + ')'); l.addColorStop(1, 'rgba(24,14,36,' + Math.min(0.92, this.buio * 1.6).toFixed(3) + ')');
      g.fillStyle = l; g.fillRect(-10, Math.max(-10, yDi(0) - 10), W + 20, H + 20);
      const f = g.createLinearGradient(0, y0, 0, y0 + ppm * 6); f.addColorStop(0, 'rgba(255,240,180,.26)'); f.addColorStop(1, 'rgba(255,240,180,0)');
      g.fillStyle = f; g.beginPath(); g.moveTo(px - 12, y0); g.lineTo(px + 12, y0); g.lineTo(px + ppm * 1.9, y0 + ppm * 6); g.lineTo(px - ppm * 1.9, y0 + ppm * 6); g.closePath(); g.fill();
    }
    this._particelle(g, game, dt, yDi, xDi);
    // la talpa
    const ferma = game.stordito > 0; this.sterzo += (sterzo - this.sterzo) * Math.min(1, dt * 10);
    if (game.slancio > 0.35 && !ferma) { g.globalAlpha = (game.slancio - 0.35) * 0.9; g.strokeStyle = GIALLO; g.lineWidth = 4; g.lineCap = 'round'; for (let i = -2; i <= 2; i++) { const h = 18 + caso(Math.floor(t * 18) + i) * 34 * game.slancio; g.beginPath(); g.moveTo(px + i * 11, y0 - this.rTalpa * 1.5); g.lineTo(px + i * 11, y0 - this.rTalpa * 1.5 - h); g.stroke(); } g.globalAlpha = 1; }
    g.save(); g.translate(px, y0 + (ferma || this.quieta ? 0 : Math.sin(t * 9) * 2));
    disegnaTalpa(g, this.rTalpa, t, { s: mente ? mente.s : 0, stordita: ferma, scava: game.ultimo.vel > 0, turbo: game.turbo, scudo: game.scudo, sterzo: this.sterzo });
    g.restore();
    if (ferma) { g.fillStyle = GIALLO; for (let i = 0; i < 3; i++) { const a = t * 4 + i * TAU / 3; stella(g, px + Math.cos(a) * this.rTalpa * 1.3, y0 - this.rTalpa * 1.35 + Math.sin(a) * 7, 7); } }
    if (mente) this._arco(g, px, y0, mente, t);
    this._profondimetro(g, dMin, dMax, yDi);
  }

  _cielo(g, ys, t) {
    if (ys < -40) return; const { W } = this;
    const c = g.createLinearGradient(0, ys - this.H * 0.5, 0, ys); c.addColorStop(0, '#2c2350'); c.addColorStop(0.55, '#a6547c'); c.addColorStop(1, '#ffb980');
    g.fillStyle = c; g.fillRect(-10, -10, W + 20, ys + 20);
    g.fillStyle = '#fff3dc'; for (let i = 0; i < 26; i++) { g.globalAlpha = 0.25 + 0.4 * Math.abs(Math.sin(t * 0.8 + i)); g.fillRect(caso(i) * W, caso(i + 40) * ys * 0.5, 2, 2); } g.globalAlpha = 1;
    g.fillStyle = '#ffe9b8'; g.beginPath(); g.arc(W * 0.78, ys - this.H * 0.16, 34, 0, TAU); g.fill();
    for (const [k, h, col] of [[1, 60, '#7d4470'], [2, 34, '#5b3a63']]) { g.fillStyle = col; g.beginPath(); g.moveTo(-10, ys + 10); for (let x = -10; x <= W + 20; x += 20) g.lineTo(x, ys - h - Math.sin(x / (90 * k) + k * 2) * h * 0.4); g.lineTo(W + 20, ys + 10); g.fill(); }
  }
  _strati(g, game, dMin, dMax, yDi) {
    const { W, H, ppm } = this; if (dMax + 5 > 0) game.mondo.genera(dMax + 5);
    const onda = (x, i) => Math.sin(x / 57 + i * 1.7) * 6 + Math.sin(x / 23 + i) * 2.5;
    for (let i = 0; i < game.mondo.strati.length; i++) {
      const s = game.mondo.strati[i]; if (s.a < dMin || s.da > dMax) continue;
      const top = yDi(s.da), bot = Math.min(yDi(s.a) + 14, H + 20); if (bot < -20) continue;
      const contorno = () => { g.beginPath(); g.moveTo(-12, Math.max(top, -30)); if (top > -30) for (let x = -12; x <= W + 24; x += 12) g.lineTo(x, top + (i ? onda(x, i) : 0)); else g.lineTo(W + 24, -30); g.lineTo(W + 24, bot); g.lineTo(-12, bot); g.closePath(); };
      if (i && top > -30) { g.save(); g.translate(0, -5); contorno(); g.fillStyle = 'rgba(29,21,40,.38)'; g.fill(); g.restore(); }   // ombra: carta ritagliata
      contorno();
      const tr = this.trame[s.tipo]; tr.setTransform(new DOMMatrix().translate(0, ((yDi(0) % 240) + 240) % 240)); g.fillStyle = tr; g.fill();
      if (i && top > 0 && top < H) { g.strokeStyle = TERRE[s.tipo].chiaro; g.lineWidth = 3; g.beginPath(); for (let x = -12; x <= W + 24; x += 12) { const y = top + onda(x, i) + 1; if (x > -12) g.lineTo(x, y); else g.moveTo(x, y); } g.stroke(); }
      if (!i && top > -20) {                                       // il prato
        g.fillStyle = '#4f7d4a'; g.fillRect(-12, top - 9, W + 24, 13); g.strokeStyle = '#6fa35a'; g.lineWidth = 3; g.lineCap = 'round';
        for (let x = 4; x < W; x += 13) { g.beginPath(); g.moveTo(x, top - 7); g.lineTo(x + (caso(x) - 0.5) * 8, top - 15 - caso(x + 1) * 7); g.stroke(); }
        for (let k = 0; k < 7; k++) { const x = caso(k + 9) * W; g.fillStyle = k % 2 ? '#ffd9e0' : GIALLO; for (let q = 0; q < 5; q++) { g.beginPath(); g.arc(x + Math.cos(q * 1.26) * 5, top - 26 + Math.sin(q * 1.26) * 5, 3.6, 0, TAU); g.fill(); } }
      }
      // il nome del terreno, inciso dove comincia
      if (top + 44 < H && s.a - s.da > 2 && top > 20) { g.save(); g.font = '700 ' + Math.round(clamp(ppm * 0.42, 15, 22)) + 'px Grandstander, system-ui, sans-serif'; g.textAlign = 'left'; g.fillStyle = PANNA; g.globalAlpha = 0.9; g.shadowColor = 'rgba(29,21,40,.6)'; g.shadowBlur = 4; const x = Math.max(this.margineTesto || 16, this.cx - this.corsia); g.fillText(TERRE[s.tipo].nome, x, top + 36); g.restore(); }
    }
  }
  _decori(g, game, dMin, dMax, yDi) {
    for (let k = Math.max(1, Math.floor(dMin / 3)); k * 3 < dMax; k++) {
      if (caso(k) < 0.25) continue; const y = k * 3 + caso(k + 3) * 2, z = ZONE_CHIAVI[ZONA_DI(y)], [col, op] = TINTA[z];
      const x = (0.04 + caso(k + 5) * 0.92) * this.W, r = this.ppm * (0.45 + caso(k + 8) * 0.6);
      g.save(); g.translate(x, yDi(y)); g.rotate((caso(k + 13) - 0.5) * (z === 'citta' || z === 'radici' ? 0.4 : 2)); g.globalAlpha = op; g.fillStyle = g.strokeStyle = col;
      if (z === 'lava') { g.shadowColor = '#ff7a2a'; g.shadowBlur = 14; }
      DECORI[z](g, r, k); g.restore();
    }
  }
  _bordi(g, dMin, dMax, yDi, xDi) {                                // le pareti di roccia che chiudono la corsia
    const passo = 0.8; g.fillStyle = 'rgba(29,21,40,.46)';
    for (const l of [-1, 1]) { g.beginPath(); g.moveTo(l < 0 ? -12 : this.W + 12, yDi(Math.max(0.2, dMin))); for (let k = Math.floor(Math.max(0.2, dMin) / passo); k * passo <= dMax + passo; k++) { const y = Math.max(0.2, k * passo); g.lineTo(xDi(l * (1.06 + caso(k * 2 + (l > 0 ? 1 : 0)) * 0.07)), yDi(y)); } g.lineTo(l < 0 ? -12 : this.W + 12, yDi(dMax + passo)); g.closePath(); g.fill(); }
  }
  _tunnel(g, game, yDi, xDi) {
    const s = game.scia; g.lineCap = g.lineJoin = 'round';
    let i0 = s.length - 1; while (i0 > 0 && yDi(s[i0][1]) > -60) i0--;
    const via = () => { g.beginPath(); for (let i = i0; i < s.length; i++) { const x = xDi(s[i][0]), y = yDi(s[i][1]); if (i > i0) g.lineTo(x, y); else g.moveTo(x, y); } g.lineTo(xDi(game.x), this.yTalpa); g.stroke(); };
    g.strokeStyle = 'rgba(29,21,40,.35)'; g.lineWidth = this.rTalpa * 2.75; via();
    g.strokeStyle = TUNNEL; g.lineWidth = this.rTalpa * 2.3; via();
    if (game.slancio > 0.5) { g.strokeStyle = 'rgba(255,201,74,' + ((game.slancio - 0.5) * 0.35).toFixed(3) + ')'; g.lineWidth = this.rTalpa * 1.1; via(); }
  }
  _ostacolo(g, game, o, yDi, xDi, t) {
    const x = xDi(game.mondo.xDi(o, game.t)), y = yDi(o.y), rx = o.rx * this.corsia, ry = o.ry * this.ppm;
    if (o.tipo === 'gemma') {
      const k = 1 + Math.sin(t * 4 + o.id) * 0.08, q = 15 * k; g.save(); g.translate(x, y);
      const l = g.createRadialGradient(0, 0, 2, 0, 0, q * 2.4); l.addColorStop(0, 'rgba(143,245,230,.55)'); l.addColorStop(1, 'rgba(143,245,230,0)'); g.fillStyle = l; g.beginPath(); g.arc(0, 0, q * 2.4, 0, TAU); g.fill();
      g.fillStyle = '#3fd9c6'; g.beginPath(); g.moveTo(-q, -q * 0.3); g.lineTo(-q * 0.5, -q * 0.9); g.lineTo(q * 0.5, -q * 0.9); g.lineTo(q, -q * 0.3); g.lineTo(0, q); g.closePath(); g.fill();
      g.fillStyle = '#c8fff6'; g.beginPath(); g.moveTo(-q, -q * 0.3); g.lineTo(-q * 0.5, -q * 0.9); g.lineTo(q * 0.5, -q * 0.9); g.lineTo(q, -q * 0.3); g.closePath(); g.fill();
      g.fillStyle = '#7bf0e0'; g.beginPath(); g.moveTo(-q * 0.4, -q * 0.3); g.lineTo(q * 0.4, -q * 0.3); g.lineTo(0, q); g.closePath(); g.fill(); g.restore(); return;
    }
    if (o.tipo === 'scudo') { g.save(); g.translate(x, y + Math.sin(t * 3) * 3); g.fillStyle = 'rgba(159,243,255,.25)'; g.beginPath(); g.arc(0, 0, 24, 0, TAU); g.fill(); g.fillStyle = '#d9fbff'; scudo(g, 15); g.fillStyle = '#3aa6c4'; scudo(g, 10); g.restore(); return; }
    g.save(); g.translate(x, y);
    if (o.tipo === 'muro') {
      const sx = o.x < 0, x0 = sx ? -rx - 40 : -rx, w = 2 * rx + 40;
      g.fillStyle = 'rgba(29,21,40,.35)'; g.beginPath(); g.roundRect(x0, -ry + 6, w, 2 * ry, 10); g.fill();
      g.fillStyle = '#3b2d4d'; g.beginPath(); g.roundRect(x0, -ry, w, 2 * ry, 10); g.fill();
      g.fillStyle = '#5b4a72'; for (let k = 0, bx = x0 + 6; bx < x0 + w - 14; k++) { const bw = Math.min(30 + caso(o.id + k) * 24, x0 + w - 6 - bx); g.beginPath(); g.roundRect(bx, -ry + 5, bw, ry - 7, 4); g.fill(); g.beginPath(); g.roundRect(bx + (k ? -12 : 0), 3, bw, ry - 8, 4); g.fill(); bx += bw + 5; }
      g.fillStyle = '#ffd98a'; g.beginPath(); const b = sx ? rx : -rx, v = sx ? -1 : 1; g.moveTo(b, 0); g.lineTo(b + v * 11, -8); g.lineTo(b + v * 11, 8); g.closePath(); g.fill(); g.restore(); return;
    }
    if (o.tipo === 'mobile') {                                      // un porcospino di pietra che rotola di lato
      const vel = Math.cos(TAU * o.freq * game.t + o.fase), R = Math.max(rx, ry * 0.7); g.save(); g.rotate(game.t * 3 * Math.sign(vel)); g.fillStyle = '#ffcf6b'; g.beginPath();
      for (let k = 0; k < 20; k++) { const a = k / 20 * TAU, q = k % 2 ? R * 0.82 : R * 1.28; if (k) g.lineTo(Math.cos(a) * q, Math.sin(a) * q); else g.moveTo(q, 0); } g.closePath(); g.fill(); g.restore();
      g.fillStyle = '#5c2740'; g.beginPath(); g.arc(0, 0, R * 0.8, 0, TAU); g.fill();
      g.fillStyle = PANNA; for (const l of [-1, 1]) { g.beginPath(); g.arc(l * R * 0.28 + vel * 4, -R * 0.08, R * 0.19, 0, TAU); g.fill(); } g.fillStyle = NOTTE; for (const l of [-1, 1]) { g.beginPath(); g.arc(l * R * 0.28 + vel * 6, -R * 0.05, R * 0.09, 0, TAU); g.fill(); }
      g.restore(); return;
    }
    const masso = o.tipo === 'masso', n = masso ? 11 : 8, q = (k) => 0.88 + caso(o.id * 13 + k) * 0.24;   // roccia e masso
    const sagoma = (s, dx, dy) => { g.beginPath(); for (let k = 0; k < n; k++) { const a = k / n * TAU, X = Math.cos(a) * rx * q(k) * s + dx, Y = Math.sin(a) * ry * q(k) * s + dy; if (k) g.lineTo(X, Y); else g.moveTo(X, Y); } g.closePath(); };
    g.lineJoin = 'round'; g.fillStyle = 'rgba(29,21,40,.35)'; sagoma(1, 0, 6); g.fill();
    g.fillStyle = masso ? '#3b2d4d' : '#463559'; sagoma(1, 0, 0); g.fill(); g.strokeStyle = 'rgba(255,243,220,.5)'; g.lineWidth = 2; g.stroke();
    g.fillStyle = masso ? '#57456f' : '#6b5785'; sagoma(0.62, -rx * 0.14, -ry * 0.18); g.fill(); g.restore();
  }
  _particelle(g, game, dt, yDi, xDi) {
    if (game.ultimo.vel > 0.4 && !this.quieta && Math.random() < dt * (10 + game.ultimo.vel * 9)) {
      const col = TERRE[game.ultimo.tipo].chiaro, l = Math.random() < 0.5 ? -1 : 1;
      this.pezzi.push({ x: game.x + l * 0.06, y: game.profondita + 0.35, vx: l * (0.8 + Math.random() * 1.6), vy: -1.5 - Math.random() * 2.4, v: 0.6, r: 2 + Math.random() * 4, col });
    }
    if (this.pezzi.length > 160) this.pezzi.splice(0, this.pezzi.length - 160);
    this.pezzi = this.pezzi.filter((p) => { p.v -= dt; if (p.v <= 0) return false; p.vy += 7 * dt; p.x += p.vx * dt * this.ppm / this.corsia; p.y += p.vy * dt; g.globalAlpha = clamp(p.v * 2, 0, 1); g.fillStyle = p.col; g.beginPath(); g.arc(xDi(p.x), yDi(p.y), p.r, 0, TAU); g.fill(); return true; });
    g.globalAlpha = 1; g.textAlign = 'center'; g.font = '800 26px Grandstander, system-ui, sans-serif';
    this.scritte = this.scritte.filter((s) => { s.v -= dt * 0.9; if (s.v <= 0) return false; g.globalAlpha = clamp(s.v * 2, 0, 1); g.lineWidth = 6; g.lineJoin = 'round'; g.strokeStyle = 'rgba(29,21,40,.8)'; const x = xDi(s.x) + this.rTalpa * 3.4, y = this.yTalpa + 6 - (1 - s.v) * 46; g.strokeText(s.testo, x, y); g.fillStyle = s.col; g.fillText(s.testo, x, y); return true; });
    g.globalAlpha = 1;
  }
  // L'arco della mente: a sinistra calma, a destra concentrazione; la fascia chiara e' dove serve stare ora.
  _arco(g, x, y, m, t) {
    const R = this.rTalpa * 1.5 + 44, sp = clamp(this.rTalpa * 0.56, 14, 19), ang = (s) => Math.PI * (1.5 + clamp(s, -1, 1) * 0.42);
    g.lineCap = 'round'; g.strokeStyle = 'rgba(29,21,40,.82)'; g.lineWidth = sp + 9; g.beginPath(); g.arc(x, y, R, ang(-1), ang(1)); g.stroke();
    if (!this._sf || this._sfx !== x + '|' + y) { const f = g.createLinearGradient(x - R, 0, x + R, 0); ORDINE.forEach((k, i) => f.addColorStop(0.06 + i * 0.22, TERRE[k].base)); this._sf = f; this._sfx = x + '|' + y; }
    g.strokeStyle = this._sf; g.lineWidth = sp; g.beginPath(); g.arc(x, y, R, ang(-1), ang(1)); g.stroke();
    // fascia: dove la coerenza supera la meta'
    this.fascia = this.fascia == null ? m.bersaglio : this.fascia + (m.bersaglio - this.fascia) * 0.16;
    const a = this.fascia - m.larghezza / 2, b = this.fascia + m.larghezza / 2, dentro = Math.abs(m.s - m.bersaglio) <= m.larghezza / 2;
    g.lineCap = 'butt'; g.strokeStyle = dentro ? 'rgba(255,251,228,.95)' : 'rgba(255,251,228,.62)'; g.lineWidth = sp + 1; g.beginPath(); g.arc(x, y, R, ang(a), ang(b)); g.stroke();
    g.strokeStyle = NOTTE; g.lineWidth = 3; for (const q of [a, b]) { if (Math.abs(q) > 0.99) continue; const w = ang(q); g.beginPath(); g.moveTo(x + Math.cos(w) * (R - sp / 2 - 1), y + Math.sin(w) * (R - sp / 2 - 1)); g.lineTo(x + Math.cos(w) * (R + sp / 2 + 1), y + Math.sin(w) * (R + sp / 2 + 1)); g.stroke(); }
    // l'indicatore di B
    const w = ang(m.s), ix = x + Math.cos(w) * R, iy = y + Math.sin(w) * R, q = sp * 0.72 * (dentro ? 1 + Math.sin(t * 9) * 0.06 : 1);
    g.fillStyle = NOTTE; g.beginPath(); g.arc(ix, iy, q + 4, 0, TAU); g.fill(); g.fillStyle = m.disturbo ? '#8d8398' : dentro ? GIALLO : PANNA; g.beginPath(); g.arc(ix, iy, q, 0, TAU); g.fill();
    if (m.peso > 0.05) { g.strokeStyle = '#9ff3ff'; g.lineWidth = 3.5; g.beginPath(); g.arc(ix, iy, q + 6, -Math.PI / 2, -Math.PI / 2 + TAU * m.peso); g.stroke(); }   // quanto conta il sensore
  }
  _profondimetro(g, dMin, dMax, yDi) {
    g.textAlign = 'right'; g.font = '700 14px Grandstander, system-ui, sans-serif'; g.fillStyle = PANNA; g.globalAlpha = 0.6;
    for (let m = Math.ceil(Math.max(5, dMin) / 5) * 5; m < dMax; m += 5) { const y = yDi(m); g.fillRect(this.W - 12, y, 12, 2); g.fillText(m + ' m', this.W - 17, y + 5); }
    g.globalAlpha = 1;
  }
}
const { ZONE, zonaA: ZONA_DI } = (typeof window !== 'undefined' ? window : globalThis).NC.core;
const ZONE_CHIAVI = ZONE.map((z) => z.chiave);
function stella(g, x, y, r) { g.beginPath(); for (let k = 0; k < 10; k++) { const a = -Math.PI / 2 + k * Math.PI / 5, q = k % 2 ? r * 0.45 : r; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } g.closePath(); g.fill(); }
function scudo(g, r) { g.beginPath(); g.moveTo(0, -r); g.quadraticCurveTo(r * 0.6, -r * 0.7, r * 0.9, -r * 0.7); g.quadraticCurveTo(r * 0.95, r * 0.5, 0, r * 1.1); g.quadraticCurveTo(-r * 0.95, r * 0.5, -r * 0.9, -r * 0.7); g.quadraticCurveTo(-r * 0.6, -r * 0.7, 0, -r); g.fill(); }

/** Il grafico di fine partita: la discesa colorata dalla terra attraversata, con una riga che dice quanto B era in sintonia. */
export function disegnaRiepilogo(canvas, serie) {
  const d = Math.min(2, devicePixelRatio || 1), W = canvas.clientWidth || 640, H = canvas.clientHeight || 150, g = canvas.getContext('2d');
  canvas.width = W * d; canvas.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H);
  if (serie.length < 2) return;
  const max = Math.max(1, ...serie.map((r) => r.depth_m)), bw = W / serie.length, y = (m) => 6 + (H - 36) * m / max;
  serie.forEach((r, i) => { g.fillStyle = TERRE[r.terrain].base; g.fillRect(i * bw, 0, bw + 0.6, y(r.depth_m)); });
  g.strokeStyle = PANNA; g.lineWidth = 3; g.lineJoin = 'round'; g.beginPath(); serie.forEach((r, i) => { const X = (i + 0.5) * bw, Y = y(r.depth_m); if (i) g.lineTo(X, Y); else g.moveTo(X, Y); }); g.stroke();
  serie.forEach((r, i) => { const h = r.state === 'artefatto' ? 3 : 3 + 13 * r.coherence; g.fillStyle = r.state === 'artefatto' ? '#8d8398' : r.coherence >= 0.5 ? GIALLO : '#7a6a8c'; g.fillRect(i * bw, H - 4 - h, Math.max(1, bw - 1), h); });
}

// Vista "sotto il cofano": onda grezza e barre delle bande.
export function drawScope(ctx, W, H, onda, ultimo) {
  ctx.clearRect(0, 0, W, H); ctx.fillStyle = NOTTE; ctx.fillRect(0, 0, W, H);
  if (onda.length > 2) {
    let lo = Infinity, hi = -Infinity; for (const v of onda) { if (v < lo) lo = v; if (v > hi) hi = v; }
    const mid = (lo + hi) / 2, span = Math.max(40, hi - lo);
    ctx.strokeStyle = '#9ff3ff'; ctx.lineWidth = 1.4; ctx.beginPath();
    onda.forEach((v, i) => { const x = i / (onda.length - 1) * W, y = H * 0.4 - (v - mid) / span * H * 0.6; if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y); });
    ctx.stroke();
  }
  ctx.fillStyle = '#c9bbd6'; ctx.font = '12px "Atkinson Hyperlegible", system-ui'; ctx.textAlign = 'left'; ctx.fillText('segnale, ultimi 3 secondi', 8, 15);
  if (ultimo && ultimo.rel) {
    const nomi = ['delta', 'theta', 'alpha', 'beta', 'gamma'], et = ['δ', 'θ', 'α', 'β', 'γ'], col = ['#8d8398', '#4796a0', '#7da77f', '#d07a45', '#a3432f'];
    nomi.forEach((n, i) => { const h = Math.min(1, ultimo.rel[n] * 1.6) * H * 0.45, x = 10 + i * W / 5.2; ctx.fillStyle = col[i]; ctx.fillRect(x, H - 18 - h, W / 7, h); ctx.fillStyle = PANNA; ctx.fillText(et[i], x + W / 14 - 4, H - 4); });
  }
}
