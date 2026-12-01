import { describe, expect, it } from 'vitest';
import { accentById, resolveTheme } from './theme';

describe('tema', () => {
  it('risolve la modalità automatica', () => {
    expect(resolveTheme('sistema', true)).toBe('dark');
    expect(resolveTheme('sistema', false)).toBe('light');
    expect(resolveTheme('chiaro', true)).toBe('light');
    expect(resolveTheme('scuro', false)).toBe('dark');
  });
  it('usa l’arancione se il colore non esiste', () => {
    expect(accentById('blu').hex).toBe('#4f8cff');
    expect(accentById('inesistente').id).toBe('arancione');
  });
});
