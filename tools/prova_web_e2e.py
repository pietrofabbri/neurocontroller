"""Prove del gioco nel browser, senza sensore: guida, partite, pausa, telefono, scheda, archivio.

    python3 tools/prova_web_e2e.py [cartella-per-gli-screenshot] [--statico]

--statico: serve web/app con un semplice server di file, come sul sito pubblicato (le partite restano nel browser);
senza, usa il server locale con un database temporaneo. Un giocatore finto preme gli stessi tasti di una persona.
Richiede Playwright con Chromium (non e' una dipendenza del progetto). Esce con codice diverso da 0 se qualcosa non va.
"""
import asyncio
import os
import subprocess
import sys
import tempfile
import time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = "8799"
GIOCATORE = """() => { const S = window.__S, C = window.NC.core, k = (c, d) => dispatchEvent(new KeyboardEvent(d ? 'keydown' : 'keyup', { code: c, bubbles: true })); let giro = 0;
  setInterval(() => { if (S.fase !== 'corsa' && S.fase !== 'guida') return; const g = S.game, p = C.pilota(g, 0.4); giro++;
    if (S.lezione && S.lezione.n === 0) p.sterzo = giro % 40 < 20 ? 1 : -1;
    k('ArrowRight', p.sterzo > 0.3); k('ArrowLeft', p.sterzo < -0.3); k('Space', !!S.ora && S.ora.s < p.bersaglio);
    if (S.conf.musica === 'un-cursore') { const e = document.getElementById('mus-esito').textContent; k('KeyW', e.includes('energia')); k('KeyS', e.includes('calma')); } }, 40); }"""


async def apri(b, errs, statico, durata=12, **ctx):
    c = await b.new_context(**(ctx or {"viewport": {"width": 1280, "height": 760}}))
    pg = await c.new_page()
    pg.on("console", lambda m: errs.append(m.text) if m.type in ("error", "warning") and not (statico and "404" in m.text) else None)
    pg.on("pageerror", lambda e: errs.append("PAGEERROR " + str(e)))
    await pg.goto("http://localhost:%s/?durata=%d" % (PORT, durata))
    return pg


async def fino_alla_fine(pg):
    await pg.wait_for_selector("#fine:not([hidden])", timeout=90000)
    await pg.wait_for_function("/^(Salvata|Non)/.test(document.getElementById('f-salvataggio').textContent)")
    assert (await pg.inner_text("#f-salvataggio")).startswith("Salvata"), await pg.inner_text("#f-salvataggio")
    return await pg.evaluate("window.__S.riga")


async def guida(b, errs, statico, foto):
    """La guida si completa facendo i gesti e porta da sola alla prima partita."""
    pg = await apri(b, errs, statico)
    await foto(pg, "inizio")
    await pg.evaluate(GIOCATORE)
    await pg.click("#guida")
    await pg.wait_for_function("window.__S.lezione && window.__S.lezione.n === 2", timeout=40000)
    await pg.wait_for_timeout(1500)
    await foto(pg, "guida")
    r = await fino_alla_fine(pg)
    assert r["b_control"] == "tasto" and r["difficulty"] == "facile" and r["n_people"] == 1 and r["player_a"] == r["player_b"]
    return "guida completata, prima partita %.0f m" % r["depth_m"]


async def due(b, errs, statico, foto):
    """In due con un cursore per la musica; pausa e ripresa; i dati sopravvivono alla ricarica."""
    pg = await apri(b, errs, statico, 14)
    await pg.click("text=Due")
    await pg.evaluate(GIOCATORE)
    await pg.click("#avvia")
    await pg.wait_for_function("window.__S.fase === 'corsa'")
    await pg.wait_for_timeout(5000)
    await foto(pg, "due")
    await pg.keyboard.press("Escape")
    t0 = await pg.evaluate("window.__S.game.t")
    await foto(pg, "pausa")
    await pg.wait_for_timeout(700)
    assert await pg.evaluate("window.__S.game.t") == t0, "in pausa il tempo si ferma"
    await pg.click("#p-continua")
    r = await fino_alla_fine(pg)
    assert r["player_a"] != r["player_b"] and r["n_people"] == 2 and r["music_mode"] == "un-cursore"
    assert r["sensor_share_pct"] is None and r["quality_pct"] == 100
    await foto(pg, "fine")
    await pg.keyboard.press("Enter")                       # "Ancora" ha il fuoco
    await pg.wait_for_function("window.__S.fase === 'corsa'")
    await pg.keyboard.press("Escape")
    await pg.click("#p-esci")
    await pg.reload()
    await pg.click("#apri-archivio")
    await pg.wait_for_function("document.getElementById('classifica').textContent.includes(' m')")
    await pg.wait_for_timeout(300)
    await foto(pg, "archivio")
    return "in due %.0f m" % r["depth_m"]


async def computer(b, errs, statico, foto):
    """Mente simulata, tre cursori con deriva, scheda del partecipante, disturbo finto."""
    pg = await apri(b, errs, statico, 14)
    await pg.click("#apri-archivio")
    await pg.wait_for_function("document.getElementById('selA').options.length > 0")
    for _ in range(2):
        await pg.click("#nuovo")
        await pg.wait_for_timeout(300)
    await pg.click("#schedaA")
    await pg.wait_for_selector("#scheda[open]")
    await pg.fill("#sc-eta", "17")
    await pg.select_option("#sc-genere", "donna")
    await pg.check("#sc-consenso")
    await pg.select_option("#sc-da", "genitore_tutore")
    await pg.click("#sc-salva")
    await pg.wait_for_function("!document.getElementById('scheda').open")
    await pg.click("#avanzate > summary")
    await pg.check("#o-tre")
    await pg.fill("#c-sonno", "7")
    await pg.click("#archivio .chiudi")
    await pg.click("text=Il computer")
    await pg.evaluate(GIOCATORE)
    await pg.click("#avvia")
    await pg.wait_for_function("window.__S.fase === 'corsa'", timeout=20000)
    assert await pg.is_visible("#badge-sim"), "V-10: il simulato si vede sempre"
    v = "JSON.stringify(window.__S.music.p)"
    v0 = await pg.evaluate(v)
    await pg.wait_for_timeout(3000)
    assert await pg.evaluate(v) != v0, "i tre cursori scivolano"
    await foto(pg, "computer")
    await pg.keyboard.press("j")
    r = await fino_alla_fine(pg)
    assert r["b_control"] == "computer" and r["source"] == "simulata" and r["music_mode"] == "tre-cursori" and r["b_sleep_h"] == 7 and r["artifact_s"] > 1
    return "mente simulata %.0f m, segnale sporco %.1f s" % (r["depth_m"], r["artifact_s"])


async def telefono(b, errs, statico, foto):
    """Solo tocco: un dito trascina la talpa, l'altro tiene il tasto grande."""
    pg = await apri(b, errs, statico, 14, viewport={"width": 390, "height": 780}, has_touch=True, is_mobile=True, device_scale_factor=2)
    await foto(pg, "telefono-inizio")
    assert await pg.evaluate("document.documentElement.scrollWidth <= innerWidth")
    b1 = await pg.locator("#avvia").bounding_box()
    assert b1["y"] + b1["height"] <= 780, "Gioca si vede senza scorrere"
    await pg.tap("#avvia")
    await pg.wait_for_function("window.__S.fase === 'corsa'")
    cdp = await pg.context.new_cdp_session(pg)
    m = await pg.locator("#t-mente").bounding_box()
    dito = lambda i, x, y: {"id": i, "x": x, "y": y}
    big = dito(2, m["x"] + 40, m["y"] + 40)
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [dito(1, 150, 420)]})
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchStart", "touchPoints": [dito(1, 150, 420), big]})
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchMove", "touchPoints": [dito(1, 230, 420), big]})
    await pg.wait_for_timeout(1300)
    x, s = await pg.evaluate("[window.__S.game.x, window.__S.ora.s]")
    await foto(pg, "telefono-gioco")
    await cdp.send("Input.dispatchTouchEvent", {"type": "touchEnd", "touchPoints": []})
    await pg.wait_for_timeout(1500)
    s2 = await pg.evaluate("window.__S.ora.s")
    assert x > 0.3 and s > 0.5 and s2 < 0, "tocco: x %.2f, premuto %.2f, lasciato %.2f" % (x, s, s2)
    await fino_alla_fine(pg)
    await foto(pg, "telefono-fine")
    return "tocco: sterza e tiene premuto insieme"


async def tutte(statico, out):
    from playwright.async_api import async_playwright
    exe = os.environ.get("CHROMIUM", "/opt/pw-browsers/chromium")

    async def foto(pg, nome):
        if out:
            await pg.screenshot(path=str(out / (nome + ".png")))
    ok = True
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=exe if Path(exe).exists() else None, args=["--autoplay-policy=no-user-gesture-required"])
        prove = (guida, due, computer, telefono)
        errori = [[] for _ in prove]
        res = await asyncio.gather(*(f(b, e, statico, foto) for f, e in zip(prove, errori)), return_exceptions=True)
        for f, e, r in zip(prove, errori, res):
            bene = isinstance(r, str) and not e
            ok = ok and bene
            print("%-9s %s %s %s" % (f.__name__, "ok" if bene else "NO", r if isinstance(r, str) else repr(r), e or ""))
        await b.close()
    return ok


def main() -> int:
    args = [a for a in sys.argv[1:] if not a.startswith("--")]
    statico = "--statico" in sys.argv
    out = Path(args[0]) if args else None
    if out:
        out.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        cmd = ([sys.executable, "-m", "http.server", PORT, "--bind", "127.0.0.1", "--directory", str(ROOT / "web" / "app")]
               if statico else [sys.executable, "-m", "neurocontroller", "serve", "--data-dir", tmp, "--port", PORT])
        srv = subprocess.Popen(cmd, cwd=str(ROOT), stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        try:
            time.sleep(1.5)
            ok = asyncio.run(tutte(statico, out))
        finally:
            srv.terminate()
    return 0 if ok else 1


if __name__ == "__main__":
    sys.exit(main())
