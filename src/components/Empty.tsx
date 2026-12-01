import type { ReactNode } from 'react';

export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;

export const NeedVehicle = () => (
  <Empty>Aggiungi prima un veicolo dalla sezione <b>Garage</b>.</Empty>
);
