# Neurocontroller - videogioco controllato da un sensore EEG

Progetto scolastico di orientamento (PNRR, a.s. 2025/26): un **videogioco in cui il
controller e' un sensore EEG** (BioAmp EXG Pill + Arduino) letto in tempo reale e
collegato a un gioco GameMaker. Realizzato da un gruppo di studenti volontari con il
docente referente, con metodo **MVP incrementale** e quattro ruoli (hardware, audio
design, deployment, game design).

> **Stato (24 dicembre 2026): il gioco richiesto esiste nella versione web, "La talpa" (W1.0), e si gioca anche
> senza sensore o con un sensore che funziona male.** Per provarlo: `python3 -m neurocontroller serve`, poi
> `http://localhost:8765/`. Il sensore EEG vero e' stato provato una sola volta, con segnale molto disturbato.
> Il gioco GameMaker degli studenti resta un prototipo della catena sensore -> gioco.
> Dettagli: [`web/05-talpa-w0.md`](web/05-talpa-w0.md) e [`docs/03-stato-attuale.md`](docs/03-stato-attuale.md).

## Cos'e' il gioco richiesto

Due giocatori **cooperano** per fare piu' punti possibile in **10 minuti** (nella versione web, dal 10/10/2026, **5 minuti**).
**A** usa un controller tradizionale e fa variare la **musica**; **B** usa il controller
EEG e, guidato dalla musica di A, cambia il proprio stato mentale
(**concentrato / rilassato**). Il punteggio cresce quando lo stato di B e' coerente con
la condizione del gioco (esempio originale: terreno compatto/soffice per una talpa
che scava). Vedi [`docs/02-richieste-originali.md`](docs/02-richieste-originali.md).

> **Per riprendere il lavoro: [`RIPARTIRE.md`](RIPARTIRE.md).**

## Ordine di lettura consigliato

1. [`docs/02-richieste-originali.md`](docs/02-richieste-originali.md) - **cosa e' stato chiesto** (requisiti `R-01...R-13`).
2. [`docs/01-architettura.md`](docs/01-architettura.md) - **come e' fatto** (pipeline, protocollo UDP, oggetti del gioco).
3. [`docs/03-stato-attuale.md`](docs/03-stato-attuale.md) - **a che punto siamo** rispetto alle richieste.
4. [`docs/04-roadmap-mvp.md`](docs/04-roadmap-mvp.md) - **come chiudere** (tappe M0-M6, decisioni aperte D1-D6).
5. [`docs/05-sicurezza-privacy-etica.md`](docs/05-sicurezza-privacy-etica.md) - **limiti scientifici, sicurezza, privacy**: da leggere prima di usarlo in pubblico.
6. [`docs/06-neuroville-e-fondamenti.md`](docs/06-neuroville-e-fondamenti.md) e [`docs/07-diario-studenti.md`](docs/07-diario-studenti.md) - materiale didattico e storia del lavoro.
7. [`docs/08-calibrazione.md`](docs/08-calibrazione.md) - **calibrazione per persona**: compiti cognitivi, metodo, cosa e' verificato e cosa no.
8. [`docs/GLOSSARIO.md`](docs/GLOSSARIO.md) - termini.
9. [`web/`](web/README.md) - **versione web**: la **talpa** giocabile con B simulato e database locale (`python3 -m neurocontroller serve`), piu' decisioni, vincoli, architettura, pulizia del segnale e piano a tappe.

## Struttura del repository

```
README.md
docs/                  documentazione (numerata, vedi sopra)
web/                   versione web: documentazione e app (web/app, tappa W0)
game/BLeppo2/          progetto GameMaker (IDE 2024.14.4.222)
neurocontroller/       calibrazione per persona + riconoscimento dello stato + invio al gioco
tools/udp_sim.py       simulatore del bridge: prova il gioco senza sensore
tests/                 test automatici (unittest, solo libreria standard)
bridge/                bridge.py (seriale -> UDP)        DA RECUPERARE
firmware/              firmware Arduino modificato        DA RECUPERARE
data/                  dati dei test (anonimi) e schema   DA RECUPERARE
third_party/           licenze e attribuzioni (CC BY 4.0 per gli sprite)
```

## Calibrare una persona (il flusso di ogni sessione)

Ogni persona reagisce in modo diverso: prima di giocare si fa una **calibrazione di circa 7
minuti** con compiti cognitivi (respiro lento, calcolo mentale, movimenti volontari). Il
programma dice se per *quella persona* il controllo e' **usabile, debole o non affidabile**, e
si rifiuta di andare avanti se non lo e'. Metodo e limiti: [`docs/08-calibrazione.md`](docs/08-calibrazione.md).

```
python3 -m neurocontroller demo                        # prova guidata SENZA sensore (segnale simulato)
python3 -m neurocontroller ports                       # trova la porta dell'Arduino
python3 -m neurocontroller check                       # il segnale e' sensato?
python3 -m neurocontroller calibrate                   # calibra la prossima persona (P01, P02...)
python3 -m neurocontroller live --profile P01 --udp    # riconosce lo stato e comanda il gioco
```

Serve solo Python >= 3.8 (con il sensore vero anche `pip install pyserial`). I profili restano
sul computer in `data/profiles/` e **non** vanno in Git. Il codice del sensore reale e' ancora
**non verificato**: il formato seriale e i 250 campioni/s sono assunzioni (sezione 6 del
documento 08).

## Test e integrazione continua (GitHub Actions)

```
python3 -m unittest discover -s tests     # tutti i test (circa 30 secondi, nessun sensore)
python3 tools/check_repo.py               # nessun dato personale tracciato da Git
```

Il workflow [`.github/workflows/ci.yml`](.github/workflows/ci.yml) li esegue a ogni push su
`main` e a ogni pull request, su **Linux, Windows e macOS** e con piu' versioni di Python
(3.8 su Ubuntu 22.04, 3.9 e 3.13 ovunque, 3.11 su Linux), piu' una prova completa senza sensore
(`demo`) e il controllo `check_repo.py`. Non usa segreti ne' permessi di scrittura. L'esito si
vede nella scheda **Actions** del repository.

Cosa la CI **non** copre: il sensore EEG e GameMaker non girano li'. I test usano segnale
simulato e controllano porta e comandi del gioco **leggendo i file `.gml` come testo**: che il
gioco, aperto in GameMaker, reagisca davvero resta una prova manuale (`docs/04-roadmap-mvp.md`,
tappa M0). Il controllo `check_repo.py` esiste perche' `.gitignore` si aggira con `git add -f`.

## Come provarlo (senza sensore)

Requisiti: **GameMaker** (stessa versione dell'IDE o successiva, per il progetto) e
**Python >= 3.8**.

1. Aprire `game/BLeppo2/BLeppo2.yyp` in GameMaker ed eseguire il gioco (il gioco apre
   un socket UDP sulla porta **6510**; una sola copia alla volta).
2. In un terminale, dalla radice del repository:

   ```
   python3 tools/udp_sim.py demo --seconds 10
   ```

   L'auto si muove a destra, su, a sinistra. Comandi singoli:
   `python3 tools/udp_sim.py send b --count 20` (`a` sinistra, `b` destra, `g` su).
3. Tenendo premuto il **tasto freccia su** la strada scorre.
4. Test del simulatore: `python3 -m unittest discover -s tests -v`.

> Il comportamento dentro GameMaker e' stato dedotto dalla lettura del codice: **non
> e' stato eseguito nell'ambiente di analisi**. Se il passo 2 non muove l'auto, vedi
> "Rischi noti del protocollo" in `docs/01-architettura.md` (provare `--no-nul`).

## Convenzioni

- **Nessun nome di studente** nel repository: si usano i ruoli.
- **Nessun dato EEG identificabile** versionato (`data/raw/` e' ignorata).
- Ogni modifica funzionale aggiorna `docs/03-stato-attuale.md`.
- Una tappa della roadmap e' chiusa solo quando il suo criterio di accettazione e' soddisfatto.
- Per chi riprende il progetto (persona o AI) senza il contesto della conversazione
  da cui e' nato: tutto cio' che serve e' in `docs/`. Le affermazioni sono marcate
  come **verificate** (dal codice), **riferite** (dal diario) o **inferenze/ipotesi**.

## Crediti e licenze

- Idea e coordinamento: docente referente. Codice del gioco e documento "progetto
  gioco mente": studenti del gruppo; bridge, firmware, guida: vedi i README di
  `bridge/` e `firmware/` (da recuperare).
- Sprite delle auto: **Formula64x64**, CC BY 4.0, autore Justinas0192 -
  vedi [`third_party/NOTICE.md`](third_party/NOTICE.md).
- **Licenza del codice del progetto: non ancora scelta** (decisione D5).
