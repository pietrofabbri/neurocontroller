// Tastiera, tocco e gamepad riuniti in un solo stato: chi gioca puo' passare dall'uno all'altro senza scegliere nulla.
//   sterzo -1..+1 · mente (premuto = concentrati) · turbo · musica -1..+1 (verso energia o calma)
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
const FERMA = new Set(['ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp', 'Space']);

export class Ingressi {
  constructor({ tela, tastoMente, tastoTurbo, attivo, comando, corsia }) {
    this.tasti = new Set(); this.dito = null; this.menteTocco = false; this.turboTocco = false; this.prima = {}; this.comando = comando; this.usaPad = false;
    addEventListener('keydown', (e) => {
      if (!attivo() || e.target.matches && e.target.matches('input[type=text],input[type=number],select')) return;
      if (FERMA.has(e.code)) e.preventDefault();
      if (!e.repeat) comando(e.code);
      this.tasti.add(e.code);
    });
    addEventListener('keyup', (e) => this.tasti.delete(e.code));
    addEventListener('blur', () => this.azzera());
    // il dito sulla terra trascina la talpa: conta lo spostamento, non dove si tocca
    tela.addEventListener('pointerdown', (e) => { if (!attivo() || this.dito) return; this.dito = { id: e.pointerId, x0: e.clientX, x: e.clientX, partenza: null }; try { tela.setPointerCapture(e.pointerId); } catch (err) { /* dito gia' alzato */ } });
    tela.addEventListener('pointermove', (e) => { if (this.dito && e.pointerId === this.dito.id) this.dito.x = e.clientX; });
    const su = (e) => { if (this.dito && e.pointerId === this.dito.id) this.dito = null; };
    tela.addEventListener('pointerup', su); tela.addEventListener('pointercancel', su);
    const tieni = (el, nome) => {
      el.addEventListener('pointerdown', (e) => { e.preventDefault(); this[nome] = true; el.classList.add('giu'); try { el.setPointerCapture(e.pointerId); } catch (err) { /* idem */ } });
      for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, () => { this[nome] = false; el.classList.remove('giu'); });
      el.addEventListener('contextmenu', (e) => e.preventDefault());
    };
    tieni(tastoMente, 'menteTocco'); tieni(tastoTurbo, 'turboTocco');
    this.corsia = corsia;
  }
  azzera() { this.tasti.clear(); this.dito = null; this.menteTocco = this.turboTocco = false; }
  _pad() {
    const v = { sterzo: 0, mente: false, turbo: false, musica: 0 };
    const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter((p) => p && p.connected) : [];
    pads.forEach((p, i) => {
      const b = (n) => !!(p.buttons[n] && p.buttons[n].pressed), ax = (n) => (Math.abs(p.axes[n] || 0) > 0.18 ? p.axes[n] : 0);
      v.mente = v.mente || b(0) || (i === 1 && (b(1) || b(2) || b(3)));          // con due gamepad il secondo e' di B: qualsiasi pulsante
      if (i === 0) {
        v.sterzo = clamp(ax(0) + (b(15) ? 1 : 0) - (b(14) ? 1 : 0), -1, 1); v.turbo = b(1) || b(7) || b(13); v.musica = clamp(-ax(3) + (b(5) ? 1 : 0) - (b(4) ? 1 : 0), -1, 1);
        for (const [n, c] of [[9, 'Escape'], [0, 'PadA']]) { if (b(n) && !this.prima[n]) this.comando(c); this.prima[n] = b(n); }
      }
      if (v.sterzo || v.mente || v.turbo) this.usaPad = true;
    });
    return v;
  }
  /** x: posizione attuale della talpa (-1..+1), serve per lo sterzo con il dito. */
  leggi(x) {
    const k = this.tasti, p = this._pad();
    let sterzo = (k.has('ArrowRight') ? 1 : 0) - (k.has('ArrowLeft') ? 1 : 0) || p.sterzo;
    if (this.dito) {
      if (this.dito.partenza === null) this.dito.partenza = x;
      const meta = clamp(this.dito.partenza + (this.dito.x - this.dito.x0) / this.corsia() * 1.3, -0.95, 0.95);
      sterzo = clamp((meta - x) * 9, -1, 1);
    }
    return { sterzo, mente: k.has('Space') || this.menteTocco || p.mente, turbo: k.has('ArrowDown') || k.has('ShiftLeft') || k.has('ShiftRight') || this.turboTocco || p.turbo,
      musica: (k.has('KeyW') ? 1 : 0) - (k.has('KeyS') ? 1 : 0) || p.musica };
  }
}
