import { useEffect, useState, type ComponentType } from 'react';
import { CalendarIcon, CarIcon, CoinsIcon, FileIcon, HomeIcon } from './components/Icons';
import { DataSheet } from './components/DataSheet';
import { Garage } from './screens/Garage';
import { Scadenze } from './screens/Scadenze';
import { Spese } from './screens/Spese';
import { Documenti } from './screens/Documenti';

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
        <Screen />
      </main>

      <nav className="tabbar" aria-label="Sezioni">
        {TABS.map(({ id, label, Icon }) => (
          <button key={id} className={id === tab ? 'active' : ''} aria-current={id === tab ? 'page' : undefined} onClick={() => go(id)}>
            <Icon />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {showData && <DataSheet onClose={() => setShowData(false)} />}
    </div>
  );
}
