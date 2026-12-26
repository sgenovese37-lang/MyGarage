import { useGarage } from '../store';
import { emptyData } from '../types';
import { parseBackup, sampleData, todayIso } from '../utils';
import { Sheet } from './Sheet';
import { isNative, saveFile } from '../platform';
import { useEffect, useState } from 'react';
import { currentVersion } from '../updater';
import { ACCENTS, THEME_LABELS, type ThemeMode } from '../theme';
import { LockSettings } from './LockSettings';
import { WidgetSettings } from './WidgetSettings';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/** Backup, ripristino e reset dei dati salvati sul dispositivo */
export function DataSheet({ onClose }: { onClose: () => void }) {
  const { data, replace, update } = useGarage();
  const [version, setVersion] = useState('');
  useEffect(() => {
    void currentVersion().then((v) => v && setVersion(v.name));
  }, []);

  const exportJson = () =>
    void saveFile(`mygarage-backup-${todayIso()}.json`, 'application/json', JSON.stringify(data, null, 2));

  const importJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const parsed = parseBackup(await file.text());
      if (confirm('Sostituire i dati attuali con quelli del backup?')) {
        replace(parsed);
        onClose();
      }
    } catch (e) {
      alert(`Impossibile importare: ${(e as Error).message}`);
    }
  };

  const confirmReplace = (msg: string, next: typeof data) => {
    if (confirm(msg)) {
      replace(next);
      onClose();
    }
  };

  return (
    <Sheet title="Dati" onClose={onClose}>
      <p className="hint">
        I dati restano solo su questo dispositivo. Esporta un backup (per esempio su Google Drive) per non perderli o per
        spostarli su un altro telefono.
      </p>
      <p className="hint">
        {count(data.vehicles.length, 'veicolo', 'veicoli')} · {count(data.deadlines.length, 'scadenza', 'scadenze')} · {count(data.expenses.length, 'spesa', 'spese')} · {count(data.documents.length, 'documento', 'documenti')}
      </p>
      <div className="stack">
        <button type="button" className="btn primary" onClick={exportJson}>Esporta backup</button>
        <label className="btn">
          Importa backup
          <input type="file" accept="application/json,.json" hidden onChange={(e) => importJson(e.target.files?.[0])} />
        </label>
        <button type="button" className="btn" onClick={() => confirmReplace('Sostituire i dati attuali con i dati di esempio?', { ...sampleData(), settings: data.settings })}>
          Carica dati di esempio
        </button>
        <button type="button" className="btn danger" onClick={() => confirmReplace('Cancellare tutti i dati? L’operazione non è reversibile.', { ...emptyData(), settings: data.settings })}>
          Cancella tutto
        </button>
      </div>
      <div className="setting setting-col">
        <div className="setting-title">Tema</div>
        <div className="segmented" role="radiogroup" aria-label="Tema">
          {(Object.keys(THEME_LABELS) as ThemeMode[]).map((t) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={data.settings.theme === t}
              className={data.settings.theme === t ? 'on' : ''}
              onClick={() => update((d) => ({ ...d, settings: { ...d.settings, theme: t } }))}
            >
              {THEME_LABELS[t]}
            </button>
          ))}
        </div>
        <div className="setting-title">Colore principale</div>
        <div className="swatches" role="radiogroup" aria-label="Colore principale">
          {ACCENTS.map((a) => (
            <button
              key={a.id}
              type="button"
              role="radio"
              aria-checked={data.settings.accent === a.id}
              aria-label={a.label}
              title={a.label}
              className={`swatch big${data.settings.accent === a.id ? ' on' : ''}`}
              style={{ background: a.hex }}
              onClick={() => update((d) => ({ ...d, settings: { ...d.settings, accent: a.id } }))}
            />
          ))}
        </div>
      </div>
      <button type="button" className="btn full" onClick={() => { onClose(); window.dispatchEvent(new Event('mygarage:onboarding')); }}>
        Rivedi il benvenuto
      </button>
      <LockSettings />
      <WidgetSettings />
      <div className="setting">
        <div>
          <div className="setting-title">Animazione di avvio</div>
          <div className="sub">Logo e nome all’apertura dell’app (circa 4 secondi, un tocco la salta).</div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={data.settings.intro}
          aria-label="Animazione di avvio"
          className={`switch${data.settings.intro ? ' on' : ''}`}
          onClick={() => update((d) => ({ ...d, settings: { ...d.settings, intro: !d.settings.intro } }))}
        />
      </div>
      {isNative() && (
        <div className="setting">
          <div>
            <div className="setting-title">Versione app</div>
            <div className="sub">{version || '…'}</div>
          </div>
          <button type="button" className="btn" onClick={() => { onClose(); window.dispatchEvent(new Event('mygarage:check-update')); }}>
            Controlla aggiornamenti
          </button>
        </div>
      )}
    </Sheet>
  );
}
