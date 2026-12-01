import { useCallback, useEffect, useRef, useState } from 'react';
import { biometricUnlock, lockoutMs, verifyPin, type LockConfig } from '../lock';
import { CarIcon } from './Icons';
import { PinPad } from './PinPad';

const FAIL_KEY = 'mygarage:lock-failures';
const readFailures = () => {
  try {
    return JSON.parse(localStorage.getItem(FAIL_KEY) ?? '{"n":0,"at":0}') as { n: number; at: number };
  } catch {
    return { n: 0, at: 0 };
  }
};
const writeFailures = (f: { n: number; at: number }) => {
  try {
    localStorage.setItem(FAIL_KEY, JSON.stringify(f));
  } catch {
    /* ignora */
  }
};

/** Schermata di blocco: impronta digitale (se attiva) oppure PIN */
export function LockScreen({ config, onUnlock }: { config: LockConfig; onUnlock: () => void }) {
  const [pin, setPin] = useState('');
  const [error, setError] = useState(false);
  const [failures, setFailures] = useState(readFailures);
  const [now, setNow] = useState(Date.now());
  const [checking, setChecking] = useState(false);
  // Ogni tentativo viene controllato una sola volta
  const attempt = useRef(0);
  const wait = Math.max(0, failures.at + lockoutMs(failures.n) - now);

  const unlock = useCallback(() => {
    writeFailures({ n: 0, at: 0 });
    onUnlock();
  }, [onUnlock]);

  const tryBiometric = useCallback(async () => {
    if (await biometricUnlock()) unlock();
  }, [unlock]);

  useEffect(() => {
    if (config.biometric) void tryBiometric();
  }, [config.biometric, tryBiometric]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [wait]);

  useEffect(() => {
    if (pin.length !== config.pinLength || checking) return;
    const id = ++attempt.current;
    setChecking(true);
    void verifyPin(config, pin).then((ok) => {
      if (id !== attempt.current) return;
      setChecking(false);
      if (ok) return unlock();
      const f = { n: failures.n + 1, at: Date.now() };
      writeFailures(f);
      setFailures(f);
      setNow(Date.now());
      setError(true);
      setPin('');
      setTimeout(() => setError(false), 450);
    });
  }, [pin]);

  return (
    <div className="lock" role="dialog" aria-modal="true" aria-label="App bloccata">
      <div className="lock-logo"><CarIcon size={40} /></div>
      <h2>MyGarage è bloccata</h2>
      <p className="sub">
        {wait > 0
          ? `Troppi tentativi. Riprova tra ${Math.ceil(wait / 1000)} s.`
          : config.biometric
            ? 'Usa l’impronta digitale o inserisci il PIN.'
            : 'Inserisci il PIN.'}
      </p>
      <PinPad
        value={pin}
        onChange={setPin}
        length={config.pinLength}
        error={error}
        disabled={wait > 0 || checking}
        onBiometric={config.biometric ? () => void tryBiometric() : undefined}
      />
      <details className="lock-help">
        <summary>Ho dimenticato il PIN</summary>
        <p>
          {config.biometric ? 'Puoi sbloccare con l’impronta digitale e poi cambiare il PIN da Dati. ' : ''}
          Altrimenti l’unico modo è cancellare i dati dell’app dalle impostazioni di Android (Impostazioni → App →
          MyGarage → Spazio di archiviazione): perderai i dati non salvati con il backup.
        </p>
      </details>
    </div>
  );
}
