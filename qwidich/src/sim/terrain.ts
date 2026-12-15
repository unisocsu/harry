import { PITCH, WORLD } from "./constants";
import type { FlightBounds } from "./entities/player";

/**
 * תבליט השטח של העולם הפתוח — פונקציה טהורה, בלי Three.js.
 * אותה פונקציה משמשת גם לפיזיקת הרצפה (sim) וגם לבניית רשת השטח (render),
 * כך שמה שרואים הוא בדיוק מה שמרגישים.
 */

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** smoothstep שעובד גם כשהקצוות הפוכים (e0 > e1) */
export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

export const CASTLE_HILL = { x: -42, z: -224, radius: 72, height: 25, plateau: 0.42 } as const;
export const OWLERY_HILL = { x: 92, z: 24, radius: 30, height: 11 } as const;
export const SHACK_HILL = { x: 168, z: 128, radius: 32, height: 9 } as const;

/** האגם השחור — אליפסה בין המגרש לטירה */
export const LAKE = { x: 48, z: -140, rx: 78, rz: 44, level: WORLD.waterLevel } as const;

/** 1 בדיוק על קו החוף, קטן מ-1 בתוך האגם, גדול מ-1 ביבשה */
export function lakeDistance(x: number, z: number): number {
  const dx = (x - LAKE.x) / LAKE.rx;
  const dz = (z - LAKE.z) / LAKE.rz;
  return Math.hypot(dx, dz);
}

/** 0 = אזור מיושר (מגרש, כפר, תחנה, חממות), 1 = גבעות חופשיות */
function flattenMask(x: number, z: number): number {
  let m = 1;
  // מגרש הקווידיץ' והסביבה הקרובה — מישור מוחלט
  const dPitch = Math.max(Math.abs(x), Math.abs(z));
  m = Math.min(m, smoothstep(56, 108, dPitch));
  // הוגסמיד
  m = Math.min(m, smoothstep(54, 90, Math.hypot(x - 108, z - 186)));
  // תחנת הוגסמיד
  m = Math.min(m, smoothstep(36, 62, Math.hypot(x - 196, z - 208)));
  // החממות
  m = Math.min(m, smoothstep(24, 46, Math.hypot(x + 100, z + 152)));
  return m;
}

function hill(x: number, z: number, h: { x: number; z: number; radius: number; height: number }, plateau = 0): number {
  const d = Math.hypot(x - h.x, z - h.z);
  const core = h.radius * plateau;
  return h.height * (1 - smoothstep(core, h.radius, d));
}

/** גובה הקרקע (בלי פני המים) בנקודה x,z */
export function groundHeight(x: number, z: number): number {
  const dLake = lakeDistance(x, z);

  // הרי הגבול — גבוהים יותר ככל שמתקרבים לקצה העולם, עם פסגות ועמקים מתחלפים
  const edge = Math.min(1.15, Math.max(Math.abs(x), Math.abs(z)) / WORLD.halfSize);
  const peaks =
    0.95 +
    0.27 * Math.sin(x * 0.034 + 0.6) * Math.sin(z * 0.039 - 0.9) +
    0.11 * Math.sin((x - z) * 0.06 + 0.4);
  const border = 54 * Math.pow(smoothstep(0.68, 1.05, edge), 1.5) * peaks;

  // גבעות מתגלגלות עדינות
  const roll =
    2.4 * Math.sin(x * 0.035 + 0.8) * Math.cos(z * 0.031 - 0.5) +
    1.7 * Math.sin((x - z) * 0.021 + 0.4) +
    1.1 * Math.sin((x + z) * 0.014);

  const lakeMask = smoothstep(0.82, 1.18, dLake);
  let h = border + roll * flattenMask(x, z) * lakeMask;

  // גבעות מיוחדות
  h += hill(x, z, CASTLE_HILL, CASTLE_HILL.plateau);
  h += hill(x, z, OWLERY_HILL);
  h += hill(x, z, SHACK_HILL);

  // אגן האגם — צולל מתחת לפני המים
  if (dLake < 1) {
    h = lerp(h, -9, smoothstep(1.0, 0.58, dLake));
  }
  return h;
}

/** גובה פני השטח שהשחקן מרגיש: קרקע או פני המים, לפי הגבוה */
export function surfaceHeight(x: number, z: number): number {
  return Math.max(0, groundHeight(x, z));
}

/** גבולות הטיסה במצב חופשי — כל העולם הפתוח, עם רצפה שעוקבת אחרי השטח */
export const FREE_BOUNDS: FlightBounds = {
  halfW: WORLD.halfSize,
  halfL: WORLD.halfSize,
  ceiling: WORLD.ceiling,
  minHeight: PITCH.minHeight,
  floor: (x: number, z: number) => surfaceHeight(x, z) + PITCH.minHeight,
};
