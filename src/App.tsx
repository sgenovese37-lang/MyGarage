import { useEffect, useState, type ComponentType } from 'react';
import { CalendarIcon, CarIcon, CoinsIcon, FileIcon, HomeIcon } from './components/Icons';
import { DataSheet } from './components/DataSheet';
import { Garage } from './screens/Garage';
import { Scadenze } from './screens/Scadenze';
import { Spese } from './screens/Spese';
import { Documenti } from './screens/Documenti';
import { useGarage, useVehicleName } from './store';
import { activeReminders, syncReminders } from './reminders';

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
  const { data } = useGarage();
  const vehicleName = useVehicleName();
  const urgent = activeReminders(data).length;

  // Aggiorna i promemoria per il service worker a ogni modifica e all'apertura
  useEffect(() => {
    void syncReminders(data, vehicleName);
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
      <header className="topbar">
        <div className="brand">
          <span className="logo"><CarIcon /></span>
          <span>MyGarage</span>
        </div>
        <button className="btn subtle" onClick={() => setShowData(true)}>Dati</button>
      </header>

      <main className="content">
        {tab === 'garage' ? <Garage goToDeadlines={() => go('scadenze')} /> : <Screen />}
      </main>

      <nav className="tabbar" aria-label="Sezioni">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={id === tab ? 'active' : ''} aria-current={id === tab ? 'page' : undefined} onClick={() => go(id)}>
            <span className="tab-icon">
              <Icon />
              {id === 'scadenze' && urgent > 0 && <b className="badge" aria-label={`${urgent} in scadenza`}>{urgent}</b>}
            </span>
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {showData && <DataSheet onClose={() => setShowData(false)} />}
    </div>
  );
}
