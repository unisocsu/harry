import { v3, type Vec3 } from "./math";

/**
 * מקומות העניין בעולם הפתוח שסביב המגרש.
 * הנתונים כאן טהורים (בלי Three.js) — הם משמשים גם לגילוי בסימולציה,
 * גם למפה וגם למיקום התוויות והמודלים ברינדור.
 */

export type LandmarkId =
  | "castle"
  | "lake"
  | "forest"
  | "hogsmeade"
  | "willow"
  | "hagrid"
  | "owlery"
  | "greenhouses"
  | "station"
  | "shrieking";

export type Landmark = {
  id: LandmarkId;
  /** שם בעברית */
  name: string;
  /** מיקום במפה (y לא בשימוש לגילוי) */
  pos: Vec3;
  /** רדיוס גילוי (XZ) — טיסה מעל או ליד מסמנת את המקום כנמצא */
  radius: number;
  /** גובה התווית המרחפת מעל המקום */
  labelY: number;
  /** צבע במפה */
  color: number;
};

export const LANDMARKS: Landmark[] = [
  { id: "castle", name: "טירת הוגוורטס", pos: v3(-42, 0, -224), radius: 66, labelY: 90, color: 0xdfe6ff },
  { id: "lake", name: "האגם השחור", pos: v3(48, 0, -140), radius: 58, labelY: 16, color: 0x5b9be6 },
  { id: "forest", name: "היער האסור", pos: v3(-165, 0, 45), radius: 68, labelY: 34, color: 0x4aa36a },
  { id: "hogsmeade", name: "הוגסמיד", pos: v3(108, 0, 186), radius: 44, labelY: 24, color: 0xf0b45f },
  { id: "willow", name: "הערבה המפליקה", pos: v3(-52, 0, 24), radius: 13, labelY: 19, color: 0xa47d54 },
  { id: "hagrid", name: "הצריף של האגריד", pos: v3(-74, 0, 44), radius: 14, labelY: 17, color: 0xffa94d },
  { id: "owlery", name: "מגדל הינשופים", pos: v3(92, 0, 24), radius: 17, labelY: 46, color: 0xc3cdf0 },
  { id: "greenhouses", name: "החממות", pos: v3(-100, 0, -152), radius: 24, labelY: 14, color: 0x8fe6c4 },
  { id: "station", name: "תחנת הוגסמיד", pos: v3(196, 0, 208), radius: 28, labelY: 17, color: 0xf07060 },
  { id: "shrieking", name: "הצריף המיילל", pos: v3(168, 0, 128), radius: 18, labelY: 29, color: 0xa9b0d8 },
];

export const LANDMARK_IDS: LandmarkId[] = LANDMARKS.map((l) => l.id);

export function getLandmark(id: LandmarkId): Landmark {
  const found = LANDMARKS.find((l) => l.id === id);
  if (!found) throw new Error(`Unknown landmark: ${id}`);
  return found;
}

/** המקום הקרוב ביותר (לפי מרחק אופקי). אפשר לסנן (למשל רק כאלה שטרם התגלו). */
export function nearestLandmark(
  pos: Vec3,
  filter?: (landmark: Landmark) => boolean,
): { landmark: Landmark; dist: number } {
  let best: { landmark: Landmark; dist: number } | null = null;
  for (const landmark of LANDMARKS) {
    if (filter && !filter(landmark)) continue;
    const dist = Math.hypot(pos.x - landmark.pos.x, pos.z - landmark.pos.z);
    if (!best || dist < best.dist) best = { landmark, dist };
  }
  // הרשימה לא ריקה (עשר נקודות) — אבל TypeScript לא יודע את זה
  return best ?? { landmark: LANDMARKS[0] as Landmark, dist: Infinity };
}
