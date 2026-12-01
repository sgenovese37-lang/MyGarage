import { describe, expect, it } from 'vitest';
import { widgetItems } from './widget';
import { emptyData, type Deadline } from './types';

describe('widget', () => {
  it('mostra le scadenze aperte dalla più vicina', () => {
    const dl = (id: string, date: string, done = false): Deadline => ({ id, vehicleId: 'v', title: id, date, done });
    const data = { ...emptyData(), deadlines: [dl('b', '2027-01-10'), dl('a', '2026-12-05'), dl('c', '2026-11-01', true)] };
    expect(widgetItems(data, () => 'Fiat Panda')).toEqual([
      { title: 'a', vehicle: 'Fiat Panda', date: '2026-12-05' },
      { title: 'b', vehicle: 'Fiat Panda', date: '2027-01-10' },
    ]);
  });
});
