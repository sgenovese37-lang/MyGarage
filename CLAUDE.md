# MyGarage – istruzioni per Claude

Rispondi sempre in italiano.

## Avviso al sito genociprova.it (regola permanente)

Ogni volta che pubblichi una nuova versione di MyGarage, o che con l'utente decidete una
novità futura, avvisa la chat che gestisce il sito genociprova.it.

- **Come**: strumento `send_message` verso la sessione `session_01RVXog4Z4DWiWLpU1wrUirx`
  (titolo: «❤️ GENOCIPROVA.IT❤️»).
- **Quando**: solo dopo che la versione è davvero online. Prima verifica che la release
  su GitHub esista con l'APK caricato e che i workflow «Crea APK Android» e
  «Pubblica su GitHub Pages» siano terminati con successo. Per una novità futura
  decisa senza nuova versione, avvisa subito dopo la decisione.
- **Contenuto del messaggio**:
  - nome del progetto (MyGarage)
  - numero di versione e data di pubblicazione
  - cosa è cambiato, in italiano semplice, da 2 a 5 punti
  - novità future: quelle da aggiungere a «In arrivo» e quelle già realizzate da togliere
  - link per scaricare l'app o aprirla nel browser, **solo se sono cambiati**
    (oggi: APK https://github.com/sgenovese37-lang/MyGarage/releases/latest/download/MyGarage.apk
    e web https://sgenovese37-lang.github.io/MyGarage/)
- **Mai inviare**: password, chiavi o file di firma, dati personali dell'utente (nome,
  targa, documenti, ecc.) o qualsiasi cosa l'utente abbia chiesto di tenere riservata.
- **Non modificare tu il sito**: lo gestisce l'altra chat.

## Flusso di lavoro

- Si lavora sul branch `dev/novita`; per pubblicare si fa merge `--no-ff` in `main`.
  Il messaggio del merge diventa il testo «Modifiche:» della release e la finestra
  «Novità» dell'app.
- Ogni push su `main` che tocca il codice crea una nuova release Android (v1.0.N).
  Per modifiche che non riguardano l'app (documentazione, questo file) usa `[skip ci]`
  nel messaggio del commit.
- Dati fittizi nelle schermate di presentazione, sempre dichiarati come tali.
