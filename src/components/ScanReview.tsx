import { useState } from 'react';
import { Sheet } from './Sheet';

export interface ScanField {
  key: string;
  label: string;
  value: string;
  /** Avviso accanto al valore (es. targa diversa da quella del veicolo) */
  warning?: string;
}

/** Mostra i dati letti dalla foto: l'utente sceglie quali usare */
export function ScanReview({ title, fields, onApply, onClose }: {
  title: string;
  fields: ScanField[];
  onApply: (keys: string[]) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState(() => new Set(fields.filter((f) => !f.warning).map((f) => f.key)));
  const toggle = (k: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(k)) n.delete(k);
      else n.add(k);
      return n;
    });

  return (
    <Sheet title={title} onClose={onClose} onSubmit={() => onApply([...selected])} submitLabel={`Usa ${selected.size} ${selected.size === 1 ? 'dato' : 'dati'}`}>
      <p className="hint">Controlla i dati: la lettura automatica può sbagliare. Togli la spunta a quelli da non usare.</p>
      <ul className="scan-list">
        {fields.map((f) => (
          <li key={f.key}>
            <label>
              <input type="checkbox" checked={selected.has(f.key)} onChange={() => toggle(f.key)} />
              <span className="scan-label">{f.label}</span>
              <b>{f.value}</b>
            </label>
            {f.warning && <p className="scan-warn">⚠ {f.warning}</p>}
          </li>
        ))}
      </ul>
    </Sheet>
  );
}
