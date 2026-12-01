import { describe, expect, it } from 'vitest';
import { bodyFromName } from './carModels';

describe('bodyFromName', () => {
  it('riconosce i modelli più comuni', () => {
    expect(bodyFromName('Peugeot 3008', 'auto')).toBe('suv');
    expect(bodyFromName('PEUGEOT 3008 BlueHDi 130 S&S EAT8 GT Line', 'auto')).toBe('suv');
    expect(bodyFromName('Fiat Panda', 'auto')).toBe('utilitaria');
    expect(bodyFromName('Volkswagen Golf Variant', 'auto')).toBe('station');
    expect(bodyFromName('Peugeot 308 SW', 'auto')).toBe('station');
    expect(bodyFromName('Alfa Romeo Giulia', 'auto')).toBe('berlina');
    expect(bodyFromName('Fiat Ducato', 'auto')).toBe('furgone');
    expect(bodyFromName('Jeep Renegade', 'auto')).toBe('suv');
    expect(bodyFromName('Fiat 500X', 'auto')).toBe('suv');
    expect(bodyFromName('Fiat 500', 'auto')).toBe('utilitaria');
  });
  it('riconosce coupé, cabrio e pick-up', () => {
    expect(bodyFromName('Fiat 500 Cabrio', 'auto')).toBe('cabrio');
    expect(bodyFromName('Mazda MX-5', 'auto')).toBe('cabrio');
    expect(bodyFromName('BMW Serie 4 Coupé', 'auto')).toBe('coupe');
    expect(bodyFromName('Audi TT', 'auto')).toBe('coupe');
    expect(bodyFromName('Toyota Hilux', 'auto')).toBe('pickup');
    expect(bodyFromName('Ford Ranger Raptor', 'auto')).toBe('pickup');
    expect(bodyFromName('Peugeot 3008 GT Line', 'auto')).toBe('suv');
  });
  it('distingue moto e scooter', () => {
    expect(bodyFromName('Honda SH 125', 'moto')).toBe('scooter');
    expect(bodyFromName('Piaggio Beverly 300', 'moto')).toBe('scooter');
    expect(bodyFromName('Ducati Monster', 'moto')).toBe('moto');
  });
  it('usa un valore predefinito per i modelli sconosciuti', () => {
    expect(bodyFromName('Auto di famiglia', 'auto')).toBe('utilitaria');
    expect(bodyFromName('Camper', 'altro')).toBe('furgone');
  });
});
