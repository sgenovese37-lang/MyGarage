import { useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '../types';
import { centsToInput, expenseSummary, formatDate, formatEuro, parseAmount, todayIso, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { VehicleSelect } from '../components/VehicleSelect';
import { Empty, NeedVehicle } from '../components/Empty';
import { FuelSheet } from '../components/FuelSheet';

type Draft = Omit<Expense, 'amountCents'> & { amount: string };

export function Spese() {
  const { data, update } = useGarage();
  const vehicleName = useVehicleName();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [error, setError] = useState('');
  const [showFuel, setShowFuel] = useState(false);
  const isNew = draft ? !data.expenses.some((e) => e.id === draft.id) : false;
  const summary = expenseSummary(data.expenses);
  const history = [...data.expenses].sort((a, b) => b.date.localeCompare(a.date));

  const open = (d: Draft) => { setError(''); setDraft(d); };

  const save = () => {
    if (!draft) return;
    const amountCents = parseAmount(draft.amount);
    if (amountCents === null || amountCents <= 0) return setError('Inserisci un importo valido, es. 49,90');
    const { amount: _ignored, ...rest } = draft;
    const exp: Expense = { ...rest, title: draft.title.trim() || draft.category, amountCents };
    update((d) => ({
      ...d,
      expenses: d.expenses.some((x) => x.id === exp.id) ? d.expenses.map((x) => (x.id === exp.id ? exp : x)) : [...d.expenses, exp],
    }));
    setDraft(null);
  };

  return (
    <>
      <div className="page-head">
        <h1>Spese</h1>
        {data.vehicles.length > 0 && (
          <div className="head-actions">
          <button className="btn subtle icon" onClick={() => setShowFuel(true)} aria-label="Distributori più economici" title="Distributori più economici">⛽</button>
          <button
            className="btn primary"
            onClick={() => open({ id: uid(), vehicleId: data.vehicles[0].id, title: '', category: 'Rifornimento', amount: '', date: todayIso() })}
          >
            + Spesa
          </button>
          </div>
        )}
      </div>

      {data.vehicles.length === 0 ? <NeedVehicle /> : (
        <>
          <div className="card row">
            <div>
              <div className="title">Totale registrato</div>
              <div className="sub">Questo mese: {formatEuro(summary.thisMonth)}</div>
            </div>
            <div className="amount big">{formatEuro(summary.total)}</div>
          </div>

          {summary.categories.length > 0 && (
            <div className="card">
              <div className="title">Per categoria</div>
              <ul className="list">
                {summary.categories.map(([cat, cents]) => (
                  <li key={cat}>
                    <span>{cat}</span>
                    <b>{formatEuro(cents)}</b>
                    <i style={{ width: `${(cents / summary.total) * 100}%` }} />
                  </li>
                ))}
              </ul>
            </div>
          )}

          <h2 className="section">Storico</h2>
          {history.length === 0 && <Empty>Nessuna spesa registrata.</Empty>}
          {history.map((e) => (
            <button key={e.id} className="card row" onClick={() => open({ ...e, amount: centsToInput(e.amountCents) })}>
              <div>
                <div className="title">{e.title}</div>
                <div className="sub">{vehicleName(e.vehicleId)} · {formatDate(e.date)}</div>
              </div>
              <div className="amount">{formatEuro(e.amountCents)}</div>
            </button>
          ))}
        </>
      )}

      {draft && (
        <Sheet
          title={isNew ? 'Nuova spesa' : 'Modifica spesa'}
          onClose={() => setDraft(null)}
          onSubmit={save}
          onDelete={isNew ? undefined : () => { update((d) => ({ ...d, expenses: d.expenses.filter((x) => x.id !== draft.id) })); setDraft(null); }}
        >
          <Field label="Categoria">
            <select value={draft.category} onChange={(e) => setDraft({ ...draft, category: e.target.value as ExpenseCategory })}>
              {EXPENSE_CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </Field>
          <Field label="Descrizione">
            <input value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder={draft.category} />
          </Field>
          <VehicleSelect value={draft.vehicleId} onChange={(vehicleId) => setDraft({ ...draft, vehicleId })} />
          <div className="grid2">
            <Field label="Importo (€)">
              <input inputMode="decimal" value={draft.amount} onChange={(e) => setDraft({ ...draft, amount: e.target.value })} placeholder="0,00" required autoFocus />
            </Field>
            <Field label="Data">
              <input type="date" value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} required />
            </Field>
          </div>
          {error && <p className="error">{error}</p>}
        </Sheet>
      )}
      {showFuel && <FuelSheet onClose={() => setShowFuel(false)} />}
    </>
  );
}
