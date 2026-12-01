export type VehicleType = 'auto' | 'moto' | 'altro';

export interface Vehicle {
  id: string;
  name: string;
  type: VehicleType;
  plate?: string;
  year?: number;
  km?: number;
}

export interface Deadline {
  id: string;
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
  /** Notifiche del dispositivo attivate dall'utente */
  notifications: boolean;
}

export const defaultSettings = (): Settings => ({ remindDaysBefore: 7, notifications: false });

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
