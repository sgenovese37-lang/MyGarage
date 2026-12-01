import { useEffect, useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import { buildIcs, getNotificationPermission, REMIND_OPTIONS, requestNotifications, saveIcs, type Permission } from '../reminders';
import { isNative } from '../platform';
import { Field, Sheet } from './Sheet';

/** Impostazioni dei promemoria: preavviso, notifiche e esportazione nel calendario */
export function RemindersSheet({ onClose }: { onClose: () => void }) {
  const { data, update } = useGarage();
  const vehicleName = useVehicleName();
  const [permission, setPermission] = useState<Permission>('default');
  const native = isNative();

  useEffect(() => {
    void getNotificationPermission().then(setPermission);
  }, []);
  const { remindDaysBefore, notifications } = data.settings;
  const setSettings = (patch: Partial<typeof data.settings>) =>
    update((d) => ({ ...d, settings: { ...d.settings, ...patch } }));

  const toggleNotifications = async () => {
    if (notifications) return setSettings({ notifications: false });
    const granted = await requestNotifications();
    setPermission(await getNotificationPermission());
    if (granted) setSettings({ notifications: true });
  };

  const open = data.deadlines.filter((d) => !d.done);
  const exportAll = () =>
    void saveIcs(buildIcs(open, vehicleName, remindDaysBefore), 'mygarage-scadenze.ics');

  return (
    <Sheet title="Promemoria" onClose={onClose}>
      <Field label="Avvisami prima della scadenza">
        <select value={remindDaysBefore} onChange={(e) => setSettings({ remindDaysBefore: Number(e.target.value) })}>
          {REMIND_OPTIONS.map((n) => (
            <option key={n} value={n}>{n === 1 ? '1 giorno prima' : `${n} giorni prima`}</option>
          ))}
        </select>
      </Field>
      <p className="hint">Puoi cambiare il preavviso di una singola scadenza aprendola.</p>

      <div className="setting">
        <div>
          <div className="setting-title">Notifiche sul telefono</div>
          <div className="sub">
            {permission === 'unsupported' && 'Non supportate da questo browser.'}
            {permission === 'denied' &&
              (native
                ? 'Bloccate: riattivale da Impostazioni → App → MyGarage → Notifiche.'
                : 'Bloccate: riattivale dalle impostazioni del browser per questo sito.')}
            {(permission === 'default' || permission === 'granted') &&
              (notifications
                ? 'Attive: ti avviso a inizio preavviso e il giorno della scadenza.'
                : 'Ricevi un avviso quando una scadenza si avvicina.')}
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={notifications}
          aria-label="Notifiche sul telefono"
          className={`switch${notifications ? ' on' : ''}`}
          disabled={permission === 'unsupported' || (permission === 'denied' && !notifications)}
          onClick={toggleNotifications}
        />
      </div>
      {notifications && native && (
        <p className="hint">
          Arrivano alle 9:00 anche ad app chiusa e dopo il riavvio del telefono. Se non le ricevi, controlla che il
          risparmio batteria non blocchi MyGarage.
        </p>
      )}
      {notifications && !native && (
        <p className="hint">
          Le notifiche arrivano quando apri l’app. Con l’app installata nella schermata Home di Android,
          il telefono controlla anche in background un paio di volte al giorno. Per avvisi garantiti all’ora
          esatta aggiungi le scadenze al calendario.
        </p>
      )}

      <div className="setting">
        <div>
          <div className="setting-title">Calendario</div>
          <div className="sub">
            Esporta {open.length === 1 ? '1 scadenza aperta' : `${open.length} scadenze aperte`} con avvisi alle 9:00, da
            importare in Google Calendar, Samsung Calendar, Outlook o Calendario di iPhone.
          </div>
        </div>
      </div>
      <button type="button" className="btn" disabled={open.length === 0} onClick={exportAll} style={{ width: '100%' }}>
        Esporta nel calendario (.ics)
      </button>
    </Sheet>
  );
}
