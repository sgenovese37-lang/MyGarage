// Service worker: uso offline (network-first con fallback alla cache) e promemoria delle scadenze.
const CACHE = 'mygarage-v2';
// Condivisa con l'app (src/reminders.ts): contiene il calendario dei promemoria
const REMINDER_CACHE = 'mygarage-reminders';
const SCHEDULE_URL = new URL('./__reminders/schedule.json', self.registration.scope).href;
const NOTIFIED_URL = new URL('./__reminders/notified.json', self.registration.scope).href;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== REMINDER_CACHE).map((k) => caches.delete(k)))),
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const url = e.request.url;
  if (e.request.method !== 'GET' || !url.startsWith(self.location.origin) || url.includes('/__reminders/')) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
        return res;
      })
      .catch(() => caches.match(e.request).then((r) => r || caches.match('./'))),
  );
});

// ---------- Promemoria ----------

const todayIso = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const daysUntil = (iso, today) => {
  const utc = (s) => {
    const [y, m, d] = s.split('-').map(Number);
    return Date.UTC(y, m - 1, d);
  };
  return Math.round((utc(iso) - utc(today)) / 86400000);
};

const readJson = async (cache, url, fallback) => {
  const res = await cache.match(url);
  if (!res) return fallback;
  try {
    return await res.json();
  } catch {
    return fallback;
  }
};

async function checkReminders() {
  if (self.Notification && Notification.permission !== 'granted') return;
  const cache = await caches.open(REMINDER_CACHE);
  const schedule = await readJson(cache, SCHEDULE_URL, []);
  if (schedule.length === 0) return; // notifiche disattivate o nessuna scadenza: conserva lo storico
  const notified = new Set(await readJson(cache, NOTIFIED_URL, []));
  const today = todayIso();
  // Avvisi arretrati: uno solo per scadenza, il più recente (pre → pre2 → day)
  const latest = new Map();
  for (const r of schedule) if (!notified.has(r.key) && r.fireDate <= today) latest.set(r.key.replace(/:(pre2?|day)$/, ''), r.key);

  for (const r of schedule) {
    if (notified.has(r.key) || r.fireDate > today) continue;
    const n = daysUntil(r.deadlineDate, today);
    // Se la scadenza è già arrivata, l'avviso anticipato non serve più: resta solo quello del giorno
    if (/:pre2?$/.test(r.key) && n <= 0) {
      notified.add(r.key);
      continue;
    }
    if (latest.get(r.key.replace(/:(pre2?|day)$/, '')) !== r.key) {
      notified.add(r.key); // superato da un avviso più recente della stessa scadenza
      continue;
    }
    const when = n > 1 ? `tra ${n} giorni` : n === 1 ? 'domani' : n === 0 ? 'oggi' : `${-n} giorni fa`;
    await self.registration.showNotification(`${r.title} – ${r.vehicle}`, {
      body: n < 0 ? `Scaduta ${when}` : `Scade ${when}`,
      tag: r.key,
      icon: 'icon.svg',
      badge: 'icon.svg',
      data: { url: './#scadenze' },
    });
    notified.add(r.key);
  }

  // Tiene solo le chiavi ancora in calendario
  const keys = new Set(schedule.map((r) => r.key));
  await cache.put(NOTIFIED_URL, new Response(JSON.stringify([...notified].filter((k) => keys.has(k)))));
}

self.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'check-reminders') e.waitUntil(checkReminders());
});

self.addEventListener('periodicsync', (e) => {
  if (e.tag === 'mygarage-reminders') e.waitUntil(checkReminders());
});

self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const target = new URL(e.notification.data?.url || './', self.registration.scope).href;
  e.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      const client = list.find((c) => c.url.startsWith(self.registration.scope));
      if (client) return client.navigate(target).then((c) => (c || client).focus());
      return self.clients.openWindow(target);
    }),
  );
});
