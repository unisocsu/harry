import { v3, type Vec3 } from "./math";

export type GoldenOrb = {
  index: number;
  pos: Vec3;
  collected: boolean;
  respawnTimer: number;
};

const ORB_COORDS: ReadonlyArray<[number, number, number]> = [
  [-12, 8, 22],
  [14, 11, 14],
  [-16, 14, 4],
  [10, 6, -6],
  [-8, 16, -16],
  [16, 10, -26],
  [0, 19, -32],
  [-18, 7, -30],
  [18, 14, 24],
  [0, 9, 8],
  [-10, 12, -4],
  [12, 16, -16],
];

export const ORB_HIT_RADIUS = 2.6;
export const ORB_RESPAWN_SEC = 12;

export function createGoldenOrbs(): GoldenOrb[] {
  return ORB_COORDS.map(([x, y, z], index) => ({
    index,
    pos: v3(x, y, z),
    collected: false,
    respawnTimer: 0,
  }));
}

export function checkOrbCollect(
  orb: GoldenOrb,
  prev: Vec3,
  curr: Vec3,
  radius = ORB_HIT_RADIUS,
): boolean {
  if (orb.collected) return false;
  const dx = curr.x - prev.x;
  const dy = curr.y - prev.y;
  const dz = curr.z - prev.z;
  const lenSq = dx * dx + dy * dy + dz * dz;
  let t = 0;
  if (lenSq > 1e-8) {
    t = ((orb.pos.x - prev.x) * dx + (orb.pos.y - prev.y) * dy + (orb.pos.z - prev.z) * dz) / lenSq;
    if (t < 0) t = 0;
    else if (t > 1) t = 1;
  }
  const cx = prev.x + dx * t - orb.pos.x;
  const cy = prev.y + dy * t - orb.pos.y;
  const cz = prev.z + dz * t - orb.pos.z;
  return cx * cx + cy * cy + cz * cz <= radius * radius;
}
