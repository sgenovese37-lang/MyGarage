import { useEffect, useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import type { Deadline } from '../types';
import { daysUntil, formatDate, sortDeadlines, todayIso, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { VehicleSelect } from '../components/VehicleSelect';
import { Empty, NeedVehicle } from '../components/Empty';
import { RemindersSheet } from '../components/RemindersSheet';
import { BellIcon, PlusIcon } from '../components/Icons';
import { PageHead } from '../components/PageHead';
import { Ring } from '../components/Ring';
import { CarArt } from '../components/CarArt';
import { vehicleBody, vehicleColor } from '../carModels';
import { buildIcs, googleCalendarUrl, REMIND_OPTIONS, remindLabel, saveIcs, withCurrent } from '../reminders';
import { openExternal } from '../platform';
import { completeDeadline, deadlineKind, proposedNext } from '../rules';
import { NextDeadlineDialog } from '../components/NextDeadlineDialog';

const SUGGESTIONS = ['Assicurazione', 'Bollo', 'Revisione', 'Tagliando', 'Gomme invernali', 'Gomme estive'];

export function Scadenze() {
  const { data, update } = useGarage();
  const vehicleName = useVehicleName();
  const [editing, setEditing] = useState<Deadline | null>(null);
  const [showReminders, setShowReminders] = useState(false);
  const [filter, setFilter] = useState<string | null>(null);
  const visible = data.deadlines.filter((d) => !filter || d.vehicleId === filter);
  const openList = sortDeadlines(visible.filter((d) => !d.done));
  const done = sortDeadlines(visible.filter((d) => d.done)).slice(0, 20);
  const openCount = data.deadlines.filter((d) => !d.done).length;
  const urgentCount = data.deadlines.filter((d) => !d.done && daysUntil(d.date) <= 7).length;
  const groups = groupByMonth(openList);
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
      <PageHead
        eyebrow={openCount ? `${openCount} attive${urgentCount ? ` · ${urgentCount} ${urgentCount === 1 ? 'urgente' : 'urgenti'}` : ''}` : undefined}
        title="Scadenze"
        actions={data.vehicles.length > 0 && (
          <>
            <button type="button" className="icon-btn" onClick={() => setShowReminders(true)} aria-label="Promemoria" title="Promemoria">
              <BellIcon />
            </button>
            <button type="button" className="icon-btn accent" onClick={() => setEditing({ id: uid(), vehicleId: filter ?? data.vehicles[0].id, title: '', date: todayIso(), done: false })} aria-label="Nuova scadenza" title="Nuova scadenza">
              <PlusIcon />
            </button>
          </>
        )}
      />

      {data.vehicles.length > 1 && (
        <div className="chips" role="tablist" aria-label="Filtra per veicolo">
          <button type="button" role="tab" aria-selected={!filter} className={!filter ? 'on' : ''} onClick={() => setFilter(null)}>Tutte</button>
          {data.vehicles.map((v) => (
            <button key={v.id} type="button" role="tab" aria-selected={filter === v.id} className={filter === v.id ? 'on' : ''} onClick={() => setFilter(v.id)}>
              <i style={{ background: vehicleColor(v) }} />{v.name}
            </button>
          ))}
        </div>
      )}

      {data.vehicles.length === 0 ? <NeedVehicle /> : visible.length === 0 && <Empty>Nessuna scadenza in programma.</Empty>}

      {groups.map(([month, list]) => (
        <section key={month}>
          <h2 className="month">{month}</h2>
          {list.map((d) => <DeadlineCard key={d.id} d={d} onOpen={() => setEditing(d)} />)}
        </section>
      ))}

      {done.length > 0 && (
        <details className="done-group">
          <summary>Completate ({done.length})</summary>
          {done.map((d) => <DeadlineCard key={d.id} d={d} onOpen={() => setEditing(d)} />)}
        </details>
      )}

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
              <option value="default">Predefinito ({remindLabel(defaultDays)})</option>
              {withCurrent(REMIND_OPTIONS, editing.remindDays).map((n) => (
                <option key={n} value={n}>{remindLabel(n)}</option>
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
                  void saveIcs(buildIcs([editing], vehicleName, defaultDays, new Date(), data.settings.secondReminder), `${editing.title.trim().replace(/[^\w-]+/g, '-').toLowerCase() || 'scadenza'}.ics`)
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

/** Scadenze aperte raggruppate per mese: "Dicembre 2026" */
function groupByMonth(list: Deadline[]): [string, Deadline[]][] {
  const out = new Map<string, Deadline[]>();
  const now = todayIso().slice(0, 7);
  for (const d of list) {
    const key = d.date.slice(0, 7) < now ? 'Scadute' : monthLabel(d.date);
    out.set(key, [...(out.get(key) ?? []), d]);
  }
  return [...out.entries()];
}

function monthLabel(iso: string): string {
  const [y, m] = iso.split('-').map(Number);
  const s = new Date(y, m - 1, 1).toLocaleDateString('it-IT', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/** Durata tipica del periodo, per riempire l'indicatore circolare */
const PERIOD: Record<string, number> = { assicurazione: 365, bollo: 365, revisione: 730, gomme_inverno: 180, gomme_estate: 180 };

function DeadlineCard({ d, onOpen }: { d: Deadline; onOpen: () => void }) {
  const { data } = useGarage();
  const v = data.vehicles.find((x) => x.id === d.vehicleId);
  const days = daysUntil(d.date);
  const urgent = !d.done && days <= 7;
  return (
    <button type="button" className={`card dl-card${urgent ? ' urgent' : ''}${d.done ? ' done' : ''}`} onClick={onOpen}>
      {d.done ? (
        <span className="dl-done" aria-label="Completata">✓</span>
      ) : (
        <Ring days={days} total={PERIOD[deadlineKind(d) ?? ''] ?? 180} size={54} />
      )}
      <span className="dl-txt">
        <b>{d.title}</b>
        <span>{v?.name ?? 'Veicolo rimosso'}</span>
        <span className="dl-date">{formatDate(d.date)}{d.done ? ' · completata' : ''}</span>
      </span>
      {v && (
        <span className="dl-vehicle" aria-hidden>
          {v.photo ? <img src={v.photo} alt="" /> : <CarArt body={vehicleBody(v)} color={vehicleColor(v)} />}
        </span>
      )}
    </button>
  );
}
