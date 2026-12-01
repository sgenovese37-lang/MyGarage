import { useEffect } from 'react';
import type { VersionNotes } from '../whatsnew';
import { formatDate } from '../utils';

/** Riepilogo delle novità mostrato alla prima apertura dopo un aggiornamento */
export function WhatsNewDialog({ releases, onClose }: { releases: VersionNotes[]; onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const [latest, ...older] = releases;

  return (
    <div className="backdrop center" onClick={onClose}>
      <div className="dialog whatsnew" role="dialog" aria-modal="true" aria-labelledby="wn-title" onClick={(e) => e.stopPropagation()}>
        <div className="whatsnew-badge">NOVITÀ</div>
        <h2 id="wn-title">MyGarage {latest.versionName}</h2>
        <p className="sub">Ecco cosa c’è di nuovo{latest.date ? ` · ${formatDate(latest.date)}` : ''}</p>

        <div className="whatsnew-list">
          <ul>
            {latest.notes.map((n, i) => (
              <li key={i} style={{ '--i': i } as React.CSSProperties}>{n}</li>
            ))}
          </ul>
          {older.map((r) => (
            <section key={r.versionCode}>
              <h3>Versione {r.versionName}</h3>
              <ul>
                {r.notes.map((n, i) => <li key={i}>{n}</li>)}
              </ul>
            </section>
          ))}
        </div>

        <button type="button" className="btn primary whatsnew-ok" onClick={onClose}>Iniziamo!</button>
      </div>
    </div>
  );
}
