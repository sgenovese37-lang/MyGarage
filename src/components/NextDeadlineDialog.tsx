import { useEffect, useState } from 'react';
import type { Deadline } from '../types';
import { formatDate } from '../utils';
import { deadlineKind } from '../rules';

interface Props {
  deadline: Deadline;
  vehicle: string;
  proposed: string;
  /** date = data della prossima scadenza; null = non crearla */
  onConfirm: (date: string | null) => void;
  onCancel: () => void;
}

/** Chiede la data della scadenza successiva quando se ne completa una */
export function NextDeadlineDialog({ deadline, vehicle, proposed, onConfirm, onCancel }: Props) {
  const [date, setDate] = useState(proposed);
  const kind = deadlineKind(deadline);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);

  const valid = /^\d{4}-\d{2}-\d{2}$/.test(date) && date > deadline.date;

  return (
    <div className="backdrop center" onClick={onCancel}>
      <form
        className="dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="next-title"
        onClick={(e) => e.stopPropagation()}
        onSubmit={(e) => {
          e.preventDefault();
          if (valid) onConfirm(date);
        }}
      >
        <div className="dialog-icon">✅</div>
        <h2 id="next-title">{deadline.title} {kind === 'gomme_inverno' || kind === 'gomme_estate' ? 'montate' : 'completata'}</h2>
        <p className="sub">{vehicle}</p>

        <label className="field dialog-field">
          <span>Prossima scadenza</span>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} required autoFocus />
        </label>
        {!valid && date && <p className="error">Deve essere dopo il {formatDate(deadline.date)}.</p>}
        <p className="hint">
          {kind === 'assicurazione' && 'Proposta: tra un anno. Se paghi a rate, inserisci la data “alle 24:00 del …” del nuovo certificato.'}
          {kind === 'bollo' && 'Proposta: tra un anno. Puoi correggerla se il bollo della tua regione scade in un altro mese.'}
          {kind === 'revisione' && 'Proposta: 2 anni da oggi, a fine mese. Se hai fatto la revisione in un altro giorno, correggila.'}
          {kind === 'gomme_inverno' && 'Prossimo passo: rimontare le gomme estive, entro il 15 maggio.'}
          {kind === 'gomme_estate' && 'Prossimo passo: montare le gomme invernali, entro il 15 novembre.'}
        </p>

        <div className="dialog-actions">
          <button type="button" className="btn" onClick={onCancel}>Annulla</button>
          <button type="submit" className="btn primary" disabled={!valid}>Conferma</button>
        </div>
        <button type="button" className="link-btn dialog-skip" onClick={() => onConfirm(null)}>
          Segna completata senza creare la prossima
        </button>
      </form>
    </div>
  );
}
