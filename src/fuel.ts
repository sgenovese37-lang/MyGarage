import { isNative } from './platform';
import type { Fuel } from './types';

/**
 * Prezzi dei carburanti dagli open data del Ministero delle Imprese e del Made in Italy
 * (Osservaprezzi carburanti), aggiornati ogni mattina alle 8.
 */
export const PRICES_URL = 'https://www.mimit.gov.it/images/exportCSV/prezzo_alle_8.csv';
export const STATIONS_URL = 'https://www.mimit.gov.it/images/exportCSV/anagrafica_impianti_attivi.csv';

export const FUEL_TYPES = ['Benzina', 'Gasolio', 'GPL', 'Metano'] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

/** Carburante da cercare in base all'alimentazione del veicolo */
export function fuelTypeFor(fuel?: Fuel): FuelType {
  if (!fuel) return 'Benzina';
  if (fuel === 'Gasolio' || fuel === 'Ibrida gasolio') return 'Gasolio';
  if (fuel === 'GPL') return 'GPL';
  if (fuel === 'Metano') return 'Metano';
  return 'Benzina';
}

export interface Station {
  id: string;
  brand: string;
  name: string;
  address: string;
  town: string;
  province: string;
  lat: number;
  lon: number;
}

export interface Price {
  stationId: string;
  fuel: string;
  price: number;
  self: boolean;
  updated: string;
}

/** Righe di un CSV del Ministero: salta la riga "Estrazione del…" e trova l'intestazione */
export function parseTable(csv: string): Record<string, string>[] {
  const lines = csv.split(/\r?\n/);
  const headerIdx = lines.findIndex((l) => /idImpianto/i.test(l));
  if (headerIdx < 0) return [];
  const header = lines[headerIdx];
  const sep = (header.match(/\|/g)?.length ?? 0) >= (header.match(/;/g)?.length ?? 0) ? '|' : ';';
  const cols = header.split(sep).map((c) => c.trim().toLowerCase().replace(/\s+/g, ''));
  const rows: Record<string, string>[] = [];
  for (let i = headerIdx + 1; i < lines.length; i++) {
    const line = lines[i];
    if (!line.trim()) continue;
    const cells = line.split(sep);
    const row: Record<string, string> = {};
    cols.forEach((c, j) => (row[c] = (cells[j] ?? '').trim()));
    rows.push(row);
  }
  return rows;
}

const num = (s: string | undefined) => (s ? Number(s.replace(',', '.')) : NaN);

export function parseStations(csv: string): Station[] {
  return parseTable(csv).flatMap((r) => {
    const lat = num(r.latitudine);
    const lon = num(r.longitudine);
    if (!r.idimpianto || !Number.isFinite(lat) || !Number.isFinite(lon) || (lat === 0 && lon === 0)) return [];
    return [{
      id: r.idimpianto,
      brand: r.bandiera || 'Pompa bianca',
      name: r.nomeimpianto || r.gestore || '',
      address: r.indirizzo || '',
      town: r.comune || '',
      province: r.provincia || '',
      lat,
      lon,
    }];
  });
}

export function parsePrices(csv: string): Price[] {
  return parseTable(csv).flatMap((r) => {
    const price = num(r.prezzo);
    if (!r.idimpianto || !Number.isFinite(price) || price <= 0.3 || price > 5) return [];
    return [{ stationId: r.idimpianto, fuel: r.desccarburante || '', price, self: r.isself === '1', updated: r.dtcomu || '' }];
  });
}

/** Distanza in km tra due punti (formula dell'emisenoverso) */
export function distanceKm(aLat: number, aLon: number, bLat: number, bLon: number): number {
  const rad = Math.PI / 180;
  const dLat = (bLat - aLat) * rad;
  const dLon = (bLon - aLon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(aLat * rad) * Math.cos(bLat * rad) * Math.sin(dLon / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

export interface Offer extends Station {
  price: number;
  self: boolean;
  updated: string;
  distance?: number;
}

export interface SearchOptions {
  fuel: FuelType;
  self: boolean;
  /** Ricerca per posizione… */
  near?: { lat: number; lon: number; radiusKm: number };
  /** …oppure per nome del comune */
  town?: string;
  limit?: number;
}

/** Distributori con il carburante richiesto, dal più economico (a parità di prezzo, il più vicino) */
export function cheapest(stations: Station[], prices: Price[], o: SearchOptions): Offer[] {
  const wanted = o.fuel.toLowerCase();
  const best = new Map<string, Price>();
  for (const p of prices) {
    if (p.self !== o.self || p.fuel.toLowerCase() !== wanted) continue;
    const prev = best.get(p.stationId);
    if (!prev || p.price < prev.price) best.set(p.stationId, p);
  }
  const town = o.town?.trim().toUpperCase();
  const out: Offer[] = [];
  for (const s of stations) {
    const p = best.get(s.id);
    if (!p) continue;
    let distance: number | undefined;
    if (o.near) {
      distance = distanceKm(o.near.lat, o.near.lon, s.lat, s.lon);
      if (distance > o.near.radiusKm) continue;
    } else if (town && s.town.toUpperCase() !== town) continue;
    out.push({ ...s, price: p.price, self: p.self, updated: p.updated, distance });
  }
  out.sort((a, b) => a.price - b.price || (a.distance ?? 0) - (b.distance ?? 0));
  return out.slice(0, o.limit ?? 25);
}

/** Indicazioni stradali in Google Maps */
export const directionsUrl = (s: Pick<Station, 'lat' | 'lon'>) =>
  `https://www.google.com/maps/dir/?api=1&destination=${s.lat},${s.lon}`;

// ---------- Scaricamento (solo app Android: il sito del Ministero non consente l'accesso dal browser) ----------

export const fuelSupported = () => isNative();

let cache: { day: string; stations: Station[]; prices: Price[] } | null = null;

async function download(url: string): Promise<string> {
  const { CapacitorHttp } = await import('@capacitor/core');
  const res = await CapacitorHttp.get({ url, responseType: 'text', connectTimeout: 20000, readTimeout: 60000 });
  if (res.status !== 200) throw new Error(`il servizio del Ministero ha risposto ${res.status}`);
  return typeof res.data === 'string' ? res.data : String(res.data);
}

/** Scarica (una volta al giorno) anagrafica e prezzi */
export async function loadFuelData(): Promise<{ stations: Station[]; prices: Price[] }> {
  const day = new Date().toISOString().slice(0, 10);
  if (cache?.day === day) return cache;
  const [stationsCsv, pricesCsv] = await Promise.all([download(STATIONS_URL), download(PRICES_URL)]);
  const stations = parseStations(stationsCsv);
  const prices = parsePrices(pricesCsv);
  if (stations.length === 0 || prices.length === 0) throw new Error('i dati del Ministero non sono nel formato atteso');
  cache = { day, stations, prices };
  return cache;
}

export async function currentPosition(): Promise<{ lat: number; lon: number }> {
  const { Geolocation } = await import('@capacitor/geolocation');
  const perm = await Geolocation.checkPermissions().catch(() => null);
  if (perm && perm.location !== 'granted' && perm.coarseLocation !== 'granted') {
    const req = await Geolocation.requestPermissions({ permissions: ['coarseLocation'] });
    if (req.location !== 'granted' && req.coarseLocation !== 'granted') throw new Error('permesso di posizione negato');
  }
  const pos = await Geolocation.getCurrentPosition({ enableHighAccuracy: false, timeout: 15000, maximumAge: 5 * 60_000 });
  return { lat: pos.coords.latitude, lon: pos.coords.longitude };
}
