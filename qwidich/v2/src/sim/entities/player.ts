import type { BroomSpec } from "../brooms";
import { FLIGHT, PITCH } from "../constants";
import { clamp, clamp01, clone, expDamp, length, scale, v3, wrapAngle, type Vec3 } from "../math";

export type PlayerState = {
  pos: Vec3;
  prevPos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  bank: number;
  energy: number;
  boostTime: number;
  rollTime: number;
  rollCooldown: number;
  rollDir: number;
  sinceSpend: number;
  speed: number;
  topSpeed: number;
  wallCooldown: number;
};

export type FlightCommand = {
  throttle: number;
  turn: number;
  vertical: number;
  boost: boolean;
  barrelRoll: boolean;
  yawDelta: number;
  pitchDelta: number;
};

export type PlayerEvent =
  | { type: "boost" }
  | { type: "barrel" }
  | { type: "wall"; at: Vec3; speed: number };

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

export function createPlayer(pos: Vec3, yaw: number, broom?: BroomSpec): PlayerState {
  const energyMax = broom ? broom.stats.energyMax : FLIGHT.energyMax;
  return {
    pos: clone(pos),
    prevPos: clone(pos),
    vel: v3(0, 0, 0),
    yaw,
    pitch: 0,
    bank: 0,
    energy: energyMax,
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

export function stepPlayer(
  p: PlayerState,
  cmd: FlightCommand,
  dt: number,
  broom?: BroomSpec,
): PlayerEvent[] {
  const stats = broom?.stats ?? FLIGHT;
  const events: PlayerEvent[] = [];
  p.prevPos = clone(p.pos);

  const speed0 = length(p.vel);
  const turnScale = 1 / (1 + speed0 * FLIGHT.turnFalloff);
  p.yaw = wrapAngle(p.yaw + cmd.yawDelta + cmd.turn * stats.turnRate * turnScale * dt);
  p.pitch = clamp(p.pitch + cmd.pitchDelta, -FLIGHT.maxPitch, FLIGHT.maxPitch);

  const bankTarget = -cmd.turn * FLIGHT.bankMax;
  p.bank = expDamp(p.bank, bankTarget, FLIGHT.bankDamp, dt);

  const dir = forwardVector(p.yaw, p.pitch);

  if (cmd.boost && p.boostTime <= 0 && p.energy >= stats.boostCost) {
    p.boostTime = FLIGHT.boostDuration;
    spend(p, stats.boostCost);
    events.push({ type: "boost" });
  }
  if (p.boostTime > 0) {
    p.boostTime = Math.max(0, p.boostTime - dt);
    p.vel = {
      x: p.vel.x + dir.x * stats.boostAccel * dt,
      y: p.vel.y + dir.y * stats.boostAccel * dt,
      z: p.vel.z + dir.z * stats.boostAccel * dt,
    };
  }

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

  if (cmd.throttle > 0) {
    p.vel.x += dir.x * stats.accel * cmd.throttle * dt;
    p.vel.y += dir.y * stats.accel * cmd.throttle * dt;
    p.vel.z += dir.z * stats.accel * cmd.throttle * dt;
  } else if (cmd.throttle < 0) {
    const sp = length(p.vel);
    if (sp > 0.05) {
      const next = Math.max(0, sp - FLIGHT.brake * -cmd.throttle * dt);
      p.vel = scale(p.vel, next / sp);
    }
  }

  if (cmd.vertical !== 0) {
    const accel = cmd.vertical > 0 ? FLIGHT.climbAccel : FLIGHT.descendAccel;
    p.vel.y += accel * cmd.vertical * dt;
    if (cmd.vertical > 0) spend(p, FLIGHT.climbCostPerSec * dt);
  }

  const spNow = length(p.vel);
  const lift = clamp01(spNow / FLIGHT.liftSpeed) * FLIGHT.gravity;
  p.vel.y += (lift - FLIGHT.gravity) * dt;

  const drag = cmd.throttle > 0 ? FLIGHT.drag : FLIGHT.idleDrag;
  const dragFactor = 1 / (1 + drag * dt);
  p.vel = scale(p.vel, dragFactor);

  p.vel.y = clamp(p.vel.y, -FLIGHT.verticalMax, FLIGHT.verticalMax);
  const cap = p.boostTime > 0 ? stats.boostSpeed : stats.maxSpeed;
  const sp = length(p.vel);
  if (sp > cap) {
    if (p.boostTime > 0) {
      p.vel = scale(p.vel, cap / sp);
    } else {
      p.vel = scale(p.vel, Math.max(cap / sp, 1 - 3.5 * dt));
    }
  }

  p.pos = {
    x: p.pos.x + p.vel.x * dt,
    y: p.pos.y + p.vel.y * dt,
    z: p.pos.z + p.vel.z * dt,
  };

  if (p.wallCooldown > 0) p.wallCooldown = Math.max(0, p.wallCooldown - dt);
  const halfW = PITCH.width / 2 - FLIGHT.playerRadius;
  const halfL = PITCH.length / 2 - FLIGHT.playerRadius;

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
  if (p.pos.y < PITCH.minHeight) {
    p.pos.y = PITCH.minHeight;
    hitWall(v3(p.pos.x, PITCH.minHeight, p.pos.z), Math.abs(p.vel.y));
    p.vel.y = Math.abs(p.vel.y) * FLIGHT.wallRestitution;
  } else if (p.pos.y > PITCH.ceiling) {
    p.pos.y = PITCH.ceiling;
    p.vel.y = -Math.abs(p.vel.y) * FLIGHT.wallRestitution;
  }

  p.sinceSpend += dt;
  if (p.sinceSpend > FLIGHT.energyRegenDelay && p.boostTime <= 0) {
    p.energy = Math.min(stats.energyMax, p.energy + stats.energyRegen * dt);
  }
  p.energy = clamp(p.energy, 0, stats.energyMax);

  p.speed = length(p.vel);
  p.topSpeed = Math.max(p.topSpeed, p.speed);
  return events;
}
