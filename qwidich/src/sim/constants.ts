/**
 * כל המספרים של המשחק במקום אחד. אין קסם־מספרים בקוד.
 * הערכים הם נקודת פתיחה לאיזון — לא תורה מסיני.
 */

export const PITCH = {
  /** אורך המגרש (ציר Z) */
  length: 90,
  /** רוחב המגרש (ציר X) */
  width: 50,
  /** תקרת אוויר דק */
  ceiling: 25,
  /** גובה מינימלי מעל הקרקע */
  minHeight: 0.9,
  /** קו השער */
  goalZ: 44.4,
  goalRingRadius: 1.2,
  goalRingHeights: [1.5, 3.0, 4.5],
  goalRingSpread: 6,
} as const;

export const FLIGHT = {
  /** האצה קדימה (מ'/שנ'²) */
  accel: 30,
  /** האטה אקטיבית עם S */
  brake: 32,
  /** מהירות שיוט מקסימלית */
  maxSpeed: 24,
  /** תקרת מהירות בבוסט */
  boostSpeed: 34,
  /** האצה נוספת בבוסט */
  boostAccel: 46,
  /** גרר בסיסי (1/שנ') */
  drag: 0.22,
  /** גרר כשמשחררים מצערת */
  idleDrag: 0.85,
  /** קצב פנייה מקסימלי (רד/שנ') */
  turnRate: 2.5,
  /** פנייה נהיית רחבה יותר ככל שמהירים */
  turnFalloff: 0.026,
  /** כוח משיכה */
  gravity: 11,
  /** מהירות שממנה הכנפיים "נושאות" — מבטל כבידה */
  liftSpeed: 13.5,
  /** דחף אנכי */
  climbAccel: 32,
  descendAccel: 22,
  /** מגבלת מהירות אנכית */
  verticalMax: 10,
  /** השהיית מצלמה/בנק */
  bankMax: 0.62,
  bankDamp: 7,

  energyMax: 100,
  energyRegen: 18,
  energyRegenDelay: 0.6,
  boostCost: 40,
  boostDuration: 1.5,
  barrelCost: 30,
  barrelDuration: 0.35,
  barrelCooldown: 3,
  barrelBurst: 11,
  climbCostPerSec: 10,

  wallRestitution: 0.34,
  playerRadius: 0.8,
  maxPitch: 1.15,
} as const;

/** העולם הפתוח שסביב המגרש — טיסה חופשית בלבד (בסלאלום נשארים בין קירות המגרש). */
export const WORLD = {
  /** חצי אורך הצלע של העולם (מטרים). העולם הוא ריבוע ±halfSize. */
  halfSize: 330,
  /** תקרת גובה בטיסה חופשית */
  ceiling: 95,
  /** גובה פני המים של האגם השחור */
  waterLevel: 0.2,
} as const;

export const SLALOM = {
  /** רדיוס טבעת (ויזואלי) */
  ringRadius: 4.0,
  /** רדיוס פגיעה — קצת נדיב יותר */
  hitRadius: 4.35,
  /** כמה מטרים לפני הטבעת הראשונה נולדים */
  spawnBack: 18,
  medals: { gold: 28, silver: 40, bronze: 60 },
} as const;

export const CAMERA = {
  chaseDistance: 7.2,
  chaseHeight: 2.3,
  chaseDamp: 7,
  lookDamp: 12,
  fovBase: 78,
  fovMax: 100,
  ballDistance: 9.5,
  ballHeight: 3.1,
} as const;

export const STORAGE_KEYS = {
  bestSlalom: "qwidich.best.slalom",
  settings: "qwidich.settings.v1",
  discovered: "qwidich.discovered.v1",
  profile: "qwidich.profile.v1",
} as const;
