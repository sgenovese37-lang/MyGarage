import type { Deadline, DeadlineKind, GarageData, Vehicle } from './types';
import { todayIso, uid } from './utils';

export const KIND_TITLE: Record<DeadlineKind, string> = {
  revisione: 'Revisione',
  assicurazione: 'Assicurazione',
  bollo: 'Bollo',
  gomme_inverno: 'Gomme invernali',
  gomme_estate: 'Gomme estive',
};

const TIRE_KINDS: DeadlineKind[] = ['gomme_inverno', 'gomme_estate'];
export const isTireKind = (k?: DeadlineKind) => !!k && TIRE_KINDS.includes(k);
/** Preavviso per il cambio gomme: la finestra si apre un mese prima (15/10 e 15/04) */
export const TIRE_REMIND_DAYS = 31;

/** Tipo della scadenza: dal campo kind o, per quelle inserite a mano, dal titolo */
export function deadlineKind(d: Deadline): DeadlineKind | undefined {
  if (d.kind) return d.kind;
  const t = d.title.toLowerCase();
  if (t.includes('revisione')) return 'revisione';
  if (t.includes('assicurazione') || /\brc ?auto\b|\brca\b|polizza/.test(t)) return 'assicurazione';
  if (t.includes('bollo')) return 'bollo';
  if (/invernal|termic|neve/.test(t)) return 'gomme_inverno';
  if (/estiv/.test(t)) return 'gomme_estate';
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

/** Tipo della scadenza che segue: per le gomme si alternano invernali ed estive */
export function nextKind(kind: DeadlineKind): DeadlineKind {
  if (kind === 'gomme_inverno') return 'gomme_estate';
  if (kind === 'gomme_estate') return 'gomme_inverno';
  return kind;
}

/**
 * Cambio gomme (obbligo dal 15 novembre al 15 aprile dove previsto): invernali da
 * montare entro il 15/11, estive da rimontare entro il 15/05. Prima data utile dopo `after`.
 */
export function tireChangeDate(kind: 'gomme_inverno' | 'gomme_estate', after: string): string {
  const [y] = parse(after);
  const md = kind === 'gomme_inverno' ? '11-15' : '05-15';
  const thisYear = `${y}-${md}`;
  return thisYear > after ? thisYear : `${y + 1}-${md}`;
}

/** Il prossimo cambio gomme a partire da oggi */
export function upcomingTireChange(today = todayIso()): { kind: 'gomme_inverno' | 'gomme_estate'; date: string } {
  const winter = tireChangeDate('gomme_inverno', addDaysIso(today, -1));
  const summer = tireChangeDate('gomme_estate', addDaysIso(today, -1));
  return winter < summer ? { kind: 'gomme_inverno', date: winter } : { kind: 'gomme_estate', date: summer };
}

function addDaysIso(iso: string, n: number): string {
  const [y, m, d] = parse(iso);
  return todayIso(new Date(y, m - 1, d + n));
}

/** Data della scadenza successiva quando una scadenza viene completata */
export function nextOccurrence(kind: DeadlineKind, d: Deadline, completedOn = todayIso()): string {
  // La revisione dipende da quando è stata fatta; le gomme si alternano; polizza e bollo sono annuali
  if (kind === 'revisione') return endOfMonthAfter(completedOn, 24);
  if (kind === 'gomme_inverno' || kind === 'gomme_estate') {
    const nk = nextKind(kind) as 'gomme_inverno' | 'gomme_estate';
    return tireChangeDate(nk, d.date > completedOn ? d.date : completedOn);
  }
  return addYears(d.date, 1);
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

/** Salva il veicolo e crea/aggiorna le scadenze di revisione, assicurazione, bollo e gomme */
export function saveVehicleWithDeadlines(data: GarageData, v: Vehicle, dates: VehicleDates, today = todayIso()): GarageData {
  const vehicles = data.vehicles.some((x) => x.id === v.id)
    ? data.vehicles.map((x) => (x.id === v.id ? v : x))
    : [...data.vehicles, v];
  let deadlines = data.deadlines;
  const inspection = nextInspection(v);
  if (inspection) deadlines = upsertDeadline(deadlines, v.id, 'revisione', inspection);
  if (dates.insurance) deadlines = upsertDeadline(deadlines, v.id, 'assicurazione', dates.insurance);
  if (dates.tax) deadlines = upsertDeadline(deadlines, v.id, 'bollo', dates.tax);

  const openTire = deadlines.find((d) => d.vehicleId === v.id && !d.done && isTireKind(deadlineKind(d)));
  if (v.seasonalTires && !openTire) {
    const next = upcomingTireChange(today);
    deadlines = [
      ...deadlines,
      { id: uid(), vehicleId: v.id, kind: next.kind, title: KIND_TITLE[next.kind], date: next.date, done: false, remindDays: TIRE_REMIND_DAYS },
    ];
  } else if (!v.seasonalTires && openTire?.kind) {
    // Disattivato: tolgo solo le scadenze create dall'app, non quelle inserite a mano
    deadlines = deadlines.filter((d) => !(d.vehicleId === v.id && !d.done && isTireKind(d.kind)));
  }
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
  if (!kind || openDeadlineOf(data.deadlines.filter((x) => x.id !== d.id), d.vehicleId, nextKind(kind))) return null;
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
  const nk = nextKind(kind);
  if (nextDate !== null && !openDeadlineOf(deadlines, target.vehicleId, nk)) {
    next = {
      id: uid(),
      vehicleId: target.vehicleId,
      kind: nk,
      title: nk === kind ? target.title : KIND_TITLE[nk],
      date: nextDate || nextOccurrence(kind, target, completedOn),
      done: false,
      remindDays: isTireKind(nk) ? TIRE_REMIND_DAYS : target.remindDays,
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
