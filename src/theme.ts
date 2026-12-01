import type { Settings } from './types';
import { isNative } from './platform';

export const ACCENTS = [
  { id: 'arancione', label: 'Arancione', hex: '#ff6a3d', ink: '#1a0c05' },
  { id: 'rosso', label: 'Rosso', hex: '#ff4d5e', ink: '#2a0207' },
  { id: 'rosa', label: 'Rosa', hex: '#ff5fa2', ink: '#2b0716' },
  { id: 'viola', label: 'Viola', hex: '#a77bff', ink: '#1a0838' },
  { id: 'blu', label: 'Blu', hex: '#4f8cff', ink: '#06122b' },
  { id: 'azzurro', label: 'Azzurro', hex: '#22c3e6', ink: '#032229' },
  { id: 'verde', label: 'Verde', hex: '#2fbf71', ink: '#04210f' },
  { id: 'giallo', label: 'Giallo', hex: '#f5c518', ink: '#2a2000' },
] as const;
export type AccentId = (typeof ACCENTS)[number]['id'];
export type ThemeMode = 'scuro' | 'chiaro' | 'sistema';

export const THEME_LABELS: Record<ThemeMode, string> = { scuro: 'Scuro', chiaro: 'Chiaro', sistema: 'Automatico' };

const systemDark = () => typeof window === 'undefined' || !window.matchMedia || window.matchMedia('(prefers-color-scheme: dark)').matches;

/** Tema effettivo, risolvendo "Automatico" con l'impostazione del telefono */
export function resolveTheme(mode: ThemeMode, prefersDark = systemDark()): 'dark' | 'light' {
  if (mode === 'sistema') return prefersDark ? 'dark' : 'light';
  return mode === 'chiaro' ? 'light' : 'dark';
}

export const accentById = (id: string) => ACCENTS.find((a) => a.id === id) ?? ACCENTS[0];

/** Applica tema e colore principale alla pagina e alle barre di sistema di Android */
export function applyTheme(settings: Pick<Settings, 'theme' | 'accent'>) {
  const root = document.documentElement;
  const theme = resolveTheme(settings.theme);
  const accent = accentById(settings.accent);
  root.dataset.theme = theme;
  root.style.setProperty('--accent', accent.hex);
  root.style.setProperty('--accent-ink', accent.ink);
  const bg = getComputedStyle(root).getPropertyValue('--bg').trim();
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', bg || '#0b0f17');
  if (isNative()) {
    void import('@capacitor/core').then(({ SystemBars, SystemBarsStyle }) =>
      SystemBars.setStyle({ style: theme === 'dark' ? SystemBarsStyle.Dark : SystemBarsStyle.Light }).catch(() => undefined),
    );
  }
}

/** Riapplica il tema quando cambia l'impostazione del telefono (solo in modalità Automatico) */
export function watchSystemTheme(onChange: () => void): () => void {
  const mq = window.matchMedia?.('(prefers-color-scheme: dark)');
  if (!mq) return () => undefined;
  mq.addEventListener('change', onChange);
  return () => mq.removeEventListener('change', onChange);
}
