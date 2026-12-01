import { describe, expect, it } from 'vitest';
import { cheapest, distanceKm, fuelTypeFor, parsePrices, parseStations, parseTable } from './fuel';

// Campioni inventati nel formato degli open data del Ministero
const STATIONS = `Estrazione del 2026-12-01
idImpianto|Gestore|Bandiera|Tipo Impianto|Nome Impianto|Indirizzo|Comune|Provincia|Latitudine|Longitudine
1001|ROSSI SRL|Eni|Stradale|ENI CENTRO|VIA ROMA 1|CENTO|FE|44.7270|11.2880
1002|BIANCHI SNC|Pompe Bianche|Stradale|DISTRIBUTORE BIANCHI|VIA EMILIA 50|CENTO|FE|44.7400|11.3000
1003|VERDI SPA|Q8|Autostradale|Q8 A13|A13 KM 20|BOLOGNA|BO|44.5000|11.3400
1004|SENZA COORDINATE|IP|Stradale|IP X|VIA X|CENTO|FE||`;

const PRICES = `Estrazione del 2026-12-01
idImpianto|descCarburante|prezzo|isSelf|dtComu
1001|Gasolio|1.789|1|30/11/2026 20:10:00
1001|Gasolio|1.989|0|30/11/2026 20:10:00
1001|Benzina|1.859|1|30/11/2026 20:10:00
1002|Gasolio|1.719|1|01/12/2026 07:01:00
1002|Blue Diesel|1.799|1|01/12/2026 07:01:00
1003|Gasolio|1.699|1|01/12/2026 06:00:00
1004|Gasolio|1.500|1|01/12/2026 06:00:00`;

describe('lettura dei file del Ministero', () => {
  it('riconosce intestazione e separatore', () => {
    expect(parseTable(PRICES)).toHaveLength(7);
    expect(parseTable('idImpianto;descCarburante;prezzo;isSelf;dtComu\n9;GPL;0,759;1;x')[0]).toMatchObject({ prezzo: '0,759', desccarburante: 'GPL' });
    expect(parseTable('nessuna intestazione')).toEqual([]);
  });
  it('scarta impianti senza coordinate', () => {
    const s = parseStations(STATIONS);
    expect(s.map((x) => x.id)).toEqual(['1001', '1002', '1003']);
    expect(s[1]).toMatchObject({ brand: 'Pompe Bianche', town: 'CENTO', lat: 44.74 });
  });
  it('legge i prezzi', () => {
    expect(parsePrices(PRICES)[0]).toEqual({ stationId: '1001', fuel: 'Gasolio', price: 1.789, self: true, updated: '30/11/2026 20:10:00' });
  });
});

describe('ricerca', () => {
  const stations = parseStations(STATIONS);
  const prices = parsePrices(PRICES);
  it('ordina per prezzo entro il raggio', () => {
    const r = cheapest(stations, prices, { fuel: 'Gasolio', self: true, near: { lat: 44.727, lon: 11.288, radiusKm: 10 } });
    expect(r.map((x) => [x.id, x.price])).toEqual([['1002', 1.719], ['1001', 1.789]]);
    expect(r[0].distance).toBeGreaterThan(1);
    expect(r[0].distance).toBeLessThan(3);
  });
  it('allarga il raggio e include altri comuni', () => {
    const r = cheapest(stations, prices, { fuel: 'Gasolio', self: true, near: { lat: 44.727, lon: 11.288, radiusKm: 40 } });
    expect(r[0].id).toBe('1003');
  });
  it('cerca per comune e servito', () => {
    const r = cheapest(stations, prices, { fuel: 'Gasolio', self: false, town: 'cento' });
    expect(r.map((x) => [x.id, x.price])).toEqual([['1001', 1.989]]);
  });
  it('non confonde il gasolio con i carburanti premium', () => {
    const r = cheapest(stations, prices, { fuel: 'Gasolio', self: true, town: 'CENTO' });
    expect(r.find((x) => x.id === '1002')?.price).toBe(1.719);
  });
});

describe('utilità', () => {
  it('calcola le distanze', () => {
    expect(Math.round(distanceKm(44.4949, 11.3426, 45.4642, 9.19))).toBe(201);
  });
  it('sceglie il carburante dal veicolo', () => {
    expect(fuelTypeFor('Gasolio')).toBe('Gasolio');
    expect(fuelTypeFor('Ibrida benzina')).toBe('Benzina');
    expect(fuelTypeFor(undefined)).toBe('Benzina');
  });
});
