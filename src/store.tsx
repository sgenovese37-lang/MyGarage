import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import { emptyData, type GarageData } from './types';
import { parseBackup } from './utils';

const STORAGE_KEY = 'mygarage:data';

function load(): GarageData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? parseBackup(raw) : emptyData();
  } catch {
    return emptyData();
  }
}

interface Store {
  data: GarageData;
  update: (fn: (d: GarageData) => GarageData) => void;
  replace: (d: GarageData) => void;
}

const Ctx = createContext<Store | null>(null);

export function GarageProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<GarageData>(load);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      alert('Spazio di archiviazione esaurito: rimuovi qualche allegato dai documenti.');
    }
  }, [data]);

  const update = useCallback((fn: (d: GarageData) => GarageData) => setData(fn), []);
  const replace = useCallback((d: GarageData) => setData(d), []);

  return <Ctx.Provider value={{ data, update, replace }}>{children}</Ctx.Provider>;
}

export function useGarage() {
  const s = useContext(Ctx);
  if (!s) throw new Error('useGarage fuori da GarageProvider');
  return s;
}

/** Nome del veicolo dato l'id */
export function useVehicleName() {
  const { data } = useGarage();
  return (id: string) => data.vehicles.find((v) => v.id === id)?.name ?? 'Veicolo rimosso';
}
