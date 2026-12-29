import { createStore, disk } from './store';

export interface Settings {
  /** ISO country used for streaming availability, certificates and cinema dates. */
  region: string;
  /** TMDB ids of the streaming services the user pays for. */
  services: number[];
  effects: 'auto' | 'full' | 'lite';
}

const KEY = 'wl:settings';

// Time zone says where someone is; browser language often doesn't (en-US is the default everywhere).
const ZONES: Record<string, string> = {
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Europe/London': 'GB', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE',
  'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR',
  'Asia/Singapore': 'SG', 'Asia/Dubai': 'AE', 'Asia/Jakarta': 'ID', 'Asia/Manila': 'PH', 'Australia/Sydney': 'AU',
  'Australia/Melbourne': 'AU', 'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Sao_Paulo': 'BR',
  'America/Mexico_City': 'MX',
};

const guessRegion = () =>
  ZONES[Intl.DateTimeFormat().resolvedOptions().timeZone] ?? navigator.language.match(/-([A-Z]{2})\b/)?.[1] ?? 'US';

export const settings = createStore<Settings>({
  region: guessRegion(),
  services: [],
  effects: 'auto',
  ...disk.read<Partial<Settings>>(KEY),
});

export const updateSettings = (patch: Partial<Settings>) => {
  settings.set({ ...settings.get(), ...patch });
  disk.write(KEY, settings.get());
};

export const toggleService = (id: number) => {
  const { services } = settings.get();
  updateSettings({ services: services.includes(id) ? services.filter((s) => s !== id) : [...services, id] });
};

const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
export const regionName = (code: string) => regionNames.of(code) ?? code;
