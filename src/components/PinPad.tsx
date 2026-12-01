import { useEffect } from 'react';

interface Props {
  value: string;
  onChange: (v: string) => void;
  /** Numero di pallini da mostrare (lunghezza del PIN) */
  length: number;
  maxLength?: number;
  onBiometric?: () => void;
  error?: boolean;
  disabled?: boolean;
}

const KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'bio', '0', 'del'] as const;

/** Tastierino numerico con pallini, usabile anche da tastiera fisica */
export function PinPad({ value, onChange, length, maxLength = length, onBiometric, error, disabled }: Props) {
  const press = (k: (typeof KEYS)[number]) => {
    if (disabled) return;
    if (k === 'del') onChange(value.slice(0, -1));
    else if (k === 'bio') onBiometric?.();
    else if (value.length < maxLength) onChange(value + k);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (/^\d$/.test(e.key)) press(e.key as (typeof KEYS)[number]);
      else if (e.key === 'Backspace') press('del');
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <div className="pinpad">
      <div className={`pin-dots${error ? ' shake' : ''}`} aria-label={`${value.length} cifre inserite`}>
        {Array.from({ length: Math.max(length, value.length) }, (_, i) => (
          <i key={i} className={i < value.length ? 'on' : ''} />
        ))}
      </div>
      <div className="pin-keys">
        {KEYS.map((k) =>
          k === 'bio' && !onBiometric ? (
            <span key={k} />
          ) : (
            <button
              key={k}
              type="button"
              className={`pin-key ${k === 'bio' || k === 'del' ? 'pin-key-icon' : ''}`}
              onClick={() => press(k)}
              disabled={disabled}
              aria-label={k === 'del' ? 'Cancella' : k === 'bio' ? 'Usa l’impronta digitale' : k}
            >
              {k === 'del' ? '⌫' : k === 'bio' ? <FingerprintIcon /> : k}
            </button>
          ),
        )}
      </div>
    </div>
  );
}

export const FingerprintIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden>
    <path d="M6.5 5.5A8 8 0 0 1 20 11.5v1" /><path d="M4 9.5a8 8 0 0 0-.2 5" /><path d="M8 19.5c1-1.8 1.5-3.8 1.5-6.5a2.5 2.5 0 0 1 5 0c0 1.2-.1 2.3-.3 3.4" />
    <path d="M12 13c0 3.5-.9 6.2-2.3 8" /><path d="M17.5 15.5c-.2 1.8-.6 3.4-1.3 4.8" /><path d="M6.5 12.5a5.5 5.5 0 0 1 11 0" />
  </svg>
);
