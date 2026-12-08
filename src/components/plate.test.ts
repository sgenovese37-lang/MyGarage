import { describe, expect, it } from 'vitest';
import { formatPlate } from './Plate';

describe('targa', () => {
  it('aggiunge gli spazi come sulla targa vera', () => {
    expect(formatPlate('gz000xy')).toBe('GZ 000 XY');
    expect(formatPlate('XY12345')).toBe('XY 12345');
    expect(formatPlate('ABC')).toBe('ABC');
  });
});
