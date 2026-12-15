import { FLIGHT } from "./constants";

export type BroomId = "comet260" | "nimbus2000" | "nimbus2001" | "firebolt";

export type BroomStats = {
  maxSpeed: number;
  boostSpeed: number;
  accel: number;
  boostAccel: number;
  turnRate: number;
  energyMax: number;
  energyRegen: number;
  boostCost: number;
};

export type BroomVisuals = {
  woodColor: number;
  accentColor: number;
  bristleColor: number;
  flameColor: number;
  trailRgb: [number, number, number];
};

export type BroomSpec = {
  id: BroomId;
  name: string;
  tagline: string;
  price: number;
  stats: BroomStats;
  visuals: BroomVisuals;
  ratings: {
    speed: number;
    accel: number;
    energy: number;
    agility: number;
  };
};

export const BROOMS: readonly BroomSpec[] = [
  {
    id: "comet260",
    name: "שביט 260",
    tagline: "מטאטא אימונים מאוזן ואמין. נקודת פתיחה קלאסית לכל רוכב.",
    price: 0,
    stats: {
      maxSpeed: FLIGHT.maxSpeed,
      boostSpeed: FLIGHT.boostSpeed,
      accel: FLIGHT.accel,
      boostAccel: FLIGHT.boostAccel,
      turnRate: FLIGHT.turnRate,
      energyMax: FLIGHT.energyMax,
      energyRegen: FLIGHT.energyRegen,
      boostCost: FLIGHT.boostCost,
    },
    visuals: {
      woodColor: 0x7a4a24,
      accentColor: 0xffd166,
      bristleColor: 0xc7a05c,
      flameColor: 0xffb347,
      trailRgb: [1.0, 0.78, 0.34],
    },
    ratings: { speed: 55, accel: 55, energy: 55, agility: 60 },
  },
  {
    id: "nimbus2000",
    name: "נימבוס 2000",
    tagline: "מהגוני מלוטש עם תאוצה חדה יותר ומהירות שיוט משופרת.",
    price: 250,
    stats: {
      maxSpeed: 28,
      boostSpeed: 39,
      accel: 36,
      boostAccel: 54,
      turnRate: 2.7,
      energyMax: 110,
      energyRegen: 21,
      boostCost: 38,
    },
    visuals: {
      woodColor: 0x4e2618,
      accentColor: 0x9fd4ff,
      bristleColor: 0xb68d4c,
      flameColor: 0x7cc8ff,
      trailRgb: [0.45, 0.82, 1.0],
    },
    ratings: { speed: 72, accel: 74, energy: 68, agility: 72 },
  },
  {
    id: "nimbus2001",
    name: "נימבוס 2001",
    tagline: "דגם תחרותי שחור-אזמרגד. מיכל אנרגיה מוגדל וטעינה מהירה.",
    price: 600,
    stats: {
      maxSpeed: 31,
      boostSpeed: 43,
      accel: 42,
      boostAccel: 62,
      turnRate: 2.95,
      energyMax: 125,
      energyRegen: 25,
      boostCost: 34,
    },
    visuals: {
      woodColor: 0x1e222b,
      accentColor: 0x52e5a8,
      bristleColor: 0x8994a8,
      flameColor: 0x52e5a8,
      trailRgb: [0.32, 0.92, 0.66],
    },
    ratings: { speed: 84, accel: 85, energy: 86, agility: 84 },
  },
  {
    id: "firebolt",
    name: "אש־המחץ",
    tagline: "פסגת ההנדסה. מהירות שיא, בוסט זול וזריזות אולטימטיבית.",
    price: 1200,
    stats: {
      maxSpeed: 35,
      boostSpeed: 49,
      accel: 48,
      boostAccel: 72,
      turnRate: 3.25,
      energyMax: 145,
      energyRegen: 30,
      boostCost: 30,
    },
    visuals: {
      woodColor: 0x7a1c1c,
      accentColor: 0xffd166,
      bristleColor: 0x3b2a22,
      flameColor: 0xff5a36,
      trailRgb: [1.0, 0.42, 0.22],
    },
    ratings: { speed: 100, accel: 98, energy: 100, agility: 98 },
  },
] as const;

export function getBroom(id: BroomId): BroomSpec {
  return BROOMS.find((b) => b.id === id) ?? BROOMS[0];
}
