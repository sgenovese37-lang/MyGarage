import type { Deadline, GarageData } from './types';
import { daysUntil, formatDate, todayIso } from './utils';

export const REMIND_OPTIONS = [1, 3, 7, 15, 30] as const;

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
    if (days !== null && days > 0) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(`${d.title} tra ${days} g`)}`, `TRIGGER:-P${days - 1}DT15H`, 'END:VALARM');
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

export function downloadIcs(content: string, fileName: string) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type: 'text/calendar;charset=utf-8' }));
  a.download = fileName;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// ---------- Notifiche ----------

export const notificationsSupported = () =>
  typeof window !== 'undefined' && 'Notification' in window && 'serviceWorker' in navigator;

export const notificationPermission = (): NotificationPermission | 'unsupported' =>
  notificationsSupported() ? Notification.permission : 'unsupported';

export async function requestNotifications(): Promise<boolean> {
  if (!notificationsSupported()) return false;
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

/**
 * Salva il calendario dei promemoria per il service worker e gli chiede di
 * mostrare quelli dovuti. Senza service worker (es. in sviluppo) non fa nulla.
 */
export async function syncReminders(data: GarageData, vehicleName: (id: string) => string) {
  if (!('caches' in window) || !('serviceWorker' in navigator)) return;
  const schedule = data.settings.notifications ? buildSchedule(data, vehicleName) : [];
  try {
    const cache = await caches.open(REMINDER_CACHE);
    await cache.put(new URL(SCHEDULE_URL, location.href).href, new Response(JSON.stringify(schedule)));
    if (!data.settings.notifications || Notification.permission !== 'granted') return;
    const reg = await navigator.serviceWorker.getRegistration();
    reg?.active?.postMessage({ type: 'check-reminders' });
    void registerPeriodicCheck();
  } catch {
    /* archiviazione non disponibile */
  }
}
