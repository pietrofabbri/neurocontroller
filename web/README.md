# web/ - versione web del neurocontroller

> **Stato (24 dicembre 2026): app W1.0** - la **talpa** si gioca **sempre**, da soli o in due: un tasto fa la parte
> della mente e subentra da solo quando il sensore e' sporco, assente o poco affidabile. Guida di un minuto, tre
> difficolta', telefono, gamepad, grafica nuova (`05-talpa-w0.md` sez. 0, decisione WD-6 in `01`).
> Si avvia con `python3 -m neurocontroller serve`. Il sensore **vero** e' stato provato una volta sola (ottobre,
> segnale molto disturbato): la W1.0 e' provata con sensori **finti**; la pulizia del segnale (`03`) resta da fare.

## Che cos'e'

L'idea e' rifare il neurocontroller come **applicazione web**: una pagina che gira nel browser, senza
installare nulla, in cui

- il **giocatore B** e' controllato dal **sensore EEG** (BioAmp EXG Pill + Arduino, letto via USB dal
  browser) oppure, in assenza di sensore, da una **persona simulata**;
- il **giocatore A** usa un controller tradizionale (tastiera o gamepad) e fa variare la **musica** per
  aiutare B a restare nello stato mentale giusto;
- si gioca in due, in **5 minuti** (richiesta originale: 10; dimezzati il 10/10/2026), con un punteggio condiviso.

E' la stessa richiesta originale (`docs/02-richieste-originali.md`, R-01...R-09), su una piattaforma
che si presta anche ad altro: si puo' **far vedere** a chi non ha mai visto il progetto (per esempio
nell'orientamento alle scuole medie) e puo' accogliere **altre cuffie** in futuro.

## Rapporto con la versione GameMaker

- Il gioco GameMaker degli studenti (`game/BLeppo2/`) **non viene toccato ne' buttato**. Se gli
  studenti vogliono proseguirlo, hanno tutto quello che serve (protocollo UDP documentato in
  `docs/01-architettura.md`, pacchetto Python `neurocontroller/` che gli parla).
- **Chi cura questa documentazione abbandona l'ipotesi di sviluppare ulteriormente il lato
  GameMaker.** Resta pero' compatibile: la versione web non lo sostituisce, e' un **secondo
  binario**. Il confronto tra le due scelte puo' essere materia di lezione.
- Un browser **non puo' inviare pacchetti UDP**: la versione web **non** comanda il gioco
  GameMaker. Per comandarlo serve ancora il pacchetto Python.

## Indice

| File | Contenuto |
|------|-----------|
| [`01-decisioni-e-vincoli.md`](01-decisioni-e-vincoli.md) | Decisioni prese, **vincoli** (V-xx), tracciabilita' verso i requisiti originali R-xx |
| [`02-architettura.md`](02-architettura.md) | Moduli, flusso dei dati, cosa si eredita dal codice Python, piattaforma browser |
| [`03-pulizia-del-segnale.md`](03-pulizia-del-segnale.md) | **La "bella pulizia"**: disturbi, rilevatori, protocollo di validazione, limiti |
| [`04-piano-e-accettazione.md`](04-piano-e-accettazione.md) | Tappe W0-W4 con criteri di accettazione, rischi, decisioni aperte |
| [`05-talpa-w0.md`](05-talpa-w0.md) | La talpa: come si avvia, regole del gioco, sensore, database, cosa manca, prima prova reale |
| [`06-dati-ricerca.md`](06-dati-ricerca.md) | **Dizionario dei dati**, protocollo di raccolta, etica e privacy, limiti, analisi |
| [`07-secondo-parametro-mentale.md`](07-secondo-parametro-mentale.md) | Proposta di un secondo parametro mentale: **accantonata** dal docente il 10/10/2026 (resta come archivio) |
| [`08-percorso-attenzione.md`](08-percorso-attenzione.md) | Proposta di percorso didattico sull'attenzione (contemplative studies) per le medie, con la talpa come tappa finale disaccoppiata |
| [`app/`](app/) | il codice (HTML, JavaScript, CSS: nessuna compilazione, V-14) |

## Come leggere questi documenti

- Cio' che e' **verificato nel codice del repository** e' indicato con il file (per esempio
  `neurocontroller/dsp.py`). Cio' che e' **proposta** e' etichettato *proposta* o *da tarare*.
  Cio' che dipende da **EEG vero** e' *non verificato*: nessun EEG vero e' mai stato misurato con
  questo progetto (`docs/08-calibrazione.md`, sezione 7).
- Gli identificatori: `R-xx` requisiti originali; `D1-D6` decisioni aperte della roadmap GameMaker;
  `V-xx` vincoli della versione web; `WD-x` decisioni aperte della versione web; `W0-W4` tappe.
- I documenti sono pensati per essere letti **senza il contesto della conversazione** in cui sono nati,
  anche da un'altra persona o da un'altra intelligenza artificiale.
