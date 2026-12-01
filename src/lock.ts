import { registerPlugin } from '@capacitor/core';
import { isNative } from './platform';

/**
 * Blocco dell'app con PIN (e impronta digitale nell'app Android).
 * La configurazione è separata dai dati: non finisce nei backup, così importarne uno
 * non blocca mai l'accesso.
 */
const LOCK_KEY = 'mygarage:lock';
const ITERATIONS = 120_000;
/** Dopo quanto tempo in background l'app si blocca di nuovo */
export const RELOCK_AFTER_MS = 60_000;

export interface LockConfig {
  enabled: boolean;
  salt: string;
  pinHash: string;
  pinLength: number;
  biometric: boolean;
}

const toHex = (buf: ArrayBuffer) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');

export async function hashPin(pin: string, salt: string, iterations = ITERATIONS): Promise<string> {
  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
  const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: enc.encode(salt), iterations, hash: 'SHA-256' }, key, 256);
  return toHex(bits);
}

export const isValidPin = (pin: string) => /^\d{4,6}$/.test(pin);

export async function createLock(pin: string, biometric: boolean, iterations = ITERATIONS): Promise<LockConfig> {
  if (!isValidPin(pin)) throw new Error('Il PIN deve avere da 4 a 6 cifre');
  const salt = toHex(crypto.getRandomValues(new Uint8Array(16)).buffer);
  return { enabled: true, salt, pinHash: await hashPin(pin, salt, iterations), pinLength: pin.length, biometric };
}

export async function verifyPin(cfg: LockConfig, pin: string, iterations = ITERATIONS): Promise<boolean> {
  return (await hashPin(pin, cfg.salt, iterations)) === cfg.pinHash;
}

export function readLock(): LockConfig | null {
  try {
    const cfg = JSON.parse(localStorage.getItem(LOCK_KEY) ?? 'null') as LockConfig | null;
    return cfg?.enabled ? cfg : null;
  } catch {
    return null;
  }
}

export function saveLock(cfg: LockConfig | null) {
  try {
    if (cfg) localStorage.setItem(LOCK_KEY, JSON.stringify(cfg));
    else localStorage.removeItem(LOCK_KEY);
  } catch {
    /* ignora */
  }
}

/** Attesa dopo troppi tentativi sbagliati: 30 s dal 5° errore, poi raddoppia */
export function lockoutMs(failures: number): number {
  if (failures < 5) return 0;
  return Math.min(30_000 * 2 ** (failures - 5), 15 * 60_000);
}

// ---------- Impronta digitale (solo app Android) ----------

interface BiometricPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  authenticate(o?: { title?: string; subtitle?: string }): Promise<void>;
}
const Biometric = registerPlugin<BiometricPlugin>('Biometric');

export async function biometricAvailable(): Promise<boolean> {
  if (!isNative()) return false;
  try {
    return (await Biometric.isAvailable()).available;
  } catch {
    return false;
  }
}

/** true se l'utente si è riconosciuto; false se ha annullato o scelto il PIN */
export async function biometricUnlock(subtitle = 'Usa l’impronta digitale'): Promise<boolean> {
  try {
    await Biometric.authenticate({ title: 'Sblocca MyGarage', subtitle });
    return true;
  } catch {
    return false;
  }
}
