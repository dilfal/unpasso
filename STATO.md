# STATO — Un passo (26/11/2026)

## Fatto
- Web app iPhone online su https://unpasso.070293.xyz (repo pubblico github.com/dilfal/unpasso, Pages da main/root).
  Per gh/push: `GH_TOKEN=$(gh auth token -u dilfal)`. Worker avvisi `..\avvisi-unpasso.070293.xyz` online.
  Wrangler: `env -u CLOUDFLARE_API_TOKEN -u CLOUDFLARE_ACCOUNT_ID npx wrangler ...` (login OAuth).
- Timer stile «Disco» (commit c471ee3, pubblicato).
- **Scheda Impara** (commit d400226, pubblicata su Pages il 26/11, sw v13 online): `impara.js` + `lezioni-1..4.js`
  (60 lezioni, 8 moduli, scaletta e fonti in `SCALETTA_IMPARA.md`), schermate `impara`, `impara/biblioteca`,
  `impara/lezione`; tab iniziale Impara; stato `S.impara` (lette, esiti, utili, ripasso a +3/+10/+30 giorni, ora del
  promemoria). `avvisi.js`: avviso `lez<AAAAMMGG>` per 14 giorni, saltati i giorni letti. `timer.js`: parcheggio
  delle distrazioni (`S.parked`, `P.timer.parkCheck/parkSheet`). Tolta la vecchia Altro > Schede (18 schede
  assorbite nelle lezioni, tabella in fondo alla scaletta). Cache sw `un-passo-v13`. CONTRATTO.md aggiornato.
- Revisione finale del 26/11: nessun difetto; corrette due note (guardia su `S.impara.rip[n]` non oggetto in
  `imp_ripok`, tolte le regole CSS `.schede` inutili).

- **Approfondimenti delle lezioni** (26/11, NON ancora committati né pubblicati): in tutte le 60 lezioni
  `approfondimento` è un array di 4-6 `{h, p}` (284-442 parole), scritto dalle fonti in `Dev\Fonti\ADHD`;
  `impara.js` mostra `h` come `<h4>`, `.imp-more h4` in styles.css, cache `un-passo-v14`, campi `fonte` completati.
  Revisione finale fatta, correzioni applicate. Gli esempi quotidiani sono scene inventate (illustrano le fonti).

## Prossimo passo
0. Col sì dell'utente: commit (escluso `71n0EUBhHZL.jpg`) e push su main → Pages.
1. Su iPhone: aprire Impara, leggere una lezione, impostare l'ora del promemoria, provare il parcheggio nel timer.
2. Ancora da provare su iPhone: promemoria (Attiva → Avviso di prova) e stile Disco.

## Dubbi aperti
- In pausa il testo «Alzati, bevi…» sta sotto «Finisce alle», fuori dal gruppo centrato (estetico).
- iOS potrebbe rifiutare `subscribe()` senza tocco in `recover()`: compare l'invito a riattivare.
- Push con 429/5xx dal servizio push: persa senza nuovo tentativo (scelta).
- Due funzioni HHMM diverse (`altro.js:21` più permissiva, `impara.js:25`): innocuo, `setOra` rivalida.
- Lezioni 44 (respiro, fonte debole) e 46-47 (farmaci: solo informazione, nessuna dose): da rileggere se serve.
