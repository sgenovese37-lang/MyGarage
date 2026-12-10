import { useState } from 'react';
import type { Vehicle } from '../types';
import { alertPage, brandModel, checkRecalls, manufacturerSite, productionYears, readRecalls, recallsSupported, relevance, sinceActivation, vehicleYear, type RecallAlert } from '../recalls';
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
  const [since, setSince] = useState(() => readRecalls().since);
  const [all, setAll] = useState<RecallAlert[]>(() => readRecalls().byVehicle[vehicle.id] ?? []);
  const alerts = sinceActivation(all, since);
  const [checkedAt, setCheckedAt] = useState(() => readRecalls().checkedAt);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const bm = brandModel(vehicle.name);
  const brand = bm?.brand ?? vehicle.name;
  const year = vehicleYear(vehicle);
  const likely = alerts.filter((a) => relevance(a, year) !== 'unlikely');
  const others = alerts.filter((a) => relevance(a, year) === 'unlikely');

  const refresh = async () => {
    setBusy(true);
    setMsg('');
    try {
      const { cache } = await checkRecalls([vehicle], true);
      setAll(cache.byVehicle[vehicle.id] ?? []);
      setSince(cache.since);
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
          {likely.length > 0
            ? `${likely.length === 1 ? '1 richiamo potrebbe' : `${likely.length} richiami potrebbero`} riguardare la tua ${bm?.model ? `${brand} ${bm.model}` : brand}${year ? ` del ${year}` : ''}.`
            : `Nessuno dei richiami trovati riguarda auto prodotte nel ${year}.`}{' '}
          Solo il numero di telaio dice con certezza se la tua è coinvolta.
          {!year && ' Inserisci l’anno del veicolo per escludere i richiami di altri anni di produzione.'}
        </p>
      ) : (
        <p className="hint">
          {checkedAt
            ? `Nessun nuovo richiamo per ${bm?.model ? `${brand} ${bm.model}` : brand}${since ? ` dal ${formatDate(since)}` : ''}. L’app controlla ogni giorno il sistema europeo Safety Gate e ti avvisa appena ne esce uno (ultimo controllo: ${formatDate(new Date(checkedAt).toISOString().slice(0, 10))}).`
            : 'Il controllo automatico non è ancora stato fatto.'}
        </p>
      )}

      <RecallList alerts={likely} />
      {others.length > 0 && (
        <details className="done-group">
          <summary>Probabilmente no: altri anni di produzione ({others.length})</summary>
          <RecallList alerts={others} />
        </details>
      )}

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

function RecallList({ alerts }: { alerts: RecallAlert[] }) {
  if (!alerts.length) return null;
  return (
    <ul className="recall-list">
      {alerts.map((a) => {
        const years = productionYears([a.description, a.risk].filter(Boolean).join(' '));
        return (
          <li key={a.id}>
            <div className="recall-head">
              <b>{[a.product, a.model].filter(Boolean).join(' · ')}</b>
              <span>
                {a.date ? formatDate(a.date) : ''} · {a.reference}
                {years ? ` · prodotte ${years.from === years.to ? `nel ${years.from}` : `${years.from}–${years.to}`}` : ''}
              </span>
            </div>
            {a.risk && <p><strong>Rischio:</strong> {a.risk}</p>}
            {a.description && <p className="recall-desc">{a.description}</p>}
            {a.measures?.length ? <p className="recall-measure">{a.measures.join(' · ')}</p> : null}
            <button type="button" className="link-btn" onClick={() => void openExternal(alertPage(a.id))}>Leggi l’avviso completo ↗</button>
          </li>
        );
      })}
    </ul>
  );
}
