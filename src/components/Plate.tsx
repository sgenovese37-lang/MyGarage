/** Targa italiana con la banda blu UE: "GZ000XY" → "GZ 000 XY" */
export function formatPlate(p: string): string {
  const t = p.replace(/\s+/g, '').toUpperCase();
  const car = /^([A-Z]{2})(\d{3})([A-Z]{2})$/.exec(t);
  if (car) return `${car[1]} ${car[2]} ${car[3]}`;
  const moto = /^([A-Z]{2})(\d{5})$/.exec(t);
  if (moto) return `${moto[1]} ${moto[2]}`;
  return t;
}

export const Plate = ({ text }: { text: string }) => (
  <span className="plate" aria-label={`Targa ${text}`}>
    <i aria-hidden><b>★</b>I</i>
    <span>{formatPlate(text)}</span>
  </span>
);
