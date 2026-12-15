import { STORAGE_KEYS } from "../sim/constants";
import { LANDMARK_IDS, type LandmarkId } from "../sim/landmarks";

export type Settings = {
  sensitivity: number;
  invertY: boolean;
  reduceMotion: boolean;
};

export const defaultSettings: Settings = {
  sensitivity: 1,
  invertY: false,
  reduceMotion: false,
};

function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string): void {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* מצב פרטי / דפדפן חוסם — פשוט מתעלמים */
  }
}

export function loadSettings(): Settings {
  const raw = read(STORAGE_KEYS.settings);
  if (!raw) return { ...defaultSettings };
  try {
    const parsed = JSON.parse(raw) as Partial<Settings>;
    return {
      sensitivity:
        typeof parsed.sensitivity === "number" ? Math.min(2, Math.max(0.3, parsed.sensitivity)) : 1,
      invertY: parsed.invertY === true,
      reduceMotion: parsed.reduceMotion === true,
    };
  } catch {
    return { ...defaultSettings };
  }
}

export function saveSettings(settings: Settings): void {
  write(STORAGE_KEYS.settings, JSON.stringify(settings));
}

export function loadBestSlalom(): number | null {
  const raw = read(STORAGE_KEYS.bestSlalom);
  const value = raw === null ? NaN : Number(raw);
  return Number.isFinite(value) && value > 0 ? value : null;
}

export function saveBestSlalom(time: number): void {
  write(STORAGE_KEYS.bestSlalom, String(time));
}

export function loadDiscovered(): LandmarkId[] {
  const raw = read(STORAGE_KEYS.discovered);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (id): id is LandmarkId =>
        typeof id === "string" && (LANDMARK_IDS as string[]).includes(id),
    );
  } catch {
    return [];
  }
}

export function saveDiscovered(ids: LandmarkId[]): void {
  write(STORAGE_KEYS.discovered, JSON.stringify(ids));
}
