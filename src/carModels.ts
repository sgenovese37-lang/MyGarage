import type { Vehicle, VehicleType } from './types';

export const BODY_TYPES = {
  suv: 'SUV',
  utilitaria: 'Utilitaria',
  berlina: 'Berlina',
  station: 'Station wagon',
  monovolume: 'Monovolume',
  coupe: 'Coupé',
  cabrio: 'Cabrio',
  pickup: 'Pick-up',
  furgone: 'Furgone',
  moto: 'Moto',
  scooter: 'Scooter',
} as const;
export type BodyType = keyof typeof BODY_TYPES;

export const CAR_COLORS = [
  { id: 'bianco', label: 'Bianco', hex: '#e9edf2' },
  { id: 'argento', label: 'Argento', hex: '#aab2bd' },
  { id: 'grigio', label: 'Grigio', hex: '#5d6673' },
  { id: 'nero', label: 'Nero', hex: '#23272f' },
  { id: 'rosso', label: 'Rosso', hex: '#d6303a' },
  { id: 'blu', label: 'Blu', hex: '#2f6bd8' },
  { id: 'verde', label: 'Verde', hex: '#2f8f5b' },
  { id: 'arancione', label: 'Arancione', hex: '#ff6a3d' },
  { id: 'giallo', label: 'Giallo', hex: '#f2c230' },
  { id: 'marrone', label: 'Marrone', hex: '#8a5a3c' },
] as const;
export const DEFAULT_COLOR = '#aab2bd';

// Parole chiave dei modelli più diffusi in Italia (cercate come parole intere nel nome)
const KEYWORDS: [BodyType, string[]][] = [
  ['scooter', ['sh', 'beverly', 'liberty', 'vespa', 'tmax', 't-max', 'xmax', 'x-max', 'nmax', 'pcx', 'agility', 'people', 'medley', 'burgman', 'forza', 'kymco', 'piaggio', 'scooter', 'zip', 'typhoon', 'x10', 'mp3']],
  // Prima le versioni particolari: "Fiat 500 Cabrio" è una cabrio, non un'utilitaria
  ['cabrio', ['cabrio', 'cabriolet', 'spider', 'spyder', 'roadster', 'mx-5', 'miata', 'boxster', 'z4', 'barchetta', 'convertible', 'decappottabile', 'slk', 'classe slk', 'tt roadster']],
  ['pickup', ['hilux', 'ranger', 'l200', 'navara', 'd-max', 'dmax', 'amarok', 'pick-up', 'pickup', 'gladiator', 'tundra', 'tacoma', 'f-150', 'raptor', 'titan', 'fullback', 'musso', 'grenadier', 'cybertruck', 'bt-50', 'x-class', 'alaskan']],
  ['coupe', ['coupe', 'coupé', 'brz', 'gr86', 'gt86', 'supra', 'mustang', 'camaro', 'corvette', '911', 'cayman', 'rcz', 'tt', 'scirocco', 'serie 4', 'serie 8', 'classe cle', 'gr yaris', 'alpine', 'a110', 'giulietta sprint', '4c', 'nissan z', '370z', '350z', 'gt-r', 'gtr', 'huracan', 'ferrari', 'f8', 'amg gt', 'r8', 'i8', 'm4']],
  ['station', ['sw', 'variant', 'touring', 'avant', 'station', 'wagon', 'estate', 'sportswagon', 'sports tourer', 'kombi', 'break', 'tourer', 'combi']],
  ['furgone', ['ducato', 'transit', 'sprinter', 'daily', 'doblo', 'doblò', 'berlingo', 'partner', 'kangoo', 'vito', 'trafic', 'master', 'boxer', 'jumper', 'caddy', 'transporter', 'fiorino', 'qubo', 'rifter', 'furgone', 'van']],
  ['monovolume', ['multipla', 'zafira', 'touran', 'sharan', 'galaxy', 's-max', 'c-max', 'scenic', 'espace', 'picasso', 'meriva', 'carens', 'alhambra', 'classe b', 'serie 2 active', 'serie 2 gran tourer', 'monovolume']],
  ['suv', ['2008', '3008', '5008', '4008', 'qashqai', 'juke', 'x-trail', 'tiguan', 't-roc', 't-cross', 'taigo', 'touareg', 'id.4', 'rav4', 'rav 4', 'c-hr', 'chr', 'yaris cross', 'tucson', 'kona', 'santa fe', 'bayon', 'sportage', 'niro', 'stonic', 'sorento', 'kuga', 'puma', 'ecosport', 'duster', 'jogger', 'captur', 'arkana', 'austral', 'kadjar', 'stelvio', 'tonale', 'compass', 'renegade', 'avenger', 'cherokee', 'wrangler', '500x', '600', 'ateca', 'arona', 'tarraco', 'formentor', 'karoq', 'kodiaq', 'kamiq', 'enyaq', 'q2', 'q3', 'q4', 'q5', 'q7', 'q8', 'x1', 'x2', 'x3', 'x4', 'x5', 'x6', 'gla', 'glb', 'glc', 'gle', 'xc40', 'xc60', 'xc90', 'ex30', 'evoque', 'velar', 'discovery', 'defender', 'macan', 'cayenne', 'c5 aircross', 'c3 aircross', 'grandland', 'mokka', 'crossland', 'frontera', 'cx-30', 'cx-5', 'cx-60', 'vitara', 's-cross', 'jimny', 'outlander', 'eclipse cross', 'asx', 'tivoli', 'korando', 'mg zs', 'zs', 'hs', 'sandero stepway', 'suv']],
  ['berlina', ['508', '407', 'passat', 'arteon', 'giulia', 'a4', 'a6', 'a8', 'serie 3', 'serie 5', 'classe c', 'classe e', 'cla', 'model 3', 'model s', 'insignia', 'mondeo', 'octavia', 'superb', 'camry', 'accord', 'c5', 'talisman', 'ghibli', 'tipo 4 porte', 'berlina']],
  ['utilitaria', ['panda', '500', 'ypsilon', 'punto', 'tipo', 'clio', 'twingo', 'zoe', 'megane', 'polo', 'golf', 'up', 'id.3', 'yaris', 'aygo', 'corolla', 'fiesta', 'focus', 'corsa', 'astra', 'adam', '108', '207', '208', '308', 'c1', 'c3', 'c4', 'ds3', 'i10', 'i20', 'i30', 'picanto', 'rio', 'ceed', 'sandero', 'spring', 'micra', 'note', 'leaf', 'swift', 'ignis', 'baleno', 'jazz', 'civic', 'mazda2', 'mazda3', 'mini', 'serie 1', 'a1', 'a3', 'classe a', 'fabia', 'scala', 'ibiza', 'leon', 'mito', 'giulietta', 'smart', 'fortwo', 'mg4', 'dolphin', 'utilitaria']],
];

/** Carrozzeria dedotta dal nome del modello e dal tipo di veicolo */
export function bodyFromName(name: string, type: VehicleType): BodyType {
  const n = ` ${name.toLowerCase().replace(/[^\p{L}\p{N}.\- ]+/gu, ' ').replace(/\s+/g, ' ')} `;
  const has = (k: string) => n.includes(` ${k} `);
  if (type === 'moto') return KEYWORDS[0][1].some(has) ? 'scooter' : 'moto';
  for (const [body, words] of KEYWORDS) {
    if (body === 'scooter') continue;
    if (words.some(has)) return body;
  }
  return type === 'altro' ? 'furgone' : 'utilitaria';
}

export const vehicleBody = (v: Pick<Vehicle, 'body' | 'name' | 'type'>): BodyType => v.body ?? bodyFromName(v.name, v.type);
export const vehicleColor = (v: Pick<Vehicle, 'color'>): string => v.color ?? DEFAULT_COLOR;
