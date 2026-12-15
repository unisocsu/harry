export const PITCH = {
  length: 90,
  width: 50,
  ceiling: 25,
  minHeight: 0.9,
  goalZ: 44.4,
  goalRingRadius: 1.2,
  goalRingHeights: [1.5, 3.0, 4.5],
  goalRingSpread: 6,
} as const;

export const FLIGHT = {
  accel: 30,
  brake: 32,
  maxSpeed: 24,
  boostSpeed: 34,
  boostAccel: 46,
  drag: 0.22,
  idleDrag: 0.85,
  turnRate: 2.5,
  turnFalloff: 0.026,
  gravity: 11,
  liftSpeed: 13.5,
  climbAccel: 32,
  descendAccel: 22,
  verticalMax: 10,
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

export const SLALOM = {
  ringRadius: 4.0,
  hitRadius: 4.35,
  spawnBack: 18,
  medals: { gold: 28, silver: 40, bronze: 60 },
} as const;

export const POINTS = {
  ring: 25,
  orb: 20,
  orbEnergyBonus: 15,
  styleRollInRing: 15,
  finishBase: 50,
  medals: {
    gold: 300,
    silver: 150,
    bronze: 75,
  },
  wallPenalty: 10,
  comboStep: 0.5,
  comboMax: 3.0,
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
  profile: "qwidich.profile.v1",
} as const;
