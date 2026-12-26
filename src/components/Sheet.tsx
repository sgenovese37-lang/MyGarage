import { useEffect, type FormEvent, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { CloseIcon } from './Icons';

interface Props {
  title: string;
  onClose: () => void;
  onSubmit?: () => void;
  submitLabel?: string;
  onDelete?: () => void;
  extraActions?: ReactNode;
  children: ReactNode;
}

/** Pannello modale dal basso, usato per tutti i form */
export function Sheet({ title, onClose, onSubmit, submitLabel = 'Salva', onDelete, extraActions, children }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit?.();
  };

  // Reso in un portale: un pannello aperto da un altro pannello non diventa un modulo annidato
  return createPortal(
    <div className="backdrop" onClick={onClose}>
      <form className="sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()} onSubmit={submit}>
        <div className="sheet-head">
          <h2>{title}</h2>
          <button type="button" className="btn ghost sheet-close" onClick={onClose} aria-label="Chiudi"><CloseIcon /></button>
        </div>
        <div className="sheet-body">{children}</div>
        <div className="sheet-actions">
          {onDelete && (
            <button type="button" className="btn danger" onClick={() => confirm('Eliminare definitivamente?') && onDelete()}>
              Elimina
            </button>
          )}
          {extraActions}
          {onSubmit && <button type="submit" className="btn primary">{submitLabel}</button>}
        </div>
      </form>
    </div>,
    document.body,
  );
}

export function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
