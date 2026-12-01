import { beforeEach, describe, expect, it } from 'vitest';
import { dismissUpdate, isDismissed, parseRelease, releaseNotes } from './updater';

const body = `**Scarica MyGarage.apk** dal telefono.

Modifiche: Aggiornamenti in app

- Popup con pulsante AGGIORNA
- Download con avanzamento

Co-Authored-By: Qualcuno <x@y.z>
Claude-Session: https://example.com`;

describe('parseRelease', () => {
  it('legge versione, APK e note', () => {
    const r = parseRelease({
      tag_name: 'v1.0.12',
      body,
      assets: [{ name: 'MyGarage.apk', browser_download_url: 'https://github.com/x/y/releases/download/v1.0.12/MyGarage.apk' }],
    });
    expect(r).toEqual({
      versionCode: 12,
      versionName: '1.0.12',
      apkUrl: 'https://github.com/x/y/releases/download/v1.0.12/MyGarage.apk',
      notes: ['Aggiornamenti in app', 'Popup con pulsante AGGIORNA', 'Download con avanzamento'],
    });
  });
  it('ignora release senza APK o con tag non valido', () => {
    expect(parseRelease({ tag_name: 'v1.0.3', assets: [] })).toBeNull();
    expect(parseRelease({ tag_name: 'beta', assets: [{ name: 'a.apk', browser_download_url: 'u' }] })).toBeNull();
    expect(parseRelease(null)).toBeNull();
  });
  it('note vuote se il testo non ha la sezione', () => {
    expect(releaseNotes('niente')).toEqual([]);
  });
});

describe('dismissUpdate', () => {
  beforeEach(() => {
    const store = new Map<string, string>();
    globalThis.localStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => void store.set(k, v),
    } as Storage;
  });
  it('rimanda la stessa versione per 24 ore', () => {
    dismissUpdate(5, 1000);
    expect(isDismissed(5, 1000 + 60_000)).toBe(true);
    expect(isDismissed(6, 1000 + 60_000)).toBe(false);
    expect(isDismissed(5, 1000 + 25 * 3600_000)).toBe(false);
  });
});
