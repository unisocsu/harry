import { PITCH, SLALOM } from "./constants";
import { clamp, cross, dot, length, lerpV, normalize, sub, v3, type Vec3 } from "./math";

export type SlalomRing = {
  index: number;
  pos: Vec3;
  /** כיוון הטיסה דרך הטבעת */
  normal: Vec3;
  radius: number;
  passed: boolean;
};

/**
 * מסלול הסלאלום — לופ של 10 טבעות מעל המגרש.
 * כל נקודה נבחרה ידנית כדי ליצור קו טיסה זורם: עליות, צלילות ופניות רחבות.
 */
const COURSE_POINTS: Vec3[] = [
  v3(0, 7, 30),
  v3(13, 11, 20),
  v3(17, 7, 4),
  v3(11, 14, -14),
  v3(-2, 18, -26),
  v3(-14, 13, -14),
  v3(-18, 8, 4),
  v3(-11, 7, 22),
  v3(-3, 16, 12),
  v3(5, 5, -2),
];

export function createSlalomCourse(): SlalomRing[] {
  const n = COURSE_POINTS.length;
  return COURSE_POINTS.map((pos, index) => {
    // בקצוות המסלול אין wrap-around: הכיוון נלקח מהקטע הקיים בלבד
    const prev = COURSE_POINTS[index > 0 ? index - 1 : index];
    const next = COURSE_POINTS[index < n - 1 ? index + 1 : index];
    const normal = normalize(sub(next ?? pos, prev ?? pos));
    return { index, pos, normal, radius: SLALOM.ringRadius, passed: false };
  });
}

export type Spawn = { pos: Vec3; yaw: number };

export function createSlalomSpawn(course: SlalomRing[]): Spawn {
  const first = course[0];
  if (!first) return { pos: v3(0, 8, 20), yaw: Math.PI };
  const back = sub(first.pos, {
    x: first.normal.x * SLALOM.spawnBack,
    y: first.normal.y * SLALOM.spawnBack,
    z: first.normal.z * SLALOM.spawnBack,
  });
  const pos = {
    x: clamp(back.x, -PITCH.width / 2 + 3, PITCH.width / 2 - 3),
    // יוצאים בגובה הטבעת (או קצת מעליה) — המטאטא שוקע בהתחלה עד שהמהירות בונה עילוי
    y: clamp(Math.max(back.y, first.pos.y + 1.5), 5, PITCH.ceiling - 4),
    z: clamp(back.z, -PITCH.length / 2 + 4, PITCH.length / 2 - 4),
  };
  return { pos, yaw: Math.atan2(first.normal.x, first.normal.z) };
}

/** האם הקטע prev→cur חצה את מישור הטבעת בתוך הרדיוס? */
export function checkRingPass(ring: SlalomRing, prev: Vec3, cur: Vec3): boolean {
  // לפגיעה ארקיידית משתמשים במישור אנכי: קל יותר לטוס "דרך" טבעת מוטה
  const flatLen = Math.hypot(ring.normal.x, ring.normal.z);
  const normal =
    flatLen > 0.35
      ? { x: ring.normal.x / flatLen, y: 0, z: ring.normal.z / flatLen }
      : ring.normal;

  const dPrev = dot(sub(prev, ring.pos), normal);
  const dCur = dot(sub(cur, ring.pos), normal);
  if (dPrev > 0 || dCur < 0) return false;

  const denom = dPrev - dCur;
  const t = denom === 0 ? 0 : dPrev / denom;
  const hit = lerpV(prev, cur, t);
  const offset = sub(hit, ring.pos);
  // מסירים את רכיב הכיוון כדי למדוד מרחק רדיאלי
  const radial = sub(offset, {
    x: normal.x * dot(offset, normal),
    y: normal.y * dot(offset, normal),
    z: normal.z * dot(offset, normal),
  });
  return length(radial) <= SLALOM.hitRadius;
}

/** נקודת עזר למיקום קשת נראית של הטבעת (render) */
export function ringBasis(ring: SlalomRing): { right: Vec3; up: Vec3 } {
  const reference = Math.abs(ring.normal.y) > 0.9 ? v3(0, 0, 1) : v3(0, 1, 0);
  const right = normalize(cross(ring.normal, reference));
  const up = normalize(cross(right, ring.normal));
  return { right, up };
}
