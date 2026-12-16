import { FLIGHT, PITCH } from "../constants";
import { clamp, clamp01, clone, expDamp, length, scale, v3, wrapAngle, type Vec3 } from "../math";

export type PlayerState = {
  pos: Vec3;
  prevPos: Vec3;
  vel: Vec3;
  /** כיוון אף (ראדיאנים). 0 = +Z */
  yaw: number;
  /** אף למעלה/למטה */
  pitch: number;
  /** גלגול ויזואלי */
  bank: number;
  energy: number;
  boostTime: number;
  rollTime: number;
  rollCooldown: number;
  rollDir: number;
  /** שניות מאז בזבוז אנרגיה אחרון */
  sinceSpend: number;
  speed: number;
  topSpeed: number;
  wallCooldown: number;
};

export type FlightCommand = {
  /** 1 = W, -1 = S */
  throttle: number;
  /** 1 = A, -1 = D */
  turn: number;
  /** 1 = Space, -1 = Shift */
  vertical: number;
  boost: boolean;
  barrelRoll: boolean;
  /** שינוי כיוון מהעכבר, כבר ברדיאנים */
  yawDelta: number;
  pitchDelta: number;
};

export type PlayerEvent =
  | { type: "boost" }
  | { type: "barrel" }
  | { type: "wall"; at: Vec3; speed: number };

/** גבולות הטיסה: מגרש (ברירת מחדל) או העולם הפתוח */
export type FlightBounds = {
  halfW: number;
  halfL: number;
  ceiling: number;
  minHeight: number;
  /** גובה רצפה מוחלט לפי מיקום (לשטח פתוח). אם לא מוגדר — minHeight */
  floor?: (x: number, z: number) => number;
};

/** מכפילי מטאטא/דמות על פיזיקת הטיסה */
export type FlightMods = {
  speedMult?: number;
  accelMult?: number;
  turnMult?: number;
  energyMult?: number;
};

export const PITCH_BOUNDS: FlightBounds = {
  halfW: PITCH.width / 2,
  halfL: PITCH.length / 2,
  ceiling: PITCH.ceiling,
  minHeight: PITCH.minHeight,
};

export const emptyCommand = (): FlightCommand => ({
  throttle: 0,
  turn: 0,
  vertical: 0,
  boost: false,
  barrelRoll: false,
  yawDelta: 0,
  pitchDelta: 0,
});

export function forwardVector(yaw: number, pitch: number): Vec3 {
  const cp = Math.cos(pitch);
  return { x: Math.sin(yaw) * cp, y: Math.sin(pitch), z: Math.cos(yaw) * cp };
}

export function createPlayer(pos: Vec3, yaw: number): PlayerState {
  return {
    pos: clone(pos),
    prevPos: clone(pos),
    vel: v3(0, 0, 0),
    yaw,
    pitch: 0,
    bank: 0,
    energy: FLIGHT.energyMax,
    boostTime: 0,
    rollTime: 0,
    rollCooldown: 0,
    rollDir: 1,
    sinceSpend: 0,
    speed: 0,
    topSpeed: 0,
    wallCooldown: 0,
  };
}

export function spend(p: PlayerState, amount: number): void {
  p.energy = Math.max(0, p.energy - amount);
  p.sinceSpend = 0;
}

/** צעד פיזיקה אחד. דטרמיניסטי, בלי תלות ברינדור. */
export function stepPlayer(
  p: PlayerState,
  cmd: FlightCommand,
  dt: number,
  bounds: FlightBounds = PITCH_BOUNDS,
  mods?: FlightMods,
): PlayerEvent[] {
  const events: PlayerEvent[] = [];
  p.prevPos = clone(p.pos);
  const speedMult = mods?.speedMult ?? 1;
  const accelMult = mods?.accelMult ?? 1;
  const turnMult = mods?.turnMult ?? 1;
  const energyMult = mods?.energyMult ?? 1;

  // --- כיוון ---
  const speed0 = length(p.vel);
  const turnScale = 1 / (1 + speed0 * FLIGHT.turnFalloff);
  p.yaw = wrapAngle(p.yaw + cmd.yawDelta + cmd.turn * FLIGHT.turnRate * turnMult * turnScale * dt);
  p.pitch = clamp(p.pitch + cmd.pitchDelta, -FLIGHT.maxPitch, FLIGHT.maxPitch);

  const bankTarget = -cmd.turn * FLIGHT.bankMax;
  p.bank = expDamp(p.bank, bankTarget, FLIGHT.bankDamp, dt);

  const dir = forwardVector(p.yaw, p.pitch);

  // --- בוסט ---
  if (cmd.boost && p.boostTime <= 0 && p.energy >= FLIGHT.boostCost) {
    p.boostTime = FLIGHT.boostDuration;
    spend(p, FLIGHT.boostCost);
    events.push({ type: "boost" });
  }
  if (p.boostTime > 0) {
    p.boostTime = Math.max(0, p.boostTime - dt);
    p.vel = {
      x: p.vel.x + dir.x * FLIGHT.boostAccel * accelMult * dt,
      y: p.vel.y + dir.y * FLIGHT.boostAccel * accelMult * dt,
      z: p.vel.z + dir.z * FLIGHT.boostAccel * accelMult * dt,
    };
  }

  // --- גלגול חבית ---
  if (cmd.barrelRoll && p.rollCooldown <= 0 && p.rollTime <= 0 && p.energy >= FLIGHT.barrelCost) {
    p.rollTime = FLIGHT.barrelDuration;
    p.rollCooldown = FLIGHT.barrelCooldown;
    p.rollDir = cmd.turn < 0 ? -1 : 1;
    spend(p, FLIGHT.barrelCost);
    p.vel = {
      x: p.vel.x + dir.x * FLIGHT.barrelBurst,
      y: p.vel.y + dir.y * FLIGHT.barrelBurst,
      z: p.vel.z + dir.z * FLIGHT.barrelBurst,
    };
    events.push({ type: "barrel" });
  }
  if (p.rollTime > 0) p.rollTime = Math.max(0, p.rollTime - dt);
  if (p.rollCooldown > 0) p.rollCooldown = Math.max(0, p.rollCooldown - dt);

  // --- דחף ---
  if (cmd.throttle > 0) {
    p.vel.x += dir.x * FLIGHT.accel * accelMult * cmd.throttle * dt;
    p.vel.y += dir.y * FLIGHT.accel * accelMult * cmd.throttle * dt;
    p.vel.z += dir.z * FLIGHT.accel * accelMult * cmd.throttle * dt;
  } else if (cmd.throttle < 0) {
    const sp = length(p.vel);
    if (sp > 0.05) {
      const next = Math.max(0, sp - FLIGHT.brake * -cmd.throttle * dt);
      p.vel = scale(p.vel, next / sp);
    }
  }

  // --- אנכי ---
  if (cmd.vertical !== 0) {
    const accel = cmd.vertical > 0 ? FLIGHT.climbAccel : FLIGHT.descendAccel;
    p.vel.y += accel * cmd.vertical * dt;
    // עלייה מהירה עולה אנרגיה
    if (cmd.vertical > 0) spend(p, FLIGHT.climbCostPerSec * dt);
  }

  // --- כבידה חלקית: במהירות גבוהה המטאטא "נושא" ---
  const spNow = length(p.vel);
  const lift = clamp01(spNow / FLIGHT.liftSpeed) * FLIGHT.gravity;
  p.vel.y += (lift - FLIGHT.gravity) * dt;

  // --- גרר ---
  const drag = cmd.throttle > 0 ? FLIGHT.drag : FLIGHT.idleDrag;
  const dragFactor = 1 / (1 + drag * dt);
  p.vel = scale(p.vel, dragFactor);

  // --- מגבלות ---
  p.vel.y = clamp(p.vel.y, -FLIGHT.verticalMax, FLIGHT.verticalMax);
  const cap = (p.boostTime > 0 ? FLIGHT.boostSpeed : FLIGHT.maxSpeed) * speedMult;
  const sp = length(p.vel);
  if (sp > cap) {
    if (p.boostTime > 0) {
      p.vel = scale(p.vel, cap / sp);
    } else {
      // אחרי בוסט המהירות דועכת מהר אבל לא נחתכת באגרסיביות
      p.vel = scale(p.vel, Math.max(cap / sp, 1 - 3.5 * dt));
    }
  }

  // --- אינטגרציה ---
  p.pos = {
    x: p.pos.x + p.vel.x * dt,
    y: p.pos.y + p.vel.y * dt,
    z: p.pos.z + p.vel.z * dt,
  };

  // --- קירות, רצפה, תקרה ---
  if (p.wallCooldown > 0) p.wallCooldown = Math.max(0, p.wallCooldown - dt);
  const halfW = bounds.halfW - FLIGHT.playerRadius;
  const halfL = bounds.halfL - FLIGHT.playerRadius;

  const hitWall = (at: Vec3, impact: number) => {
    if (p.wallCooldown > 0) return;
    p.wallCooldown = 0.3;
    events.push({ type: "wall", at, speed: impact });
  };

  if (p.pos.x > halfW) {
    p.pos.x = halfW;
    hitWall(v3(halfW, p.pos.y, p.pos.z), Math.abs(p.vel.x));
    p.vel.x = -Math.abs(p.vel.x) * FLIGHT.wallRestitution;
  } else if (p.pos.x < -halfW) {
    p.pos.x = -halfW;
    hitWall(v3(-halfW, p.pos.y, p.pos.z), Math.abs(p.vel.x));
    p.vel.x = Math.abs(p.vel.x) * FLIGHT.wallRestitution;
  }
  if (p.pos.z > halfL) {
    p.pos.z = halfL;
    hitWall(v3(p.pos.x, p.pos.y, halfL), Math.abs(p.vel.z));
    p.vel.z = -Math.abs(p.vel.z) * FLIGHT.wallRestitution;
  } else if (p.pos.z < -halfL) {
    p.pos.z = -halfL;
    hitWall(v3(p.pos.x, p.pos.y, -halfL), Math.abs(p.vel.z));
    p.vel.z = Math.abs(p.vel.z) * FLIGHT.wallRestitution;
  }
  const floorY = bounds.floor ? bounds.floor(p.pos.x, p.pos.z) : bounds.minHeight;
  if (p.pos.y < floorY) {
    p.pos.y = floorY;
    hitWall(v3(p.pos.x, floorY, p.pos.z), Math.abs(p.vel.y));
    p.vel.y = Math.abs(p.vel.y) * FLIGHT.wallRestitution;
  } else if (p.pos.y > bounds.ceiling) {
    p.pos.y = bounds.ceiling;
    p.vel.y = -Math.abs(p.vel.y) * FLIGHT.wallRestitution;
  }

  // --- אנרגיה ---
  p.sinceSpend += dt;
  if (p.sinceSpend > FLIGHT.energyRegenDelay && p.boostTime <= 0) {
    p.energy = Math.min(FLIGHT.energyMax, p.energy + FLIGHT.energyRegen * energyMult * dt);
  }
  p.energy = clamp(p.energy, 0, FLIGHT.energyMax);

  p.speed = length(p.vel);
  p.topSpeed = Math.max(p.topSpeed, p.speed);
  return events;
}
