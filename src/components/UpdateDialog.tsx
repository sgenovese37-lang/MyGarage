import { useEffect, useState } from 'react';
import { AppUpdater, dismissUpdate, type AppVersion, type ReleaseInfo } from '../updater';
import { openExternal } from '../platform';

type Phase = 'idle' | 'downloading' | 'permission' | 'installing' | 'error';

export function UpdateDialog({ current, release, onClose }: { current: AppVersion; release: ReleaseInfo; onClose: () => void }) {
  const [phase, setPhase] = useState<Phase>('idle');
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState('');

  useEffect(() => {
    const handle = AppUpdater.addListener('progress', (e) => setPercent(e.percent));
    return () => void handle.then((h) => h.remove());
  }, []);

  // Tasto Indietro / Esc equivale a "Più tardi" (non durante il download)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && phase !== 'downloading' && later();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const later = () => {
    dismissUpdate(release.versionCode);
    onClose();
  };

  const update = async () => {
    setError('');
    try {
      const { allowed } = await AppUpdater.canInstall();
      if (!allowed) {
        setPhase('permission');
        return;
      }
      setPhase('downloading');
      setPercent(0);
      await AppUpdater.downloadAndInstall({ url: release.apkUrl });
      setPhase('installing');
    } catch (e) {
      setError((e as Error).message || 'Download non riuscito');
      setPhase('error');
    }
  };

  const busy = phase === 'downloading';

  return (
    <div className="backdrop center" onClick={busy ? undefined : later}>
      <div className="dialog" role="alertdialog" aria-modal="true" aria-labelledby="update-title" onClick={(e) => e.stopPropagation()}>
        <div className="dialog-icon">⬆️</div>
        <h2 id="update-title">Aggiornamento disponibile</h2>
        <p className="sub">
          Versione <b>{release.versionName}</b> · hai la {current.name}
        </p>

        {release.notes.length > 0 && phase === 'idle' && (
          <ul className="notes">
            {release.notes.map((n, i) => <li key={i}>{n}</li>)}
          </ul>
        )}

        {phase === 'downloading' && (
          <div className="progress" aria-label={`Download ${percent}%`}>
            <i style={{ width: `${percent}%` }} />
            <span>Download… {percent}%</span>
          </div>
        )}

        {phase === 'permission' && (
          <p className="hint">
            Per aggiornare, Android deve consentire a MyGarage di installare app. Tocca <b>Apri impostazioni</b>, attiva{' '}
            <b>Consenti da questa origine</b>, torna qui e premi di nuovo <b>Aggiorna</b>.
          </p>
        )}

        {phase === 'installing' && (
          <p className="hint">Conferma con <b>Aggiorna</b> nella finestra di Android. I tuoi dati restano al loro posto.</p>
        )}

        {phase === 'error' && (
          <p className="error">
            {error}.{' '}
            <button type="button" className="link-btn" onClick={() => void openExternal(release.apkUrl)}>
              Scarica dal browser
            </button>
          </p>
        )}

        <div className="dialog-actions">
          {phase === 'permission' ? (
            <>
              <button type="button" className="btn" onClick={() => void AppUpdater.openInstallSettings()}>Apri impostazioni</button>
              <button type="button" className="btn primary" onClick={update}>AGGIORNA</button>
            </>
          ) : (
            <>
              <button type="button" className="btn" onClick={later} disabled={busy}>Più tardi</button>
              <button type="button" className="btn primary" onClick={update} disabled={busy}>
                {busy ? 'Attendi…' : 'AGGIORNA'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
