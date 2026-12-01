import { describe, expect, it } from 'vitest';
import { kwToCv, techSummary, daysUntil, deadlineStatus, expenseSummary, formatEuro, parseAmount, parseBackup, sortDeadlines } from './utils';
import type { Deadline, Expense } from './types';

describe('parseAmount', () => {
  it('accetta formati italiani e internazionali', () => {
    expect(parseAmount('95,90')).toBe(9590);
    expect(parseAmount('95.90')).toBe(9590);
    expect(parseAmount('1.250,00 €')).toBe(125000);
    expect(parseAmount('12')).toBe(1200);
  });
  it('rifiuta input non validi', () => {
    expect(parseAmount('')).toBeNull();
    expect(parseAmount('abc')).toBeNull();
    expect(parseAmount('1,234')).toBeNull();
  });
});

describe('date e scadenze', () => {
  it('calcola i giorni mancanti', () => {
    expect(daysUntil('2026-12-05', '2026-12-01')).toBe(4);
    expect(daysUntil('2026-11-28', '2026-12-01')).toBe(-3);
    expect(daysUntil('2027-01-01', '2026-12-31')).toBe(1);
  });
  it('etichetta lo stato', () => {
    const d: Deadline = { id: '1', vehicleId: 'v', title: 'X', date: '2026-12-05', done: false };
    expect(deadlineStatus(d, '2026-12-01')).toEqual({ label: 'Tra 4 g', tone: 'soon' });
    expect(deadlineStatus({ ...d, date: '2026-12-31' }, '2026-12-01').tone).toBe('normal');
    expect(deadlineStatus({ ...d, date: '2026-11-30' }, '2026-12-01').label).toBe('Scaduta da 1 g');
    expect(deadlineStatus({ ...d, done: true }, '2026-12-01').label).toBe('Completata');
  });
  it('ordina aperte prima delle completate', () => {
    const mk = (id: string, date: string, done = false): Deadline => ({ id, vehicleId: 'v', title: id, date, done });
    const sorted = sortDeadlines([mk('c', '2026-11-18', true), mk('b', '2026-12-22'), mk('a', '2026-12-04')]);
    expect(sorted.map((d) => d.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('expenseSummary', () => {
  it('somma totale, mese corrente e categorie', () => {
    const e = (amountCents: number, date: string, category: Expense['category']): Expense => ({
      id: date, vehicleId: 'v', title: 't', amountCents, date, category,
    });
    const s = expenseSummary(
      [e(9590, '2026-11-27', 'Manutenzione'), e(4990, '2026-11-24', 'Rifornimento'), e(1000, '2026-10-01', 'Rifornimento')],
      '2026-11-30',
    );
    expect(s.total).toBe(15580);
    expect(s.thisMonth).toBe(14580);
    expect(s.categories).toEqual([['Manutenzione', 9590], ['Rifornimento', 5990]]);
    expect(formatEuro(s.thisMonth).replace(/\s/g, ' ')).toBe('145,80 €');
  });
});

describe('parseBackup', () => {
  it('rifiuta file non validi', () => {
    expect(() => parseBackup('{"foo":1}')).toThrow();
    expect(() => parseBackup('{"version":1,"vehicles":"x"}')).toThrow();
  });
  it('completa i campi mancanti', () => {
    expect(parseBackup('{"version":1}').expenses).toEqual([]);
  });
});

describe('dettagli tecnici', () => {
  it('converte kW in CV', () => {
    expect(kwToCv(96)).toBe(131);
    expect(kwToCv(74)).toBe(101);
  });
  it('riassume i dati disponibili', () => {
    expect(techSummary({ fuel: 'Gasolio', displacement: 1499, powerKw: 96, gearbox: 'automatico' }).replace(/\u00a0/g, ' '))
      .toBe('Gasolio · 1499 cm³ · 96 kW (131 CV) · Automatico');
    expect(techSummary({ powerKw: 55 })).toBe('55 kW (75 CV)');
    expect(techSummary({})).toBe('');
  });
});
