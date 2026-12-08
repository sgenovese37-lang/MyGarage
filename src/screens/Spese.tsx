import { useState } from 'react';
import { useGarage, useVehicleName } from '../store';
import { EXPENSE_CATEGORIES, type Expense, type ExpenseCategory } from '../types';
import { centsToInput, expenseSummary, formatDate, formatEuro, parseAmount, todayIso, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { VehicleSelect } from '../components/VehicleSelect';
import { Empty, NeedVehicle } from '../components/Empty';
import { FuelSheet } from '../components/FuelSheet';
import { PageHead } from '../components/PageHead';
import { FuelIcon, PlusIcon } from '../components/Icons';

/** Colori del riepilogo per categoria (dalla più costosa) */
const CAT_COLORS = ['var(--accent)', '#7fd3a8', '#6aa8ff', '#f5c518', '#c08bff', '#ff8fb3', '#8a93a2'];
const CAT_ICONS: Record<string, string> = {
  Manutenzione: '🔧', Rifornimento: '⛽', Assicurazione: '🛡️', Bollo: '📄', Revisione: '✅', 'Pedaggi e parcheggi': '🅿️', Altro: '💶',
};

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
      <PageHead
        eyebrow={data.vehicles.length ? `Questo mese ${formatEuro(summary.thisMonth)}` : undefined}
        title="Spese"
        actions={data.vehicles.length > 0 && (
          <>
            <button type="button" className="icon-btn" onClick={() => setShowFuel(true)} aria-label="Distributori più economici" title="Distributori più economici"><FuelIcon /></button>
            <button type="button" className="icon-btn accent" onClick={() => open({ id: uid(), vehicleId: data.vehicles[0].id, title: '', category: 'Rifornimento', amount: '', date: todayIso() })} aria-label="Nuova spesa" title="Nuova spesa"><PlusIcon /></button>
          </>
        )}
      />

      {data.vehicles.length === 0 ? <NeedVehicle /> : (
        <>
          <div className="card spend-hero">
            <span className="eyebrow">Totale registrato</span>
            <b className="spend-total">{formatEuro(summary.total)}</b>
            {summary.categories.length > 0 && (
              <>
                <div className="spend-bar" aria-hidden>
                  {summary.categories.map(([cat, cents], i) => (
                    <i key={cat} style={{ flexGrow: cents, background: CAT_COLORS[i % CAT_COLORS.length] }} />
                  ))}
                </div>
                <ul className="spend-legend">
                  {summary.categories.map(([cat, cents], i) => (
                    <li key={cat}>
                      <i style={{ background: CAT_COLORS[i % CAT_COLORS.length] }} />
                      <span>{cat}</span>
                      <b>{formatEuro(cents)}</b>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </div>

          <h2 className="month">Storico</h2>
          {history.length === 0 && <Empty>Nessuna spesa registrata.</Empty>}
          {history.map((e) => (
            <button key={e.id} type="button" className="card next-row" onClick={() => open({ ...e, amount: centsToInput(e.amountCents) })}>
              <span className="next-ico">{CAT_ICONS[e.category] ?? '💶'}</span>
              <span className="next-txt">
                <b>{e.title}</b>
                <span>{vehicleName(e.vehicleId)} · {formatDate(e.date)}</span>
              </span>
              <span className="row-amount">{formatEuro(e.amountCents)}</span>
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
