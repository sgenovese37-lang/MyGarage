import { describe, expect, it } from 'vitest';
import { releasesBetween, type VersionNotes } from './whatsnew';

const r = (code: number, notes = ['novità']): VersionNotes => ({
  versionCode: code, versionName: `1.0.${code}`, apkUrl: 'u', notes,
});

describe('releasesBetween', () => {
  it('prende le versioni saltate, dalla più recente', () => {
    const list = [r(3), r(7), r(5), r(6), r(4)];
    expect(releasesBetween(list, 4, 6).map((x) => x.versionCode)).toEqual([6, 5]);
  });
  it('ignora versioni senza note e future', () => {
    expect(releasesBetween([r(5, []), r(6), r(9)], 4, 6).map((x) => x.versionCode)).toEqual([6]);
  });
  it('al massimo 5 versioni', () => {
    expect(releasesBetween([1, 2, 3, 4, 5, 6, 7, 8].map((n) => r(n)), 0, 8)).toHaveLength(5);
  });
});
