import type { BodyType } from './carModels';

export type VehicleType = 'auto' | 'moto' | 'altro';

export interface Vehicle {
  id: string;
  name: string;
  type: VehicleType;
  plate?: string;
  year?: number;
  km?: number;
  /** Data di prima immatricolazione (ISO), dal libretto */
  registrationDate?: string;
  /** Data dell'ultima revisione (ISO) */
  lastInspection?: string;
  /** Dettagli tecnici dal libretto (facoltativi) */
  fuel?: Fuel;
  /** Cilindrata in cm³ (P.1) */
  displacement?: number;
  /** Potenza in kW (P.2) */
  powerKw?: number;
  gearbox?: 'manuale' | 'automatico';
  /** Classe ambientale, es. "Euro 6D-ISC" */
  euroClass?: string;
  /** Misura pneumatici, es. "225/55 R18 90H" */
  tires?: string;
  /** Numero di telaio (E) */
  vin?: string;
  /** Aspetto nel disegno: carrozzeria (se assente, dedotta dal nome) e colore */
  body?: BodyType;
  color?: string;
  /** Promemoria per il cambio gomme invernali/estive */
  seasonalTires?: boolean;
  /** Foto del veicolo (JPEG ridimensionato, data URL) */
  photo?: string;
}

export const FUELS = ['Benzina', 'Gasolio', 'GPL', 'Metano', 'Ibrida benzina', 'Ibrida gasolio', 'Ibrida plug-in', 'Elettrica', 'Altro'] as const;
export type Fuel = (typeof FUELS)[number];

/** Scadenze periodiche che l'app sa calcolare e rinnovare */
export type DeadlineKind = 'revisione' | 'assicurazione' | 'bollo' | 'gomme_inverno' | 'gomme_estate';

export interface Deadline {
  id: string;
  /** Tipo di scadenza periodica; se assente viene dedotto dal titolo */
  kind?: DeadlineKind;
  vehicleId: string;
  title: string;
  /** Data ISO (YYYY-MM-DD) */
  date: string;
  done: boolean;
  notes?: string;
  /** Giorni di preavviso: undefined = valore predefinito, null = nessun promemoria */
  remindDays?: number | null;
}

export const EXPENSE_CATEGORIES = [
  'Manutenzione',
  'Rifornimento',
  'Assicurazione',
  'Bollo',
  'Revisione',
  'Pedaggi e parcheggi',
  'Altro',
] as const;
export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number];

export interface Expense {
  id: string;
  vehicleId: string;
  title: string;
  category: ExpenseCategory;
  /** Importo in centesimi, per evitare errori di arrotondamento */
  amountCents: number;
  date: string;
}

export interface DocumentItem {
  id: string;
  vehicleId: string;
  title: string;
  expiry?: string;
  fileName?: string;
  /** File allegato come data URL */
  fileData?: string;
}

export interface Settings {
  /** Preavviso predefinito per le scadenze, in giorni */
  remindDaysBefore: number;
  /** Secondo avviso in giorni (null = nessuno) */
  secondReminder: number | null;
  /** Notifiche del dispositivo attivate dall'utente */
  notifications: boolean;
  /** Animazione all'avvio dell'app */
  intro: boolean;
  theme: 'scuro' | 'chiaro' | 'sistema';
  /** Colore principale (id da theme.ts) */
  accent: string;
  /** Widget della schermata Home (app Android) */
  widget: boolean;
  /** Benvenuto guidato già completato o saltato */
  onboarded: boolean;
}

export const defaultSettings = (): Settings => ({ remindDaysBefore: 7, secondReminder: null, notifications: false, intro: true, theme: 'scuro', accent: 'arancione', widget: false, onboarded: false });

export interface GarageData {
  version: 1;
  settings: Settings;
  vehicles: Vehicle[];
  deadlines: Deadline[];
  expenses: Expense[];
  documents: DocumentItem[];
}

export const emptyData = (): GarageData => ({
  version: 1,
  settings: defaultSettings(),
  vehicles: [],
  deadlines: [],
  expenses: [],
  documents: [],
});
