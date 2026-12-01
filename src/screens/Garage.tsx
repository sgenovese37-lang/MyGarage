import { useState } from 'react';
import { useGarage } from '../store';
import type { Vehicle, VehicleType } from '../types';
import { deadlineStatus, formatEuro, sortDeadlines, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { Empty } from '../components/Empty';
import { activeReminders } from '../reminders';

const TYPE_LABEL: Record<VehicleType, string> = { auto: 'Auto', moto: 'Moto', altro: 'Altro' };

export function Garage({ goToDeadlines }: { goToDeadlines?: () => void }) {
  const { data, update } = useGarage();
  const reminders = activeReminders(data);
  const [editing, setEditing] = useState<Vehicle | null>(null);

  const save = (v: Vehicle) =>
    update((d) => ({
      ...d,
      vehicles: d.vehicles.some((x) => x.id === v.id) ? d.vehicles.map((x) => (x.id === v.id ? v : x)) : [...d.vehicles, v],
    }));

  const remove = (id: string) =>
    update((d) => ({
      ...d,
      vehicles: d.vehicles.filter((v) => v.id !== id),
      deadlines: d.deadlines.filter((x) => x.vehicleId !== id),
      expenses: d.expenses.filter((x) => x.vehicleId !== id),
      documents: d.documents.filter((x) => x.vehicleId !== id),
    }));

  return (
    <>
      <div className="page-head">
        <h1>Garage</h1>
        <button className="btn primary" onClick={() => setEditing({ id: uid(), name: '', type: 'auto' })}>+ Veicolo</button>
      </div>

      {reminders.length > 0 && (
        <button className="card reminder-card" onClick={goToDeadlines}>
          <div className="title">🔔 {reminders.length === 1 ? '1 scadenza da gestire' : `${reminders.length} scadenze da gestire`}</div>
          <ul>
            {reminders.slice(0, 3).map((d) => {
              const s = deadlineStatus(d);
              return (
                <li key={d.id}>
                  <span>{d.title} · {data.vehicles.find((v) => v.id === d.vehicleId)?.name}</span>
                  <b className={`tone-${s.tone}`}>{s.label}</b>
                </li>
              );
            })}
          </ul>
          {reminders.length > 3 && <div className="sub">e altre {reminders.length - 3}…</div>}
        </button>
      )}

      {data.vehicles.length === 0 && <Empty>Nessun veicolo. Aggiungi la tua prima auto o moto.</Empty>}

      {data.vehicles.map((v) => {
        const next = sortDeadlines(data.deadlines.filter((d) => d.vehicleId === v.id && !d.done))[0];
        const spent = data.expenses.filter((e) => e.vehicleId === v.id).reduce((s, e) => s + e.amountCents, 0);
        const status = next && deadlineStatus(next);
        return (
          <button key={v.id} className="card row" onClick={() => setEditing(v)}>
            <div>
              <div className="title">{v.name}</div>
              <div className="sub">
                {[TYPE_LABEL[v.type], v.plate, v.year, v.km != null ? `${v.km.toLocaleString('it-IT')} km` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {next && (
                <div className="sub">
                  Prossima: {next.title} · <span className={`tone-${status!.tone}`}>{status!.label}</span>
                </div>
              )}
            </div>
            <div className="amount">{formatEuro(spent)}</div>
          </button>
        );
      })}

      {editing && (
        <VehicleForm
          vehicle={editing}
          isNew={!data.vehicles.some((v) => v.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={(v) => { save(v); setEditing(null); }}
          onDelete={() => { remove(editing.id); setEditing(null); }}
        />
      )}
    </>
  );
}

function VehicleForm(props: { vehicle: Vehicle; isNew: boolean; onClose: () => void; onSave: (v: Vehicle) => void; onDelete: () => void }) {
  const [v, setV] = useState(props.vehicle);
  const num = (s: string) => (s === '' ? undefined : Math.max(0, Math.round(Number(s))));
  return (
    <Sheet
      title={props.isNew ? 'Nuovo veicolo' : 'Modifica veicolo'}
      onClose={props.onClose}
      onSubmit={() => props.onSave({ ...v, name: v.name.trim(), plate: v.plate?.trim().toUpperCase() || undefined })}
      onDelete={props.isNew ? undefined : props.onDelete}
    >
      <Field label="Nome">
        <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Es. Fiat Panda" required autoFocus />
      </Field>
      <Field label="Tipo">
        <select value={v.type} onChange={(e) => setV({ ...v, type: e.target.value as VehicleType })}>
          {Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </Field>
      <Field label="Targa">
        <input value={v.plate ?? ''} onChange={(e) => setV({ ...v, plate: e.target.value })} placeholder="AB123CD" />
      </Field>
      <div className="grid2">
        <Field label="Anno">
          <input type="number" inputMode="numeric" min={1900} max={2100} value={v.year ?? ''} onChange={(e) => setV({ ...v, year: num(e.target.value) })} />
        </Field>
        <Field label="Chilometri">
          <input type="number" inputMode="numeric" min={0} value={v.km ?? ''} onChange={(e) => setV({ ...v, km: num(e.target.value) })} />
        </Field>
      </div>
      {!props.isNew && <p className="hint">Eliminando il veicolo verranno rimosse anche le sue scadenze, spese e documenti.</p>}
    </Sheet>
  );
}
