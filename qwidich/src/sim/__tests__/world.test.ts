import { describe, expect, it } from "vitest";
import { emptyCommand } from "../entities/player";
import { createWorld, currentMedal, stepWorld } from "../world";

const STEP = 1 / 60;

function passRing(world: ReturnType<typeof createWorld>, index: number): void {
  const ring = world.course[index];
  if (!ring) throw new Error(`missing ring ${index}`);
  world.player.pos = {
    x: ring.pos.x - ring.normal.x * 0.05,
    y: ring.pos.y - ring.normal.y * 0.05,
    z: ring.pos.z - ring.normal.z * 0.05,
  };
  world.player.vel = {
    x: ring.normal.x * 22,
    y: ring.normal.y * 22,
    z: ring.normal.z * 22,
  };
  stepWorld(world, emptyCommand(), STEP);
}

describe("world rules", () => {
  it("starts the timer only after the first ring", () => {
    const world = createWorld("slalom");
    expect(world.started).toBe(false);
    passRing(world, 0);
    expect(world.started).toBe(true);
    expect(world.ringsPassed).toBe(1);
    expect(world.events.some((e) => e.type === "start")).toBe(true);
  });

  it("finishes the run after all ten rings", () => {
    const world = createWorld("slalom");
    for (let i = 0; i < 10; i++) passRing(world, i);
    expect(world.finished).toBe(true);
    expect(world.ringsPassed).toBe(10);
    expect(world.finishTime).toBeGreaterThan(0);
    expect(world.best).toBeCloseTo(world.finishTime, 5);
    expect(world.events.some((e) => e.type === "finish")).toBe(true);
  });

  it("does not count skipped rings", () => {
    const world = createWorld("slalom");
    passRing(world, 0);
    passRing(world, 2);
    expect(world.ringsPassed).toBe(1);
    expect(world.nextRing).toBe(1);
  });

  it("awards medals by time", () => {
    expect(currentMedal(20)).toBe("gold");
    expect(currentMedal(35)).toBe("silver");
    expect(currentMedal(52)).toBe("bronze");
    expect(currentMedal(90)).toBeNull();
  });

  it("keeps a loaded best time until it is beaten", () => {
    const world = createWorld("slalom", 30);
    for (let i = 0; i < 10; i++) passRing(world, i);
    expect(world.best).toBeLessThanOrEqual(30);
  });
});
