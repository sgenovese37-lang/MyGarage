import { useEffect, useState } from 'react';
import { useGarage } from '../store';
import { cheapest, currentPosition, directionsUrl, FUEL_TYPES, fuelSupported, fuelTypeFor, loadFuelData, type FuelType, type Offer } from '../fuel';
import { openExternal } from '../platform';
import { Field, Sheet } from './Sheet';
import { SearchIcon } from './Icons';

const RADII = [3, 5, 10, 20] as const;
const nice = (s: string) => s.toLowerCase().replace(/(^|[\s'.-])(\p{L})/gu, (_, a: string, c: string) => a + c.toUpperCase());
const PREFS_KEY = 'mygarage:fuel-prefs';

interface Prefs { fuel?: FuelType; self: boolean; radius: number; town?: string }
const readPrefs = (): Prefs => {
  try {
    return { self: true, radius: 5, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') };
  } catch {
    return { self: true, radius: 5 };
  }
};

/** Distributori più economici vicino a te (open data del Ministero) */
export function FuelSheet({ onClose }: { onClose: () => void }) {
  const { data } = useGarage();
  const saved = readPrefs();
  const [fuel, setFuel] = useState<FuelType>(saved.fuel ?? fuelTypeFor(data.vehicles.find((v) => v.fuel)?.fuel));
  const [self, setSelf] = useState(saved.self);
  const [radius, setRadius] = useState(saved.radius);
  const [town, setTown] = useState(saved.town ?? '');
  const [mode, setMode] = useState<'gps' | 'town'>(saved.town ? 'town' : 'gps');
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const [message, setMessage] = useState('');
  const [offers, setOffers] = useState<Offer[]>([]);

  useEffect(() => {
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify({ fuel, self, radius, town: mode === 'town' ? town : undefined }));
    } catch {
      /* ignora */
    }
  }, [fuel, self, radius, town, mode]);

  const search = async () => {
    setStatus('loading');
    setMessage(mode === 'gps' ? 'Cerco la tua posizione…' : 'Scarico i prezzi di oggi…');
    try {
      const pos = mode === 'gps' ? await currentPosition() : undefined;
      setMessage('Scarico i prezzi di oggi dal Ministero…');
      const { stations, prices } = await loadFuelData();
      const list = cheapest(stations, prices, {
        fuel,
        self,
        near: pos ? { ...pos, radiusKm: radius } : undefined,
        town: mode === 'town' ? town : undefined,
      });
      setOffers(list);
      setStatus('done');
      setMessage(list.length ? '' : mode === 'gps' ? 'Nessun distributore trovato: prova ad allargare il raggio.' : 'Nessun distributore trovato in questo comune: controlla il nome.');
    } catch (e) {
      setStatus('error');
      setMessage(`Ricerca non riuscita: ${(e as Error).message}. Controlla la connessione e riprova.`);
    }
  };

  useEffect(() => {
    if (fuelSupported() && mode === 'gps') void search();
  }, []);

  if (!fuelSupported()) {
    return (
      <Sheet title="Distributori" onClose={onClose}>
        <p className="hint">La ricerca dei distributori più economici è disponibile nell’app Android: il sito del Ministero non permette di scaricare i prezzi dal browser.</p>
      </Sheet>
    );
  }

  const best = offers[0]?.price;
  return (
    <Sheet title="Distributori più economici" onClose={onClose}>
      <div className="segmented four" role="radiogroup" aria-label="Carburante">
        {FUEL_TYPES.map((f) => (
          <button key={f} type="button" role="radio" aria-checked={fuel === f} className={fuel === f ? 'on' : ''} onClick={() => setFuel(f)}>{f}</button>
        ))}
      </div>
      <div className="fuel-opts">
        <div className="segmented two" role="radiogroup" aria-label="Tipo di servizio">
          <button type="button" role="radio" aria-checked={self} className={self ? 'on' : ''} onClick={() => setSelf(true)}>Self</button>
          <button type="button" role="radio" aria-checked={!self} className={!self ? 'on' : ''} onClick={() => setSelf(false)}>Servito</button>
        </div>
        <div className="segmented two" role="radiogroup" aria-label="Dove cercare">
          <button type="button" role="radio" aria-checked={mode === 'gps'} className={mode === 'gps' ? 'on' : ''} onClick={() => setMode('gps')}>Vicino</button>
          <button type="button" role="radio" aria-checked={mode === 'town'} className={mode === 'town' ? 'on' : ''} onClick={() => setMode('town')}>Comune</button>
        </div>
      </div>
      {mode === 'gps' ? (
        <Field label="Raggio">
          <select value={radius} onChange={(e) => setRadius(Number(e.target.value))}>
            {RADII.map((r) => <option key={r} value={r}>{r} km</option>)}
          </select>
        </Field>
      ) : (
        <Field label="Comune">
          <input value={town} onChange={(e) => setTown(e.target.value)} placeholder="Es. Bologna" />
        </Field>
      )}
      <button type="button" className="btn primary fuel-search" onClick={() => void search()} disabled={status === 'loading' || (mode === 'town' && !town.trim())}>
        {status === 'loading' ? 'Ricerca…' : <><SearchIcon size={18} /> Cerca</>}
      </button>
      {message && <p className={status === 'error' ? 'error' : 'hint'}>{message}</p>}

      {offers.length > 0 && (
        <ul className="fuel-list">
          {offers.map((o, i) => (
            <li key={o.id} className={i === 0 ? 'best' : ''}>
              <div className="fuel-price">
                <b>{o.price.toFixed(3).replace('.', ',')}</b>
                <span>€/{fuel === 'Metano' ? 'kg' : 'l'}</span>
                {best !== undefined && o.price > best && <small>+{((o.price - best) * 100).toFixed(1).replace('.', ',')} cent</small>}
              </div>
              <div className="fuel-info">
                <div className="title">{o.brand}</div>
                <div className="sub">{o.distance !== undefined ? `${o.distance.toFixed(1).replace('.', ',')} km · ` : ''}{nice(o.address)}, {nice(o.town)}</div>
                <div className="sub small">Aggiornato {o.updated.slice(0, 16)}</div>
              </div>
              <button type="button" className="btn fuel-go" onClick={() => void openExternal(directionsUrl(o))} aria-label={`Indicazioni per ${o.brand}`}>Vai ↗</button>
            </li>
          ))}
        </ul>
      )}
      <p className="hint small">Fonte: Ministero delle Imprese e del Made in Italy, Osservaprezzi carburanti. I prezzi sono comunicati dai gestori e aggiornati ogni mattina.</p>
    </Sheet>
  );
}
