import { useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import type { Deadline } from '../types';
import { deadlineStatus, formatDate, sortDeadlines, todayIso, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { VehicleSelect } from '../components/VehicleSelect';
import { Empty, NeedVehicle } from '../components/Empty';

const SUGGESTIONS = ['Assicurazione', 'Bollo', 'Revisione', 'Tagliando', 'Cambio gomme'];

export function Scadenze() {
  const { data, update } = useGarage();
  const vehicleName = useVehicleName();
  const [editing, setEditing] = useState<Deadline | null>(null);
  const isNew = editing ? !data.deadlines.some((d) => d.id === editing.id) : false;

  const save = (x: Deadline) => {
    update((d) => ({
      ...d,
      deadlines: d.deadlines.some((y) => y.id === x.id) ? d.deadlines.map((y) => (y.id === x.id ? x : y)) : [...d.deadlines, x],
    }));
    setEditing(null);
  };

  return (
    <>
      <div className="page-head">
        <h1>Scadenze</h1>
        {data.vehicles.length > 0 && (
          <button className="btn primary" onClick={() => setEditing({ id: uid(), vehicleId: data.vehicles[0].id, title: '', date: todayIso(), done: false })}>
            + Scadenza
          </button>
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
            <button type="button" className="btn" onClick={() => save({ ...editing, done: !editing.done })}>
              {editing.done ? 'Riapri' : 'Completata ✓'}
            </button>
          )}
        >
          <Field label="Titolo">
            <input list="deadline-suggestions" value={editing.title} onChange={(e) => setEditing({ ...editing, title: e.target.value })} required autoFocus />
            <datalist id="deadline-suggestions">{SUGGESTIONS.map((s) => <option key={s} value={s} />)}</datalist>
          </Field>
          <VehicleSelect value={editing.vehicleId} onChange={(vehicleId) => setEditing({ ...editing, vehicleId })} />
          <Field label="Data">
            <input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} required />
          </Field>
          <Field label="Note">
            <textarea rows={2} value={editing.notes ?? ''} onChange={(e) => setEditing({ ...editing, notes: e.target.value || undefined })} />
          </Field>
        </Sheet>
      )}
    </>
  );
}
