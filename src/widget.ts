import { registerPlugin } from '@capacitor/core';
import { isNative } from './platform';
import type { GarageData } from './types';
import { sortDeadlines } from './utils';
import { accentById } from './theme';

interface HomeWidgetPlugin {
  update(o: { enabled: boolean; items: WidgetItem[]; accent: string }): Promise<void>;
  status(): Promise<{ count: number; canPin: boolean }>;
  requestPin(): Promise<{ requested: boolean }>;
}
/** Plugin nativo: android/app/src/main/java/it/mygarage/app/HomeWidgetPlugin.java */
const HomeWidget = registerPlugin<HomeWidgetPlugin>('HomeWidget');

export interface WidgetItem {
  title: string;
  vehicle: string;
  date: string;
}

/** Le prossime scadenze aperte da mostrare nel widget */
export function widgetItems(data: GarageData, vehicleName: (id: string) => string, max = 5): WidgetItem[] {
  return sortDeadlines(data.deadlines.filter((d) => !d.done))
    .slice(0, max)
    .map((d) => ({ title: d.title, vehicle: vehicleName(d.vehicleId), date: d.date }));
}

export const widgetSupported = () => isNative();

export async function syncWidget(data: GarageData, vehicleName: (id: string) => string) {
  if (!isNative()) return;
  try {
    await HomeWidget.update({
      enabled: data.settings.widget,
      items: data.settings.widget ? widgetItems(data, vehicleName) : [],
      accent: accentById(data.settings.accent).hex,
    });
  } catch {
    /* widget non disponibile */
  }
}

export async function widgetStatus() {
  if (!isNative()) return { count: 0, canPin: false };
  try {
    return await HomeWidget.status();
  } catch {
    return { count: 0, canPin: false };
  }
}

export const requestWidgetPin = () => HomeWidget.requestPin();
