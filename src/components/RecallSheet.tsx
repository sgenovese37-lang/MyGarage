import { useState } from 'react';
import type { Vehicle } from '../types';
import { alertPage, brandModel, checkRecalls, manufacturerSite, readRecalls, recallsSupported, type RecallAlert } from '../recalls';
import { openExternal } from '../platform';
import { formatDate } from '../utils';
import { Sheet } from './Sheet';

/** Copia il numero di telaio e apre il sito del costruttore */
export async function verifyWithVin(v: Vehicle): Promise<string> {
  const bm = brandModel(v.name);
  const site = manufacturerSite(bm?.brand ?? v.name);
  let copied = false;
  if (v.vin) {
    try {
      await navigator.clipboard.writeText(v.vin);
      copied = true;
    } catch {
      /* appunti non disponibili */
    }
  }
  await openExternal(site.url);
  return copied
    ? `Telaio ${v.vin} copiato: incollalo nella sezione "Campagne di richiamo" del sito.`
    : v.vin
      ? `Inserisci il telaio ${v.vin} nella sezione "Campagne di richiamo" del sito.`
      : 'Inserisci il numero di telaio (campo E del libretto) nella sezione "Campagne di richiamo" del sito.';
}

/** Possibili richiami per un veicolo, con verifica sul sito del costruttore */
export function RecallSheet({ vehicle, onClose }: { vehicle: Vehicle; onClose: () => void }) {
  const [alerts, setAlerts] = useState<RecallAlert[]>(() => readRecalls().byVehicle[vehicle.id] ?? []);
  const [checkedAt, setCheckedAt] = useState(() => readRecalls().checkedAt);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const bm = brandModel(vehicle.name);
  const brand = bm?.brand ?? vehicle.name;

  const refresh = async () => {
    setBusy(true);
    setMsg('');
    try {
      const { cache } = await checkRecalls([vehicle], true);
      setAlerts(cache.byVehicle[vehicle.id] ?? []);
      setCheckedAt(cache.checkedAt);
      window.dispatchEvent(new Event('mygarage:recalls'));
    } catch (e) {
      setMsg(`Controllo non riuscito: ${(e as Error).message}.`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Sheet title={`Richiami · ${vehicle.name}`} onClose={onClose}>
      {alerts.length > 0 ? (
        <p className="hint">
          Nel sistema europeo Safety Gate ci {alerts.length === 1 ? 'è 1 richiamo' : `sono ${alerts.length} richiami`} per{' '}
          {bm?.model ? `${brand} ${bm.model}` : brand}. Non è detto che riguardi la tua: dipende dal numero di telaio.
        </p>
      ) : (
        <p className="hint">
          {checkedAt
            ? `Nessun richiamo trovato per ${bm?.model ? `${brand} ${bm.model}` : brand} nel sistema europeo Safety Gate (controllo del ${formatDate(new Date(checkedAt).toISOString().slice(0, 10))}).`
            : 'Il controllo automatico non è ancora stato fatto.'}
        </p>
      )}

      <ul className="recall-list">
        {alerts.map((a) => (
          <li key={a.id}>
            <div className="recall-head">
              <b>{[a.product, a.model].filter(Boolean).join(' · ')}</b>
              <span>{a.date ? formatDate(a.date) : ''} · {a.reference}</span>
            </div>
            {a.risk && <p><strong>Rischio:</strong> {a.risk}</p>}
            {a.description && <p className="recall-desc">{a.description}</p>}
            {a.measures?.length ? <p className="recall-measure">{a.measures.join(' · ')}</p> : null}
            <button type="button" className="link-btn" onClick={() => void openExternal(alertPage(a.id))}>Leggi l’avviso completo ↗</button>
          </li>
        ))}
      </ul>

      <div className="stack">
        <button type="button" className="btn primary" onClick={() => void verifyWithVin(vehicle).then(setMsg)}>
          Verifica con il telaio sul sito {brand}
        </button>
        {recallsSupported() && (
          <button type="button" className="btn" onClick={() => void refresh()} disabled={busy}>{busy ? 'Controllo in corso…' : 'Controlla di nuovo'}</button>
        )}
      </div>
      {msg && <p className="hint" style={{ marginTop: 10 }}>{msg}</p>}
      <p className="hint small" style={{ marginTop: 12 }}>
        Fonte: Safety Gate, il sistema di allerta rapida dell’Unione europea (© Unione europea, CC BY 4.0). Non tutti i richiami
        compaiono qui: il costruttore deve comunque avvisare per lettera i proprietari dei veicoli coinvolti.
      </p>
    </Sheet>
  );
}
