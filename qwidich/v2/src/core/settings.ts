import type { BroomId } from "../sim/brooms";
import { STORAGE_KEYS } from "../sim/constants";

export type Settings = {
  sensitivity: number;
  invertY: boolean;
  reduceMotion: boolean;
};

export type PlayerProfile = {
  points: number;
  ownedBrooms: BroomId[];
  equippedBroom: BroomId;
  totalRings: number;
  totalOrbs: number;
};

export const defaultSettings: Settings = {
  sensitivity: 1,
  invertY: false,
  reduceMotion: false,
};

export const defaultProfile: PlayerProfile = {
  points: 0,
  ownedBrooms: ["comet260"],
  equippedBroom: "comet260",
  totalRings: 0,
  totalOrbs: 0,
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

const VALID_BROOMS = new Set<BroomId>(["comet260", "nimbus2000", "nimbus2001", "firebolt"]);

export function loadProfile(): PlayerProfile {
  const raw = read(STORAGE_KEYS.profile);
  if (!raw) return { ...defaultProfile, ownedBrooms: [...defaultProfile.ownedBrooms] };
  try {
    const parsed = JSON.parse(raw) as Partial<PlayerProfile>;
    const owned = Array.isArray(parsed.ownedBrooms)
      ? parsed.ownedBrooms.filter((b): b is BroomId => VALID_BROOMS.has(b as BroomId))
      : [];
    if (!owned.includes("comet260")) owned.unshift("comet260");
    const equipped =
      parsed.equippedBroom && owned.includes(parsed.equippedBroom) ? parsed.equippedBroom : "comet260";
    return {
      points: typeof parsed.points === "number" && parsed.points >= 0 ? Math.floor(parsed.points) : 0,
      ownedBrooms: owned,
      equippedBroom: equipped,
      totalRings: typeof parsed.totalRings === "number" ? Math.max(0, parsed.totalRings) : 0,
      totalOrbs: typeof parsed.totalOrbs === "number" ? Math.max(0, parsed.totalOrbs) : 0,
    };
  } catch {
    return { ...defaultProfile, ownedBrooms: [...defaultProfile.ownedBrooms] };
  }
}

export function saveProfile(profile: PlayerProfile): void {
  write(STORAGE_KEYS.profile, JSON.stringify(profile));
}
