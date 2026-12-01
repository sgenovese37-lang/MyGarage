import { useEffect, useState } from 'react';
import { biometricAvailable, createLock, readLock, saveLock, verifyPin, type LockConfig } from '../lock';
import { Sheet } from './Sheet';
import { PinPad } from './PinPad';

/** Riga delle impostazioni per attivare, modificare o disattivare il blocco */
export function LockSettings() {
  const [cfg, setCfg] = useState<LockConfig | null>(readLock);
  const [bioOk, setBioOk] = useState(false);
  const [flow, setFlow] = useState<'setup' | 'disable' | null>(null);

  useEffect(() => {
    void biometricAvailable().then(setBioOk);
  }, []);

  const update = (next: LockConfig | null) => {
    saveLock(next);
    setCfg(next);
  };

  return (
    <>
      <div className="setting">
        <div>
          <div className="setting-title">Blocco con PIN{bioOk ? ' o impronta' : ''}</div>
          <div className="sub">
            {cfg
              ? `Attivo${cfg.biometric ? ', con impronta digitale' : ''}. L’app si blocca all’apertura e dopo un minuto fuori dall’app.`
              : 'Protegge i tuoi dati e documenti quando qualcun altro usa il telefono.'}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!cfg}
          aria-label="Blocco con PIN"
          className={`switch${cfg ? ' on' : ''}`}
          onClick={() => setFlow(cfg ? 'disable' : 'setup')}
        />
      </div>
      {cfg && bioOk && (
        <div className="setting">
          <div>
            <div className="setting-title">Sblocca con l’impronta digitale</div>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={cfg.biometric}
            aria-label="Sblocca con l’impronta digitale"
            className={`switch${cfg.biometric ? ' on' : ''}`}
            onClick={() => update({ ...cfg, biometric: !cfg.biometric })}
          />
        </div>
      )}
      {cfg && (
        <button type="button" className="btn ghost lock-change" onClick={() => setFlow('setup')}>Cambia PIN</button>
      )}
      {flow === 'setup' && (
        <PinSetup bio={bioOk} keepBio={cfg?.biometric ?? true} onClose={() => setFlow(null)} onDone={(c) => { update(c); setFlow(null); }} />
      )}
      {flow === 'disable' && cfg && (
        <PinCheck config={cfg} onClose={() => setFlow(null)} onOk={() => { update(null); setFlow(null); }} />
      )}
    </>
  );
}

function PinSetup({ bio, keepBio, onClose, onDone }: { bio: boolean; keepBio: boolean; onClose: () => void; onDone: (c: LockConfig) => void }) {
  const [first, setFirst] = useState<string | null>(null);
  const [pin, setPin] = useState('');
  const [useBio, setUseBio] = useState(bio && keepBio);
  const [error, setError] = useState('');

  const next = async () => {
    if (pin.length < 4) return setError('Il PIN deve avere almeno 4 cifre.');
    if (first === null) {
      setFirst(pin);
      setPin('');
      setError('');
      return;
    }
    if (pin !== first) {
      setFirst(null);
      setPin('');
      return setError('I due PIN non coincidono. Ricomincia.');
    }
    onDone(await createLock(pin, bio && useBio));
  };

  return (
    <Sheet title={first === null ? 'Scegli un PIN' : 'Conferma il PIN'} onClose={onClose} onSubmit={() => void next()} submitLabel={first === null ? 'Avanti' : 'Attiva blocco'}>
      <p className="hint">{first === null ? 'Da 4 a 6 cifre. Evita la data di nascita o 1234.' : 'Inserisci di nuovo lo stesso PIN.'}</p>
      <PinPad value={pin} onChange={(v) => { setPin(v); setError(''); }} length={4} maxLength={6} />
      {error && <p className="error center">{error}</p>}
      {bio && first !== null && (
        <label className="check">
          <input type="checkbox" checked={useBio} onChange={(e) => setUseBio(e.target.checked)} />
          Sblocca anche con l’impronta digitale
        </label>
      )}
    </Sheet>
  );
}

function PinCheck({ config, onClose, onOk }: { config: LockConfig; onClose: () => void; onOk: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);

  useEffect(() => {
    if (pin.length !== config.pinLength) return;
    void verifyPin(config, pin).then((ok) => {
      if (ok) return onOk();
      setError(true);
      setPin('');
      setTimeout(() => setError(false), 450);
    });
  }, [pin]);

  return (
    <Sheet title="Disattiva il blocco" onClose={onClose}>
      <p className="hint">Inserisci il PIN attuale per disattivare il blocco.</p>
      <PinPad value={pin} onChange={setPin} length={config.pinLength} error={error} />
    </Sheet>
  );
}
