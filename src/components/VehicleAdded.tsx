import { useEffect } from 'react';
import type { Vehicle } from '../types';
import { vehicleBody, vehicleColor } from '../carModels';
import { CarArt } from './CarArt';

const DURATION = 3200;

/** Animazione dopo l'aggiunta di un veicolo: entra nel garage e si accendono i fari */
export function VehicleAdded({ vehicle, onDone }: { vehicle: Vehicle; onDone: () => void }) {
  useEffect(() => {
    const t = setTimeout(onDone, DURATION);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="added" role="status" onClick={onDone}>
      <div className="added-scene">
        {Array.from({ length: 10 }, (_, i) => (
          <i key={i} className="spark" style={{ '--i': i } as React.CSSProperties} />
        ))}
        <div className="added-stage">
          <div className="added-door" />
          <div className="added-glow" />
          <div className="added-car">
            <CarArt body={vehicleBody(vehicle)} color={vehicleColor(vehicle)} spin />
          </div>
          <div className="added-floor" />
        </div>
      </div>
      <div className="added-text">
        <b>{vehicle.name}</b>
        <span>è nel tuo garage!</span>
      </div>
    </div>
  );
}
