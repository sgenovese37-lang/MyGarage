import { useEffect, useState } from 'react';
import { useGarage } from '../store';
import { requestWidgetPin, widgetStatus, widgetSupported } from '../widget';

/** Interruttore del widget e pulsante per aggiungerlo alla schermata Home */
export function WidgetSettings() {
  const { data, update } = useGarage();
  const [status, setStatus] = useState({ count: 0, canPin: false });
  const [msg, setMsg] = useState('');
  const on = data.settings.widget;

  useEffect(() => {
    void widgetStatus().then(setStatus);
  }, [on]);

  if (!widgetSupported()) return null;

  const add = async () => {
    try {
      await requestWidgetPin();
      setMsg('Conferma nella finestra di Android per aggiungere il widget.');
    } catch (e) {
      setMsg(`${(e as Error).message}. Aggiungilo a mano: tieni premuto sulla schermata Home → Widget → MyGarage.`);
    }
  };

  return (
    <>
      <div className="setting">
        <div>
          <div className="setting-title">Widget nella schermata Home</div>
          <div className="sub">
            {on
              ? status.count > 0
                ? `Attivo: ${status.count === 1 ? '1 widget' : `${status.count} widget`} sulla schermata Home.`
                : 'Attivo. Aggiungilo alla schermata Home per vedere la prossima scadenza.'
              : 'La prossima scadenza sempre in vista, senza aprire l’app.'}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={on}
          aria-label="Widget nella schermata Home"
          className={`switch${on ? ' on' : ''}`}
          onClick={() => update((d) => ({ ...d, settings: { ...d.settings, widget: !d.settings.widget } }))}
        />
      </div>
      {on && status.count === 0 && (
        status.canPin ? (
          <button type="button" className="btn" style={{ width: '100%' }} onClick={() => void add()}>＋ Aggiungi il widget alla schermata Home</button>
        ) : (
          <p className="hint">Tieni premuto su uno spazio vuoto della schermata Home → Widget → MyGarage.</p>
        )
      )}
      {msg && <p className="hint">{msg}</p>}
    </>
  );
}
