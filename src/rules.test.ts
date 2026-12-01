import { describe, expect, it } from 'vitest';
import { addYears, completeDeadline, proposedNext, tireChangeDate, upcomingTireChange, deadlineKind, endOfMonthAfter, nextInspection, saveVehicleWithDeadlines } from './rules';
import { emptyData, type Deadline, type GarageData, type Vehicle } from './types';

const car: Vehicle = { id: 'v1', name: 'Fiat Panda', type: 'auto' };
const dl = (id: string, title: string, date: string, extra: Partial<Deadline> = {}): Deadline => ({
  id, vehicleId: 'v1', title, date, done: false, ...extra,
});
const withData = (deadlines: Deadline[], vehicles = [car]): GarageData => ({ ...emptyData(), vehicles, deadlines });

describe('date', () => {
  it('fine mese dopo N mesi', () => {
    expect(endOfMonthAfter('2022-03-15', 48)).toBe('2026-03-31');
    expect(endOfMonthAfter('2024-12-03', 24)).toBe('2026-12-31');
    expect(endOfMonthAfter('2026-02-10', 24)).toBe('2028-02-29');
  });
  it('anni successivi', () => {
    expect(addYears('2026-12-04', 1)).toBe('2027-12-04');
    expect(addYears('2028-02-29', 1)).toBe('2029-02-28');
  });
});

describe('nextInspection', () => {
  it('prima revisione a 4 anni dall’immatricolazione, a fine mese', () => {
    expect(nextInspection({ registrationDate: '2023-05-12' })).toBe('2027-05-31');
  });
  it('poi ogni 2 anni dall’ultima revisione', () => {
    expect(nextInspection({ registrationDate: '2019-05-12', lastInspection: '2025-06-03' })).toBe('2027-06-30');
  });
  it('senza date non calcola nulla', () => {
    expect(nextInspection({})).toBeNull();
  });
});

describe('deadlineKind', () => {
  it('riconosce i tipi dal titolo', () => {
    expect(deadlineKind(dl('a', 'Revisione moto', '2026-12-01'))).toBe('revisione');
    expect(deadlineKind(dl('a', 'Polizza RCA', '2026-12-01'))).toBe('assicurazione');
    expect(deadlineKind(dl('a', 'Bollo', '2026-12-01'))).toBe('bollo');
    expect(deadlineKind(dl('a', 'Tagliando', '2026-12-01'))).toBeUndefined();
    expect(deadlineKind(dl('a', 'Altro', '2026-12-01', { kind: 'bollo' }))).toBe('bollo');
  });
});

describe('saveVehicleWithDeadlines', () => {
  it('crea revisione, assicurazione e bollo per un nuovo veicolo', () => {
    const d = saveVehicleWithDeadlines(emptyData(), { ...car, registrationDate: '2023-05-12' }, { insurance: '2027-03-01', tax: '2027-05-31' });
    expect(d.vehicles).toHaveLength(1);
    expect(d.deadlines.map((x) => [x.kind, x.title, x.date])).toEqual([
      ['revisione', 'Revisione', '2027-05-31'],
      ['assicurazione', 'Assicurazione', '2027-03-01'],
      ['bollo', 'Bollo', '2027-05-31'],
    ]);
  });
  it('aggiorna la scadenza aperta invece di duplicarla', () => {
    const start = withData([dl('a', 'Assicurazione', '2026-12-04'), dl('b', 'Assicurazione', '2025-12-04', { done: true })]);
    const d = saveVehicleWithDeadlines(start, car, { insurance: '2026-12-20' });
    expect(d.deadlines.filter((x) => deadlineKind(x) === 'assicurazione' && !x.done)).toHaveLength(1);
    expect(d.deadlines.find((x) => x.id === 'a')?.date).toBe('2026-12-20');
    expect(d.deadlines.find((x) => x.id === 'b')?.date).toBe('2025-12-04');
  });
  it('non tocca le scadenze se le date sono vuote', () => {
    const start = withData([dl('a', 'Bollo', '2026-12-04')]);
    expect(saveVehicleWithDeadlines(start, car, {}).deadlines).toEqual(start.deadlines);
  });
});

describe('completeDeadline', () => {
  it('assicurazione: segna completata e crea quella dell’anno dopo', () => {
    const r = completeDeadline(withData([dl('a', 'Assicurazione', '2026-12-04', { remindDays: 15 })]), 'a', '2026-12-01');
    expect(r.data.deadlines.find((x) => x.id === 'a')?.done).toBe(true);
    expect(r.next).toMatchObject({ title: 'Assicurazione', date: '2027-12-04', kind: 'assicurazione', remindDays: 15, done: false });
  });
  it('revisione: prossima tra 2 anni dalla data in cui è fatta e aggiorna il veicolo', () => {
    const r = completeDeadline(withData([dl('a', 'Revisione', '2026-12-31')]), 'a', '2026-12-10');
    expect(r.next?.date).toBe('2028-12-31');
    expect(r.data.vehicles[0].lastInspection).toBe('2026-12-10');
  });
  it('non crea duplicati se esiste già quella successiva', () => {
    const r = completeDeadline(withData([dl('a', 'Bollo', '2026-12-04'), dl('b', 'Bollo', '2027-12-04')]), 'a');
    expect(r.next).toBeUndefined();
    expect(r.data.deadlines).toHaveLength(2);
  });
  it('per le altre scadenze segna solo completata', () => {
    const r = completeDeadline(withData([dl('a', 'Tagliando', '2026-12-04')]), 'a');
    expect(r.next).toBeUndefined();
    expect(r.data.deadlines[0].done).toBe(true);
  });
});

describe('data della prossima scadenza scelta dall’utente', () => {
  it('propone la data calcolata solo se serve', () => {
    const data = withData([dl('a', 'Assicurazione', '2026-12-05'), dl('t', 'Tagliando', '2026-12-05')]);
    expect(proposedNext(data, data.deadlines[0])).toBe('2027-12-05');
    expect(proposedNext(data, data.deadlines[1])).toBeNull();
    const withNext = withData([dl('a', 'Bollo', '2026-12-05'), dl('b', 'Bollo', '2027-12-05')]);
    expect(proposedNext(withNext, withNext.deadlines[0])).toBeNull();
  });
  it('usa la data inserita (rata della polizza)', () => {
    const r = completeDeadline(withData([dl('a', 'Assicurazione', '2026-12-05')]), 'a', '2026-12-01', '2027-04-05');
    expect(r.next?.date).toBe('2027-04-05');
  });
  it('null: segna completata senza creare la successiva', () => {
    const r = completeDeadline(withData([dl('a', 'Assicurazione', '2026-12-05')]), 'a', '2026-12-01', null);
    expect(r.next).toBeUndefined();
    expect(r.data.deadlines).toHaveLength(1);
    expect(r.data.deadlines[0].done).toBe(true);
  });
});

describe('cambio gomme stagionale', () => {
  it('trova il prossimo cambio', () => {
    expect(upcomingTireChange('2026-12-01')).toEqual({ kind: 'gomme_estate', date: '2027-05-15' });
    expect(upcomingTireChange('2026-09-10')).toEqual({ kind: 'gomme_inverno', date: '2026-11-15' });
    expect(upcomingTireChange('2026-11-15')).toEqual({ kind: 'gomme_inverno', date: '2026-11-15' });
    expect(upcomingTireChange('2026-05-16')).toEqual({ kind: 'gomme_inverno', date: '2026-11-15' });
    expect(tireChangeDate('gomme_estate', '2027-05-15')).toBe('2028-05-15');
  });
  it('crea il promemoria quando si attiva sul veicolo', () => {
    const d = saveVehicleWithDeadlines(emptyData(), { ...car, seasonalTires: true }, {}, '2026-12-01');
    expect(d.deadlines).toHaveLength(1);
    expect(d.deadlines[0]).toMatchObject({ kind: 'gomme_estate', title: 'Gomme estive', date: '2027-05-15', remindDays: 31 });
    // Salvare di nuovo non duplica
    expect(saveVehicleWithDeadlines(d, { ...car, seasonalTires: true }, {}, '2026-12-01').deadlines).toHaveLength(1);
    // Disattivando, il promemoria automatico sparisce
    expect(saveVehicleWithDeadlines(d, { ...car, seasonalTires: false }, {}, '2026-12-01').deadlines).toHaveLength(0);
  });
  it('alterna invernali ed estive al completamento', () => {
    const start = withData([dl('w', 'Gomme invernali', '2026-11-15', { kind: 'gomme_inverno' })]);
    expect(proposedNext(start, start.deadlines[0], '2026-11-10')).toBe('2027-05-15');
    const r = completeDeadline(start, 'w', '2026-11-10');
    expect(r.next).toMatchObject({ kind: 'gomme_estate', title: 'Gomme estive', date: '2027-05-15' });
    const r2 = completeDeadline(r.data, r.next!.id, '2027-04-20');
    expect(r2.next).toMatchObject({ kind: 'gomme_inverno', date: '2027-11-15' });
  });
});
