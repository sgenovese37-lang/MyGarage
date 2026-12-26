import { describe, expect, it } from 'vitest';
import { activeReminders, remindLabel, secondFor, buildIcs, buildSchedule, googleCalendarUrl, notificationId, planNative, reminderBody, remindDaysFor, type ScheduledReminder } from './reminders';
import { defaultSettings, type Deadline, type GarageData } from './types';

const dl = (id: string, date: string, extra: Partial<Deadline> = {}): Deadline => ({
  id, vehicleId: 'v', title: id, date, done: false, ...extra,
});
const data = (deadlines: Deadline[], remindDaysBefore = 7): GarageData => ({
  version: 1, settings: { ...defaultSettings(), remindDaysBefore }, vehicles: [], expenses: [], documents: [], deadlines,
});
const name = () => 'Fiat Panda';

describe('remindDaysFor', () => {
  it('usa il predefinito, la personalizzazione o nessuno', () => {
    expect(remindDaysFor(dl('a', '2026-12-10'), 7)).toBe(7);
    expect(remindDaysFor(dl('a', '2026-12-10', { remindDays: 30 }), 7)).toBe(30);
    expect(remindDaysFor(dl('a', '2026-12-10', { remindDays: null }), 7)).toBeNull();
  });
});

describe('activeReminders', () => {
  it('include scadenze nel preavviso e scadute, esclude completate e disattivate', () => {
    const list = activeReminders(
      data([
        dl('lontana', '2026-12-30'),
        dl('vicina', '2026-12-05'),
        dl('scaduta', '2026-11-20'),
        dl('fatta', '2026-12-02', { done: true }),
        dl('muta', '2026-12-02', { remindDays: null }),
        dl('lunga', '2026-12-25', { remindDays: 30 }),
      ]),
      '2026-12-01',
    );
    expect(list.map((d) => d.id)).toEqual(['scaduta', 'vicina', 'lunga']);
  });
});

describe('buildSchedule', () => {
  it('prevede notifica anticipata e del giorno', () => {
    const s = buildSchedule(data([dl('a', '2026-12-10'), dl('b', '2026-12-10', { remindDays: 0 }), dl('c', '2026-12-10', { done: true })]), name);
    expect(s.map((x) => [x.key, x.fireDate])).toEqual([
      ['a:2026-12-10:pre', '2026-12-03'],
      ['a:2026-12-10:day', '2026-12-10'],
      ['b:2026-12-10:day', '2026-12-10'],
    ]);
    expect(s[0].vehicle).toBe('Fiat Panda');
  });
  it('la chiave cambia se la data viene spostata', () => {
    const [a] = buildSchedule(data([dl('a', '2027-01-10')]), name);
    expect(a.key).toBe('a:2027-01-10:pre');
  });
});

describe('calendario', () => {
  it('genera un file iCalendar con avvisi', () => {
    const ics = buildIcs([dl('a', '2026-12-31', { title: 'Bollo, auto' }), dl('b', '2026-12-31', { done: true })], name, 7, new Date('2026-12-01T10:00:00Z'));
    expect(ics).toContain('DTSTART;VALUE=DATE:20261231');
    expect(ics).toContain('DTEND;VALUE=DATE:20270101');
    expect(ics).toContain('SUMMARY:Bollo\\, auto – Fiat Panda');
    expect(ics).toContain('TRIGGER:-P6DT15H');
    expect(ics).toContain('TRIGGER:PT9H');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
  it('crea il link per Google Calendar', () => {
    const url = new URL(googleCalendarUrl(dl('a', '2026-12-04', { title: 'Assicurazione' }), 'Fiat Panda'));
    expect(url.searchParams.get('dates')).toBe('20261204/20261205');
    expect(url.searchParams.get('text')).toBe('Assicurazione – Fiat Panda');
  });
});

describe('reminderBody', () => {
  it('descrive quanto manca', () => {
    expect(reminderBody('2026-12-08', '2026-12-01')).toBe('Scade tra 7 giorni (08/12/2026)');
    expect(reminderBody('2026-12-02', '2026-12-01')).toBe('Scade domani');
    expect(reminderBody('2026-12-01', '2026-12-01')).toBe('Scade oggi');
    expect(reminderBody('2026-11-28', '2026-12-01')).toBe('Scaduta 3 giorni fa');
  });
});

describe('planNative', () => {
  const r = (key: string, fireDate: string, deadlineDate: string): ScheduledReminder => ({
    key, fireDate, deadlineDate, title: 'Bollo', vehicle: 'Fiat Panda',
  });
  const at = (iso: string, h: number) => new Date(`${iso}T${String(h).padStart(2, '0')}:00:00`).getTime();
  const now = at('2026-12-01', 12);

  it('programma alle 9:00 le notifiche future', () => {
    const p = planNative([r('a:pre', '2026-12-03', '2026-12-10'), r('a:day', '2026-12-10', '2026-12-10')], {}, [], now);
    expect(p.notifications.map((n) => [n.key, n.at === at(n.key === 'a:pre' ? '2026-12-03' : '2026-12-10', 9)])).toEqual([['a:pre', true], ['a:day', true]]);
    expect(p.notifications[0].body).toBe('Scade tra 7 giorni (10/12/2026)');
    expect(p.shown).toEqual([]);
  });

  it('con più avvisi arretrati per la stessa scadenza ne mostra uno solo, il più recente', () => {
    const p = planNative([r('c:x:pre', '2026-11-04', '2026-12-04'), r('c:x:pre2', '2026-11-27', '2026-12-04'), r('d:y:pre', '2026-11-30', '2026-12-05')], {}, [], now);
    expect(p.notifications.map((n) => n.key)).toEqual(['c:x:pre2', 'd:y:pre']);
    expect(p.shown).toEqual(expect.arrayContaining(['c:x:pre', 'c:x:pre2', 'd:y:pre']));
  });

  it('usa id sotto il miliardo, separati da quelli dei richiami', () => {
    for (const k of ['a', 'xyz:2026-01-01:pre', 'zzzzzzzzzzzzzzzz:2030-12-31:day']) expect(notificationId(k)).toBeLessThan(1_000_000_000);
  });

  it('mostra subito una notifica arretrata, una volta sola', () => {
    const first = planNative([r('b:pre', '2026-11-29', '2026-12-04')], {}, [], now);
    expect(first.notifications).toHaveLength(1);
    expect(first.notifications[0].body).toBe('Scade tra 3 giorni (04/12/2026)');
    expect(first.notifications[0].at).toBeGreaterThan(now);
    const second = planNative([r('b:pre', '2026-11-29', '2026-12-04')], first.scheduled, first.shown, now + 60_000);
    expect(second.notifications).toHaveLength(0);
  });

  it('non ripete quelle già consegnate dal sistema', () => {
    const p = planNative([r('c:pre', '2026-12-01', '2026-12-08')], { 'c:pre': at('2026-12-01', 9) }, [], now);
    expect(p.notifications).toHaveLength(0);
    expect(p.shown).toEqual(['c:pre']);
  });

  it('salta l’avviso anticipato se la scadenza è già arrivata', () => {
    const p = planNative([r('d:pre', '2026-11-20', '2026-11-27'), r('d:day', '2026-11-27', '2026-11-27')], {}, [], now);
    expect(p.notifications.map((n) => n.key)).toEqual(['d:day']);
    expect(p.notifications[0].body).toBe('Scaduta 4 giorni fa');
  });

  it('genera id numerici stabili', () => {
    expect(notificationId('x:2026-12-01:pre')).toBe(notificationId('x:2026-12-01:pre'));
    expect(notificationId('x:2026-12-01:pre')).not.toBe(notificationId('x:2026-12-01:day'));
    expect(notificationId('x')).toBeGreaterThan(0);
  });
});

describe('preavvisi in settimane e secondo avviso', () => {
  it('scrive il preavviso in modo naturale', () => {
    expect(remindLabel(1)).toBe('1 giorno prima');
    expect(remindLabel(3)).toBe('3 giorni prima');
    expect(remindLabel(7)).toBe('1 settimana prima');
    expect(remindLabel(14)).toBe('2 settimane prima');
    expect(remindLabel(30)).toBe('1 mese prima');
    expect(remindLabel(60)).toBe('2 mesi prima');
    expect(remindLabel(15)).toBe('15 giorni prima');
  });
  it('usa il secondo avviso solo se è dopo il primo', () => {
    expect(secondFor(30, 7)).toBe(7);
    expect(secondFor(7, 7)).toBeNull();
    expect(secondFor(7, 14)).toBeNull();
    expect(secondFor(null, 3)).toBeNull();
  });
  it('programma tre notifiche con il secondo avviso', () => {
    const d = { ...data([dl('a', '2027-01-31', { remindDays: 30 })]), settings: { ...defaultSettings(), secondReminder: 7 } };
    expect(buildSchedule(d, name).map((x) => [x.key, x.fireDate])).toEqual([
      ['a:2027-01-31:pre', '2027-01-01'],
      ['a:2027-01-31:pre2', '2027-01-24'],
      ['a:2027-01-31:day', '2027-01-31'],
    ]);
  });
  it('salta il secondo avviso arretrato se la scadenza è arrivata', () => {
    const p = planNative([{ key: 'z:2026-11-30:pre2', fireDate: '2026-11-23', deadlineDate: '2026-11-30', title: 'X', vehicle: 'V' }], {}, [], new Date('2026-12-01T12:00:00').getTime());
    expect(p.notifications).toHaveLength(0);
  });
  it('aggiunge il secondo avviso al calendario', () => {
    const ics = buildIcs([dl('a', '2027-01-31', { remindDays: 30 })], name, 7, new Date('2026-12-01T10:00:00Z'), 7);
    expect(ics).toContain('TRIGGER:-P29DT15H');
    expect(ics).toContain('TRIGGER:-P6DT15H');
  });
});
