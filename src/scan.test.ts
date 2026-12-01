import { describe, expect, it } from 'vitest';
import { findPlate, parseInsurance, parseItDate, parseRegistration } from './scan';

// Testi inventati che imitano l'output del riconoscimento del testo (righe in ordine sparso)
const LIBRETTO = `REPUBBLICA ITALIANA
Ministero delle Infrastrutture e dei Trasporti
CARTA DI CIRCOLAZIONE DD 1234567
N° A012345XY99 (A) GZ000XY
(B) 12.04.2020
(C.2.1) ROSSI
(C.2.2) MARIO
(D.1) JEEP
(D.2) BU ABCD-1234
(D.3) RENEGADE
(E) ZACNJABB0LPL12345
(F.2) 1900 (F.3) 3200 (G)
(I) 03.02.2024
(J) M1
(J.1) AUTOVETTURA PER TRASPORTO DI
PERSONE -USO PROPRIO
(P.1) 1598,00 (P.2) 088,00 (P.3) BENZIN
(S.1) 5
COSTRUTTORE: FCA ITALY
ALIMENTAZIONE: BENZINA
REVISIONE EFFETTUATA CON ESITO *REGOLARE*.
DATA 14.05.2024 (ABC123XYZ)
ELENCO PNEUMATICI AMMESSI
215/60 R17 96H
RISP REG UE 2018/1832 AM EURO
6D-ISC
TIPO CAMBIO = MAN`;

const POLIZZA = `CERTIFICATO DI ASSICURAZIONE N° 123456789
Contraente ROSSI MARIO
Tipo Veicolo AUTOVETTURA
Marca e Mod.Veicolo JEEP RENEGADE 1.6
Targa/Telaio GZ000XY
Periodo di Copertura Dalle 16:00 del 20/02/2026
Alle 24:00 del 20/02/2027
TOTALE PREMIO RATA € 312,50`;

describe('date', () => {
  it('legge i formati italiani', () => {
    expect(parseItDate('12.04.2020')).toBe('2020-04-12');
    expect(parseItDate('05/12/2026')).toBe('2026-12-05');
    expect(parseItDate('1-3-27')).toBe('2027-03-01');
    expect(parseItDate('31.02.2026')).toBeNull();
    expect(parseItDate('nessuna')).toBeNull();
  });
});

describe('targa', () => {
  it('riconosce auto e moto', () => {
    expect(findPlate('(A) GZ 000 XY')).toBe('GZ000XY');
    expect(findPlate('Targa: AB12345')).toBe('AB12345');
    expect(findPlate('niente qui')).toBeNull();
  });
});

describe('libretto', () => {
  it('estrae i dati principali', () => {
    expect(parseRegistration(LIBRETTO)).toEqual({
      plate: 'GZ000XY',
      name: 'Jeep Renegade',
      type: 'auto',
      registrationDate: '2020-04-12',
      lastInspection: '2024-05-14',
      vin: 'ZACNJABB0LPL12345',
      displacement: 1598,
      powerKw: 88,
      fuel: 'Benzina',
      gearbox: 'manuale',
      euroClass: 'Euro 6D-ISC',
      tires: '215/60 R17 96H',
    });
  });
  it('tollera parentesi perse e gasolio abbreviato', () => {
    const r = parseRegistration('A GZ000XY B 12/04/2020 D.1 FIAT D.3 PANDA E ZFA31200000123456 P.1 1242 P.2 51 P.3 GASOL MOTOCICLO');
    expect(r).toMatchObject({ plate: 'GZ000XY', name: 'Fiat Panda', displacement: 1242, powerKw: 51, fuel: 'Gasolio', type: 'moto' });
  });
  it('tollera gli errori tipici del riconoscimento del testo', () => {
    const r = parseRegistration(`(A)
GZ000XY
(D1）JEEP
COMUNITA
(D2)BUABCD-1234
(D3）RENEGADE
(B）12.04.2020
(P.1)159800(P2)08800(P3)BENZIN
REVISIONEEFFETTUATACON ESITO
DATA 1405.2024（ABC123)`);
    expect(r).toMatchObject({
      plate: 'GZ000XY', name: 'Jeep Renegade', registrationDate: '2020-04-12',
      displacement: 1598, powerKw: 88, fuel: 'Benzina', lastInspection: '2024-05-14',
    });
  });
  it('legge i modelli di più parole', () => {
    expect(parseRegistration('(D.1) FIAT (D.2) 199 (D.3) GRANDE PUNTO (E) ZFA19900000123456').name).toBe('Fiat Grande Punto');
  });
  it('restituisce un oggetto vuoto se non trova nulla', () => {
    expect(parseRegistration('foto sfocata')).toEqual({});
  });
});

describe('assicurazione', () => {
  it('trova la scadenza del certificato', () => {
    expect(parseInsurance(POLIZZA, '2026-12-01')).toEqual({ plate: 'GZ000XY', expiry: '2027-02-20', start: '2026-02-20' });
  });
  it('accetta altre formulazioni', () => {
    expect(parseInsurance('Polizza valida fino al 31.03.2027', '2026-12-01').expiry).toBe('2027-03-31');
    expect(parseInsurance('Scadenza: 15/06/2027', '2026-12-01').expiry).toBe('2027-06-15');
  });
  it('in mancanza di indicazioni usa la data futura più lontana', () => {
    expect(parseInsurance('emesso il 01/12/2026 valido 01/12/2026 - 01/06/2027', '2026-12-01').expiry).toBe('2027-06-01');
  });
});
