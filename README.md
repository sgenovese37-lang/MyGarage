# MyGarage

App mobile (PWA) per gestire i tuoi veicoli: **scadenze**, **spese** e **documenti** in un unico posto.
Funziona offline e i dati restano sul dispositivo.

**Apri l’app:** https://sgenovese37-lang.github.io/MyGarage/

## Funzionalità

- **Garage** — auto, moto e altri veicoli con targa, anno e chilometri; per ognuno la prossima scadenza e il totale speso.
- **Scadenze** — assicurazione, bollo, revisione, tagliando… con conto alla rovescia (“Tra 4 g”), evidenziate se vicine o scadute, e segnabili come completate.
- **Promemoria** — preavviso predefinito (1–30 giorni) o personalizzato per ogni scadenza; avvisi in evidenza nel Garage e contatore sulla scheda Scadenze; notifiche sul telefono; aggiunta a Google Calendar o esportazione `.ics` per qualunque calendario.
- **Spese** — totale registrato, spesa del mese corrente, riepilogo per categoria e storico.
- **Documenti** — libretto, polizza, ricevute, con data di scadenza e allegato (foto o PDF).
- **Dati** — esporta/importa un backup JSON, carica dati di esempio o cancella tutto.

## Stack

- [React 18](https://react.dev) + TypeScript
- [Vite](https://vitejs.dev) per sviluppo e build
- [Vitest](https://vitest.dev) per i test
- PWA: manifest + service worker, installabile su Android/iOS dalla schermata Home
- Salvataggio in `localStorage` (nessun backend)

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

## Pubblicazione

Ogni push su `main` esegue test e build e pubblica l’app su GitHub Pages
(workflow `.github/workflows/deploy.yml`). Richiede in **Settings → Pages** la sorgente **GitHub Actions**.

## Come funzionano i promemoria

L’app non ha un server, quindi non può inviare notifiche push a orari precisi. Per questo:

1. **Nell’app** le scadenze entro il preavviso (o già scadute) compaiono in cima al Garage e nel contatore della scheda Scadenze.
2. **Notifiche**: attivabili da *Scadenze → 🔔*. Il service worker mostra un avviso a inizio preavviso e uno il giorno della scadenza, ognuno una sola volta. Partono quando apri l’app e, su Android con l’app installata, anche in background grazie a *Periodic Background Sync* (il telefono decide quando, di solito un paio di volte al giorno).
3. **Calendario**: per avvisi garantiti all’ora esatta, aggiungi la scadenza a Google Calendar o esporta il file `.ics` con avvisi alle 9:00.

## Struttura

```
src/
  App.tsx            layout, barra superiore e navigazione a schede
  store.tsx          stato globale e persistenza
  types.ts           modelli dati (veicoli, scadenze, spese, documenti)
  utils.ts           formattazione €/date, calcolo scadenze e riepiloghi
  reminders.ts       promemoria: calendario notifiche, file .ics, Google Calendar
  screens/           Garage, Scadenze, Spese, Documenti
  components/        pannelli modali, icone, selettore veicolo
public/              manifest, icona, service worker (offline e notifiche)
```

## Note

- Gli importi sono salvati in centesimi per evitare errori di arrotondamento.
- Gli allegati sono limitati a 1,5 MB ciascuno, perché `localStorage` ha uno spazio ridotto (~5 MB).

## Licenza

MIT
