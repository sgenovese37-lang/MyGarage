import { parseRelease, REPO, type AppVersion, type ReleaseInfo } from './updater';

const LAST_SEEN_KEY = 'mygarage:last-seen-version';

export interface VersionNotes extends ReleaseInfo {
  date?: string;
}

/** Versioni comprese tra quella vista l'ultima volta (esclusa) e quella attuale (inclusa), dalla più recente */
export function releasesBetween(list: VersionNotes[], fromExclusive: number, toInclusive: number): VersionNotes[] {
  return list
    .filter((r) => r.versionCode > fromExclusive && r.versionCode <= toInclusive && r.notes.length > 0)
    .sort((a, b) => b.versionCode - a.versionCode)
    .slice(0, 5);
}

export async function fetchReleases(): Promise<VersionNotes[]> {
  const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=30`, {
    headers: { Accept: 'application/vnd.github+json' },
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`GitHub ha risposto ${res.status}`);
  const json = (await res.json()) as { published_at?: string }[];
  return json.flatMap((r) => {
    const info = parseRelease(r);
    return info ? [{ ...info, date: r.published_at?.slice(0, 10) }] : [];
  });
}

function readLastSeen(): number | null {
  try {
    const v = localStorage.getItem(LAST_SEEN_KEY);
    return v ? Number(v) : null;
  } catch {
    return null;
  }
}

export function markSeen(code: number) {
  try {
    localStorage.setItem(LAST_SEEN_KEY, String(code));
  } catch {
    /* ignora */
  }
}

/**
 * Da mostrare dopo un aggiornamento. Alla prima installazione non mostra nulla; se
 * l'ultima versione vista non è registrata (versioni precedenti a questa funzione)
 * ma l'app ha già dei dati, mostra le novità della versione attuale.
 */
export async function pendingNotes(current: AppVersion, hasData: boolean): Promise<VersionNotes[]> {
  const lastSeen = readLastSeen();
  if (lastSeen === null && !hasData) {
    markSeen(current.code);
    return [];
  }
  const from = lastSeen ?? current.code - 1;
  if (current.code <= from) return [];
  const notes = releasesBetween(await fetchReleases(), from, current.code);
  if (notes.length === 0) markSeen(current.code);
  return notes;
}
