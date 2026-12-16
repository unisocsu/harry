import { STORAGE_KEYS } from "../sim/constants";
import { defaultProfile, sanitizeProfile, type Profile } from "../sim/brooms";

const KEY = STORAGE_KEYS.profile;

export function loadProfile(): Profile {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return defaultProfile();
    return sanitizeProfile(JSON.parse(raw) as unknown);
  } catch {
    return defaultProfile();
  }
}

export function saveProfile(p: Profile): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* מצב פרטי / דפדפן חוסם — פשוט מתעלמים */
  }
}
