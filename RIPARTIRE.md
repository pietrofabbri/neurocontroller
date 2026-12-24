# Per ripartire

Da leggere per primo quando si riprende il lavoro. Aggiornato il 24/12/2026.

## Dove siamo

- "La talpa" **W1.0** e' pronta sul branch `cantiere/giocabile`. **Non e' ancora su `main`**: quando Pietro dice di unirla, il sito https://pietrofabbri.github.io/neurocontroller/ si aggiorna da solo (`.github/workflows/pages.yml`).
- Richiesta di Pietro (24/12): giocabile anche se i sensori funzionano male, piu' bella, semplice, intuitiva, completa. E' la decisione WD-6 in `web/01-decisioni-e-vincoli.md`.
- Si lavora solo sulla versione web. Il gioco GameMaker non si tocca.

## Come provarla

```
python3 -m neurocontroller serve      # poi http://localhost:8765/ in Chrome o Edge
```

## Che cosa leggere

1. `web/05-talpa-w0.md`, sezione 0: come funziona la W1.0.
2. `web/01-decisioni-e-vincoli.md`: vincoli V-xx (dati solo in locale, solo codici P01, segnale simulato sempre dichiarato, niente file esterni, nessuna compilazione).
3. `web/06-dati-ricerca.md`: dizionario dei dati (un test pretende che ogni colonna sia descritta).

Codice: regole in `web/app/js/core.js` (il passaggio tra sensore e tasto e' `Comando`), schermate in `main.mjs`, disegno in `view.mjs`, sensore in `sensore.mjs`, archivio in `neurocontroller/server.py` e `archivio_locale.mjs` (vanno cambiati insieme).

## Prove da rifare dopo ogni modifica

```
node --test web/app/test/*
python3 -m unittest discover -s tests
python3 tools/check_repo.py
python tools/prova_web_e2e.py [--statico]                     # serve Playwright
python tools/prova_web_sensore.py --solo buono,testo,debole,inutile
python tools/prova_web_sensore.py --solo sporco,staccato,salta,muto
```

Le prove del sensore vanno lanciate quattro alla volta e non insieme ad altre: con il computer carico scadono i tempi.

## Prossimi passi

1. Pietro prova la W1.0 e decide se unirla.
2. Provarla con il sensore vero (computer a batteria) e guardare il motivo degli scarti: a ottobre il segnale era pulito solo al 45% e la causa non e' nota (`web/05`, sez. 8).
3. Sentire il bilanciamento con persone vere: velocita', ostacoli e stelle sono tarati con giocatori finti (`core.js`: `CFG`, `DIFFICOLTA`, `stelle`).
4. Provare un gamepad vero e telefoni veri.
5. Pulizia del segnale con rilevatori di battiti di ciglia, salti e raffiche (`web/03`), solo progettata.
