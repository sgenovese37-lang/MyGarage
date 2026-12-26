import { isNative } from './platform';
import type { Vehicle } from './types';
import { todayIso } from './utils';

/**
 * Campagne di richiamo dei veicoli dal sistema europeo Safety Gate (ex RAPEX).
 * Il confronto per marca e modello è indicativo: solo il numero di telaio, sul sito
 * del costruttore, dice con certezza se un veicolo è coinvolto.
 *
 * API pubblica, senza chiave: ricerca POST /public/api/search e dettaglio
 * GET /public/api/notification/{id}. Dati © Unione europea, CC BY 4.0.
 */
const API = 'https://ec.europa.eu/safety-gate-alerts/public/api';
export const alertPage = (id: number) => `https://ec.europa.eu/safety-gate-alerts/screen/webReport/alertDetail/${id}?lang=it`;

const CACHE_KEY = 'mygarage:recalls';
const CHECK_EVERY_MS = 20 * 60 * 60 * 1000;
const YEARS_BACK = 6;

// ---------- Marca e modello ----------

const MULTI_WORD_BRANDS = ['alfa romeo', 'land rover', 'aston martin', 'rolls royce', 'mercedes benz', 'harley davidson', 'moto guzzi', 'royal enfield'];

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, ' ').trim();

/** Abbreviazioni e nomi alternativi delle marche, come compaiono in Safety Gate */
const BRAND_ALIASES: Record<string, string> = {
  vw: 'volkswagen', mercedes: 'mercedes benz', mb: 'mercedes benz', alfa: 'alfa romeo', citroen: 'citroen',
  landrover: 'land rover', 'range rover': 'land rover', chevy: 'chevrolet',
};
/** Nome della marca normalizzato e senza abbreviazioni: "VW" → "volkswagen" */
export const canonicalBrand = (brand: string) => BRAND_ALIASES[norm(brand)] ?? norm(brand);

/** Parole che da sole non identificano un modello: si prende anche la successiva */
const GENERIC_MODEL_WORDS = ['serie', 'series', 'classe', 'class', 'range', 'model', 'grand', 'gran', 'nuova', 'new', 'santa', 'land', 'id', 'e'];

/** "Peugeot 3008 GT Line" → { brand: "Peugeot", model: "3008" }; "BMW Serie 3" → model "Serie 3" */
export function brandModel(name: string): { brand: string; model?: string } | null {
  const words = name.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return null;
  const two = norm(words.slice(0, 2).join(' '));
  const brandWords = MULTI_WORD_BRANDS.includes(two) || norm(words[0]) === 'mercedes' && /benz/i.test(words[1] ?? '') ? 2 : 1;
  const brand = words.slice(0, brandWords).join(' ');
  const first = words[brandWords];
  const model = first && GENERIC_MODEL_WORDS.includes(norm(first)) && words[brandWords + 1]
    ? `${first} ${words[brandWords + 1]}`
    : first;
  return { brand, model };
}

/** Chiave della ricerca per un veicolo: cambia se cambia marca o modello */
export function queryKey(name: string): string | null {
  const bm = brandModel(name);
  return bm ? `${canonicalBrand(bm.brand)}|${norm(bm.model ?? '')}` : null;
}

// ---------- Risposte dell'API ----------

export interface RecallSummary {
  id: number;
  reference: string;
  date: string;
  product: string;
  model: string;
  brands: string[];
}

export interface RecallAlert extends RecallSummary {
  description?: string;
  risk?: string;
  measures?: string[];
  models?: string[];
  country?: string;
}

interface Localized { language?: { key?: string }; [k: string]: unknown }
const pickLang = <T extends Localized>(list: T[] | undefined): T | undefined =>
  list?.find((v) => v.language?.key === 'it') ?? list?.find((v) => v.language?.key === 'en') ?? list?.[0];

/** Corpo della ricerca: vanno inviati tutti i campi, altrimenti il servizio risponde 405 */
export function searchBody(text: string, now = new Date()) {
  const y = now.getFullYear();
  return {
    criteria: { year: Array.from({ length: YEARS_BACK }, (_, i) => y - i) },
    searchCriteriaForNotification: false,
    isLaunched: true,
    isLaunchSearch: true,
    pagination: { sortField: 'PUBLICATION_DATE', sortOrder: 'DESC', totalElements: 0, numberElements: 100, page: 0 },
    fullTextSearch: text,
    language: 'it',
    displayDefaultResults: false,
    isForMostRecent: false,
  };
}

export function parseSearch(json: unknown): RecallSummary[] {
  const content = (json as { content?: unknown[] })?.content;
  if (!Array.isArray(content)) return [];
  return content.flatMap((raw) => {
    const r = raw as { id?: number; reference?: string; publicationDate?: string; product?: { name?: string; nameSpecific?: string; brands?: { brand?: string }[] } };
    if (typeof r.id !== 'number') return [];
    return [{
      id: r.id,
      reference: r.reference ?? '',
      date: (r.publicationDate ?? '').slice(0, 10),
      product: r.product?.name ?? '',
      model: r.product?.nameSpecific ?? '',
      brands: (r.product?.brands ?? []).map((b) => b.brand ?? '').filter(Boolean),
    }];
  });
}

export function parseDetail(json: unknown, base: RecallSummary): RecallAlert {
  const d = json as {
    country?: { name?: string };
    product?: { versions?: (Localized & { name?: string; description?: string })[]; modelTypes?: { modelType?: string }[]; productCategory?: { name?: string } };
    risk?: { versions?: (Localized & { riskDescription?: string })[] };
    measureTaken?: { measures?: { measureType?: { name?: string }; measureCategory?: { name?: string } }[] };
  };
  const version = pickLang(d?.product?.versions);
  const risk = pickLang(d?.risk?.versions);
  return {
    ...base,
    description: version?.description || undefined,
    risk: risk?.riskDescription || undefined,
    measures: (d?.measureTaken?.measures ?? []).map((m) => m.measureType?.name ?? m.measureCategory?.name ?? '').filter(Boolean),
    models: (d?.product?.modelTypes ?? []).map((m) => m.modelType ?? '').filter(Boolean),
    country: d?.country?.name,
  };
}

const VEHICLE_WORDS = /auto|veicol|vettur|motocicl|\bmoto|scooter|ciclomotor|quadriciclo|furgon|camion|\bcar\b|vehicle|motorcycle/i;

/** Avviso che riguarda (probabilmente) quel veicolo: stessa marca, veicolo a motore, modello citato */
export function matchesVehicle(a: RecallSummary, brand: string, model?: string): boolean {
  const b = canonicalBrand(brand);
  // Marca: stesso nome, o nome che inizia con la marca ("Peugeot Motocycles"); mai sottostringhe ("mg" in "smg")
  const brandOk = a.brands.some((x) => {
    const n = canonicalBrand(x);
    return n === b || n.startsWith(`${b} `);
  });
  if (!brandOk) return false;
  if (!VEHICLE_WORDS.test(`${a.product} ${a.model}`)) return false;
  if (!model) return true;
  // Modello: parole intere in sequenza ("serie 3"), o le stesse parole unite ("e 208" = "e208", "c hr" = "chr")
  const want = norm(model).split(' ');
  const tokens = norm(`${a.model} ${a.product}`).split(' ');
  const joinedWant = want.join('');
  for (let i = 0; i < tokens.length; i++) {
    if (want.every((w, j) => tokens[i + j] === w)) return true;
    if (tokens[i] === joinedWant) return true;
    if (i + 1 < tokens.length && tokens[i] + tokens[i + 1] === joinedWant) return true;
  }
  return false;
}

// ---------- Pertinenza per anno di produzione ----------

/**
 * Anni di produzione citati nell'avviso ("prodotti tra il 03/2019 e il 06/2020").
 * Ignora i riferimenti normativi come "Regolamento (UE) 2018/858".
 */
export function productionYears(text: string, now = new Date()): { from: number; to: number } | null {
  const max = now.getFullYear() + 1;
  const years = [...text.matchAll(/(?<!\d)((?:19[89]|20[0-4])\d)(?!\d|\/\d)/g)]
    .map((m) => Number(m[1]))
    .filter((y) => y >= 1980 && y <= max);
  if (!years.length) return null;
  return { from: Math.min(...years), to: Math.max(...years) };
}

export type Relevance = 'likely' | 'unlikely' | 'unknown';

/** Un veicolo immatricolato nel 2019 può essere stato prodotto nel 2018 o nel 2019: 1 anno di tolleranza */
export function relevance(a: RecallAlert, vehicleYear?: number): Relevance {
  if (!vehicleYear) return 'unknown';
  const range = productionYears([a.description, a.risk].filter(Boolean).join(' '));
  if (!range) return 'unknown';
  return vehicleYear >= range.from - 1 && vehicleYear <= range.to + 1 ? 'likely' : 'unlikely';
}

export const vehicleYear = (v: Pick<Vehicle, 'year' | 'registrationDate'>) =>
  v.year ?? (v.registrationDate ? Number(v.registrationDate.slice(0, 4)) : undefined);

/** Richiami pubblicati dal giorno di attivazione del servizio (quelli precedenti non si mostrano) */
export const sinceActivation = (alerts: RecallAlert[] | undefined, since?: string) =>
  (alerts ?? []).filter((a) => !since || !a.date || a.date >= since);

/** Richiami da segnalare: recenti e non relativi ad altri anni di produzione */
export const relevantAlerts = (alerts: RecallAlert[] | undefined, v: Pick<Vehicle, 'year' | 'registrationDate'>, since?: string) =>
  sinceActivation(alerts, since).filter((a) => relevance(a, vehicleYear(v)) !== 'unlikely');

// ---------- Rete (solo app Android: il servizio non consente le richieste dal browser) ----------

export const recallsSupported = () => isNative();

async function http<T>(method: 'GET' | 'POST', url: string, data?: unknown): Promise<T> {
  const { CapacitorHttp } = await import('@capacitor/core');
  const res = await CapacitorHttp.request({
    method,
    url,
    data,
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    connectTimeout: 20000,
    readTimeout: 30000,
  });
  if (res.status < 200 || res.status >= 300) throw new Error(`il servizio Safety Gate ha risposto ${res.status}`);
  return (typeof res.data === 'string' ? JSON.parse(res.data) : res.data) as T;
}

export async function searchRecalls(brand: string, model?: string): Promise<RecallAlert[]> {
  const found = parseSearch(await http('POST', `${API}/search`, searchBody([canonicalBrand(brand), model].filter(Boolean).join(' '))));
  const matching = found.filter((a) => matchesVehicle(a, brand, model)).slice(0, 30);
  const out: RecallAlert[] = [];
  for (const a of matching) {
    try {
      out.push(parseDetail(await http('GET', `${API}/notification/${a.id}?language=it`), a));
    } catch {
      out.push(a); // senza dettagli, ma comunque segnalato
    }
  }
  return out;
}

// ---------- Archivio locale e controllo periodico ----------

export interface RecallCache {
  checkedAt: number;
  /** Avvisi per veicolo (id del veicolo) */
  byVehicle: Record<string, RecallAlert[]>;
  /** Avvisi già notificati o visti al primo controllo */
  seen: number[];
  baseline: boolean;
  /** Data di attivazione del servizio (ISO): si mostrano solo i richiami pubblicati da quel giorno */
  since?: string;
  /** Marca e modello cercati per ogni veicolo: se cambiano (veicolo rinominato) si ricontrolla subito */
  keys?: Record<string, string>;
}

export function readRecalls(): RecallCache {
  try {
    const c = JSON.parse(localStorage.getItem(CACHE_KEY) ?? 'null') as RecallCache | null;
    if (c && typeof c.checkedAt === 'number') {
      if (!c.since) {
        // Archivi delle versioni precedenti: il servizio vale da oggi, e la data resta fissata
        const fixed = { ...c, since: todayIso() };
        writeRecalls(fixed);
        return fixed;
      }
      return c;
    }
  } catch {
    /* ignora */
  }
  return { checkedAt: 0, byVehicle: {}, seen: [], baseline: false };
}

function writeRecalls(c: RecallCache) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch {
    /* spazio esaurito: si riproverà */
  }
}

/** Avvisi nuovi rispetto a quelli già visti (al primo controllo nessuno, per non sommergere di notifiche) */
export function newAlerts(prev: RecallCache, byVehicle: Record<string, RecallAlert[]>): RecallAlert[] {
  if (!prev.baseline) return [];
  const seen = new Set(prev.seen);
  const out = new Map<number, RecallAlert>();
  for (const list of Object.values(byVehicle)) for (const a of list) if (!seen.has(a.id)) out.set(a.id, a);
  return [...out.values()];
}

/** Veicoli da ricontrollare subito: nuovi o con marca/modello cambiati */
export function needsCheck(vehicles: Pick<Vehicle, 'id' | 'name'>[], cache: RecallCache): boolean {
  return vehicles.some((v) => !(v.id in cache.byVehicle) || (cache.keys?.[v.id] ?? null) !== queryKey(v.name));
}

/**
 * Controlla i richiami dei veicoli indicati (al massimo una volta ogni 20 ore, salvo `force`).
 * I risultati si uniscono a quelli già salvati per gli altri veicoli; un errore su un veicolo
 * non blocca gli altri. Restituisce l'archivio aggiornato e gli avvisi nuovi da notificare.
 */
export async function checkRecalls(vehicles: Vehicle[], force = false): Promise<{ cache: RecallCache; fresh: RecallAlert[] }> {
  const prev = readRecalls();
  if (!force && Date.now() - prev.checkedAt < CHECK_EVERY_MS && !needsCheck(vehicles, prev)) return { cache: prev, fresh: [] };
  const byVehicle: Record<string, RecallAlert[]> = { ...prev.byVehicle };
  const keys: Record<string, string> = { ...(prev.keys ?? {}) };
  const queries = new Map<string, Promise<RecallAlert[]>>();
  const updated: Record<string, RecallAlert[]> = {};
  let failures = 0;
  let lastError: unknown;
  for (const v of vehicles) {
    const bm = brandModel(v.name);
    const key = queryKey(v.name);
    if (!bm || !key) continue;
    if (!queries.has(key)) queries.set(key, searchRecalls(bm.brand, bm.model));
    try {
      updated[v.id] = await queries.get(key)!;
      byVehicle[v.id] = updated[v.id];
      keys[v.id] = key;
    } catch (e) {
      failures++;
      lastError = e;
    }
  }
  if (failures > 0 && Object.keys(updated).length === 0) throw lastError instanceof Error ? lastError : new Error('controllo non riuscito');
  const fresh = newAlerts(prev, updated);
  const all = new Set([...prev.seen, ...Object.values(updated).flat().map((a) => a.id)]);
  const cache: RecallCache = { checkedAt: Date.now(), byVehicle, keys, seen: [...all], baseline: true, since: prev.since ?? todayIso() };
  writeRecalls(cache);
  return { cache, fresh };
}

/** Le notifiche dei richiami usano id da 1.500.000.000 in su; i promemoria restano sotto il miliardo */
export const RECALL_ID_BASE = 1_500_000_000;

export async function notifyRecalls(alerts: RecallAlert[], vehicleNameFor: (a: RecallAlert) => string) {
  if (!alerts.length || !isNative()) return;
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  if ((await LocalNotifications.checkPermissions()).display !== 'granted') return;
  await LocalNotifications.schedule({
    notifications: alerts.slice(0, 5).map((a, i) => ({
      id: RECALL_ID_BASE + (a.id % 400_000_000),
      title: `Possibile richiamo: ${vehicleNameFor(a)}`,
      body: `${a.product}${a.model ? ` ${a.model}` : ''}. Verifica con il numero di telaio.`,
      schedule: { at: new Date(Date.now() + 2000 + i * 500) },
      extra: { tab: 'garage', type: 'recall' },
    })),
  });
}

// ---------- Verifica con il telaio sul sito del costruttore ----------

const BRAND_SITES: Record<string, string> = {
  peugeot: 'https://www.peugeot.it', citroen: 'https://www.citroen.it', ds: 'https://www.dsautomobiles.it', opel: 'https://www.opel.it',
  fiat: 'https://www.fiat.it', 'alfa romeo': 'https://www.alfaromeo.it', lancia: 'https://www.lancia.it', jeep: 'https://www.jeep-official.it',
  abarth: 'https://www.abarth.it', volkswagen: 'https://www.volkswagen.it', vw: 'https://www.volkswagen.it', audi: 'https://www.audi.it',
  skoda: 'https://www.skoda-auto.it', seat: 'https://www.seat.it', cupra: 'https://www.cupraofficial.it', bmw: 'https://www.bmw.it',
  mini: 'https://www.mini.it', mercedes: 'https://www.mercedes-benz.it', 'mercedes benz': 'https://www.mercedes-benz.it',
  renault: 'https://www.renault.it', dacia: 'https://www.dacia.it', toyota: 'https://www.toyota.it', lexus: 'https://www.lexus.it',
  ford: 'https://www.ford.it', nissan: 'https://www.nissan.it', kia: 'https://www.kia.com/it', hyundai: 'https://www.hyundai.com/it',
  mazda: 'https://www.mazda.it', suzuki: 'https://www.suzuki.it', honda: 'https://www.honda.it', volvo: 'https://www.volvocars.com/it',
  tesla: 'https://www.tesla.com/it_it', mitsubishi: 'https://www.mitsubishi-auto.it', 'land rover': 'https://www.landrover.it',
  jaguar: 'https://www.jaguar.it', porsche: 'https://www.porsche.com/italy', mg: 'https://www.mgmotor.it', byd: 'https://www.byd.com/it',
  piaggio: 'https://www.piaggio.com/it_IT', vespa: 'https://www.vespa.com/it_IT', yamaha: 'https://www.yamaha-motor.eu/it/it',
  ducati: 'https://www.ducati.com/it/it', kawasaki: 'https://www.kawasaki.it', aprilia: 'https://www.aprilia.com/it_IT',
};

/** Sito ufficiale del costruttore, o una ricerca se la marca non è in elenco */
export function manufacturerSite(brand: string): { url: string; known: boolean } {
  const site = BRAND_SITES[norm(brand)];
  if (site) return { url: site, known: true };
  return { url: `https://www.google.com/search?q=${encodeURIComponent(`${brand} campagne di richiamo verifica telaio`)}`, known: false };
}
