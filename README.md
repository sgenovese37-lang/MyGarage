# MyGarage

App mobile (PWA) per gestire i tuoi veicoli: **scadenze**, **spese** e **documenti** in un unico posto.
Funziona offline e i dati restano sul dispositivo.

- **App Android (APK):** https://github.com/sgenovese37-lang/MyGarage/releases/latest/download/MyGarage.apk
- **Versione web:** https://sgenovese37-lang.github.io/MyGarage/

## Funzionalità

- **Garage** — auto, moto e altri veicoli con targa, anno, chilometri e dettagli tecnici dal libretto (alimentazione, cilindrata, potenza in kW e CV, cambio, classe ambientale, pneumatici, telaio); per ognuno la prossima scadenza e il totale speso.
- **Scadenze** — assicurazione, bollo, revisione, tagliando… con conto alla rovescia (“Tra 4 g”), evidenziate se vicine o scadute, e segnabili come completate.
- **Aspetto** — animazione di avvio con logo e nome (disattivabile da *Dati*), disegno di ogni veicolo in base alla carrozzeria (SUV, utilitaria, berlina, station wagon, monovolume, coupé, cabrio, pick-up, furgone, moto, scooter) (riconosciuta dal modello, es. “Peugeot 3008” → SUV) e al colore scelto, animazione quando aggiungi un veicolo, riepilogo delle novità alla prima apertura dopo un aggiornamento.
- **Foto del libretto e della polizza** — con una foto l’app legge targa, modello, immatricolazione, ultima revisione, dati tecnici e scadenza dell’assicurazione. Il riconoscimento del testo (ML Kit) avviene sul telefono: le foto non vengono inviate. I dati trovati si controllano prima di usarli.
- **Distributori più economici** — prezzi di oggi dagli open data del Ministero delle Imprese e del Made in Italy (Osservaprezzi carburanti), vicino a te o in un comune, self o servito, con indicazioni stradali.
- **Cambio gomme stagionale** — promemoria per montare le invernali entro il 15/11 e le estive entro il 15/05 (obbligo dal 15/11 al 15/04 dove previsto), alternati automaticamente.
- **Widget** — la prossima scadenza sulla schermata Home, attivabile da *Dati*.
- **Blocco con PIN o impronta digitale** — all’apertura e dopo un minuto fuori dall’app. Il PIN è salvato solo come hash (PBKDF2) e non finisce nei backup.
- **Tema chiaro, scuro o automatico** e 8 colori principali.
- **Scadenze automatiche** — inserendo immatricolazione, ultima revisione, scadenza di polizza e bollo, l’app crea le scadenze: revisione entro 4 anni dall’immatricolazione e poi ogni 2 anni, a fine mese (art. 80 CdS, auto e moto). Segnando come completata una revisione, un’assicurazione o un bollo, chiede la data della successiva proponendo quella calcolata (utile per le polizze a rate) e la crea.
- **Verifica online** — pulsanti che aprono il Portale dell’Automobilista e ACI copiando la targa. Non esistono API pubbliche gratuite per leggere questi dati dalla targa, quindi la verifica resta manuale.
- **Richiami dei costruttori** — ogni giorno l’app cerca nel sistema europeo Safety Gate le campagne di richiamo per marca e modello dei tuoi veicoli e ti avvisa delle nuove; la verifica definitiva si fa con il numero di telaio sul sito del costruttore (pulsante dedicato, telaio copiato). Codice: `src/recalls.ts`.
- **Promemoria** — preavviso predefinito (da 1 giorno a 2 mesi) o personalizzato per ogni scadenza, con un secondo avviso facoltativo; avvisi in evidenza nel Garage e contatore sulla scheda Scadenze; notifiche sul telefono; aggiunta a Google Calendar o esportazione `.ics` per qualunque calendario.
- **Spese** — totale registrato, spesa del mese corrente, riepilogo per categoria e storico.
- **Documenti** — libretto, polizza, ricevute, con data di scadenza e allegato (foto o PDF).
- **Dati** — esporta/importa un backup JSON, carica dati di esempio o cancella tutto.

## Stack

- [React 18](https://react.dev) + TypeScript
- [Vite](https://vitejs.dev) per sviluppo e build
- [Vitest](https://vitest.dev) per i test
- [Capacitor 8](https://capacitorjs.com) per l’app Android (notifiche locali, condivisione file)
- PWA: manifest + service worker, installabile anche dal browser
- Salvataggio in `localStorage` (nessun backend)

## Presentazione

In `docs/presentazione/` ci sono le immagini (copertina e 8 schermate in cornice) e il testo di presentazione
in HTML (`presentazione.html`, da incollare in un sito) e in testo semplice (`testo.md`).

## Avvio

```bash
npm install
npm run dev        # http://localhost:5173
```

Per provarla sul telefono nella stessa rete Wi-Fi: `npm run dev -- --host` e apri l’indirizzo mostrato.

## Script

| Comando             | Descrizione                                  |
| ------------------- | -------------------------------------------- |
| `npm run dev`       | Server di sviluppo                           |
| `npm run build`     | Type-check e build di produzione in `dist/`  |
| `npm run preview`   | Serve la build di produzione                 |
| `npm test`          | Test unitari                                 |
| `npm run typecheck` | Solo controllo dei tipi                      |

## App Android

Ogni push su `main` compila un APK firmato con GitHub Actions (`.github/workflows/android.yml`) e lo pubblica
nelle [Release](https://github.com/sgenovese37-lang/MyGarage/releases). Il numero di versione cresce a ogni build,
quindi il nuovo APK si installa sopra il vecchio mantenendo i dati.

**Installazione:** apri il link dell’APK dal telefono, scaricalo e aprilo. Alla prima installazione Android chiede di
consentire l’installazione da “origini sconosciute” per il browser o per l’app File.

**Aggiornamenti:** all’avvio (e al ritorno nell’app, al massimo ogni 5 minuti) l’app controlla l’ultima release su
GitHub. Se è più recente mostra un popup con le novità e il pulsante **AGGIORNA**: scarica l’APK con barra di
avanzamento e apre l’installazione di Android. La prima volta Android chiede di consentire a MyGarage di installare
app. “Più tardi” rimanda di 24 ore; da *Dati → Controlla aggiornamenti* si può verificare a mano. Le novità mostrate
sono il messaggio del commit che ha generato la build. Plugin nativo: `AppUpdaterPlugin.java`, logica: `src/updater.ts`.

**Firma:** l’APK è firmato con `android/keystore/mygarage.keystore`. La chiave deve restare sempre la stessa,
altrimenti Android rifiuta gli aggiornamenti. Essendo nel repository, chiunque abbia accesso al codice potrebbe
firmare un APK che il telefono accetterebbe come aggiornamento: installa solo gli APK scaricati da questa pagina.
Per una chiave privata si possono impostare i secret `ANDROID_KEYSTORE_*` (vedi `android/app/build.gradle`), ma
cambiandola bisogna disinstallare l’app (esportando prima il backup).

Compilazione locale (serve Android Studio o l’SDK Android e JDK 21):

```bash
npm run build && npx cap sync android
cd android && ./gradlew assembleRelease
```

## Pubblicazione web

Ogni push su `main` esegue test e build e pubblica l’app su GitHub Pages
(workflow `.github/workflows/deploy.yml`). Richiede in **Settings → Pages** la sorgente **GitHub Actions**.

## Come funzionano i promemoria

L’app non ha un server, quindi non può inviare notifiche push a orari precisi. Per questo:

1. **Nell’app** le scadenze entro il preavviso (o già scadute) compaiono in cima al Garage e nel contatore della scheda Scadenze.
2. **Notifiche**: attivabili da *Scadenze → 🔔*. Nell’**app Android** sono programmate nel sistema e arrivano alle 9:00 anche ad app chiusa e dopo il riavvio del telefono. Nella **versione web** il service worker mostra un avviso a inizio preavviso e uno il giorno della scadenza, ognuno una sola volta. Partono quando apri l’app e, su Android con l’app installata, anche in background grazie a *Periodic Background Sync* (il telefono decide quando, di solito un paio di volte al giorno).
3. **Calendario**: per avvisi garantiti all’ora esatta, aggiungi la scadenza a Google Calendar o esporta il file `.ics` con avvisi alle 9:00.

## Struttura

```
src/
  App.tsx            layout, barra superiore e navigazione a schede
  store.tsx          stato globale e persistenza
  types.ts           modelli dati (veicoli, scadenze, spese, documenti)
  scan.ts            lettura di libretto e polizza dal testo riconosciuto
  fuel.ts            prezzi carburanti (open data MIMIT) e ricerca dei distributori
  lock.ts            blocco con PIN e impronta digitale
  theme.ts           tema e colore principale
  widget.ts          dati per il widget della schermata Home
  carModels.ts       carrozzeria dedotta dal modello, colori
  whatsnew.ts        novità da mostrare dopo un aggiornamento (release GitHub)
  rules.ts           regole delle scadenze (revisione, rinnovi annuali), siti di verifica
  utils.ts           formattazione €/date, calcolo scadenze e riepiloghi
  reminders.ts       promemoria: calendario notifiche, file .ics, Google Calendar
  platform.ts        differenze web/Android: salvataggio file, link esterni
  native.ts          tasto Indietro e tocco sulle notifiche nell'app Android
  updater.ts         controllo aggiornamenti dell'app Android (release GitHub)
  screens/           Garage, Scadenze, Spese, Documenti
  components/        pannelli modali, icone, selettore veicolo
public/              manifest, icona, service worker (offline e notifiche)
android/             progetto Android generato da Capacitor (icone, firma, versione)
capacitor.config.ts  configurazione dell'app Android
```

## Note

- Gli importi sono salvati in centesimi per evitare errori di arrotondamento.
- Gli allegati sono limitati a 1,5 MB ciascuno, perché `localStorage` ha uno spazio ridotto (~5 MB).

## Licenza

MIT
