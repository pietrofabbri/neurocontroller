"""Prova del flusso del sensore nel browser con porte seriali FINTE (nessun hardware): una per ogni modo di funzionare male.

    python3 tools/prova_web_sensore.py [cartella-per-gli-screenshot] [--solo nome,nome]

Scenari (in parallelo, circa un minuto):
  buono      segnale pulito e persona che si distingue bene: deve guidare il sensore
  testo      come sopra, ma con lo sketch a righe di testo a 9600 baud (la scheda del docente, 9/10/2026)
  debole     stati che si distinguono poco: sensore e tasto insieme, oppure il tasto
  inutile    stati che non si distinguono: guida il tasto, la partita si gioca lo stesso
  sporco     disturbo muscolare che va e viene (4 secondi su 11): il tasto subentra e poi restituisce la guida
  staccato   il cavo si stacca durante la partita: la partita continua con il tasto
  salta      sensore collegato ma mai calibrato: si gioca con il tasto
  muto       la porta si apre ma non arriva niente: si gioca con il tasto
In ogni scenario un giocatore finto usa frecce e barra spaziatrice; la partita deve finire, salvarsi e scendere a una
profondita' da partita vera. NON prova nulla su un cervello vero. Richiede Playwright con Chromium (facoltativo).
"""
import asyncio
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = "8798"
NOMI = ("buono", "testo", "debole", "inutile", "sporco", "staccato", "salta", "muto")

MOCK = r"""
(() => {
  const ASCII = %ASCII%; let baud = 0; const fs = ASCII ? 193 : 250; let n = 0, t0 = null; const TIPO = '%TIPO%';
  window.__mockMind = 0.5; window.__mockJaw = 0; window.__mockStaccato = false; window.__inGioco = false;
  let seed = 12345; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const gauss = () => Math.sqrt(-2 * Math.log(Math.max(rnd(), 1e-12))) * Math.cos(2 * Math.PI * rnd());
  const ph = Array.from({ length: 16 }, () => rnd() * 6.283);
  const amp = (u) => ({ d: 5 + 0 * u, th: 4.5, a: 8.5 - 3.5 * u, b: 3 + 3.5 * u });
  function sample() {
    const u = TIPO === 'inutile' ? 0.5 : TIPO === 'debole' ? 0.5 + (window.__mockMind - 0.5) * 0.4 : window.__mockMind;
    if (TIPO === 'sporco' && window.__inGioco && n % (fs * 11) < fs * 4) window.__mockJaw = 2;     // disturbato 4 secondi su 11
    const t = n / fs, A = amp(u); let v = 0;
    const q = TIPO === 'debole' || TIPO === 'inutile' ? 1 + 0.45 * Math.sin(t * 1.3) * Math.sin(t * 0.7 + 1) : 1; A.a *= q; if (q !== 1) A.b *= 1 + 0.4 * Math.sin(t * 0.45);
    v += A.d * Math.sin(6.283 * 2.5 * t + ph[0]) + A.th * Math.sin(6.283 * 6 * t + ph[1]) + A.a * Math.sin(6.283 * 10 * t + ph[2]);
    v += A.b * (Math.sin(6.283 * 18 * t + ph[3]) + Math.sin(6.283 * 24 * t + ph[4])) / 1.4;
    v += gauss() * 2 + Math.sin(6.283 * 50 * t) + 10 * Math.sin(6.283 * 0.2 * t);
    if (window.__mockJaw > 0) { v += gauss() * 40; window.__mockJaw--; }
    n++; return Math.max(0, Math.min(1023, Math.round(512 + v)));
  }
  let started = false, outq = [];
  const enc = (str) => new TextEncoder().encode(str);
  function packet() {
    const p = new Uint8Array(16); p[0] = 0xC7; p[1] = 0x7C; p[2] = n & 255;
    for (let c = 0; c < 6; c++) { const v = c === 0 ? sample() : 512 + Math.round(gauss()); p[3 + 2 * c] = v >> 8; p[4 + 2 * c] = v & 255; }
    p[15] = 1; return p;
  }
  const port = {
    async open(o) { baud = o.baudRate; }, async close() {},
    writable: { getWriter() { return {
      async write(bytes) {
        const t = new TextDecoder().decode(bytes).trim().toUpperCase();
        if (t === 'WHORU') outq.push(enc('UNO-CLONE\r\n'));
        else if (t === 'START') { started = true; t0 = null; }
        else if (t === 'STOP') started = false;
      }, releaseLock() {} }; } },
    readable: { getReader() { let closed = false; return {
      async read() {
        if (window.__mockStaccato) { await new Promise((r) => setTimeout(r, 100)); return { value: new Uint8Array(0), done: closed }; }
        if (ASCII) {
          if (baud !== 9600) { await new Promise((r) => setTimeout(r, 20)); return { value: new Uint8Array(100), done: closed }; }   // zeri
          if (t0 === null) t0 = performance.now();
          const due = t0 + (n + 8) / fs * 1000, wait = due - performance.now();
          if (wait > 0) await new Promise((r) => setTimeout(r, wait));
          let txt = ''; for (let i = 0; i < 8; i++) txt += sample() + '\r\n';
          return { value: enc(txt), done: closed };
        }
        if (outq.length) return { value: outq.shift(), done: false };
        if (!started) { await new Promise((r) => setTimeout(r, 30)); return { value: new Uint8Array(0), done: closed }; }
        if (t0 === null) t0 = performance.now();
        const due = t0 + (n + 10) / fs * 1000, wait = due - performance.now();
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        const out = new Uint8Array(160); for (let i = 0; i < 10; i++) out.set(packet(), i * 16);
        return { value: out, done: closed };
      },
      async cancel() { closed = true; }, releaseLock() {} }; } },
  };
  Object.defineProperty(navigator, 'serial', { value: { requestPort: async () => port }, configurable: true });
  Object.defineProperty(navigator, 'getBattery', { value: async () => ({ charging: false, level: 0.9 }), configurable: true });
})();
"""

# Il giocatore finto: guida con le frecce, tiene premuto Spazio quando serve, e "pensa" come chiede la terra.
GIOCATORE = """() => { const S = window.__S, C = window.NC.core, k = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true }));
  setInterval(() => { window.__inGioco = S.fase === 'corsa'; if (S.fase !== 'corsa') return; const g = S.game, p = C.pilota(g, 0.5); k('ArrowRight', p.sterzo > 0.3); k('ArrowLeft', p.sterzo < -0.3);
    k('Space', !!S.ora && S.ora.s < p.bersaglio); window.__mockMind = (p.bersaglio / 0.9 + 1) / 2; }, 40); }"""


async def scenario(browser, nome, out):
    ctx = await browser.new_context(viewport={"width": 1280, "height": 800})
    pg = await ctx.new_page()
    errs = []
    pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    await pg.add_init_script(MOCK.replace("%ASCII%", "true" if nome == "testo" else "false").replace("%TIPO%", nome))
    if nome == "muto":
        await pg.add_init_script("window.__mockStaccato = true")
    await pg.goto("http://localhost:%s/?calib=12&durata=24" % PORT)
    await pg.click("text=Il sensore")
    await pg.click("#avvia")
    await pg.check("#s-ok")
    await pg.click("#s-collega")
    esito = ""
    if nome == "muto":
        await pg.wait_for_function("document.getElementById('s-check').textContent.includes('Non arriva nulla')", timeout=30000)
    else:
        await pg.wait_for_selector("#s-calibra:not([hidden])", timeout=30000)
        if nome == "testo":
            assert "Formato testo" in await pg.evaluate("document.getElementById('s-check').textContent"), "formato testo non riconosciuto"
    if nome not in ("salta", "muto"):
        await pg.click("#s-calibra")
        for _ in range(4):
            await pg.wait_for_function("document.getElementById('s-tempo').textContent.startsWith('Preparati')", timeout=30000)
            await pg.evaluate("m => { window.__mockMind = m; }", 0 if "Rilassamento" in await pg.inner_text("#s-blocco") else 1)
            await pg.wait_for_function("!document.getElementById('s-tempo').textContent.startsWith('Preparati')", timeout=15000)
        await pg.wait_for_selector("#s-esito:not([hidden])", timeout=40000)
        esito = (await pg.inner_text("#s-esito")).split("\n")[0]
        if out:
            await pg.screenshot(path=str(out / ("sensore-%s-1.png" % nome)))
    await pg.evaluate(GIOCATORE)
    await pg.click("#s-gioca")                      # deve essere SEMPRE disponibile
    await pg.wait_for_function("window.__S.fase === 'corsa'")
    await pg.wait_for_timeout(9000)
    if nome == "staccato":
        await pg.evaluate("window.__mockStaccato = true")
        await pg.wait_for_timeout(4000)
        esito += " | in gioco: " + await pg.inner_text("#sensore-testo")
    if out:
        await pg.screenshot(path=str(out / ("sensore-%s-2.png" % nome)))
    await pg.wait_for_selector("#fine:not([hidden])", timeout=60000)
    await pg.wait_for_function("/^(Salvata|Non)/.test(document.getElementById('f-salvataggio').textContent)")
    if out:
        await pg.screenshot(path=str(out / ("sensore-%s-3.png" % nome)))
    r = await pg.evaluate("(({series, ...r}) => ({...r, ferma: series.filter((s, i) => i && s.depth_m === series[i - 1].depth_m).length}))(window.__S.riga)")
    salvata = (await pg.inner_text("#f-salvataggio")).startswith("Salvata")
    quota = r["sensor_share_pct"]
    attesa = {"buono": quota > 80, "testo": quota > 80 and r["sensor_format"] == "ascii", "debole": quota < 60, "inutile": quota < 60, "sporco": 20 < quota < 75,
              "staccato": 15 < quota < 65, "salta": quota == 0, "muto": quota == 0}[nome]
    ok = salvata and attesa and not errs and r["depth_m"] > 24 and r["b_control"] == "misto" and r["source"] == "sensore"
    print("%-9s %s profondita' %.0f m, coerenza %.2f, quota del sensore %s%%, qualita' %s%%, livello %s, fermi %d s | %s %s"
          % (nome, "ok " if ok else "NO ", r["depth_m"], r["coherence_mean"], quota, r["quality_pct"], r["profile_level"], r["ferma"], esito, errs or ""), flush=True)
    await ctx.close()
    return ok


async def tutti(nomi, out):
    from playwright.async_api import async_playwright
    exe = os.environ.get("CHROMIUM", "/opt/pw-browsers/chromium")
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe if Path(exe).exists() else None, args=["--autoplay-policy=no-user-gesture-required"])
        try:
            res = await asyncio.gather(*(scenario(b, n, out) for n in nomi), return_exceptions=True)
        finally:
            await b.close()
    for n, r in zip(nomi, res):
        if isinstance(r, BaseException):
            print("%-9s NO  %s" % (n, r))
    return all(r is True for r in res)


def main() -> int:
    argv = sys.argv[1:]
    nomi = NOMI
    if "--solo" in argv:
        i = argv.index("--solo")
        nomi = tuple(argv[i + 1].split(","))
        del argv[i:i + 2]
    out = Path(argv[0]) if argv else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        srv = subprocess.Popen([sys.executable, "-m", "neurocontroller", "serve", "--data-dir", tmp, "--port", PORT],
                               cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            time.sleep(1.5)
            ok = asyncio.run(tutti(nomi, out))
        finally:
            srv.terminate()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
