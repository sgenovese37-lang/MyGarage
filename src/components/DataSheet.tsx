import { useGarage } from '../store';
import { emptyData } from '../types';
import { parseBackup, sampleData, todayIso } from '../utils';
import { Sheet } from './Sheet';

/** Backup, ripristino e reset dei dati salvati sul dispositivo */
export function DataSheet({ onClose }: { onClose: () => void }) {
  const { data, replace } = useGarage();

  const exportJson = () => {
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `mygarage-backup-${todayIso()}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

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
        I dati restano solo su questo dispositivo. Esporta un backup per non perderli o per spostarli su un altro telefono.
      </p>
      <p className="hint">
        {data.vehicles.length} veicoli · {data.deadlines.length} scadenze · {data.expenses.length} spese · {data.documents.length} documenti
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
    </Sheet>
  );
}
