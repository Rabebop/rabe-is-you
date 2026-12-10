# RABE IS YOU

![RABE IS YOU](assets/icons/icon-192.png)

**Gioca: <https://rabebop.github.io/rabe-is-you/>**

Un invito all'aperitivo che si gioca dal telefono. Sono le 17:59: fra Rabe e lo spritz ci sono il capo, il portinaio e un bar ancora chiuso. È un piccolo rompicapo a regole: le parole sul campo sono regole, e spingendole le cambi.

È un omaggio non ufficiale a *Baba Is You* di Hempuli (Arvi Teikari). Disegni, stanze, testi e codice sono originali; non è un prodotto di Hempuli.

## Come si gioca

1. **Scorri** il dito sul campo: Rabe si muove. Rabe sei tu.
2. **Spingi** le parole. Tre in fila fanno una regola: `WALL IS STOP` vuol dire che i muri bloccano. Togli una parola e la regola smette di valere.
3. **Tocca** chi è `WIN`. Di solito si beve.

Tre stanze (l'ufficio, la portineria, il bar), un biglietto d'invito alla fine e un livello bonus facoltativo: il rientro a casa. **ANNULLA** torna indietro di una mossa, tenuto premuto riavvolge. Nel **MENU** ci sono le regole attive, gli indizi, il cambio di personaggio (rapa o corvo) e il ritorno al menu principale.

Da computer: frecce o WASD per muoversi, Z annulla, M apre il menu.

## A tutto schermo

- **Android (Chrome):** toccando GIOCA il gioco passa a tutto schermo.
- **Android e iPhone:** dal menu del browser, *Aggiungi alla schermata Home*. Dall'icona il gioco si apre come un'app, senza barre del browser. Su iPhone: *Condividi* → *Aggiungi alla schermata Home*.

Funziona su browser recenti; su iPhone serve iOS 15.4 o successivo.

## Farlo girare in locale

È una pagina statica, senza dipendenze né servizi esterni. I moduli JavaScript non funzionano aprendo `index.html` come file: serve un piccolo server.

```bash
python3 -m http.server 4173 --bind 127.0.0.1
```

Poi apri <http://127.0.0.1:4173/>. Utili per provare: `?room=lobby`, `?room=bar`, `?room=home` aprono direttamente quella stanza; `?rabe=corvo` o `?rabe=rapa` scelgono il personaggio.

Test (Node 18 o successivo, nessun pacchetto da installare):

```bash
npm test
```

`node test/solve.js <stanza>` cerca la soluzione più corta con il motore del gioco.

## Dove sta che cosa

| File | Contenuto |
| --- | --- |
| `level.js` | Le stanze, gli indizi e i dati dell'invito (`invitation`: data, ora, luogo, mappa) |
| `engine.js` | Le regole del gioco |
| `stuck.js` | Riconosce quando non si può più vincere |
| `campaign.js` | La sequenza delle stanze |
| `app.js` | Interfaccia, menu, messaggi, condivisione su WhatsApp, tutto schermo |
| `index.html`, `style.css` | Schermate e aspetto |
| `solutions.js`, `test/` | Percorsi di soluzione e test |
| `assets/` | Disegni, palette, font, icone |

## Licenza

Il gioco è libero, con due licenze diverse:

- **Codice** (`.js`, `.html`, `.css`, test): **MIT**. Puoi usarlo, modificarlo e ridistribuirlo come vuoi, anche per scopi commerciali, mantenendo la nota di copyright e la licenza.
- **Disegni e testi originali** (immagini in `assets/`, stanze, messaggi, biglietto): **[Creative Commons Attribuzione 4.0](https://creativecommons.org/licenses/by/4.0/deed.it)**. Puoi riusarli e modificarli, anche per scopi commerciali, citando «RABE IS YOU di Rabebop» e indicando se hai fatto modifiche.

Restano con la propria licenza:

- il font **Jersey 25** di The Soft Type Project Authors, SIL Open Font License 1.1 ([`assets/fonts/OFL.txt`](assets/fonts/OFL.txt));
- la **palette dei colori**, presa dal [remake di miaklwalker](https://github.com/miaklwalker/BabaIsYou), licenza MIT ([`assets/BABA-REMAKE-LICENSE.txt`](assets/BABA-REMAKE-LICENSE.txt)).

Nome, regole e aspetto di *Baba Is You* restano dei loro autori: queste licenze non danno diritti su di essi. Testo completo in [`LICENSE.txt`](LICENSE.txt); crediti in [`assets/CREDITS.md`](assets/CREDITS.md).

© 2026 Rabebop
