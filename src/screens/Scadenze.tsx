import { useEffect, useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import type { Deadline } from '../types';
import { deadlineStatus, formatDate, sortDeadlines, todayIso, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { VehicleSelect } from '../components/VehicleSelect';
import { Empty, NeedVehicle } from '../components/Empty';
import { RemindersSheet } from '../components/RemindersSheet';
import { BellIcon } from '../components/Icons';
import { buildIcs, googleCalendarUrl, REMIND_OPTIONS, saveIcs } from '../reminders';
import { openExternal } from '../platform';
import { completeDeadline, deadlineKind, proposedNext } from '../rules';
import { NextDeadlineDialog } from '../components/NextDeadlineDialog';

const SUGGESTIONS = ['Assicurazione', 'Bollo', 'Revisione', 'Tagliando', 'Gomme invernali', 'Gomme estive'];

export function Scadenze() {
  const { data, update } = useGarage();
  const vehicleName = useVehicleName();
  const [editing, setEditing] = useState<Deadline | null>(null);
  const [showReminders, setShowReminders] = useState(false);
  const [notice, setNotice] = useState('');
  const [askNext, setAskNext] = useState<{ deadline: Deadline; proposed: string } | null>(null);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(''), 5000);
    return () => clearTimeout(t);
  }, [notice]);
  const defaultDays = data.settings.remindDaysBefore;
  const isNew = editing ? !data.deadlines.some((d) => d.id === editing.id) : false;

  const save = (x: Deadline) => {
    update((d) => ({
      ...d,
      deadlines: d.deadlines.some((y) => y.id === x.id) ? d.deadlines.map((y) => (y.id === x.id ? x : y)) : [...d.deadlines, x],
    }));
    setEditing(null);
  };

  /** Completa la scadenza (salvando le modifiche fatte nel modulo); nextDate: vedi completeDeadline */
  const finish = (d: Deadline, nextDate?: string | null) => {
    const saved = { ...data, deadlines: data.deadlines.map((x) => (x.id === d.id ? { ...d, title: d.title.trim() } : x)) };
    const { data: next, next: created } = completeDeadline(saved, d.id, todayIso(), nextDate);
    update(() => next);
    setEditing(null);
    setAskNext(null);
    if (created) setNotice(`Creata la prossima scadenza: ${created.title}, ${formatDate(created.date)}`);
  };

  /** Per revisione, assicurazione e bollo chiede prima la data della prossima scadenza */
  const complete = (d: Deadline) => {
    const proposed = proposedNext(data, d);
    if (proposed) {
      setEditing(null);
      setAskNext({ deadline: { ...d, title: d.title.trim() }, proposed });
    } else finish(d);
  };

  return (
    <>
      {notice && (
        <div className="toast" role="status" onClick={() => setNotice('')}>
          {notice}
        </div>
      )}
      <div className="page-head">
        <h1>Scadenze</h1>
        {data.vehicles.length > 0 && (
          <div className="head-actions">
          <button className="btn subtle icon" onClick={() => setShowReminders(true)} aria-label="Promemoria" title="Promemoria">
            <BellIcon />
          </button>
          <button className="btn primary" onClick={() => setEditing({ id: uid(), vehicleId: data.vehicles[0].id, title: '', date: todayIso(), done: false })}>
            + Scadenza
          </button>
          </div>
        )}
      </div>

      {data.vehicles.length === 0 ? <NeedVehicle /> : data.deadlines.length === 0 && <Empty>Nessuna scadenza in programma.</Empty>}

      {sortDeadlines(data.deadlines).map((d) => {
        const s = deadlineStatus(d);
        return (
          <button key={d.id} className={`card row${d.done ? ' muted' : ''}`} onClick={() => setEditing(d)}>
            <div>
              <div className="title">{d.title}</div>
              <div className="sub">{vehicleName(d.vehicleId)} · {formatDate(d.date)}</div>
            </div>
            <div className={`status tone-${s.tone}`}>{s.label}</div>
          </button>
        );
      })}

      {editing && (
        <Sheet
          title={isNew ? 'Nuova scadenza' : 'Modifica scadenza'}
          onClose={() => setEditing(null)}
          onSubmit={() => save({ ...editing, title: editing.title.trim() })}
          onDelete={isNew ? undefined : () => { update((d) => ({ ...d, deadlines: d.deadlines.filter((x) => x.id !== editing.id) })); setEditing(null); }}
          extraActions={!isNew && (
            <button type="button" className="btn" onClick={() => (editing.done ? save({ ...editing, done: false }) : complete(editing))}>
              {editing.done ? 'Riapri' : 'Completata ✓'}
            </button>
          )}
        >
          <Field label="Titolo">
            <input list="deadline-suggestions" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required autoFocus />
            <datalist id="deadline-suggestions">{SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <VehicleSelect value={editing.vehicleId} onChange={(vehicleId) => setEditing({ ...editing, vehicleId })} />
          {!editing.done && deadlineKind(editing) && (
            <p className="hint">Quando la segni come completata, l’app ti propone la data della prossima scadenza.</p>
          )}
          <Field label="Data">
            <input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} required />
          </Field>
          <Field label="Promemoria">
            <select
              value={editing.remindDays === undefined ? 'default' : editing.remindDays === null ? 'off' : String(editing.remindDays)}
              onChange={(e) => {
                const v = e.target.value;
                setEditing({ ...editing, remindDays: v === 'default' ? undefined : v === 'off' ? null : Number(v) });
              }}
            >
              <option value="default">Predefinito ({defaultDays === 1 ? '1 giorno' : `${defaultDays} giorni`} prima)</option>
              {REMIND_OPTIONS.map((n) => (
                <option key={n} value={n}>{n === 1 ? '1 giorno prima' : `${n} giorni prima`}</option>
              ))}
              <option value="0">Solo il giorno stesso</option>
              <option value="off">Nessun promemoria</option>
            </select>
          </Field>
          <Field label="Note">
            <textarea rows={2} value={editing.notes ?? ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value || undefined })} />
          </Field>
          {!editing.done && editing.title.trim() && (
            <div className="calendar-links">
              <span>Aggiungi al calendario:</span>
              <button type="button" className="btn" onClick={() => void openExternal(googleCalendarUrl(editing, vehicleName(editing.vehicleId)))}>
                Google Calendar
              </button>
              <button
                type="button"
                className="btn"
                onClick={() =>
                  void saveIcs(buildIcs([editing], vehicleName, defaultDays), `${editing.title.trim().replace(/[^\w-]+/g, '-').toLowerCase() || 'scadenza'}.ics`)
                }
              >
                Altro (.ics)
              </button>
            </div>
          )}
        </Sheet>
      )}

      {showReminders && <RemindersSheet onClose={() => setShowReminders(false)} />}
      {askNext && (
        <NextDeadlineDialog
          deadline={askNext.deadline}
          vehicle={vehicleName(askNext.deadline.vehicleId)}
          proposed={askNext.proposed}
          onConfirm={(date) => finish(askNext.deadline, date)}
          onCancel={() => setAskNext(null)}
        />
      )}
    </>
  );
}
