import { useEffect } from 'react';

export const INTRO_MS = 4600;
const TITLE = 'MyGarage';

/**
 * Animazione di avvio (~4,5 s): il logo si accende come dei fari, il nome compare
 * lettera per lettera, una luce attraversa la scritta. Un tocco la salta.
 */
export function Intro({ onDone }: { onDone: () => void }) {
  useEffect(() => {
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const t = setTimeout(onDone, reduced ? 900 : INTRO_MS);
    return () => clearTimeout(t);
  }, [onDone]);

  return (
    <div className="intro" onClick={onDone} role="presentation" aria-label="MyGarage">
      <div className="intro-glow" />
      <div className="intro-road">
        {Array.from({ length: 8 }, (_, i) => (
          <i key={i} style={{ '--i': i } as React.CSSProperties} />
        ))}
      </div>

      <div className="intro-center">
        <div className="intro-logo">
          <svg viewBox="0 0 64 64" aria-hidden>
            <path
              className="intro-car"
              d="M18 30l4-9a4 4 0 0 1 3.7-2.5h12.6A4 4 0 0 1 42 21l4 9a4 4 0 0 1 3 3.9V44a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2v-2H22v2a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V33.9A4 4 0 0 1 18 30zm4.4-.5h19.2l-3-6.8a1.5 1.5 0 0 0-1.4-.9H26.8a1.5 1.5 0 0 0-1.4.9z"
            />
            <circle className="intro-light" cx="22" cy="35.5" r="2.6" />
            <circle className="intro-light" cx="42" cy="35.5" r="2.6" />
          </svg>
          <span className="intro-beam left" />
          <span className="intro-beam right" />
        </div>

        <h1 className="intro-title" aria-label={TITLE}>
          {TITLE.split('').map((ch, i) => (
            <span key={i} style={{ '--i': i } as React.CSSProperties} className={i < 2 ? 'my' : undefined}>
              {ch}
            </span>
          ))}
        </h1>
        <p className="intro-tagline">Scadenze, spese e documenti. Sempre sotto controllo.</p>
        <div className="intro-bar"><i /></div>
      </div>
      <span className="intro-skip">Tocca per saltare</span>
    </div>
  );
}
