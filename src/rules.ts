import type { Deadline, DeadlineKind, GarageData, Vehicle } from './types';
import { todayIso, uid } from './utils';

export const KIND_TITLE: Record<DeadlineKind, string> = {
  revisione: 'Revisione',
  assicurazione: 'Assicurazione',
  bollo: 'Bollo',
};

/** Tipo della scadenza: dal campo kind o, per quelle inserite a mano, dal titolo */
export function deadlineKind(d: Deadline): DeadlineKind | undefined {
  if (d.kind) return d.kind;
  const t = d.title.toLowerCase();
  if (t.includes('revisione')) return 'revisione';
  if (t.includes('assicurazione') || /\brc ?auto\b|\brca\b|polizza/.test(t)) return 'assicurazione';
  if (t.includes('bollo')) return 'bollo';
  return undefined;
}

const parse = (iso: string) => iso.split('-').map(Number) as [number, number, number];

/** Ultimo giorno del mese, spostato di `months` mesi dalla data indicata */
export function endOfMonthAfter(iso: string, months: number): string {
  const [y, m] = parse(iso);
  return todayIso(new Date(y, m - 1 + months + 1, 0));
}

/** Stesso giorno, `years` anni dopo (29 febbraio → 28 febbraio) */
export function addYears(iso: string, years: number): string {
  const [y, m, d] = parse(iso);
  const last = new Date(y + years, m, 0).getDate();
  return todayIso(new Date(y + years, m - 1, Math.min(d, last)));
}

/**
 * Prossima revisione di auto e moto (art. 80 Codice della Strada): la prima entro
 * 4 anni dall'immatricolazione, poi ogni 2 anni, entro la fine del mese.
 */
export function nextInspection(v: Pick<Vehicle, 'registrationDate' | 'lastInspection'>): string | null {
  if (v.lastInspection) return endOfMonthAfter(v.lastInspection, 24);
  if (v.registrationDate) return endOfMonthAfter(v.registrationDate, 48);
  return null;
}

/** Data della scadenza successiva quando una scadenza viene completata */
export function nextOccurrence(kind: DeadlineKind, d: Deadline, completedOn = todayIso()): string {
  // La revisione successiva dipende da quando è stata fatta; polizza e bollo restano annuali
  return kind === 'revisione' ? endOfMonthAfter(completedOn, 24) : addYears(d.date, 1);
}

export const openDeadlineOf = (deadlines: Deadline[], vehicleId: string, kind: DeadlineKind) =>
  deadlines.find((d) => d.vehicleId === vehicleId && !d.done && deadlineKind(d) === kind);

/**
 * Imposta la scadenza aperta di quel tipo per il veicolo: aggiorna la data se esiste,
 * altrimenti la crea.
 */
export function upsertDeadline(deadlines: Deadline[], vehicleId: string, kind: DeadlineKind, date: string): Deadline[] {
  const existing = openDeadlineOf(deadlines, vehicleId, kind);
  if (existing) {
    return existing.date === date ? deadlines : deadlines.map((d) => (d.id === existing.id ? { ...d, kind, date } : d));
  }
  return [...deadlines, { id: uid(), vehicleId, kind, title: KIND_TITLE[kind], date, done: false }];
}

export interface VehicleDates {
  insurance?: string;
  tax?: string;
}

/** Salva il veicolo e crea/aggiorna le scadenze di revisione, assicurazione e bollo */
export function saveVehicleWithDeadlines(data: GarageData, v: Vehicle, dates: VehicleDates): GarageData {
  const vehicles = data.vehicles.some((x) => x.id === v.id)
    ? data.vehicles.map((x) => (x.id === v.id ? v : x))
    : [...data.vehicles, v];
  let deadlines = data.deadlines;
  const inspection = nextInspection(v);
  if (inspection) deadlines = upsertDeadline(deadlines, v.id, 'revisione', inspection);
  if (dates.insurance) deadlines = upsertDeadline(deadlines, v.id, 'assicurazione', dates.insurance);
  if (dates.tax) deadlines = upsertDeadline(deadlines, v.id, 'bollo', dates.tax);
  return { ...data, vehicles, deadlines };
}

export interface CompletionResult {
  data: GarageData;
  /** Scadenza successiva creata, se presente */
  next?: Deadline;
}

/** Scadenza successiva proposta, o null se non va proposta (tipo sconosciuto o già presente) */
export function proposedNext(data: GarageData, d: Deadline, completedOn = todayIso()): string | null {
  const kind = deadlineKind(d);
  if (!kind || openDeadlineOf(data.deadlines.filter((x) => x.id !== d.id), d.vehicleId, kind)) return null;
  return nextOccurrence(kind, d, completedOn);
}

/**
 * Segna una scadenza come completata. Per revisione, assicurazione e bollo crea la
 * successiva (se non ce n'è già una aperta); per la revisione aggiorna anche il veicolo.
 * `nextDate` sostituisce la data calcolata (es. rata della polizza); null = non crearla.
 */
export function completeDeadline(
  data: GarageData,
  id: string,
  completedOn = todayIso(),
  nextDate?: string | null,
): CompletionResult {
  const target = data.deadlines.find((d) => d.id === id);
  if (!target || target.done) return { data };
  let deadlines = data.deadlines.map((d) => (d.id === id ? { ...d, done: true } : d));
  let vehicles = data.vehicles;
  const kind = deadlineKind(target);
  if (!kind) return { data: { ...data, deadlines } };

  if (kind === 'revisione') {
    vehicles = vehicles.map((v) => (v.id === target.vehicleId ? { ...v, lastInspection: completedOn } : v));
  }
  let next: Deadline | undefined;
  if (nextDate !== null && !openDeadlineOf(deadlines, target.vehicleId, kind)) {
    next = {
      id: uid(),
      vehicleId: target.vehicleId,
      kind,
      title: target.title,
      date: nextDate || nextOccurrence(kind, target, completedOn),
      done: false,
      remindDays: target.remindDays,
    };
    deadlines = [...deadlines, next];
  }
  return { data: { ...data, vehicles, deadlines }, next };
}

/** Siti ufficiali per i controlli. Pagine principali: i servizi di verifica si trovano dal loro menu. */
export const OFFICIAL_CHECKS = [
  { id: 'revisione', label: 'Verifica revisione', url: 'https://www.ilportaledellautomobilista.it', hint: 'Cerca “Verifica ultima revisione”' },
  { id: 'assicurazione', label: 'Verifica assicurazione', url: 'https://www.ilportaledellautomobilista.it', hint: 'Cerca “Verifica copertura RC”' },
  { id: 'bollo', label: 'Verifica bollo', url: 'https://www.aci.it', hint: 'Cerca “Calcolo e verifica bollo”' },
] as const;
