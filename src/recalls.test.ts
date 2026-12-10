import { describe, expect, it } from 'vitest';
import { brandModel, manufacturerSite, matchesVehicle, newAlerts, parseDetail, parseSearch, searchBody, type RecallCache } from './recalls';

// Risposte inventate nel formato documentato dell'API Safety Gate
const SEARCH = {
  content: [
    { id: 101, reference: 'SR/01234/26', publicationDate: '2026-11-20T10:00:00.000+00:00', product: { name: 'Autovettura', nameSpecific: '3008', brands: [{ brand: 'Peugeot' }] } },
    { id: 102, reference: 'SR/01235/26', publicationDate: '2026-10-02T10:00:00.000+00:00', product: { name: 'Autovettura', nameSpecific: '208', brands: [{ brand: 'Peugeot' }] } },
    { id: 103, reference: 'SR/01236/26', publicationDate: '2026-09-15T10:00:00.000+00:00', product: { name: 'Seggiolino per bambini', nameSpecific: '3008 Kids', brands: [{ brand: 'Peugeot' }] } },
    { id: 104, reference: 'SR/01237/26', publicationDate: '2026-08-01T10:00:00.000+00:00', product: { name: 'Autovettura', nameSpecific: 'Model 3', brands: [{ brand: 'Tesla' }] } },
    { reference: 'senza id' },
  ],
  last: true,
};

const DETAIL = {
  country: { name: 'Francia' },
  product: {
    versions: [
      { language: { key: 'en' }, name: 'Passenger car', description: 'English description' },
      { language: { key: 'it' }, name: 'Autovettura', description: 'Veicoli prodotti tra il 2019 e il 2020.' },
    ],
    modelTypes: [{ modelType: 'M_C' }],
  },
  risk: { versions: [{ language: { key: 'it' }, riskDescription: 'Il freno potrebbe non funzionare correttamente.' }] },
  measureTaken: { measures: [{ measureType: { name: 'Richiamo del prodotto presso gli utenti finali' } }] },
};

describe('marca e modello', () => {
  it('separa marca e modello', () => {
    expect(brandModel('Peugeot 3008 GT Line')).toEqual({ brand: 'Peugeot', model: '3008' });
    expect(brandModel('Alfa Romeo Giulia')).toEqual({ brand: 'Alfa Romeo', model: 'Giulia' });
    expect(brandModel('Mercedes-Benz Classe A')?.brand).toBe('Mercedes-Benz');
    expect(brandModel('Panda')).toEqual({ brand: 'Panda', model: undefined });
    expect(brandModel('  ')).toBeNull();
  });
});

describe('ricerca Safety Gate', () => {
  it('prepara la ricerca con tutti i campi richiesti', () => {
    const b = searchBody('Peugeot 3008', new Date('2026-12-10'));
    expect(b.criteria.year).toEqual([2026, 2025, 2024, 2023, 2022, 2021]);
    expect(b.fullTextSearch).toBe('Peugeot 3008');
    expect(b.pagination.numberElements).toBe(100);
  });
  it('legge i risultati', () => {
    const r = parseSearch(SEARCH);
    expect(r).toHaveLength(4);
    expect(r[0]).toEqual({ id: 101, reference: 'SR/01234/26', date: '2026-11-20', product: 'Autovettura', model: '3008', brands: ['Peugeot'] });
    expect(parseSearch({})).toEqual([]);
  });
  it('tiene solo i veicoli della stessa marca e modello', () => {
    const r = parseSearch(SEARCH).filter((a) => matchesVehicle(a, 'Peugeot', '3008'));
    expect(r.map((a) => a.id)).toEqual([101]);
    expect(parseSearch(SEARCH).filter((a) => matchesVehicle(a, 'Peugeot')).map((a) => a.id)).toEqual([101, 102]);
  });
  it('legge il dettaglio in italiano', () => {
    const a = parseDetail(DETAIL, parseSearch(SEARCH)[0]);
    expect(a).toMatchObject({
      description: 'Veicoli prodotti tra il 2019 e il 2020.',
      risk: 'Il freno potrebbe non funzionare correttamente.',
      measures: ['Richiamo del prodotto presso gli utenti finali'],
      country: 'Francia',
    });
  });
});

describe('avvisi nuovi', () => {
  const a = parseSearch(SEARCH)[0];
  it('al primo controllo non notifica nulla', () => {
    const first: RecallCache = { checkedAt: 0, byVehicle: {}, seen: [], baseline: false };
    expect(newAlerts(first, { v: [a] })).toEqual([]);
  });
  it('poi notifica solo quelli mai visti', () => {
    const later: RecallCache = { checkedAt: 1, byVehicle: {}, seen: [999], baseline: true };
    expect(newAlerts(later, { v: [a], w: [a] }).map((x) => x.id)).toEqual([101]);
    expect(newAlerts({ ...later, seen: [101] }, { v: [a] })).toEqual([]);
  });
});

describe('sito del costruttore', () => {
  it('conosce le marche più diffuse', () => {
    expect(manufacturerSite('Peugeot')).toEqual({ url: 'https://www.peugeot.it', known: true });
    expect(manufacturerSite('Alfa Romeo').known).toBe(true);
    expect(manufacturerSite('Marca Sconosciuta').known).toBe(false);
  });
});
