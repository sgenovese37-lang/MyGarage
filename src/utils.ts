import type { Deadline, Expense, GarageData } from './types';
import { defaultSettings, emptyData } from './types';

const euro = new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' });

export const formatEuro = (cents: number) => euro.format(cents / 100);

/** "95,90" | "95.90" | "1.250,00" -> centesimi; null se non valido */
export function parseAmount(input: string): number | null {
  let s = input.trim().replace(/\s|€/g, '');
  if (!s) return null;
  if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null;
  return Math.round(parseFloat(s) * 100);
}

export const centsToInput = (cents: number) => (cents / 100).toFixed(2).replace('.', ',');

export function formatDate(iso: string): string {
  const [y, m, d] = iso.split('-');
  return `${d}/${m}/${y}`;
}

export function todayIso(now = new Date()): string {
  const p = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${p(now.getMonth() + 1)}-${p(now.getDate())}`;
}

/** Giorni di calendario da oggi alla data (negativo se passata) */
export function daysUntil(iso: string, today = todayIso()): number {
  const toUtc = (s: string) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((toUtc(iso) - toUtc(today)) / 86_400_000);
}

export type DeadlineStatus = { label: string; tone: 'done' | 'overdue' | 'soon' | 'normal' };

export function deadlineStatus(d: Deadline, today = todayIso()): DeadlineStatus {
  if (d.done) return { label: 'Completata', tone: 'done' };
  const n = daysUntil(d.date, today);
  if (n < 0) return { label: `Scaduta da ${-n} g`, tone: 'overdue' };
  if (n === 0) return { label: 'Oggi', tone: 'overdue' };
  if (n === 1) return { label: 'Domani', tone: 'soon' };
  return { label: `Tra ${n} g`, tone: n <= 15 ? 'soon' : 'normal' };
}

/** Prima le scadenze aperte (dalla più vicina), poi le completate (dalla più recente) */
export function sortDeadlines(list: Deadline[]): Deadline[] {
  return [...list].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return a.done ? b.date.localeCompare(a.date) : a.date.localeCompare(b.date);
  });
}

export function expenseSummary(list: Expense[], today = todayIso()) {
  const month = today.slice(0, 7);
  const byCategory = new Map<string, number>();
  let total = 0;
  let thisMonth = 0;
  for (const e of list) {
    total += e.amountCents;
    if (e.date.startsWith(month)) thisMonth += e.amountCents;
    byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.amountCents);
  }
  const categories = [...byCategory.entries()].sort((a, b) => b[1] - a[1]);
  return { total, thisMonth, categories };
}

/** kW → CV (1 kW = 1,35962 CV) */
export const kwToCv = (kw: number) => Math.round(kw * 1.35962);

/** Riassunto dei dettagli tecnici, es. "Gasolio · 1.499 cm³ · 96 kW (131 CV) · Automatico" */
export function techSummary(v: {
  fuel?: string;
  displacement?: number;
  powerKw?: number;
  gearbox?: string;
}): string {
  return [
    v.fuel,
    v.displacement ? `${v.displacement.toLocaleString('it-IT')} cm³` : null,
    v.powerKw ? `${v.powerKw.toLocaleString('it-IT')} kW (${kwToCv(v.powerKw)} CV)` : null,
    v.gearbox ? v.gearbox[0].toUpperCase() + v.gearbox.slice(1) : null,
  ]
    .filter(Boolean)
    .join(' · ');
}

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);

/** Valida un backup importato; lancia un errore se il formato non è riconosciuto */
export function parseBackup(json: string): GarageData {
  const raw = JSON.parse(json);
  if (!raw || typeof raw !== 'object' || raw.version !== 1) throw new Error('Formato del backup non riconosciuto');
  const base = emptyData();
  for (const key of ['vehicles', 'deadlines', 'expenses', 'documents'] as const) {
    if (raw[key] !== undefined && !Array.isArray(raw[key])) throw new Error(`Campo "${key}" non valido`);
  }
  const settings = raw.settings && typeof raw.settings === 'object' ? raw.settings : {};
  return {
    ...base,
    settings: { ...defaultSettings(), ...settings },
    vehicles: raw.vehicles ?? [],
    deadlines: raw.deadlines ?? [],
    expenses: raw.expenses ?? [],
    documents: raw.documents ?? [],
  };
}

export function sampleData(today = todayIso()): GarageData {
  const shift = (days: number) => {
    const [y, m, d] = today.split('-').map(Number);
    return todayIso(new Date(y, m - 1, d + days));
  };
  const panda = uid();
  const sh = uid();
  return {
    version: 1,
    settings: defaultSettings(),
    vehicles: [
      { id: panda, name: 'Fiat Panda', type: 'auto', plate: 'AB123CD', year: 2019, km: 58200, registrationDate: '2019-03-14', lastInspection: shift(-640), color: '#d6303a', fuel: 'Benzina', displacement: 1242, powerKw: 51, gearbox: 'manuale' },
      { id: sh, name: 'Honda SH 125', type: 'moto', plate: 'XY12345', year: 2021, km: 12400, color: '#2f6bd8' },
    ],
    deadlines: [
      { id: uid(), vehicleId: panda, title: 'Assicurazione', date: shift(3), done: false },
      { id: uid(), vehicleId: sh, title: 'Revisione', date: shift(11), done: false },
      { id: uid(), vehicleId: panda, title: 'Tagliando', date: shift(21), done: false },
      { id: uid(), vehicleId: panda, title: 'Bollo', date: shift(-13), done: true },
    ],
    expenses: [
      { id: uid(), vehicleId: panda, title: 'Cambio olio', category: 'Manutenzione', amountCents: 9590, date: shift(-4) },
      { id: uid(), vehicleId: panda, title: 'Rifornimento', category: 'Rifornimento', amountCents: 4990, date: shift(-7) },
    ],
    documents: [{ id: uid(), vehicleId: panda, title: 'Libretto di circolazione' }],
  };
}
