import { describe, expect, it } from "vitest";
import { FLIGHT, PITCH, WORLD } from "../constants";
import { createPlayer, emptyCommand, stepPlayer } from "../entities/player";
import { getLandmark, LANDMARKS, nearestLandmark } from "../landmarks";
import { v3 } from "../math";
import {
  CASTLE_HILL,
  FREE_BOUNDS,
  groundHeight,
  LAKE,
  lakeDistance,
  surfaceHeight,
} from "../terrain";
import { createWorld, stepWorld } from "../world";

const STEP = 1 / 60;

function flyTo(world: ReturnType<typeof createWorld>, x: number, y: number, z: number): void {
  world.player.pos = v3(x, y, z);
  world.player.vel = v3(0, 0, 0);
  world.player.prevPos = v3(x, y, z);
}

describe("open world terrain", () => {
  it("keeps the Quidditch pitch perfectly flat", () => {
    expect(groundHeight(0, 0)).toBeCloseTo(0, 5);
    expect(groundHeight(PITCH.width / 2, PITCH.length / 2)).toBeCloseTo(0, 5);
    expect(groundHeight(-PITCH.width / 2, -PITCH.length / 2)).toBeCloseTo(0, 5);
  });

  it("digs the Black Lake below the water level and keeps the surface at water level", () => {
    expect(lakeDistance(LAKE.x, LAKE.z)).toBeLessThan(0.01);
    expect(groundHeight(LAKE.x, LAKE.z)).toBeLessThan(LAKE.level);
    expect(surfaceHeight(LAKE.x, LAKE.z)).toBe(0);
    expect(lakeDistance(LAKE.x + LAKE.rx * 2, LAKE.z)).toBeGreaterThan(1.5);
  });

  it("raises the castle hill and surrounding border mountains", () => {
    expect(groundHeight(CASTLE_HILL.x, CASTLE_HILL.z)).toBeGreaterThan(20);
    expect(groundHeight(WORLD.halfSize - 1, WORLD.halfSize - 1)).toBeGreaterThan(30);
  });

  it("every landmark sits on dry land inside the world and is reachable above the floor", () => {
    for (const lm of LANDMARKS) {
      expect(Math.abs(lm.pos.x)).toBeLessThan(WORLD.halfSize);
      expect(Math.abs(lm.pos.z)).toBeLessThan(WORLD.halfSize);
      expect(lm.labelY).toBeGreaterThan(surfaceHeight(lm.pos.x, lm.pos.z));
      if (lm.id !== "lake") {
        expect(lakeDistance(lm.pos.x, lm.pos.z)).toBeGreaterThan(0.95);
      }
    }
  });
});

describe("open world flight bounds", () => {
  it("lets the player fly out of the pitch in free flight", () => {
    const p = createPlayer(v3(20, 14, 0), Math.PI / 2);
    p.vel = v3(30, 0, 0);
    const cmd = { ...emptyCommand(), throttle: 1 };
    for (let i = 0; i < 90; i++) stepPlayer(p, cmd, STEP, FREE_BOUNDS);
    expect(p.pos.x).toBeGreaterThan(PITCH.width);
  });

  it("still clamps to the pitch when no bounds are given (slalom)", () => {
    const p = createPlayer(v3(20, 14, 0), Math.PI / 2);
    p.vel = v3(30, 0, 0);
    for (let i = 0; i < 90; i++) stepPlayer(p, emptyCommand(), STEP);
    expect(p.pos.x).toBeLessThanOrEqual(PITCH.width / 2 - FLIGHT.playerRadius);
  });

  it("stops at the edge of the world with a wall event", () => {
    const p = createPlayer(v3(WORLD.halfSize - 2, 60, 0), 0);
    p.vel = v3(60, 0, 0);
    const events = stepPlayer(p, emptyCommand(), 0.2, FREE_BOUNDS);
    expect(p.pos.x).toBeLessThanOrEqual(WORLD.halfSize - FLIGHT.playerRadius);
    expect(events.some((e) => e.type === "wall")).toBe(true);
  });

  it("follows the terrain as a floor in free flight", () => {
    const p = createPlayer(v3(CASTLE_HILL.x, 6, CASTLE_HILL.z), 0);
    p.vel = v3(0, -20, 0);
    const events = stepPlayer(p, emptyCommand(), 0.5, FREE_BOUNDS);
    const floor = surfaceHeight(CASTLE_HILL.x, CASTLE_HILL.z) + PITCH.minHeight;
    expect(p.pos.y).toBeGreaterThanOrEqual(floor - 0.001);
    expect(events.some((e) => e.type === "wall")).toBe(true);
  });

  it("caps altitude at the world ceiling", () => {
    const p = createPlayer(v3(0, WORLD.ceiling - 1, 0), 0);
    p.vel = v3(0, 10, 0);
    for (let i = 0; i < 120; i++) stepPlayer(p, { ...emptyCommand(), vertical: 1 }, STEP, FREE_BOUNDS);
    expect(p.pos.y).toBeLessThanOrEqual(WORLD.ceiling + 0.001);
  });
});

describe("free flight world and discoveries", () => {
  it("starts free flight immediately and lets the player fly straight out of the pitch", () => {
    const world = createWorld("free");
    expect(world.started).toBe(true);
    expect(world.mode).toBe("free");
    expect(world.discovered).toEqual([]);
    const forward = { ...emptyCommand(), throttle: 1 };
    for (let i = 0; i < 240; i++) stepWorld(world, forward, STEP);
    expect(world.player.pos.z).toBeLessThan(-PITCH.length / 2);
    expect(world.player.pos.x).toBeGreaterThanOrEqual(-FREE_BOUNDS.halfW);
  });

  it("discovers a landmark once when flying into its area", () => {
    const world = createWorld("free");
    const lake = getLandmark("lake");
    flyTo(world, lake.pos.x, 20, lake.pos.z);
    stepWorld(world, emptyCommand(), STEP);
    expect(world.discovered).toEqual(["lake"]);
    expect(world.events).toEqual([{ type: "discover", id: "lake", name: lake.name }]);

    world.events.length = 0;
    stepWorld(world, emptyCommand(), STEP);
    expect(world.discovered).toEqual(["lake"]);
    expect(world.events).toEqual([]);
  });

  it("does not rediscover landmarks loaded from a previous session", () => {
    const world = createWorld("free", null, ["lake"]);
    flyTo(world, getLandmark("lake").pos.x, 20, getLandmark("lake").pos.z);
    stepWorld(world, emptyCommand(), STEP);
    expect(world.events.some((e) => e.type === "discover")).toBe(false);

    const village = getLandmark("hogsmeade");
    flyTo(world, village.pos.x, 15, village.pos.z);
    stepWorld(world, emptyCommand(), STEP);
    expect(world.discovered).toEqual(["lake", "hogsmeade"]);
    expect(world.events.some((e) => e.type === "discover" && e.id === "hogsmeade")).toBe(true);
  });

  it("never discovers anything in slalom mode", () => {
    const world = createWorld("slalom");
    const lake = getLandmark("lake");
    world.player.pos = v3(lake.pos.x, 20, lake.pos.z);
    world.player.prevPos = v3(lake.pos.x, 20, lake.pos.z);
    stepWorld(world, emptyCommand(), STEP);
    expect(world.discovered).toEqual([]);
    expect(world.events.some((e) => e.type === "discover")).toBe(false);
  });

  it("can discover every landmark in one session", () => {
    const world = createWorld("free");
    for (const lm of LANDMARKS) {
      flyTo(world, lm.pos.x, lm.labelY, lm.pos.z);
      stepWorld(world, emptyCommand(), STEP);
    }
    expect(world.discovered.length).toBe(LANDMARKS.length);
  });
});

describe("landmarks", () => {
  it("has unique ids and every landmark can be fetched", () => {
    const ids = new Set(LANDMARKS.map((l) => l.id));
    expect(ids.size).toBe(LANDMARKS.length);
    for (const lm of LANDMARKS) {
      expect(getLandmark(lm.id).name).toBe(lm.name);
    }
  });

  it("finds the nearest landmark, optionally filtering", () => {
    const origin = v3(0, 12, 0);
    expect(nearestLandmark(origin).landmark.id).toBe("willow");
    const next = nearestLandmark(origin, (lm) => lm.id !== "willow");
    expect(next.landmark.id).toBe("hagrid");
    expect(next.dist).toBeGreaterThan(nearestLandmark(origin).dist);
  });
});
