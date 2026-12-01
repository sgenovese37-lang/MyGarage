import { useId } from 'react';
import type { BodyType } from '../carModels';

/** Sagoma laterale di un'auto (muso a destra). Coordinate nel riquadro 200×90, suolo a y=79. */
interface Profile {
  rearX: number;
  /** Altezza del bordo posteriore (portellone o baule) */
  deckY: number;
  /** Fine del baule (solo berlina): da qui parte il lunotto */
  trunkX?: number;
  rearRoofX: number;
  roofY: number;
  frontRoofX: number;
  /** Base del parabrezza */
  hoodX: number;
  hoodY: number;
  frontX: number;
  wheels: [number, number];
  wheelR: number;
  /** Fascia scura sottoporta (SUV) */
  cladding?: boolean;
  /** Solo finestrino anteriore (furgone) */
  cabinOnly?: boolean;
  /** Barre sul tetto (SUV) */
  roofRails?: boolean;
  /** Due porte: un solo finestrino grande e una maniglia (coupé, cabrio) */
  twoDoor?: boolean;
  /** Senza tetto: solo parabrezza, poggiatesta e capote ripiegata (cabrio) */
  openTop?: boolean;
  /** Cassone posteriore (pick-up) */
  bed?: boolean;
}

const PROFILES: Record<Exclude<BodyType, 'moto' | 'scooter'>, Profile> = {
  suv: { rearX: 14, deckY: 33, rearRoofX: 42, roofY: 16, frontRoofX: 122, hoodX: 151, hoodY: 34, frontX: 188, wheels: [50, 154], wheelR: 15, cladding: true, roofRails: true },
  utilitaria: { rearX: 24, deckY: 36, rearRoofX: 38, roofY: 23, frontRoofX: 116, hoodX: 146, hoodY: 40, frontX: 182, wheels: [52, 150], wheelR: 12 },
  berlina: { rearX: 10, deckY: 42, trunkX: 36, rearRoofX: 64, roofY: 25, frontRoofX: 118, hoodX: 148, hoodY: 42, frontX: 190, wheels: [44, 156], wheelR: 12 },
  station: { rearX: 10, deckY: 37, rearRoofX: 22, roofY: 24, frontRoofX: 120, hoodX: 148, hoodY: 42, frontX: 190, wheels: [44, 156], wheelR: 12 },
  monovolume: { rearX: 16, deckY: 32, rearRoofX: 24, roofY: 15, frontRoofX: 108, hoodX: 152, hoodY: 40, frontX: 186, wheels: [48, 152], wheelR: 13 },
  coupe: { rearX: 12, deckY: 41, trunkX: 30, rearRoofX: 68, roofY: 28, frontRoofX: 114, hoodX: 146, hoodY: 43, frontX: 190, wheels: [44, 156], wheelR: 13, twoDoor: true },
  cabrio: { rearX: 14, deckY: 41, trunkX: 46, rearRoofX: 70, roofY: 28, frontRoofX: 120, hoodX: 140, hoodY: 42, frontX: 188, wheels: [46, 154], wheelR: 12, twoDoor: true, openTop: true },
  pickup: { rearX: 8, deckY: 37, trunkX: 70, rearRoofX: 73, roofY: 18, frontRoofX: 128, hoodX: 151, hoodY: 35, frontX: 190, wheels: [42, 158], wheelR: 15, cladding: true, bed: true },
  furgone: { rearX: 10, deckY: 14, rearRoofX: 12, roofY: 11, frontRoofX: 142, hoodX: 164, hoodY: 38, frontX: 190, wheels: [42, 158], wheelR: 13, cabinOnly: true },
};

const BOTTOM = 66;

function bodyPath(p: Profile): string {
  const [wr, wf] = p.wheels;
  const a = p.wheelR + 3;
  const pts = [
    `M${p.rearX + 4},${BOTTOM}`,
    `Q${p.rearX},${BOTTOM} ${p.rearX},${BOTTOM - 5}`,
    `L${p.rearX},${p.deckY + 4}`,
    `Q${p.rearX},${p.deckY} ${p.rearX + 4},${p.deckY}`,
    p.trunkX ? `L${p.trunkX},${p.deckY - (p.bed ? 0 : 1)}` : '',
    ...(p.openTop
      ? [`L${p.hoodX},${p.hoodY}`]
      : [
          `L${p.rearRoofX},${p.roofY + 2}`,
          `Q${p.rearRoofX + 2},${p.roofY} ${p.rearRoofX + 7},${p.roofY}`,
          `L${p.frontRoofX - 5},${p.roofY}`,
          `Q${p.frontRoofX},${p.roofY} ${p.frontRoofX + 3},${p.roofY + 2}`,
          `L${p.hoodX},${p.hoodY}`,
        ]),
    `L${p.frontX - 8},${p.hoodY + 3}`,
    `Q${p.frontX},${p.hoodY + 5} ${p.frontX},${p.hoodY + 13}`,
    `L${p.frontX},${BOTTOM - 4}`,
    `Q${p.frontX},${BOTTOM} ${p.frontX - 4},${BOTTOM}`,
    `L${wf + a},${BOTTOM}`,
    `A${a},${a} 0 0 0 ${wf - a},${BOTTOM}`,
    `L${wr + a},${BOTTOM}`,
    `A${a},${a} 0 0 0 ${wr - a},${BOTTOM}`,
    'Z',
  ];
  return pts.filter(Boolean).join(' ');
}

/** Finestrini: un poligono per lato, separati dal montante centrale */
function windows(p: Profile): string[] {
  if (p.openTop) {
    // Solo il parabrezza, inclinato sopra il cofano
    const x = p.hoodX, y = p.hoodY;
    return [`M${x - 1},${y} L${x - 15},${y - 15} L${x - 11},${y - 15} L${x + 3},${y} Z`];
  }
  const belt = p.hoodY;
  const top = p.roofY + 3.5;
  // Punto del montante posteriore all'altezza della cintura
  const rearBelt = p.trunkX ? p.trunkX + 6 : p.rearX + (p.rearRoofX - p.rearX) * 0.35 + 6;
  const slopeRear = (p.rearRoofX - rearBelt) / (p.roofY - belt);
  const xRearAt = (y: number) => rearBelt + (y - belt) * slopeRear;
  const slopeFront = (p.hoodX - p.frontRoofX) / (belt - p.roofY);
  const xFrontAt = (y: number) => p.frontRoofX + (y - p.roofY) * slopeFront;
  const front = `M${xFrontAt(top) - 2},${top} L${xFrontAt(belt) - 5},${belt} L${p.cabinOnly ? xFrontAt(top) - 22 : (p.rearRoofX + p.frontRoofX) / 2 + 5},${belt} L${p.cabinOnly ? xFrontAt(top) - 22 : (p.rearRoofX + p.frontRoofX) / 2 + 5},${top} Z`;
  if (p.cabinOnly) return [front];
  if (p.twoDoor) {
    // Finestrino della portiera lungo e piccolo finestrino posteriore
    const q = p.rearRoofX + (p.frontRoofX - p.rearRoofX) * 0.32;
    const door = `M${q + 2},${top} L${xFrontAt(top) - 2},${top} L${xFrontAt(belt) - 5},${belt} L${q + 2},${belt} Z`;
    const quarter = `M${xRearAt(top) + 3},${top} L${q - 1},${top} L${q - 1},${belt} L${xRearAt(belt) + 6},${belt} Z`;
    return [quarter, door];
  }
  const pillar = (p.rearRoofX + p.frontRoofX) / 2;
  const rear = `M${xRearAt(top) + 3},${top} L${pillar - 1},${top} L${pillar - 1},${belt} L${xRearAt(belt) + 3},${belt} Z`;
  return [rear, front];
}

function Wheel({ cx, r, spin }: { cx: number; r: number; spin?: boolean }) {
  const cy = 79 - r;
  return (
    <g>
      <circle cx={cx} cy={cy} r={r} fill="#14171d" />
      <circle cx={cx} cy={cy} r={r * 0.62} fill="#c9ced6" />
      <g className={spin ? 'wheel-spin' : undefined} style={{ transformOrigin: `${cx}px ${cy}px` }}>
        {[0, 72, 144, 216, 288].map((deg) => (
          <rect key={deg} x={cx - 1.2} y={cy - r * 0.58} width={2.4} height={r * 0.5} rx={1} fill="#7d8592" transform={`rotate(${deg} ${cx} ${cy})`} />
        ))}
      </g>
      <circle cx={cx} cy={cy} r={r * 0.18} fill="#5b626e" />
    </g>
  );
}

function Car({ body, color, spin, id }: { body: keyof typeof PROFILES; color: string; spin?: boolean; id: string }) {
  const p = PROFILES[body];
  const path = bodyPath(p);
  const [wr, wf] = p.wheels;
  const doorX = p.twoDoor ? p.rearRoofX + (p.frontRoofX - p.rearRoofX) * 0.32 : (p.rearRoofX + p.frontRoofX) / 2 + 2;
  return (
    <>
      <defs>
        <linearGradient id={`${id}-shine`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#fff" stopOpacity="0.38" />
          <stop offset="0.45" stopColor="#fff" stopOpacity="0.05" />
          <stop offset="1" stopColor="#000" stopOpacity="0.28" />
        </linearGradient>
        <linearGradient id={`${id}-glass`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#3b4a60" />
          <stop offset="1" stopColor="#141b26" />
        </linearGradient>
        <clipPath id={`${id}-clip`}>
          <path d={path} />
        </clipPath>
      </defs>
      <path d={path} fill={color} />
      <path d={path} fill={`url(#${id}-shine)`} />
      {p.cladding && (
        <>
          <rect x="0" y={BOTTOM - 9} width="200" height="11" fill="#1d2129" opacity="0.85" clipPath={`url(#${id}-clip)`} />
        </>
      )}
      {p.roofRails && (
        <rect x={p.rearRoofX + 6} y={p.roofY - 3} width={p.frontRoofX - p.rearRoofX - 16} height="2.4" rx="1.2" fill="#9aa2ae" />
      )}
      {p.bed && (
        <>
          {/* Bordo del cassone e sponda posteriore */}
          <rect x={p.rearX + 1} y={p.deckY - 1.5} width={p.trunkX! - p.rearX - 2} height="3" rx="1.5" fill="#1d2129" opacity="0.8" />
          <path d={`M${p.rearX + 9},${p.deckY + 3} L${p.rearX + 9},${BOTTOM - 10}`} stroke="#000" strokeOpacity="0.25" strokeWidth="1" />
        </>
      )}
      {p.openTop && (
        <>
          {/* Capote ripiegata e poggiatesta */}
          <rect x={p.trunkX! - 14} y={p.deckY - 6} width="22" height="7" rx="3.5" fill="#4a505c" />
          <rect x={p.rearRoofX + 4} y={p.hoodY - 12} width="6" height="11" rx="3" fill="#4a505c" />
          <rect x={p.rearRoofX + 30} y={p.hoodY - 12} width="6" height="11" rx="3" fill="#4a505c" />
          <path d={`M${p.hoodX - 1},${p.hoodY} L${p.hoodX - 15},${p.hoodY - 15}`} stroke="#6b7280" strokeWidth="2.2" strokeLinecap="round" />
        </>
      )}
      {windows(p).map((d) => (
        <path key={d} d={d} fill={`url(#${id}-glass)`} />
      ))}
      {/* Linea della portiera, maniglia e specchietto */}
      {!p.cabinOnly && <path d={`M${doorX},${p.hoodY + 1} L${doorX},${BOTTOM - (p.cladding ? 9 : 3)}`} stroke="#000" strokeOpacity="0.25" strokeWidth="1" />}
      <rect x={doorX + 10} y={p.hoodY + 5} width="7" height="1.8" rx="0.9" fill="#000" opacity="0.3" />
      {!p.cabinOnly && !p.twoDoor && <rect x={doorX - 18} y={p.hoodY + 5} width="7" height="1.8" rx="0.9" fill="#000" opacity="0.3" />}
      <path d={`M${p.hoodX - 7},${p.hoodY - 1} l5,-3 l3,0 l0,3 Z`} fill={color} stroke="#000" strokeOpacity="0.25" strokeWidth="0.6" />
      {/* Fari */}
      <path d={`M${p.frontX - 11},${p.hoodY + 4} L${p.frontX - 1},${p.hoodY + 7} L${p.frontX - 1},${p.hoodY + 10} L${p.frontX - 12},${p.hoodY + 7.5} Z`} fill="#fff4c8" className="headlight" />
      <path d={`M${p.rearX},${p.deckY + 3} L${p.rearX + 7},${p.deckY + 2.5} L${p.rearX + 7},${p.deckY + 7} L${p.rearX},${p.deckY + 7.5} Z`} fill="#e0303a" />
      <Wheel cx={wr} r={p.wheelR} spin={spin} />
      <Wheel cx={wf} r={p.wheelR} spin={spin} />
    </>
  );
}

function Moto({ color, spin, scooter }: { color: string; spin?: boolean; scooter?: boolean }) {
  if (scooter) {
    return (
      <>
        {/* Scocca posteriore, pedana, scudo anteriore */}
        <path d="M42,60 Q38,42 58,39 L104,39 Q112,40 110,50 L106,60 Z" fill={color} />
        <path d="M104,55 L130,55 L130,62 L100,62 Z" fill={color} />
        <path d="M104,55 L130,55 L130,62 L100,62 Z" fill="#000" opacity="0.25" />
        <path d="M126,62 Q124,40 134,26 L142,21 L147,25 Q137,40 137,62 Z" fill={color} />
        <path d="M42,60 Q38,42 58,39 L104,39 Q112,40 110,50 L106,60 Z" fill="url(#none)" stroke="#000" strokeOpacity="0.15" />
        <path d="M54,39 Q56,31 70,31 L98,31 Q107,31 105,39 Z" fill="#1b1f27" />
        <path d="M143,22 L148,11" stroke="#1b1f27" strokeWidth="3" strokeLinecap="round" />
        <path d="M139,11 L157,11" stroke="#1b1f27" strokeWidth="3" strokeLinecap="round" />
        <path d="M145,26 L152,62" stroke="#8b93a0" strokeWidth="3" strokeLinecap="round" />
        <circle cx="146" cy="17" r="2.6" fill="#fff4c8" className="headlight" />
        <path d="M41,47 L46,46 L46,52 L41,53 Z" fill="#e0303a" />
        <Wheel cx={52} r={12} spin={spin} />
        <Wheel cx={152} r={12} spin={spin} />
      </>
    );
  }
  return (
    <>
      <path d="M46,63 L86,40 L130,40 L154,62" stroke="#2a2f38" strokeWidth="4" fill="none" strokeLinejoin="round" />
      <path d="M84,36 Q92,24 112,26 L130,30 Q134,38 126,44 L96,46 Z" fill={color} />
      <path d="M58,40 Q66,32 86,34 L90,40 L62,44 Z" fill="#1b1f27" />
      <path d="M96,46 L124,46 L118,60 L100,60 Z" fill="#3a404b" />
      <path d="M130,30 L142,24 L150,26" stroke="#1b1f27" strokeWidth="3" strokeLinecap="round" fill="none" />
      <path d="M142,24 L156,62" stroke="#8b93a0" strokeWidth="3.5" strokeLinecap="round" />
      <path d="M138,30 Q148,26 152,34 L146,38 Z" fill={color} />
      <circle cx="150" cy="33" r="2.6" fill="#fff4c8" className="headlight" />
      <path d="M60,44 L50,46 L50,50 L58,49 Z" fill="#e0303a" />
      <Wheel cx={46} r={16} spin={spin} />
      <Wheel cx={156} r={16} spin={spin} />
    </>
  );
}

/** Disegno del veicolo nel colore scelto */
export function CarArt({ body, color, spin, className }: { body: BodyType; color: string; spin?: boolean; className?: string }) {
  const id = useId().replace(/:/g, '');
  return (
    <svg className={className} viewBox="0 0 200 90" role="img" aria-label="Disegno del veicolo">
      <ellipse cx="100" cy="80" rx="88" ry="4" fill="#000" opacity="0.35" />
      {body === 'moto' || body === 'scooter' ? (
        <Moto color={color} spin={spin} scooter={body === 'scooter'} />
      ) : (
        <Car body={body} color={color} spin={spin} id={id} />
      )}
    </svg>
  );
}
