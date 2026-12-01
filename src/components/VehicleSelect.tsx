import { useGarage } from '../store';
import { Field } from './Sheet';

export function VehicleSelect({ value, onChange }: { value: string; onChange: (id: string) => void }) {
  const { data } = useGarage();
  return (
    <Field label="Veicolo">
      <select value={value} onChange={(e) => onChange(e.target.value)} required>
        {data.vehicles.map((v) => (
          <option key={v.id} value={v.id}>{v.name}</option>
        ))}
      </select>
    </Field>
  );
}
