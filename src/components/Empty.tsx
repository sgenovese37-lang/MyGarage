import type { ReactNode } from 'react';
import { CarIcon } from './Icons';

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

/** Schermata vuota quando non c'è ancora nessun veicolo */
export const NeedVehicle = () => (
  <div className="empty need-vehicle">
    <span className="need-ico"><CarIcon size={30} /></span>
    <b>Nessun veicolo nel garage</b>
    <span>Aggiungi la tua auto o la tua moto: scadenze, spese e documenti si collegano a lei.</span>
    <button type="button" className="btn primary" onClick={() => { location.hash = '#garage'; }}>Vai al Garage</button>
  </div>
);
