import type { ReactNode } from 'react';
import { GearIcon } from './Icons';

/** Apre le impostazioni (Dati) da qualsiasi schermata */
export const openSettings = () => window.dispatchEvent(new Event('mygarage:open-data'));

/** Intestazione di pagina: sopratitolo, titolo grande, azioni e ingranaggio delle impostazioni */
export function PageHead({ eyebrow, title, actions }: { eyebrow?: string; title: string; actions?: ReactNode }) {
  return (
    <div className="page-head">
      <div className="page-title">
        {/* Sempre presente, così il titolo resta alla stessa altezza in tutte le schede */}
        <div className="eyebrow" aria-hidden={!eyebrow}>{eyebrow || '\u00a0'}</div>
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
