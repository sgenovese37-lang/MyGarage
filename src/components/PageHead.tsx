import type { ReactNode } from 'react';

/** Apre le impostazioni (Dati) da qualsiasi schermata */
export const openSettings = () => window.dispatchEvent(new Event('mygarage:open-data'));

const GearIcon = () => (
  <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden>
    <path d="M10.3 3.4h3.4l.5 2.3a6.8 6.8 0 0 1 1.7 1l2.2-.8 1.7 2.9-1.7 1.6a6.9 6.9 0 0 1 0 2l1.7 1.6-1.7 2.9-2.2-.8a6.8 6.8 0 0 1-1.7 1l-.5 2.3h-3.4l-.5-2.3a6.8 6.8 0 0 1-1.7-1l-2.2.8-1.7-2.9 1.7-1.6a6.9 6.9 0 0 1 0-2L4.3 8.8 6 5.9l2.2.8a6.8 6.8 0 0 1 1.7-1z" />
    <circle cx="12" cy="12" r="2.8" />
  </svg>
);

/** Intestazione di pagina: sopratitolo, titolo grande, azioni e ingranaggio delle impostazioni */
export function PageHead({ eyebrow, title, actions }: { eyebrow?: string; title: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div className="page-title">
        {eyebrow && <div className="eyebrow">{eyebrow}</div>}
        <h1>{title}</h1>
      </div>
      <div className="head-actions">
        {actions}
        <button type="button" className="icon-btn" onClick={openSettings} aria-label="Impostazioni e dati" title="Impostazioni e dati">
          <GearIcon />
        </button>
      </div>
    </div>
  );
}
