type P = { size?: number };
const base = (size: number) => ({
  width: size, height: size, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor',
  strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const, 'aria-hidden': true,
});

export const CarIcon = ({ size = 28 }: P) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden fill="currentColor">
    <path d="M5.2 10.3 6.6 6.9A2 2 0 0 1 8.5 5.6h7a2 2 0 0 1 1.9 1.3l1.4 3.4A2 2 0 0 1 20 12.2V17a1 1 0 0 1-1 1h-1.5a1 1 0 0 1-1-1v-1h-9v1a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-4.8a2 2 0 0 1 1.2-1.9Zm2-.3h9.6l-1.1-2.7a.8.8 0 0 0-.7-.5H9a.8.8 0 0 0-.7.5ZM7 14a1.3 1.3 0 1 0 0-2.6A1.3 1.3 0 0 0 7 14Zm10 0a1.3 1.3 0 1 0 0-2.6 1.3 1.3 0 0 0 0 2.6Z" />
  </svg>
);
export const HomeIcon = ({ size = 24 }: P) => (
  <svg {...base(size)}><path d="M4 10.5 12 4l8 6.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" /><path d="M9 16h6" /></svg>
);
export const CalendarIcon = ({ size = 24 }: P) => (
  <svg {...base(size)}><rect x="4" y="5.5" width="16" height="14.5" rx="2" /><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" /></svg>
);
export const CoinsIcon = ({ size = 24 }: P) => (
  <svg {...base(size)}>
    <ellipse cx="14" cy="6.5" rx="6" ry="2.5" /><path d="M8 6.5v3c0 1.4 2.7 2.5 6 2.5s6-1.1 6-2.5v-3" />
    <path d="M20 9.5v3c0 1.2-2 2.2-4.6 2.4" /><ellipse cx="9" cy="14.5" rx="5" ry="2.2" />
    <path d="M4 14.5v3c0 1.2 2.2 2.2 5 2.2s5-1 5-2.2v-3" />
  </svg>
);
export const FileIcon = ({ size = 24 }: P) => (
  <svg {...base(size)}><path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z" /><path d="M14 3.5v5h5M9 13h6M9 16.5h6" /></svg>
);
export const BellIcon = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M6 16.5V11a6 6 0 0 1 12 0v5.5l1.5 2h-15z" /><path d="M10 20.5a2 2 0 0 0 4 0" /></svg>
);
export const PlusIcon = ({ size = 22 }: P) => (
  <svg {...base(size)} strokeWidth={2.4}><path d="M12 5v14M5 12h14" /></svg>
);
export const FuelIcon = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M5 20V5a1.5 1.5 0 0 1 1.5-1.5h6A1.5 1.5 0 0 1 14 5v15M4 20h11M7 8h4" /><path d="M14 10h2a1.5 1.5 0 0 1 1.5 1.5V16a1.5 1.5 0 0 0 3 0V8l-3-3" /></svg>
);
export const CameraIcon = ({ size = 22 }: P) => (
  <svg {...base(size)}><path d="M4 8.5A1.5 1.5 0 0 1 5.5 7h2l1.5-2h6l1.5 2h2A1.5 1.5 0 0 1 20 8.5v9a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17.5z" /><circle cx="12" cy="12.5" r="3.5" /></svg>
);

export const SearchIcon = ({ size = 20 }: P) => (
  <svg {...base(size)}><circle cx="11" cy="11" r="6.5" /><path d="m16 16 4 4" /></svg>
);
export const AlertIcon = ({ size = 21 }: P) => (
  <svg {...base(size)}><path d="M12 4 21 19.5H3z" /><path d="M12 10v4.2M12 17h.01" /></svg>
);
export const ClipIcon = ({ size = 20 }: P) => (
  <svg {...base(size)}><path d="m20 11.5-7.8 7.8a5 5 0 0 1-7-7l8-8a3.3 3.3 0 0 1 4.7 4.7l-8 8a1.7 1.7 0 0 1-2.4-2.4l7.3-7.3" /></svg>
);
export const CloseIcon = ({ size = 20 }: P) => (
  <svg {...base(size)} strokeWidth={2.2}><path d="M6 6l12 12M18 6 6 18" /></svg>
);
export const UploadIcon = ({ size = 20 }: P) => (
  <svg {...base(size)}><path d="M12 15.5V4.5M7.5 9 12 4.5 16.5 9" /><path d="M4.5 15v3a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-3" /></svg>
);
export const ParkingIcon = ({ size = 21 }: P) => (
  <svg {...base(size)}><rect x="4" y="4" width="16" height="16" rx="4" /><path d="M10 16.5v-9h3a2.8 2.8 0 0 1 0 5.6h-3" /></svg>
);
export const EuroIcon = ({ size = 21 }: P) => (
  <svg {...base(size)}><path d="M17 6.5A6.5 6.5 0 1 0 17 17.5M5 10.5h8M5 13.5h8" /></svg>
);

export const LockIcon = ({ size = 22 }: P) => (
  <svg {...base(size)}><rect x="5" y="10.5" width="14" height="10" rx="2.2" /><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5M12 14.5v2" /></svg>
);
export const PenIcon = ({ size = 20 }: P) => (
  <svg {...base(size)}><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z" /><path d="m13.5 6.5 4 4" /></svg>
);
export const CheckCircleIcon = ({ size = 22 }: P) => (
  <svg {...base(size)}><circle cx="12" cy="12" r="8.5" /><path d="M8.3 12.2l2.5 2.5 4.9-5" /></svg>
);
export const GearIcon = ({ size = 21 }: P) => (
  <svg {...base(size)} strokeWidth={1.9}>
    <path d="M10.3 3.4h3.4l.5 2.3a6.8 6.8 0 0 1 1.7 1l2.2-.8 1.7 2.9-1.7 1.6a6.9 6.9 0 0 1 0 2l1.7 1.6-1.7 2.9-2.2-.8a6.8 6.8 0 0 1-1.7 1l-.5 2.3h-3.4l-.5-2.3a6.8 6.8 0 0 1-1.7-1l-2.2.8-1.7-2.9 1.7-1.6a6.9 6.9 0 0 1 0-2L4.3 8.8 6 5.9l2.2.8a6.8 6.8 0 0 1 1.7-1z" />
    <circle cx="12" cy="12" r="2.8" />
  </svg>
);

/** Icona della categoria di spesa */
export function CategoryIcon({ category }: { category: string }) {
  switch (category) {
    case 'Rifornimento': return <FuelIcon size={21} />;
    case 'Assicurazione': return <KindIcon kind="assicurazione" />;
    case 'Bollo': return <KindIcon kind="bollo" />;
    case 'Revisione': return <KindIcon kind="revisione" />;
    case 'Pedaggi e parcheggi': return <ParkingIcon />;
    case 'Manutenzione': return <KindIcon kind="manutenzione" />;
    default: return <EuroIcon />;
  }
}

/** Icona del tipo di scadenza */
export function KindIcon({ kind, size = 21 }: { kind?: string; size?: number }) {
  const p = base(size);
  switch (kind) {
    case 'assicurazione': return <svg {...p}><path d="M12 3l7 3v5c0 4.5-3 8-7 10-4-2-7-5.5-7-10V6z" /></svg>;
    case 'revisione': return <svg {...p}><circle cx="12" cy="12" r="8.5" /><path d="M8.5 12.2l2.3 2.3 4.7-4.8" /></svg>;
    case 'bollo': return <svg {...p}><path d="M14 3.5H7a2 2 0 0 0-2 2v13a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8.5z" /><path d="M14 3.5v5h5M9 13h6M9 16.5h4" /></svg>;
    case 'gomme_inverno':
    case 'gomme_estate': return <svg {...p}><circle cx="12" cy="12" r="8.5" /><circle cx="12" cy="12" r="3.5" /><path d="M12 3.5v5M12 15.5v5M3.5 12h5M15.5 12h5" /></svg>;
    default: return <svg {...p}><path d="M14.5 6.5a4 4 0 0 0-5.3 5.2L4 17l3 3 5.3-5.2a4 4 0 0 0 5.2-5.3l-2.4 2.4-2.5-.5-.5-2.5z" /></svg>;
  }
}
