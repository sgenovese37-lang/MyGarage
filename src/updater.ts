import { registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { isNative } from './platform';

export const REPO = 'sgenovese37-lang/MyGarage';
const DISMISS_KEY = 'mygarage:update-dismissed';
const REMIND_AFTER_MS = 24 * 60 * 60 * 1000;

export interface ReleaseInfo {
  versionCode: number;
  versionName: string;
  apkUrl: string;
  notes: string[];
}

export interface AppVersion {
  code: number;
  name: string;
}

interface AppUpdaterPlugin {
  canInstall(): Promise<{ allowed: boolean }>;
  openInstallSettings(): Promise<void>;
  downloadAndInstall(o: { url: string }): Promise<void>;
  addListener(event: 'progress', cb: (e: { percent: number }) => void): Promise<PluginListenerHandle>;
}

/** Plugin nativo: android/app/src/main/java/it/mygarage/app/AppUpdaterPlugin.java */
export const AppUpdater = registerPlugin<AppUpdaterPlugin>('AppUpdater');

/** Note leggibili dal testo della release (righe dopo "Modifiche:", senza le righe tecniche) */
export function releaseNotes(body: string): string[] {
  const idx = body.indexOf('Modifiche:');
  if (idx < 0) return [];
  return body
    .slice(idx + 'Modifiche:'.length)
    .split('\n')
    .map((l) => l.trim().replace(/^[-*]\s*/, ''))
    .filter((l) => l && !/^(Co-Authored-By|Claude-Session|Signed-off-by):/i.test(l))
    .slice(0, 8);
}

/** Estrae i dati utili dalla risposta dell'API GitHub per l'ultima release */
export function parseRelease(json: unknown): ReleaseInfo | null {
  if (!json || typeof json !== 'object') return null;
  const r = json as { tag_name?: string; body?: string; assets?: { name: string; browser_download_url: string }[] };
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(r.tag_name ?? '');
  const apk = r.assets?.find((a) => a.name.endsWith('.apk'));
  if (!m || !apk) return null;
  return {
    versionCode: Number(m[3]),
    versionName: `${m[1]}.${m[2]}.${m[3]}`,
    apkUrl: apk.browser_download_url,
    notes: releaseNotes(r.body ?? ''),
  };
}

export async function currentVersion(): Promise<AppVersion | null> {
  if (!isNative()) return null;
  const { App } = await import('@capacitor/app');
  const info = await App.getInfo();
  return { code: Number(info.build), name: info.version };
}

export async function fetchLatestRelease(): Promise<ReleaseInfo | null> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`GitHub ha risposto ${res.status}`);
  return parseRelease(await res.json());
}

export type UpdateCheck =
  | { status: 'available'; current: AppVersion; release: ReleaseInfo }
  | { status: 'up-to-date'; current: AppVersion }
  | { status: 'unsupported' };

export async function checkForUpdate(): Promise<UpdateCheck> {
  const current = await currentVersion();
  if (!current) return { status: 'unsupported' };
  const release = await fetchLatestRelease();
  if (release && release.versionCode > current.code) return { status: 'available', current, release };
  return { status: 'up-to-date', current };
}

/** "Più tardi": non ripropone la stessa versione per 24 ore */
export function dismissUpdate(versionCode: number, now = Date.now()) {
  try {
    localStorage.setItem(DISMISS_KEY, JSON.stringify({ versionCode, at: now }));
  } catch {
    /* ignora */
  }
}

export function isDismissed(versionCode: number, now = Date.now()): boolean {
  try {
    const d = JSON.parse(localStorage.getItem(DISMISS_KEY) ?? 'null') as { versionCode: number; at: number } | null;
    return !!d && d.versionCode === versionCode && now - d.at < REMIND_AFTER_MS;
  } catch {
    return false;
  }
}
