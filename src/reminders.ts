import type { Deadline, GarageData } from './types';
import { daysUntil, formatDate, todayIso } from './utils';
import { isNative, saveFile } from './platform';

export const REMIND_OPTIONS = [1, 3, 7, 14, 30, 60] as const;
/** Secondo avviso, più vicino alla scadenza del primo */
export const SECOND_OPTIONS = [1, 3, 7, 14] as const;

/** "1 settimana prima", "2 mesi prima"… */
export function remindLabel(days: number): string {
  if (days === 1) return '1 giorno prima';
  if (days === 7) return '1 settimana prima';
  if (days % 30 === 0) return days === 30 ? '1 mese prima' : `${days / 30} mesi prima`;
  if (days % 7 === 0) return `${days / 7} settimane prima`;
  return `${days} giorni prima`;
}

/** Opzioni di una tendina, includendo il valore attuale se non è tra quelle standard */
export const withCurrent = (options: readonly number[], current?: number | null) =>
  current != null && current > 0 && !options.includes(current) ? [...options, current].sort((a, b) => a - b) : [...options];

/** Il secondo avviso vale solo se cade dopo il primo e prima della scadenza */
export const secondFor = (first: number | null, second: number | null | undefined) =>
  first !== null && second != null && second > 0 && second < first ? second : null;

/** Cache condivisa con il service worker (vedi public/sw.js) */
export const REMINDER_CACHE = 'mygarage-reminders';
export const SCHEDULE_URL = './__reminders/schedule.json';

/** Preavviso effettivo di una scadenza, null se il promemoria è disattivato */
export function remindDaysFor(d: Deadline, defaultDays: number): number | null {
  if (d.remindDays === null) return null;
  return d.remindDays ?? defaultDays;
}

/** Scadenze aperte entro il preavviso o già scadute, dalla più urgente */
export function activeReminders(data: GarageData, today = todayIso()): Deadline[] {
  return data.deadlines
    .filter((d) => {
      if (d.done) return false;
      const days = remindDaysFor(d, data.settings.remindDaysBefore);
      return days !== null && daysUntil(d.date, today) <= days;
    })
    .sort((a, b) => a.date.localeCompare(b.date));
}

export interface ScheduledReminder {
  /** Chiave unica: la stessa notifica non viene mostrata due volte */
  key: string;
  /** Data (ISO) da cui la notifica può essere mostrata */
  fireDate: string;
  deadlineDate: string;
  title: string;
  vehicle: string;
}

function addDays(iso: string, n: number): string {
  const [y, m, d] = iso.split('-').map(Number);
  return todayIso(new Date(y, m - 1, d + n));
}

/**
 * Per ogni scadenza aperta prevede due notifiche: una all'inizio del preavviso
 * e una il giorno stesso (che resta valida anche se la scadenza è passata).
 */
export function buildSchedule(data: GarageData, vehicleName: (id: string) => string): ScheduledReminder[] {
  const out: ScheduledReminder[] = [];
  for (const d of data.deadlines) {
    const days = remindDaysFor(d, data.settings.remindDaysBefore);
    if (d.done || days === null) continue;
    const base = { deadlineDate: d.date, title: d.title, vehicle: vehicleName(d.vehicleId) };
    if (days > 0) out.push({ ...base, key: `${d.id}:${d.date}:pre`, fireDate: addDays(d.date, -days) });
    const second = secondFor(days, data.settings.secondReminder);
    if (second) out.push({ ...base, key: `${d.id}:${d.date}:pre2`, fireDate: addDays(d.date, -second) });
    out.push({ ...base, key: `${d.id}:${d.date}:day`, fireDate: d.date });
  }
  return out;
}

// ---------- Calendario ----------

const compact = (iso: string) => iso.replace(/-/g, '');
const icsText = (s: string) => s.replace(/\\/g, '\\\\').replace(/\n/g, '\\n').replace(/([,;])/g, '\\$1');

/** File iCalendar con eventi di un giorno e avvisi alle 9:00 */
export function buildIcs(
  deadlines: Deadline[],
  vehicleName: (id: string) => string,
  defaultDays: number,
  now = new Date(),
  secondDays: number | null = null,
): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//MyGarage//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const d of deadlines) {
    if (d.done) continue;
    const days = remindDaysFor(d, defaultDays);
    const vehicle = vehicleName(d.vehicleId);
    lines.push(
      'BEGIN:VEVENT',
      `UID:${d.id}@mygarage`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${compact(d.date)}`,
      `DTEND;VALUE=DATE:${compact(addDays(d.date, 1))}`,
      `SUMMARY:${icsText(`${d.title} – ${vehicle}`)}`,
      `DESCRIPTION:${icsText(`Scadenza registrata in MyGarage${d.notes ? `\n${d.notes}` : ''}`)}`,
    );
    // Per un evento di un giorno l'avviso è relativo alla mezzanotte: 9:00 di N giorni prima = -(N-1)g 15h
    for (const n of [days, secondFor(days, secondDays)]) {
      if (n !== null && n > 0) {
        lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(`${d.title} tra ${n} g`)}`, `TRIGGER:-P${n - 1}DT15H`, 'END:VALARM');
      }
    }
    if (days !== null) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(`${d.title} scade oggi`)}`, 'TRIGGER:PT9H', 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

export function googleCalendarUrl(d: Deadline, vehicle: string): string {
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `${d.title} – ${vehicle}`,
    dates: `${compact(d.date)}/${compact(addDays(d.date, 1))}`,
    details: `Scadenza del ${formatDate(d.date)} registrata in MyGarage${d.notes ? `\n${d.notes}` : ''}`,
  });
  return `https://calendar.google.com/calendar/render?${params}`;
}

export const saveIcs = (content: string, fileName: string) => saveFile(fileName, 'text/calendar', content);

/** Testo della notifica: quanto manca alla scadenza rispetto al giorno in cui viene mostrata */
export function reminderBody(deadlineDate: string, shownOn: string): string {
  const n = daysUntil(deadlineDate, shownOn);
  if (n > 1) return `Scade tra ${n} giorni (${formatDate(deadlineDate)})`;
  if (n === 1) return 'Scade domani';
  if (n === 0) return 'Scade oggi';
  return `Scaduta ${-n} giorni fa`;
}

// ---------- Notifiche ----------

export type Permission = NotificationPermission | 'unsupported';

const webSupported = () => typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

export async function getNotificationPermission(): Promise<Permission> {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const { display } = await LocalNotifications.checkPermissions();
    return display === 'granted' ? 'granted' : display === 'denied' ? 'denied' : 'default';
  }
  return webSupported() ? Notification.permission : 'unsupported';
}

export async function requestNotifications(): Promise<boolean> {
  if (isNative()) {
    const { LocalNotifications } = await import('@capacitor/local-notifications');
    const { display } = await LocalNotifications.requestPermissions();
    return display === 'granted';
  }
  if (!webSupported()) return false;
  const result = await Notification.requestPermission();
  if (result === 'granted') await registerPeriodicCheck();
  return result === 'granted';
}

/** Controllo in background (Chrome su Android con app installata); ignorato se non supportato */
async function registerPeriodicCheck() {
  try {
    const reg = (await navigator.serviceWorker.ready) as ServiceWorkerRegistration & {
      periodicSync?: { register: (tag: string, o: { minInterval: number }) => Promise<void> };
    };
    await reg.periodicSync?.register('mygarage-reminders', { minInterval: 12 * 60 * 60 * 1000 });
  } catch {
    /* non disponibile: le notifiche arriveranno all'apertura dell'app */
  }
}

/** Aggiorna le notifiche dopo ogni modifica ai dati e all'apertura dell'app */
export async function syncReminders(data: GarageData, vehicleName: (id: string) => string) {
  const schedule = data.settings.notifications ? buildSchedule(data, vehicleName) : [];
  try {
    if (isNative()) await syncNative(schedule);
    else await syncWeb(schedule, data.settings.notifications);
  } catch (e) {
    console.warn('Promemoria non aggiornati', e);
  }
}

/**
 * Web: salva il calendario per il service worker e gli chiede di mostrare
 * quelli dovuti. Senza service worker (es. in sviluppo) non fa nulla.
 */
async function syncWeb(schedule: ScheduledReminder[], enabled: boolean) {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return;
  const cache = await caches.open(REMINDER_CACHE);
  await cache.put(new URL(SCHEDULE_URL, location.href).href, new Response(JSON.stringify(schedule)));
  if (!enabled || !webSupported() || Notification.permission !== 'granted') return;
  const reg = await navigator.serviceWorker.getRegistration();
  reg?.active?.postMessage({ type: 'check-reminders' });
  void registerPeriodicCheck();
}

// ----- App Android: notifiche programmate dal sistema, arrivano anche ad app chiusa -----

const NOTIFY_HOUR = 9;
const SCHEDULED_KEY = 'mygarage:notif-scheduled';
const SHOWN_KEY = 'mygarage:notif-shown';

function readStore<T>(key: string, fallback: T): T {
  try {
    return JSON.parse(localStorage.getItem(key) ?? '') as T;
  } catch {
    return fallback;
  }
}

/** Id numerico stabile richiesto da Android */
export function notificationId(key: string): number {
  let h = 0;
  for (let i = 0; i < key.length; i++) h = (Math.imul(31, h) + key.charCodeAt(i)) | 0;
  // Sotto il miliardo: gli id da 1.500.000.000 in su sono dei richiami (recalls.ts)
  return Math.abs(h) % 1_000_000_000 || 1;
}

export interface NativePlan {
  /** Notifiche da programmare (at nel futuro) o da mostrare subito */
  notifications: { key: string; at: number; title: string; body: string }[];
  scheduled: Record<string, number>;
  shown: string[];
}

/**
 * Decide cosa programmare. Le notifiche future vengono affidate al sistema; quelle
 * il cui momento è passato vengono mostrate subito, a meno che il sistema le abbia
 * già consegnate (erano programmate al giro precedente) o siano già state mostrate.
 */
export function planNative(
  schedule: ScheduledReminder[],
  prevScheduled: Record<string, number>,
  prevShown: string[],
  now: number,
): NativePlan {
  const today = todayIso(new Date(now));
  const shown = new Set(prevShown);
  const scheduled: Record<string, number> = {};
  const notifications: NativePlan['notifications'] = [];
  // Avvisi arretrati da mostrare subito, uno per scadenza: vale solo il più recente
  const immediate = new Map<string, NativePlan['notifications'][number]>();

  for (const r of schedule) {
    const [y, m, d] = r.fireDate.split('-').map(Number);
    const at = new Date(y, m - 1, d, NOTIFY_HOUR).getTime();
    const title = `${r.title} – ${r.vehicle}`;
    if (at > now) {
      notifications.push({ key: r.key, at, title, body: reminderBody(r.deadlineDate, r.fireDate) });
      scheduled[r.key] = at;
      continue;
    }
    if (shown.has(r.key)) continue;
    if (prevScheduled[r.key] !== undefined && prevScheduled[r.key] <= now) {
      shown.add(r.key); // già consegnata dal sistema
      continue;
    }
    if (/:pre2?$/.test(r.key) && daysUntil(r.deadlineDate, today) <= 0) {
      shown.add(r.key); // la scadenza è arrivata: basta l'avviso del giorno
      continue;
    }
    immediate.set(r.key.replace(/:(pre2?|day)$/, ''), { key: r.key, at: now + 2000, title, body: reminderBody(r.deadlineDate, today) });
    shown.add(r.key);
  }
  notifications.push(...immediate.values());

  const keys = new Set(schedule.map((r) => r.key));
  return { notifications, scheduled, shown: [...shown].filter((k) => keys.has(k)) };
}

async function syncNative(schedule: ScheduledReminder[]) {
  const { LocalNotifications } = await import('@capacitor/local-notifications');
  const pending = await LocalNotifications.getPending();
  // Si annullano solo i promemoria: le notifiche dei richiami in attesa restano
  const reminders = pending.notifications.filter((n) => (n.extra as { type?: string } | undefined)?.type !== 'recall');
  if (reminders.length > 0) await LocalNotifications.cancel({ notifications: reminders.map((n) => ({ id: n.id })) });
  if (schedule.length === 0 || (await LocalNotifications.checkPermissions()).display !== 'granted') {
    localStorage.setItem(SCHEDULED_KEY, '{}');
    return;
  }
  const plan = planNative(schedule, readStore(SCHEDULED_KEY, {}), readStore(SHOWN_KEY, []), Date.now());
  if (plan.notifications.length > 0) {
    await LocalNotifications.schedule({
      notifications: plan.notifications.map((n) => ({
        id: notificationId(n.key),
        title: n.title,
        body: n.body,
        schedule: { at: new Date(n.at), allowWhileIdle: true },
        extra: { tab: 'scadenze' },
      })),
    });
  }
  localStorage.setItem(SCHEDULED_KEY, JSON.stringify(plan.scheduled));
  localStorage.setItem(SHOWN_KEY, JSON.stringify(plan.shown));
}
