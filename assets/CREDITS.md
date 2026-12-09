# RABE IS YOU — risorse grafiche

Ispirato a **Baba Is You**, di Hempuli / Arvi Teikari.

Tutte le immagini del gioco sono disegni originali del progetto, generati in codice
(puro Python, senza Pillow) dagli script in LAVORO/sprite-sources/:
- tessere delle parole (alfabeto disegnato a mano, biglietti delle proprietà), muro a ciottoli,
  porta, spritz e titolo: build_tiles.py (4 dicembre 2026, al posto degli sprite del remake);
- capo (toro) e i due Rabe (rapa e corvo): build_characters.py;
- orologio (oggetto 18:00): build_clock.py;
- posta: disegno nativo a 24 pixel, convertito con MCP pixel-art in una sessione precedente
  (mail.png; mail-mcp.png è una variante non usata dal gioco).

Viene ancora dal remake pubblico di miaklwalker (https://github.com/miaklwalker/BabaIsYou,
licenza MIT, nota completa in BABA-REMAKE-LICENSE.txt) soltanto la palette dei colori:
assets/palette.json e l'elenco `colours` in app.js. L'attribuzione al remake non implica che
questo invito sia un prodotto ufficiale di Hempuli.

Font dell'interfaccia: Jersey 25 (assets/fonts/Jersey25-Regular.ttf).
Copyright 2023 The Soft Type Project Authors
(https://github.com/scfried/soft-type-jersey), SIL Open Font License 1.1,
https://openfontlicense.org. Testo completo in assets/fonts/OFL.txt.

Licenze del gioco (dettagli in LICENSE.txt): codice MIT; disegni originali e testi
CC BY 4.0, © 2026 Rabebop.

Nessun servizio esterno è richiesto per giocare.
