/** Colore dell'indicatore in base ai giorni mancanti */
export const urgencyColor = (days: number) => (days <= 7 ? 'var(--danger)' : days <= 30 ? 'var(--warn)' : 'var(--good)');

/**
 * Indicatore circolare dei giorni mancanti, come un quadrante del cruscotto.
 * L'arco è pieno quando manca molto e si svuota avvicinandosi alla scadenza.
 */
export function Ring({ days, total, size = 54, stroke = 5, label = 'giorni' }: { days: number | null; total: number; size?: number; stroke?: number; label?: string }) {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const frac = days === null ? 0 : Math.max(0.04, Math.min(1, days / total));
  const color = days === null ? 'var(--card-line)' : urgencyColor(days);
  const scale = size / 54;
  return (
    <svg className="ring" width={size} height={size} viewBox={`0 0 ${size} ${size}`} role="img" aria-label={days === null ? 'Data non impostata' : `${days} giorni`}>
      <circle cx={size / 2} cy={size / 2} r={r} stroke="var(--card-line)" strokeWidth={stroke} fill="none"
        strokeDasharray={days === null ? `${c / 24} ${c / 24}` : undefined} className={days === null ? 'ring-track-empty' : undefined} />
      {days !== null && (
        <circle cx={size / 2} cy={size / 2} r={r} stroke={color} strokeWidth={stroke} fill="none" strokeLinecap="round"
          strokeDasharray={`${c * frac} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      )}
      {days === null ? (
        <text x="50%" y="54%" textAnchor="middle" dominantBaseline="middle" className="ring-empty">+</text>
      ) : (
        <>
          <text x="50%" y="46%" textAnchor="middle" dominantBaseline="middle" className="ring-n" style={{ fontSize: `${(days > 999 || days < -99 ? 13 : 17) * scale}px` }}>
            {days < 0 ? `−${-days}` : days}
          </text>
          <text x="50%" y="72%" textAnchor="middle" className="ring-u" style={{ fontSize: `${8 * scale}px` }}>{days < 0 ? 'scaduta' : label}</text>
        </>
      )}
    </svg>
  );
}
