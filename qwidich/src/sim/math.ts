/** וקטור תלת-ממדי פשוט — sim לא תלוי ב-Three.js */
export type Vec3 = { x: number; y: number; z: number };

export const v3 = (x = 0, y = 0, z = 0): Vec3 => ({ x, y, z });

export const add = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x + b.x, y: a.y + b.y, z: a.z + b.z });
export const sub = (a: Vec3, b: Vec3): Vec3 => ({ x: a.x - b.x, y: a.y - b.y, z: a.z - b.z });
export const scale = (a: Vec3, s: number): Vec3 => ({ x: a.x * s, y: a.y * s, z: a.z * s });
export const dot = (a: Vec3, b: Vec3): number => a.x * b.x + a.y * b.y + a.z * b.z;
export const length = (a: Vec3): number => Math.hypot(a.x, a.y, a.z);
export const lengthXZ = (a: Vec3): number => Math.hypot(a.x, a.z);

export function normalize(a: Vec3): Vec3 {
  const len = length(a);
  return len < 1e-9 ? v3(0, 0, 1) : scale(a, 1 / len);
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export const clone = (a: Vec3): Vec3 => ({ x: a.x, y: a.y, z: a.z });

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number, lo: number, hi: number): number => (v < lo ? lo : v > hi ? hi : v);
export const clamp01 = (v: number): number => clamp(v, 0, 1);

export const lerpV = (a: Vec3, b: Vec3, t: number): Vec3 => ({
  x: lerp(a.x, b.x, t),
  y: lerp(a.y, b.y, t),
  z: lerp(a.z, b.z, t),
});

/** החלקה אקספוננציאלית בלתי תלויה בפריימים (k = חוזק המשיכה) */
export const expDamp = (current: number, target: number, k: number, dt: number): number =>
  lerp(current, target, 1 - Math.exp(-k * dt));

export const dampV = (current: Vec3, target: Vec3, k: number, dt: number): Vec3 => ({
  x: expDamp(current.x, target.x, k, dt),
  y: expDamp(current.y, target.y, k, dt),
  z: expDamp(current.z, target.z, k, dt),
});

/** wrapping לזוויות ל־[-π, π] */
export function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r < -Math.PI) r += Math.PI * 2;
  return r;
}
