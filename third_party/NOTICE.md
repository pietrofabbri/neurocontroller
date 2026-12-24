# Attribuzioni e materiali di terzi

## Formula64x64 (sprite delle auto)

- Uso: lo sprite `spr_car` (`game/BLeppo2/sprites/spr_car/`) e' **identico pixel per
  pixel** a `black_car.png` del pacchetto Formula64x64 (verificato confrontando i
  due file). Gli altri sprite (`spr_road`, `spr_muro`, `Spr_albero`, `spr_tile`,
  `spr_background`) **non sono stati confrontati** con il pacchetto: la loro origine
  va verificata prima di pubblicare.
- Licenza: **Creative Commons Attribution 4.0 International (CC BY 4.0)** -
  <https://creativecommons.org/licenses/by/4.0/>
- Autore indicato nel file di licenza originale: **Justinas0192**.
- File di licenza originale: `third_party/Formula64x64/license.txt` (copia identica
  a quella distribuita con il pacchetto).
- Modifiche: `spr_car` risulta **non modificato** rispetto all'originale. Se in
  futuro lo si modifica, la licenza richiede di **indicarlo**.

## Software e firmware di terzi (non inclusi)

- **Chords** e **Chords-Arduino-Firmware** (Upside Down Labs): vedi `firmware/README.md`.
- **GameMaker** (YoYo Games/Opera): motore con cui e' realizzato il gioco; il
  runner binario per macOS presente nello zip originale **non e' stato incluso**.
- Estensione "yellowafterlife" per GameMaker: citata nel diario come tentativo
  scartato; non e' in questo repository.

## Caratteri della versione web (`web/app/font/`)

- **Grandstander** (Etcetera Type Co) e **Atkinson Hyperlegible** (Braille Institute of America), entrambi con licenza
  **SIL Open Font License 1.1**: testi in `third_party/font/`. File non modificati (sottoinsieme latino distribuito da
  Fontsource 5.3.1), copiati qui perche' il gioco deve funzionare senza rete (vincolo V-15).
