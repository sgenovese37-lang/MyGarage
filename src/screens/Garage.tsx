import { useEffect, useRef, useState } from 'react';
import { useGarage } from '../store';
import { FUELS, type Fuel, type Vehicle, type VehicleType } from '../types';
import { daysUntil, formatEuro, kwToCv, sortDeadlines, techSummary, uid } from '../utils';
import { Field, Sheet } from '../components/Sheet';
import { deadlineKind, nextInspection, OFFICIAL_CHECKS, openDeadlineOf, saveVehicleWithDeadlines, type VehicleDates } from '../rules';
import { PageHead } from '../components/PageHead';
import { Ring, urgencyColor } from '../components/Ring';
import { Plate } from '../components/Plate';
import { AlertIcon, CameraIcon, FuelIcon, KindIcon, PlusIcon, SearchIcon } from '../components/Icons';
import { pickVehiclePhoto } from '../photo';
import { readRecalls, relevantAlerts } from '../recalls';
import { RecallSheet } from '../components/RecallSheet';
import type { Deadline, Expense } from '../types';
import { formatDate } from '../utils';
import { openExternal } from '../platform';
import { CarArt } from '../components/CarArt';
import { VehicleAdded } from '../components/VehicleAdded';
import { BODY_TYPES, bodyFromName, CAR_COLORS, vehicleBody, vehicleColor, type BodyType } from '../carModels';
import { parseInsurance, parseRegistration, scanDocument, scanSupported, type RegistrationData } from '../scan';
import { ScanReview, type ScanField } from '../components/ScanReview';
import { FuelSheet } from '../components/FuelSheet';

const TYPE_LABEL: Record<VehicleType, string> = { auto: 'Auto', moto: 'Moto', altro: 'Altro' };

/** Richiesta dal benvenuto guidato di aprire la scheda di un nuovo veicolo */
export interface NewVehicleRequest {
  key: number;
  scan: boolean;
}

export function Garage({ goToDeadlines, request, onRequestDone }: {
  goToDeadlines?: () => void;
  request?: NewVehicleRequest | null;
  /** added = true se il veicolo è stato salvato (dopo l'animazione) */
  onRequestDone?: (added: Vehicle | null) => void;
}) {
  const { data, update } = useGarage();
  const [editing, setEditing] = useState<Vehicle | null>(null);
  const [added, setAdded] = useState<Vehicle | null>(null);
  const [showFuel, setShowFuel] = useState(false);
  const [recalls, setRecalls] = useState(readRecalls);
  const [recallFor, setRecallFor] = useState<Vehicle | null>(null);
  useEffect(() => {
    const refresh = () => setRecalls(readRecalls());
    window.addEventListener('mygarage:recalls', refresh);
    return () => window.removeEventListener('mygarage:recalls', refresh);
  }, []);
  const withRecalls = data.vehicles.filter((v) => relevantAlerts(recalls.byVehicle[v.id], v, recalls.since).length > 0);
  const [autoScan, setAutoScan] = useState(false);
  const [pending, setPending] = useState(false);

  useEffect(() => {
    if (!request) return;
    setAutoScan(request.scan);
    setPending(true);
    setEditing({ id: uid(), name: '', type: 'auto' });
  }, [request]);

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

  const addNew = () => setEditing({ id: uid(), name: '', type: 'auto' });
  const upcoming = sortDeadlines(data.deadlines.filter((d) => !d.done)).slice(0, 3);

  return (
    <>
      <PageHead
        eyebrow={todayLabel()}
        title="Il tuo garage"
        actions={
          <button type="button" className="icon-btn accent" onClick={addNew} aria-label="Aggiungi un veicolo" title="Aggiungi un veicolo">
            <PlusIcon />
          </button>
        }
      />

      {data.vehicles.length === 0 ? (
        <button type="button" className="card hero-empty" onClick={addNew}>
          <CarArt body="suv" color="#5d6673" />
          <b>Aggiungi il tuo primo veicolo</b>
          <span>Con una foto del libretto ci vogliono pochi secondi.</span>
        </button>
      ) : (
        <VehicleCarousel vehicles={data.vehicles} deadlines={data.deadlines} expenses={data.expenses} onOpen={setEditing} />
      )}

      {withRecalls.map((v) => {
        const n = relevantAlerts(recalls.byVehicle[v.id], v, recalls.since).length;
        return (
          <button key={v.id} type="button" className="recall-card" onClick={() => setRecallFor(v)}>
            <span className="next-ico" aria-hidden><AlertIcon /></span>
            <span className="next-txt">
              <b>{n === 1 ? 'Possibile richiamo' : `${n} possibili richiami`} · {v.name}</b>
              <span>Campagna del costruttore: verifica con il numero di telaio</span>
            </span>
            <span className="next-chev" aria-hidden>›</span>
          </button>
        );
      })}

      {upcoming.length > 0 && (
        <>
          <div className="section-row">
            <h2>In arrivo</h2>
            <button type="button" onClick={goToDeadlines}>Vedi tutte</button>
          </div>
          {upcoming.map((d) => {
            const days = daysUntil(d.date);
            return (
              <button key={d.id} type="button" className="card next-row" onClick={goToDeadlines}>
                <span className="next-ico" style={{ color: urgencyColor(days) }}><KindIcon kind={deadlineKind(d)} /></span>
                <span className="next-txt">
                  <b>{d.title}</b>
                  <span>{data.vehicles.find((v) => v.id === d.vehicleId)?.name} · {formatDate(d.date)}</span>
                </span>
                <span className="next-days" style={{ color: urgencyColor(days) }}>
                  {days < 0 ? 'Scaduta' : days === 0 ? 'Oggi' : <>{days}<small>gg</small></>}
                </span>
              </button>
            );
          })}
        </>
      )}

      {data.vehicles.length > 0 && (
        <button type="button" className="card next-row fuel-row" onClick={() => setShowFuel(true)}>
          <span className="next-ico"><FuelIcon /></span>
          <span className="next-txt">
            <b>Distributori più economici</b>
            <span>Prezzi di oggi vicino a te</span>
          </span>
          <span className="next-chev" aria-hidden>›</span>
        </button>
      )}

      {editing && (
        <VehicleForm
          vehicle={editing}
          insurance={openDeadlineOf(data.deadlines, editing.id, 'assicurazione')?.date}
          tax={openDeadlineOf(data.deadlines, editing.id, 'bollo')?.date}
          isNew={!data.vehicles.some((v) => v.id === editing.id)}
          autoScan={autoScan}
          onClose={() => {
            setEditing(null);
            setAutoScan(false);
            if (pending) {
              setPending(false);
              onRequestDone?.(null);
            }
          }}
          onSave={(v, dates) => { save(v, dates); setEditing(null); setAutoScan(false); }}
          onDelete={() => { remove(editing.id); setEditing(null); }}
        />
      )}

      {added && (
        <VehicleAdded
          vehicle={added}
          onDone={() => {
            setAdded(null);
            if (pending) {
              setPending(false);
              onRequestDone?.(added);
            }
          }}
        />
      )}
      {showFuel && <FuelSheet onClose={() => setShowFuel(false)} />}
      {recallFor && <RecallSheet vehicle={recallFor} onClose={() => setRecallFor(null)} />}
    </>
  );
}

/** "Martedì 8 dicembre" */
function todayLabel(): string {
  const s = new Date().toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}

const GAUGES = [
  { kind: 'assicurazione', label: 'Assicurazione', total: 365 },
  { kind: 'revisione', label: 'Revisione', total: 730 },
  { kind: 'bollo', label: 'Bollo', total: 365 },
] as const;

/** Veicoli scorrevoli in orizzontale, uno per pagina */
function VehicleCarousel({ vehicles, deadlines, expenses, onOpen }: {
  vehicles: Vehicle[];
  deadlines: Deadline[];
  expenses: Expense[];
  onOpen: (v: Vehicle) => void;
}) {
  const [index, setIndex] = useState(0);
  const track = useRef<HTMLDivElement>(null);
  const goTo = (i: number) => track.current?.children[i]?.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'start' });

  return (
    <>
      <div
        className="hero-track"
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          setIndex(Math.round(el.scrollLeft / Math.max(1, el.clientWidth)));
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') goTo(Math.min(vehicles.length - 1, index + 1));
          if (e.key === 'ArrowLeft') goTo(Math.max(0, index - 1));
        }}
      >
        {vehicles.map((v) => {
          const spent = expenses.filter((e) => e.vehicleId === v.id).reduce((s, e) => s + e.amountCents, 0);
          return (
            <div key={v.id} className="hero-slide">
              <button type="button" className="card hero" onClick={() => onOpen(v)} aria-label={`Apri la scheda di ${v.name}`}>
                {v.photo ? (
                  <span className="hero-photo"><img src={v.photo} alt={`Foto di ${v.name}`} /></span>
                ) : (
                  <span className="hero-art">
                    <span className="hero-glow" />
                    <CarArt body={vehicleBody(v)} color={vehicleColor(v)} />
                  </span>
                )}
                <span className="hero-info">
                  <span className="hero-name">
                    <b>{v.name}</b>
                    <span>{[techSummary(v).split(' · ')[0] || TYPE_LABEL[v.type], v.km != null ? `${v.km.toLocaleString('it-IT')} km` : null, spent ? `${formatEuro(spent)} spesi` : null].filter(Boolean).join(' · ')}</span>
                  </span>
                  {v.plate && <Plate text={v.plate} />}
                </span>
                <span className="hero-gauges">
                  {GAUGES.map((g) => {
                    const d = openDeadlineOf(deadlines, v.id, g.kind);
                    return (
                      <span key={g.kind} className="hero-gauge">
                        <Ring days={d ? daysUntil(d.date) : null} total={g.total} size={62} />
                        <span>{g.label}{!d && <small>da impostare</small>}</span>
                      </span>
                    );
                  })}
                </span>
              </button>
            </div>
          );
        })}
      </div>
      {vehicles.length > 1 && (
        <div className="hero-dots" role="tablist" aria-label="Veicoli">
          {vehicles.map((v, i) => (
            <button key={v.id} type="button" role="tab" aria-selected={i === index} aria-label={v.name} className={i === index ? 'on' : ''} onClick={() => goTo(i)} />
          ))}
        </div>
      )}
    </>
  );
}

function VehicleForm(props: {
  vehicle: Vehicle;
  insurance?: string;
  tax?: string;
  isNew: boolean;
  /** Apre subito la fotocamera per leggere il libretto (benvenuto guidato) */
  autoScan?: boolean;
  onClose: () => void;
  onSave: (v: Vehicle, dates: VehicleDates) => void;
  onDelete: () => void;
}) {
  const [v, setV] = useState(props.vehicle);
  const [insurance, setInsurance] = useState(props.insurance ?? '');
  const [tax, setTax] = useState(props.tax ?? '');
  const inspection = nextInspection(v);
  // Sezione aperta se ci sono già dati
  const [techOpen, setTechOpen] = useState(() =>
    [v.fuel, v.displacement, v.powerKw, v.gearbox, v.euroClass, v.tires, v.vin].some((x) => x !== undefined),
  );

  const [showRecalls, setShowRecalls] = useState(false);

  // Foto del veicolo
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoErr, setPhotoErr] = useState('');
  const takePhoto = async () => {
    setPhotoErr('');
    setPhotoBusy(true);
    try {
      const photo = await pickVehiclePhoto();
      if (photo) setV((cur) => ({ ...cur, photo }));
    } catch (e) {
      setPhotoErr(`Foto non caricata: ${(e as Error).message}`);
    } finally {
      setPhotoBusy(false);
    }
  };

  // Lettura di libretto e polizza dalla foto
  const [scanning, setScanning] = useState<'libretto' | 'polizza' | null>(null);
  const [scanMsg, setScanMsg] = useState('');
  const [review, setReview] = useState<{ title: string; fields: ScanField[]; apply: (keys: string[]) => void } | null>(null);

  const scanRegistration = async () => {
    setScanMsg('');
    setScanning('libretto');
    try {
      const text = await scanDocument('Foto del libretto');
      if (text === null) return;
      const r = parseRegistration(text);
      const fmtNum = (n?: number, u = '') => (n ? `${n}${u}` : '');
      const rows: [keyof RegistrationData, string, string][] = [
        ['name', 'Modello', r.name ?? ''],
        ['plate', 'Targa', r.plate ?? ''],
        ['type', 'Tipo', r.type ? TYPE_LABEL[r.type] : ''],
        ['registrationDate', 'Immatricolazione', r.registrationDate ? formatDate(r.registrationDate) : ''],
        ['lastInspection', 'Ultima revisione', r.lastInspection ? formatDate(r.lastInspection) : ''],
        ['fuel', 'Alimentazione', r.fuel ?? ''],
        ['displacement', 'Cilindrata', fmtNum(r.displacement, ' cm³')],
        ['powerKw', 'Potenza', r.powerKw ? `${r.powerKw} kW (${kwToCv(r.powerKw)} CV)` : ''],
        ['gearbox', 'Cambio', r.gearbox === 'automatico' ? 'Automatico' : r.gearbox === 'manuale' ? 'Manuale' : ''],
        ['euroClass', 'Classe ambientale', r.euroClass ?? ''],
        ['tires', 'Pneumatici', r.tires ?? ''],
        ['vin', 'Telaio', r.vin ?? ''],
      ];
      const fields = rows
        .filter(([, , value]) => value)
        .map(([key, label, value]) => ({
          key,
          label,
          value,
          warning: key === 'plate' && v.plate && v.plate.toUpperCase() !== r.plate ? `Diversa dalla targa inserita (${v.plate.toUpperCase()})` : undefined,
        }));
      if (fields.length === 0) {
        setScanMsg('Non ho trovato dati: prova con una foto più nitida, dritta e ben illuminata.');
        return;
      }
      setReview({
        title: 'Dati dal libretto',
        fields,
        apply: (keys) => {
          const picked = Object.fromEntries(keys.map((k) => [k, r[k as keyof RegistrationData]]));
          const next = { ...v, ...picked } as Vehicle;
          if (picked.registrationDate && !v.year) next.year = Number(String(picked.registrationDate).slice(0, 4));
          setV(next);
          if (keys.some((k) => ['fuel', 'displacement', 'powerKw', 'gearbox', 'euroClass', 'tires', 'vin'].includes(k))) setTechOpen(true);
          setScanMsg(`✓ Inseriti ${keys.length} dati dal libretto. Controllali e premi Salva.`);
          setReview(null);
        },
      });
    } catch (e) {
      setScanMsg(`Lettura non riuscita: ${(e as Error).message}`);
    } finally {
      setScanning(null);
    }
  };

  useEffect(() => {
    if (props.autoScan && scanSupported()) void scanRegistration();
    // solo all'apertura
  }, []);

  const scanInsurance = async () => {
    setScanMsg('');
    setScanning('polizza');
    try {
      const text = await scanDocument('Foto del certificato di assicurazione');
      if (text === null) return;
      const r = parseInsurance(text);
      if (!r.expiry) {
        setScanMsg('Non ho trovato la data di scadenza: prova con una foto più nitida del certificato.');
        return;
      }
      const fields: ScanField[] = [{ key: 'expiry', label: 'Scadenza', value: formatDate(r.expiry) }];
      if (r.plate) {
        fields.push({
          key: 'plate',
          label: 'Targa sul certificato',
          value: r.plate,
          warning: v.plate && v.plate.toUpperCase() !== r.plate ? `Non corrisponde a ${v.plate.toUpperCase()}: è il certificato giusto?` : undefined,
        });
      }
      setReview({
        title: 'Dati dalla polizza',
        fields,
        apply: (keys) => {
          if (keys.includes('expiry')) setInsurance(r.expiry!);
          if (keys.includes('plate') && !v.plate) setV({ ...v, plate: r.plate });
          setScanMsg(keys.includes('expiry') ? `✓ Scadenza assicurazione impostata al ${formatDate(r.expiry!)}.` : '');
          setReview(null);
        },
      });
    } catch (e) {
      setScanMsg(`Lettura non riuscita: ${(e as Error).message}`);
    } finally {
      setScanning(null);
    }
  };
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
      {scanSupported() && (
        <button type="button" className="btn scan-btn" onClick={() => void scanRegistration()} disabled={!!scanning}>
          <CameraIcon size={20} /> {scanning === 'libretto' ? 'Lettura in corso…' : 'Compila dal libretto'}
        </button>
      )}
      {scanMsg && <p className={`scan-status ${scanMsg.startsWith('✓') ? 'tone-done' : 'error'}`}>{scanMsg}</p>}
      <Field label="Nome">
        <input value={v.name} onChange={(e) => setV({ ...v, name: e.target.value })} placeholder="Es. Fiat Panda" required autoFocus />
      </Field>
      <Field label="Tipo">
        <select value={v.type} onChange={(e) => setV({ ...v, type: e.target.value as VehicleType })}>
          {Object.entries(TYPE_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
        </select>
      </Field>
      <div className="look">
        <div className="photo-box">
          {v.photo ? (
            <img className="photo-preview" src={v.photo} alt={`Foto di ${v.name || 'veicolo'}`} />
          ) : (
            <CarArt className="look-art" body={vehicleBody(v)} color={vehicleColor(v)} />
          )}
          <div className="photo-actions">
            <button type="button" className="btn photo-btn" onClick={() => void takePhoto()} disabled={photoBusy}>
              <CameraIcon size={18} /> {photoBusy ? 'Attendi…' : v.photo ? 'Cambia foto' : 'Aggiungi una foto'}
            </button>
            {v.photo && (
              <button type="button" className="btn ghost photo-btn" onClick={() => setV({ ...v, photo: undefined })}>Usa il disegno</button>
            )}
          </div>
          {photoErr && <p className="error center">{photoErr}</p>}
        </div>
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

      <details className="form-details" open={techOpen} onToggle={(e) => setTechOpen((e.target as HTMLDetailsElement).open)}>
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
      {scanSupported() && (
        <button type="button" className="btn scan-btn small" onClick={() => void scanInsurance()} disabled={!!scanning}>
          <CameraIcon size={18} /> {scanning === 'polizza' ? 'Lettura in corso…' : 'Leggi la scadenza dalla polizza'}
        </button>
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
          {!props.isNew && v.name.trim() && (
            <button type="button" className="btn recall-btn" onClick={() => setShowRecalls(true)}>
              <span><SearchIcon size={17} /> Richiami del costruttore</span>
              <small>Campagne di richiamo per {v.name.trim()} e verifica con il telaio</small>
            </button>
          )}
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

      {showRecalls && <RecallSheet vehicle={v} onClose={() => setShowRecalls(false)} />}
      {review && <ScanReview title={review.title} fields={review.fields} onApply={review.apply} onClose={() => setReview(null)} />}

      {!props.isNew && <p className="hint">Eliminando il veicolo verranno rimosse anche le sue scadenze, spese e documenti.</p>}
    </Sheet>
  );
}
