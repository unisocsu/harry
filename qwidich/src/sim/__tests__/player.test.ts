import { describe, expect, it } from "vitest";
import { FLIGHT, PITCH } from "../constants";
import { createPlayer, emptyCommand, stepPlayer, forwardVector } from "../entities/player";
import { v3 } from "../math";

const STEP = 1 / 60;

function run(seconds: number, fn: (i: number) => void): void {
  const steps = Math.round(seconds / STEP);
  for (let i = 0; i < steps; i++) fn(i);
}

describe("flight model", () => {
  it("accelerates along the facing direction", () => {
    const p = createPlayer(v3(0, 12, 0), 0);
    const cmd = { ...emptyCommand(), throttle: 1 };
    run(0.5, () => stepPlayer(p, cmd, STEP));
    expect(p.pos.z).toBeGreaterThan(3);
    expect(p.speed).toBeGreaterThan(8);
  });

  it("never exceeds the speed cap", () => {
    const p = createPlayer(v3(0, 14, 0), 0);
    const cmd = { ...emptyCommand(), throttle: 1 };
    run(5, () => stepPlayer(p, cmd, STEP));
    expect(p.speed).toBeLessThanOrEqual(FLIGHT.maxSpeed + 0.3);
  });

  it("boost spends 40 energy, raises the cap and then expires", () => {
    const p = createPlayer(v3(0, 14, 0), 0);
    const events = stepPlayer(p, { ...emptyCommand(), boost: true }, STEP);
    expect(events.some((e) => e.type === "boost")).toBe(true);
    expect(p.energy).toBe(FLIGHT.energyMax - FLIGHT.boostCost);
    expect(p.boostTime).toBeGreaterThan(0);

    const cmd = { ...emptyCommand(), throttle: 1 };
    run(2, () => stepPlayer(p, cmd, STEP));
    expect(p.boostTime).toBe(0);
    expect(p.topSpeed).toBeGreaterThan(FLIGHT.maxSpeed);
  });

  it("regenerates energy after the delay", () => {
    const p = createPlayer(v3(0, 14, 0), 0);
    p.energy = 20;
    p.sinceSpend = 5;
    run(1, () => stepPlayer(p, emptyCommand(), STEP));
    expect(p.energy).toBeGreaterThan(30);
  });

  it("barrel roll costs energy and goes on cooldown", () => {
    const p = createPlayer(v3(0, 14, 0), 0);
    stepPlayer(p, { ...emptyCommand(), barrelRoll: true }, STEP);
    expect(p.energy).toBe(FLIGHT.energyMax - FLIGHT.barrelCost);
    expect(p.rollCooldown).toBeGreaterThan(2.9);
    stepPlayer(p, { ...emptyCommand(), barrelRoll: true }, STEP);
    expect(p.energy).toBe(FLIGHT.energyMax - FLIGHT.barrelCost);
  });

  it("bounces off the side wall instead of leaving the pitch", () => {
    const halfW = PITCH.width / 2 - FLIGHT.playerRadius;
    const p = createPlayer(v3(halfW - 1, 10, 0), 0);
    p.vel = v3(40, 0, 0);
    stepPlayer(p, emptyCommand(), 0.2);
    expect(p.pos.x).toBeLessThanOrEqual(halfW);
    expect(p.vel.x).toBeLessThanOrEqual(0);
  });

  it("keeps the player above the floor", () => {
    const p = createPlayer(v3(0, 1, 0), 0);
    p.vel = v3(0, -30, 0);
    stepPlayer(p, emptyCommand(), STEP);
    expect(p.pos.y).toBeGreaterThanOrEqual(PITCH.minHeight);
  });

  it("forward vector matches yaw", () => {
    const f = forwardVector(Math.PI / 2, 0);
    expect(f.x).toBeCloseTo(1);
    expect(f.z).toBeCloseTo(0);
  });
});
