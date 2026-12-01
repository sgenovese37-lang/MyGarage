import { describe, expect, it } from 'vitest';
import { createLock, hashPin, isValidPin, lockoutMs, verifyPin } from './lock';

describe('blocco con PIN', () => {
  it('accetta PIN da 4 a 6 cifre', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123456')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12a4')).toBe(false);
  });
  it('salva solo l’hash e verifica il PIN', async () => {
    const cfg = await createLock('2580', true, 1000);
    expect(cfg.pinHash).not.toContain('2580');
    expect(cfg.pinHash).toHaveLength(64);
    expect(await verifyPin(cfg, '2580', 1000)).toBe(true);
    expect(await verifyPin(cfg, '2581', 1000)).toBe(false);
  });
  it('usa un sale diverso ogni volta', async () => {
    const a = await createLock('1111', false, 1000);
    const b = await createLock('1111', false, 1000);
    expect(a.salt).not.toBe(b.salt);
    expect(a.pinHash).not.toBe(b.pinHash);
    expect(await hashPin('1111', a.salt, 1000)).toBe(a.pinHash);
  });
  it('fa aspettare dopo troppi errori', () => {
    expect(lockoutMs(4)).toBe(0);
    expect(lockoutMs(5)).toBe(30_000);
    expect(lockoutMs(6)).toBe(60_000);
    expect(lockoutMs(20)).toBe(15 * 60_000);
  });
});
