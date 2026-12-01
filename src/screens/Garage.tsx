import { useState } from 'react';
import { useGarage } from '../store';
import { FUELS, type Fuel, type Vehicle, type VehicleType } from '../types';
import { deadlineStatus, formatEuro, kwToCv, sortDeadlines, techSummary, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { Empty } from '../components/Empty';
import { activeReminders } from '../reminders';
import { nextInspection, OFFICIAL_CHECKS, openDeadlineOf, saveVehicleWithDeadlines, type VehicleDates } from '../rules';
import { formatDate } from '../utils';
import { openExternal } from '../platform';
import { CarArt } from '../components/CarArt';
import { VehicleAdded } from '../components/VehicleAdded';
import { BODY_TYPES, bodyFromName, CAR_COLORS, vehicleBody, vehicleColor, type BodyType } from '../carModels';

const TYPE_LABEL: Record<VehicleType, string> = { auto: 'Auto', moto: 'Moto', altro: 'Altro' };

export function Garage({ goToDeadlines }: { goToDeadlines?: () => void }) {
  const { data, update } = useGarage();
  const reminders = activeReminders(data);
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [added, setAdded] = useState<Vehicle | null>(null);

  const save = (v: Vehicle, dates: VehicleDates) => {
    const isNew = !data.vehicles.some((x) => x.id === v.id);
    update((d) => saveVehicleWithDeadlines(d, v, dates));
    if (isNew) setAdded(v);
  };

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
          <button key={v.id} className="card vehicle-card" onClick={() => setEditing(v)}>
            <CarArt className="vehicle-art" body={vehicleBody(v)} color={vehicleColor(v)} />
            <div className="vehicle-info">
              <div className="title">{v.name}</div>
              <div className="sub">
                {[TYPE_LABEL[v.type], v.plate, v.year, v.km != null ? `${v.km.toLocaleString('it-IT')} km` : null]
                  .filter(Boolean)
                  .join(' · ')}
              </div>
              {techSummary(v) && <div className="sub">{techSummary(v)}</div>}
              {next && (
                <div className="sub">
                  Prossima: {next.title} · <span className={`tone-${status!.tone}`}>{status!.label}</span>
                </div>
              )}
              {spent > 0 && <div className="sub">Speso: <b className="spent">{formatEuro(spent)}</b></div>}
            </div>
          </button>
        );
      })}

      {editing && (
        <VehicleForm
          vehicle={editing}
          insurance={openDeadlineOf(data.deadlines, editing.id, 'assicurazione')?.date}
          tax={openDeadlineOf(data.deadlines, editing.id, 'bollo')?.date}
          isNew={!data.vehicles.some((v) => v.id === editing.id)}
          onClose={() => setEditing(null)}
          onSave={(v, dates) => { save(v, dates); setEditing(null); }}
          onDelete={() => { remove(editing.id); setEditing(null); }}
        />
      )}

      {added && <VehicleAdded vehicle={added} onDone={() => setAdded(null)} />}
    </>
  );
}

function VehicleForm(props: {
  vehicle: Vehicle;
  insurance?: string;
  tax?: string;
  isNew: boolean;
  onClose: () => void;
  onSave: (v: Vehicle, dates: VehicleDates) => void;
  onDelete: () => void;
}) {
  const [v, setV] = useState(props.vehicle);
  const [insurance, setInsurance] = useState(props.insurance ?? '');
  const [tax, setTax] = useState(props.tax ?? '');
  const inspection = nextInspection(v);
  // Sezione aperta se ci sono già dati (useState: non si chiude mentre l'utente scrive)
  const [hasTech] = useState(() =>
    [v.fuel, v.displacement, v.powerKw, v.gearbox, v.euroClass, v.tires, v.vin].some((x) => x !== undefined),
  );
  const date = (s: string) => s || undefined;

  const check = async (url: string) => {
    try {
      if (v.plate) await navigator.clipboard.writeText(v.plate.trim().toUpperCase());
    } catch {
      /* appunti non disponibili */
    }
    await openExternal(url);
  };
  const num = (s: string) => (s === '' ? undefined : Math.max(0, Math.round(Number(s))));
  return (
    <Sheet
      title={props.isNew ? 'Nuovo veicolo' : 'Modifica veicolo'}
      onClose={props.onClose}
      onSubmit={() =>
        props.onSave(
          { ...v, name: v.name.trim(), plate: v.plate?.trim().toUpperCase() || undefined },
          { insurance: date(insurance), tax: date(tax) },
        )
      }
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
      <div className="look">
        <CarArt className="look-art" body={vehicleBody(v)} color={vehicleColor(v)} />
        <div className="grid2">
          <Field label="Carrozzeria">
            <select value={v.body ?? ''} onChange={(e) => setV({ ...v, body: (e.target.value || undefined) as BodyType | undefined })}>
              <option value="">Automatica ({BODY_TYPES[bodyFromName(v.name, v.type)]})</option>
              {Object.entries(BODY_TYPES).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </Field>
          <div className="field">
            <span>Colore</span>
            <div className="swatches" role="radiogroup" aria-label="Colore">
              {CAR_COLORS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  role="radio"
                  aria-checked={vehicleColor(v) === c.hex}
                  aria-label={c.label}
                  title={c.label}
                  className={`swatch${vehicleColor(v) === c.hex ? ' on' : ''}`}
                  style={{ background: c.hex }}
                  onClick={() => setV({ ...v, color: c.hex })}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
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

      <details className="form-details" open={hasTech}>
        <summary>Dettagli tecnici</summary>
        <p className="hint">Facoltativi: li trovi sul libretto, tra parentesi il codice del campo.</p>
        <div className="grid2">
          <Field label="Alimentazione (P.3)">
            <select value={v.fuel ?? ''} onChange={(e) => setV({ ...v, fuel: (e.target.value || undefined) as Fuel | undefined })}>
              <option value="">—</option>
              {FUELS.map((f) => <option key={f}>{f}</option>)}
            </select>
          </Field>
          <Field label="Cambio">
            <select value={v.gearbox ?? ''} onChange={(e) => setV({ ...v, gearbox: (e.target.value || undefined) as Vehicle['gearbox'] })}>
              <option value="">—</option>
              <option value="manuale">Manuale</option>
              <option value="automatico">Automatico</option>
            </select>
          </Field>
          <Field label="Cilindrata cm³ (P.1)">
            <input type="number" inputMode="numeric" min={0} value={v.displacement ?? ''} onChange={(e) => setV({ ...v, displacement: num(e.target.value) })} />
          </Field>
          <Field label={v.powerKw ? `Potenza kW (P.2) · ${kwToCv(v.powerKw)} CV` : 'Potenza kW (P.2)'}>
            <input type="number" inputMode="numeric" min={0} value={v.powerKw ?? ''} onChange={(e) => setV({ ...v, powerKw: num(e.target.value) })} />
          </Field>
        </div>
        <Field label="Classe ambientale">
          <input value={v.euroClass ?? ''} onChange={(e) => setV({ ...v, euroClass: e.target.value || undefined })} placeholder="Es. Euro 6D-ISC" />
        </Field>
        <Field label="Pneumatici">
          <input value={v.tires ?? ''} onChange={(e) => setV({ ...v, tires: e.target.value || undefined })} placeholder="Es. 225/55 R18 90H" />
        </Field>
        <Field label="Numero di telaio (E)">
          <input
            value={v.vin ?? ''}
            onChange={(e) => setV({ ...v, vin: e.target.value.toUpperCase() || undefined })}
            placeholder="17 caratteri"
            maxLength={17}
            autoCapitalize="characters"
            spellCheck={false}
          />
        </Field>
      </details>

      <h3 className="form-section">Scadenze automatiche</h3>
      <p className="hint">Trovi le date sul libretto e sulla polizza. L’app crea e aggiorna da sola le scadenze.</p>
      <div className="grid2">
        <Field label="Immatricolazione">
          <input type="date" value={v.registrationDate ?? ''} onChange={(e) => setV({ ...v, registrationDate: date(e.target.value) })} />
        </Field>
        <Field label="Ultima revisione">
          <input type="date" value={v.lastInspection ?? ''} onChange={(e) => setV({ ...v, lastInspection: date(e.target.value) })} />
        </Field>
      </div>
      {inspection && (
        <p className="computed">
          Prossima revisione entro il <b>{formatDate(inspection)}</b>
          <span>{v.lastInspection ? '2 anni dall’ultima, a fine mese' : '4 anni dall’immatricolazione, a fine mese'}</span>
        </p>
      )}
      <div className="grid2">
        <Field label="Scadenza assicurazione">
          <input type="date" value={insurance} onChange={(e) => setInsurance(e.target.value)} />
        </Field>
        <Field label="Scadenza bollo">
          <input type="date" value={tax} onChange={(e) => setTax(e.target.value)} />
        </Field>
      </div>

      <div className="setting">
        <div>
          <div className="setting-title">Cambio gomme stagionale</div>
          <div className="sub">
            Promemoria per montare le invernali entro il 15 novembre e le estive entro il 15 maggio. L’obbligo vale dal
            15/11 al 15/04 sulle strade dove è previsto.
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={!!v.seasonalTires}
          aria-label="Cambio gomme stagionale"
          className={`switch${v.seasonalTires ? ' on' : ''}`}
          onClick={() => setV({ ...v, seasonalTires: !v.seasonalTires })}
        />
      </div>

      {v.plate?.trim() && (
        <>
          <h3 className="form-section">Verifica online</h3>
          <p className="hint">Apre il sito ufficiale e copia la targa <b>{v.plate.trim().toUpperCase()}</b>: incollala nel modulo di verifica.</p>
          <div className="checks">
            {OFFICIAL_CHECKS.map((c) => (
              <button key={c.id} type="button" className="btn" onClick={() => void check(c.url)}>
                <span>{c.label}</span>
                <small>{c.hint}</small>
              </button>
            ))}
          </div>
        </>
      )}

      {!props.isNew && <p className="hint">Eliminando il veicolo verranno rimosse anche le sue scadenze, spese e documenti.</p>}
    </Sheet>
  );
}
