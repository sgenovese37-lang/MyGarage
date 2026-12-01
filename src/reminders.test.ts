import { describe, expect, it } from 'vitest';
import { activeReminders, buildIcs, buildSchedule, googleCalendarUrl, remindDaysFor } from './reminders';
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
