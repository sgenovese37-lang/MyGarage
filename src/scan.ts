import { registerPlugin } from '@capacitor/core';
import { isNative } from './platform';
import type { Fuel, Vehicle, VehicleType } from './types';

/**
 * Lettura automatica di libretto (carta di circolazione) e certificato di assicurazione.
 * Il testo viene riconosciuto sul telefono (ML Kit); qui lo si interpreta.
 */

// ---------- Utilità ----------

/** "25.10.2019" | "25/10/2019" | "25-10-19" → "2019-10-25" (null se non valida) */
export function parseItDate(s: string): string | null {
  const m = /(\d{1,2})\s*[./-]?\s*(\d{1,2})\s*[./-]\s*(\d{2,4})/.exec(s);
  if (!m) return null;
  const d = Number(m[1]);
  const mo = Number(m[2]);
  let y = Number(m[3]);
  if (y < 100) y += y > 60 ? 1900 : 2000;
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || y < 1950 || y > 2100) return null;
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCMonth() !== mo - 1) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

const DATE = String.raw`\d{1,2}\s*[./-]?\s*\d{1,2}\s*[./-]\s*\d{2,4}`;

/** Testo su una riga, maiuscolo, con spazi e parentesi "larghe" (）) normalizzati */
const flat = (text: string) =>
  text
    .replace(/[（﹙]/g, '(')
    .replace(/[）﹚]/g, ')')
    .replace(/\s+/g, ' ')
    .toUpperCase();

/** Codice di un campo del libretto, es. "(P.2)" anche se letto come "P.2", "(P 2)" o "(P,2)" */
const field = (code: string) => {
  const [l, n] = code.split('.');
  // Con le parentesi il punto può mancare ("(D1)"); senza parentesi deve esserci ("D.1")
  return n
    ? String.raw`(?:\(\s*${l}\s*[.,]?\s*${n}\s*\)|\b${l}\s*[.,]\s*${n}\b)`
    : String.raw`\(\s*${l}\s*\)`;
};

/** Numero del libretto anche se la virgola dei decimali è andata persa ("149900" → 1499) */
function libNumber(raw: string | undefined, max: number): number | undefined {
  if (!raw) return undefined;
  let n = Number(raw);
  while (n > max && n % 100 === 0) n /= 100;
  return n > 0 && n <= max ? n : undefined;
}

const titleCase = (s: string) =>
  s.toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, sep: string, c: string) => sep + c.toUpperCase());

// Targhe italiane: auto AA000AA, moto AA00000, ciclomotori X0000X (forma vecchia/nuova)
const PLATE_CAR = /\b([A-HJ-NPR-Z]{2})\s?(\d{3})\s?([A-HJ-NPR-Z]{2})\b/;
const PLATE_MOTO = /\b([A-HJ-NPR-Z]{2})\s?(\d{5})\b/;

export function findPlate(text: string): string | null {
  const t = flat(text);
  const near = new RegExp(String.raw`\(\s*A\s*\)\s*([A-Z0-9 ]{5,9})`).exec(t);
  for (const candidate of [near?.[1] ?? '', t]) {
    const car = PLATE_CAR.exec(candidate);
    if (car) return car.slice(1).join('');
    const moto = PLATE_MOTO.exec(candidate);
    if (moto) return moto.slice(1).join('');
  }
  return null;
}

// ---------- Libretto ----------

/**
 * Valore di un campo sulla stessa riga del suo codice, es. "(D.3) GRANDE PUNTO (E) ..." → "GRANDE PUNTO".
 * Si ferma al codice successivo, a una lettera isolata (codice senza parentesi) o a parole troppo lunghe.
 */
function lineValue(text: string, code: string, maxWords: number): string | undefined {
  const re = new RegExp(`${field(code)}\\s*(.+)$`);
  for (const raw of text.split(/\r?\n/)) {
    const m = re.exec(flat(raw));
    if (!m) continue;
    const words: string[] = [];
    for (const w of m[1].split(' ')) {
      if (!w || w.startsWith('(') || /^[A-Z]$/.test(w) || /^[A-Z]\s*[.,]\s*\d/.test(w) || w.length > 12) break;
      words.push(w.replace(/[^A-Z0-9.'+&-]/g, ''));
      if (words.length === maxWords) break;
    }
    const value = words.filter(Boolean).join(' ');
    if (value) return value;
  }
  return undefined;
}

export interface RegistrationData {
  plate?: string;
  name?: string;
  type?: VehicleType;
  registrationDate?: string;
  lastInspection?: string;
  vin?: string;
  displacement?: number;
  powerKw?: number;
  fuel?: Fuel;
  gearbox?: Vehicle['gearbox'];
  euroClass?: string;
  tires?: string;
}

function fuelFrom(s: string): Fuel | undefined {
  const t = s.toUpperCase();
  if (/ELETTR/.test(t) && /BENZ/.test(t)) return 'Ibrida benzina';
  if (/ELETTR/.test(t) && /GASOL|DIESEL/.test(t)) return 'Ibrida gasolio';
  if (/GASOL|DIESEL/.test(t)) return 'Gasolio';
  if (/BENZ/.test(t) && /GPL/.test(t)) return 'GPL';
  if (/BENZ/.test(t) && /METAN/.test(t)) return 'Metano';
  if (/GPL/.test(t)) return 'GPL';
  if (/METAN/.test(t)) return 'Metano';
  if (/ELETTR/.test(t)) return 'Elettrica';
  if (/BENZ/.test(t)) return 'Benzina';
  return undefined;
}

export function parseRegistration(text: string): RegistrationData {
  const t = flat(text);
  const out: RegistrationData = {};
  const grab = (re: RegExp) => re.exec(t)?.[1]?.trim();

  const plate = findPlate(text);
  if (plate) out.plate = plate;

  const reg = grab(new RegExp(`${field('B')}\\s*(${DATE})`));
  if (reg) out.registrationDate = parseItDate(reg) ?? undefined;

  // Marca e modello: il resto della riga dopo il codice, fino al campo successivo
  const brand = lineValue(text, 'D.1', 2);
  const model = lineValue(text, 'D.3', 3);
  if (brand || model) out.name = titleCase([brand, model].filter(Boolean).join(' ').trim());

  const vin = grab(new RegExp(`${field('E')}\\s*([A-HJ-NPR-Z0-9]{17})`)) ?? /\b([A-HJ-NPR-Z0-9]{17})\b/.exec(t.replace(/(\d) (?=\d)/g, '$1'))?.[1];
  if (vin && /\d/.test(vin) && /[A-Z]/.test(vin)) out.vin = vin;

  const cc = libNumber(grab(new RegExp(`${field('P.1')}\\s*[:.]?\\s*(\\d{2,7})(?:[.,]\\d+)?`)), 9000);
  if (cc && cc >= 49) out.displacement = cc;

  const kw = libNumber(grab(new RegExp(`${field('P.2')}\\s*[:.]?\\s*(\\d{1,6})(?:[.,]\\d+)?`)), 1500);
  if (kw) out.powerKw = kw;

  const fuel = grab(new RegExp(`${field('P.3')}\\s*([A-Z/ -]{3,30})`)) ?? grab(/ALIMENTAZIONE\s*[:=]?\s*([A-Z/ -]{3,30})/);
  const f = fuel ? fuelFrom(fuel) : undefined;
  if (f) out.fuel = f;

  if (/CAMBIO\s*[:=]?\s*AUT|AUTOMATIC/.test(t)) out.gearbox = 'automatico';
  else if (/CAMBIO\s*[:=]?\s*MAN|MANUALE/.test(t)) out.gearbox = 'manuale';

  const euro = /EURO\s*(\d[A-Z0-9]*(?:-[A-Z0-9]+)*)/.exec(t);
  if (euro) out.euroClass = `Euro ${euro[1]}`;

  const tire = /\b(\d{3})\/(\d{2})\s?Z?R\s?(\d{2})\s?(\d{2,3})\s?([A-Z])\b/.exec(t);
  if (tire) out.tires = `${tire[1]}/${tire[2]} R${tire[3]} ${tire[4]}${tire[5]}`;

  if (/MOTOCICL|MOTOVEICOL|CICLOMOTOR|QUADRICICLO/.test(t)) out.type = 'moto';
  else if (/AUTOVETTURA|AUTOVEICOLO/.test(t)) out.type = 'auto';
  else if (/AUTOCARRO/.test(t)) out.type = 'altro';

  // Revisioni: tagliandini con "REVISIONE ... DATA gg.mm.aaaa" o la data dopo "REVISIONE"; si prende la più recente
  const inspections = [...t.matchAll(new RegExp(`REVISION[EI][^()]{0,120}?(${DATE})`, 'g'))]
    .map((m) => parseItDate(m[1]))
    .filter((d): d is string => !!d && (!out.registrationDate || d > out.registrationDate))
    .sort();
  if (inspections.length) out.lastInspection = inspections[inspections.length - 1];

  return out;
}

// ---------- Assicurazione ----------

export interface InsuranceData {
  plate?: string;
  expiry?: string;
  start?: string;
}

export function parseInsurance(text: string, today = new Date().toISOString().slice(0, 10)): InsuranceData {
  const t = flat(text);
  const out: InsuranceData = {};
  const plate = findPlate(text);
  if (plate) out.plate = plate;

  // "Alle 24:00 del 05/12/2026", "fino alle ore 24 del", "Scadenza: 05/12/2026", "valido fino al"
  const patterns = [
    new RegExp(`ALLE\\s*(?:ORE\\s*)?24(?:[:.]00)?\\s*DEL\\s*(${DATE})`),
    new RegExp(`(?:SCADENZA|SCADE IL|VALID[OA] FINO AL|FINO AL)\\s*[:]?\\s*(?:DEL\\s*)?(${DATE})`),
    new RegExp(`PERIODO DI COPERTURA.{0,60}?(?:AL|ALLE.{0,15}?DEL)\\s*(${DATE})`),
  ];
  for (const re of patterns) {
    const d = re.exec(t)?.[1];
    const iso = d ? parseItDate(d) : null;
    if (iso) {
      out.expiry = iso;
      break;
    }
  }
  const start = new RegExp(`(?:DALLE\\s*(?:ORE\\s*)?\\d{1,2}(?:[:.]\\d{2})?\\s*DEL|DECORRENZA)\\s*[:]?\\s*(${DATE})`).exec(t)?.[1];
  if (start) out.start = parseItDate(start) ?? undefined;

  // In mancanza di indicazioni, la data futura più lontana entro 2 anni
  if (!out.expiry) {
    const limit = `${Number(today.slice(0, 4)) + 2}${today.slice(4)}`;
    const dates = [...t.matchAll(new RegExp(DATE, 'g'))]
      .map((m) => parseItDate(m[0]))
      .filter((d): d is string => !!d && d >= today && d <= limit)
      .sort();
    if (dates.length) out.expiry = dates[dates.length - 1];
  }
  return out;
}

// ---------- Fotocamera e riconoscimento ----------

interface TextScannerPlugin {
  recognize(o: { image: string }): Promise<{ text: string }>;
}
const TextScanner = registerPlugin<TextScannerPlugin>('TextScanner');

export const scanSupported = () => isNative();

/** Scatta o sceglie una foto e ne restituisce il testo; null se l'utente annulla */
export async function scanDocument(header: string): Promise<string | null> {
  const { Camera, CameraResultType, CameraSource } = await import('@capacitor/camera');
  let photo;
  try {
    photo = await Camera.getPhoto({
      resultType: CameraResultType.Base64,
      source: CameraSource.Prompt,
      quality: 90,
      width: 2200,
      correctOrientation: true,
      promptLabelHeader: header,
      promptLabelPhoto: 'Scegli dalla galleria',
      promptLabelPicture: 'Scatta una foto',
      promptLabelCancel: 'Annulla',
    });
  } catch {
    return null; // annullato
  }
  if (!photo.base64String) return null;
  try {
    const { text } = await TextScanner.recognize({ image: photo.base64String });
    return text;
  } catch (e) {
    const msg = (e as Error).message || '';
    // Il modello di Play Services potrebbe non essere ancora stato scaricato
    if (/download|unavailable|waiting/i.test(msg)) {
      throw new Error('il riconoscimento del testo si sta ancora preparando. Riprova tra qualche minuto, con il telefono connesso a internet');
    }
    throw e;
  }
}
