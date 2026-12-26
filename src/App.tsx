import { useCallback, useEffect, useLayoutEffect, useState, type ComponentType } from 'react';
import { CalendarIcon, CoinsIcon, FileIcon, HomeIcon } from './components/Icons';
import { DataSheet } from './components/DataSheet';
import { Garage, type NewVehicleRequest } from './screens/Garage';
import { Onboarding, type OnboardingStep } from './components/Onboarding';
import { requestNotifications } from './reminders';
import { sampleData } from './utils';
import { accentById } from './theme';
import { Scadenze } from './screens/Scadenze';
import { Spese } from './screens/Spese';
import { Documenti } from './screens/Documenti';
import { useGarage, useVehicleName } from './store';
import { activeReminders, syncReminders } from './reminders';
import { UpdateDialog } from './components/UpdateDialog';
import { checkForUpdate, currentVersion, isDismissed, type AppVersion, type UpdateCheck } from './updater';
import { Intro } from './components/Intro';
import { applyTheme, watchSystemTheme } from './theme';
import { LockScreen } from './components/LockScreen';
import { readLock, RELOCK_AFTER_MS } from './lock';
import { syncWidget } from './widget';
import { checkRecalls, notifyRecalls, relevantAlerts } from './recalls';
import { WhatsNewDialog } from './components/WhatsNewDialog';
import { markSeen, pendingNotes, type VersionNotes } from './whatsnew';

const INTRO_FLAG = 'mygarage:intro-shown';
const introAlreadyShown = () => {
  try {
    return sessionStorage.getItem(INTRO_FLAG) === '1';
  } catch {
    return false;
  }
};
import { isNative } from './platform';

const TABS = [
  { id: 'garage', label: 'Garage', Icon: HomeIcon, Screen: Garage },
  { id: 'scadenze', label: 'Scadenze', Icon: CalendarIcon, Screen: Scadenze },
  { id: 'spese', label: 'Spese', Icon: CoinsIcon, Screen: Spese },
  { id: 'documenti', label: 'Documenti', Icon: FileIcon, Screen: Documenti },
] as const satisfies readonly { id: string; label: string; Icon: ComponentType; Screen: ComponentType }[];

type TabId = (typeof TABS)[number]['id'];
const fromHash = (): TabId => (TABS.find((t) => `#${t.id}` === location.hash)?.id ?? 'garage');

export function App() {
  const [tab, setTab] = useState<TabId>(fromHash);
  const [showData, setShowData] = useState(false);
  const { data, update: updateData, replace } = useGarage();

  // Benvenuto guidato: solo al primo avvio, senza veicoli
  const [onb, setOnb] = useState<OnboardingStep | null>(() =>
    !data.settings.onboarded && data.vehicles.length === 0 ? 'welcome' : null,
  );
  const [onbVehicle, setOnbVehicle] = useState<string>();
  const [vehicleRequest, setVehicleRequest] = useState<NewVehicleRequest | null>(null);
  useEffect(() => {
    const open = () => setShowData(true);
    window.addEventListener('mygarage:open-data', open);
    return () => window.removeEventListener('mygarage:open-data', open);
  }, []);
  useEffect(() => {
    const replay = () => {
      setShowData(false);
      setOnbVehicle(undefined);
      setOnb('welcome');
    };
    window.addEventListener('mygarage:onboarding', replay);
    return () => window.removeEventListener('mygarage:onboarding', replay);
  }, []);
  const finishOnboarding = useCallback(() => {
    updateData((d) => ({ ...d, settings: { ...d.settings, onboarded: true } }));
    setOnb(null);
  }, [updateData]);
  const vehicleName = useVehicleName();
  const urgent = activeReminders(data).length;
  const [update, setUpdate] = useState<Extract<UpdateCheck, { status: 'available' }> | null>(null);

  // Tema e colore principale (prima del disegno, per evitare lampi di colore)
  const { theme, accent } = data.settings;
  useLayoutEffect(() => {
    applyTheme({ theme, accent });
    return theme === 'sistema' ? watchSystemTheme(() => applyTheme({ theme, accent })) : undefined;
  }, [theme, accent]);

  // Avvio: animazione → novità della versione → eventuale popup di aggiornamento
  const [introDone, setIntroDone] = useState(() => !data.settings.intro || introAlreadyShown());
  const finishIntro = useCallback(() => {
    try {
      sessionStorage.setItem(INTRO_FLAG, '1');
    } catch {
      /* ignora */
    }
    setIntroDone(true);
  }, []);
  // Blocco con PIN: all'avvio e quando si torna nell'app dopo almeno un minuto
  const [lock, setLock] = useState(readLock);
  useEffect(() => {
    let hiddenAt = 0;
    const onVis = () => {
      if (document.visibilityState === 'hidden') hiddenAt = Date.now();
      else if (hiddenAt && Date.now() - hiddenAt >= RELOCK_AFTER_MS) setLock(readLock());
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, []);
  const unlocked = !lock;

  // Richiami dei costruttori: controllo all'avvio (al massimo ogni 20 ore, subito per i veicoli nuovi)
  const vehicleKey = data.vehicles.map((v) => `${v.id}:${v.name}`).join('|');
  useEffect(() => {
    if (!introDone || !unlocked || !isNative() || data.vehicles.length === 0) return;
    void checkRecalls(data.vehicles)
      .then(({ cache, fresh }) => {
        window.dispatchEvent(new Event('mygarage:recalls'));
        const nameFor = (a: { id: number }) => {
          const id = Object.entries(cache.byVehicle).find(([, list]) => list.some((x) => x.id === a.id))?.[0];
          return data.vehicles.find((v) => v.id === id)?.name ?? 'il tuo veicolo';
        };
        // Solo i richiami che potrebbero riguardare il veicolo (non quelli di altri anni di produzione)
        const relevant = new Set(data.vehicles.flatMap((v) => relevantAlerts(cache.byVehicle[v.id], v, cache.since).map((x) => x.id)));
        if (!data.settings.notifications) return; // notifiche disattivate nell'app
        return notifyRecalls(fresh.filter((x) => relevant.has(x.id)), nameFor);
      })
      .catch(() => {
        /* senza rete o servizio non disponibile: si riprova al prossimo avvio */
      });
  }, [introDone, unlocked, vehicleKey]);

  const [whatsNew, setWhatsNew] = useState<{ current: AppVersion; releases: VersionNotes[] } | null>(null);
  const [whatsNewChecked, setWhatsNewChecked] = useState(!isNative());

  useEffect(() => {
    if (!introDone || !unlocked || whatsNewChecked) return;
    void (async () => {
      try {
        const current = await currentVersion();
        if (current) {
          const releases = await pendingNotes(current, data.vehicles.length > 0);
          if (releases.length > 0) setWhatsNew({ current, releases });
        }
      } catch {
        /* senza rete: riprova al prossimo avvio */
      } finally {
        setWhatsNewChecked(true);
      }
    })();
  }, [introDone, unlocked, whatsNewChecked, data.vehicles.length]);

  const closeWhatsNew = useCallback(() => {
    if (whatsNew) markSeen(whatsNew.current.code);
    setWhatsNew(null);
  }, [whatsNew]);

  // Aggiornamenti dell'app Android: controllo all'avvio, al ritorno nell'app e su richiesta (Dati)
  useEffect(() => {
    if (!isNative()) return;
    let lastCheck = 0;
    const run = async (manual: boolean) => {
      if (!manual && Date.now() - lastCheck < 5 * 60 * 1000) return;
      lastCheck = Date.now();
      try {
        const result = await checkForUpdate();
        if (result.status === 'available' && (manual || !isDismissed(result.release.versionCode))) setUpdate(result);
        else if (manual && result.status === 'up-to-date') alert(`Hai già l’ultima versione (${result.current.name}).`);
      } catch (e) {
        if (manual) alert(`Impossibile controllare gli aggiornamenti: ${(e as Error).message}`);
      }
    };
    void run(false);
    const onManual = () => void run(true);
    window.addEventListener('mygarage:check-update', onManual);
    let resume: { remove: () => Promise<void> } | undefined;
    void import('@capacitor/app').then(({ App }) =>
      App.addListener('resume', () => void run(false)).then((h) => (resume = h)),
    );
    return () => {
      window.removeEventListener('mygarage:check-update', onManual);
      void resume?.remove();
    };
  }, []);

  // Aggiorna promemoria e widget a ogni modifica e all'apertura
  useEffect(() => {
    void syncReminders(data, vehicleName);
    void syncWidget(data, vehicleName);
  }, [data]);

  useEffect(() => {
    const onVisible = () => document.visibilityState === 'visible' && void syncReminders(data, vehicleName);
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [data, vehicleName]);

  useEffect(() => {
    const onHash = () => setTab(fromHash());
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const go = (id: TabId) => {
    history.replaceState(null, '', `#${id}`);
    setTab(id);
    window.scrollTo(0, 0);
  };

  const { Screen } = TABS.find((t) => t.id === tab)!;

  return (
    <div className="app">
      <main className="content">
        <div key={tab} className="tab-view">
        {tab === 'garage' ? (
          <Garage
            goToDeadlines={() => go('scadenze')}
            request={vehicleRequest}
            onRequestDone={(v) => {
              setVehicleRequest(null);
              if (v) {
                setOnbVehicle(v.name);
                setOnb('notify');
              } else setOnb('welcome');
            }}
          />
        ) : (
          <Screen />
        )}
        </div>
      </main>

      <nav className="tabbar" aria-label="Sezioni">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={id === tab ? 'active' : ''} aria-current={id === tab ? 'page' : undefined} onClick={() => go(id)}>
            <span className="tab-icon">
              <Icon />
              {id === 'scadenze' && urgent > 0 && <b className="badge" aria-label={`${urgent} in scadenza`}>{urgent}</b>}
            </span>
            <span className="tab-label">{label}</span>
          </button>
        ))}
      </nav>

      {showData && <DataSheet onClose={() => setShowData(false)} />}
      {!introDone && <Intro onDone={finishIntro} />}
      {introDone && !lock && onb && onb !== 'vehicle' && (
        <Onboarding
          step={onb}
          accent={accentById(data.settings.accent).hex}
          vehicleName={onbVehicle}
          onNext={() => setOnb(onb === 'notify' ? 'done' : 'notify')}
          onAddVehicle={(scan) => {
            go('garage');
            setOnb('vehicle');
            setVehicleRequest({ key: Date.now(), scan });
          }}
          onSample={() => {
            replace({ ...sampleData(), settings: data.settings });
            setOnbVehicle(undefined);
            setOnb('notify');
          }}
          onEnableNotifications={async () => {
            const ok = await requestNotifications();
            if (ok) updateData((d) => ({ ...d, settings: { ...d.settings, notifications: true } }));
            return ok;
          }}
          onSkip={finishOnboarding}
          onFinish={finishOnboarding}
        />
      )}
      {introDone && lock && <LockScreen config={lock} onUnlock={() => setLock(null)} />}
      {whatsNew && <WhatsNewDialog releases={whatsNew.releases} onClose={closeWhatsNew} />}
      {update && introDone && unlocked && !onb && whatsNewChecked && !whatsNew && <UpdateDialog current={update.current} release={update.release} onClose={() => setUpdate(null)} />}
    </div>
  );
}
