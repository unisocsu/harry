import { describe, expect, it } from "vitest";
import { checkRingPass, createSlalomCourse, createSlalomSpawn } from "../course";
import { dot, length, sub, v3, cross } from "../math";

describe("slalom course", () => {
  it("has ten rings with normalized normals", () => {
    const course = createSlalomCourse();
    expect(course).toHaveLength(10);
    for (const ring of course) {
      expect(length(ring.normal)).toBeCloseTo(1, 5);
      expect(ring.passed).toBe(false);
    }
  });

  it("spawns behind the first ring", () => {
    const course = createSlalomCourse();
    const spawn = createSlalomSpawn(course);
    const first = course[0];
    if (!first) throw new Error("missing first ring");
    expect(dot(sub(spawn.pos, first.pos), first.normal)).toBeLessThan(0);
  });

  it("detects a pass through the center", () => {
    const ring = createSlalomCourse()[0];
    if (!ring) throw new Error("missing ring");
    const behind = {
      x: ring.pos.x - ring.normal.x * 2,
      y: ring.pos.y - ring.normal.y * 2,
      z: ring.pos.z - ring.normal.z * 2,
    };
    const ahead = {
      x: ring.pos.x + ring.normal.x * 2,
      y: ring.pos.y + ring.normal.y * 2,
      z: ring.pos.z + ring.normal.z * 2,
    };
    expect(checkRingPass(ring, behind, ahead)).toBe(true);
  });

  it("rejects a pass outside the ring radius", () => {
    const ring = createSlalomCourse()[0];
    if (!ring) throw new Error("missing ring");
    // הזזה של 6 מ' הצידה — מחוץ לרדיוס הפגיעה
    const side = cross(ring.normal, v3(0, 1, 0));
    const sideLen = length(side) || 1;
    const off = { x: (side.x / sideLen) * 6, y: (side.y / sideLen) * 6, z: (side.z / sideLen) * 6 };
    const behind = {
      x: ring.pos.x - ring.normal.x * 2 + off.x,
      y: ring.pos.y - ring.normal.y * 2 + off.y,
      z: ring.pos.z - ring.normal.z * 2 + off.z,
    };
    const ahead = {
      x: ring.pos.x + ring.normal.x * 2 + off.x,
      y: ring.pos.y + ring.normal.y * 2 + off.y,
      z: ring.pos.z + ring.normal.z * 2 + off.z,
    };
    expect(checkRingPass(ring, behind, ahead)).toBe(false);
  });

  it("rejects crossing in the wrong direction", () => {
    const ring = createSlalomCourse()[0];
    if (!ring) throw new Error("missing ring");
    const behind = {
      x: ring.pos.x - ring.normal.x * 2,
      y: ring.pos.y - ring.normal.y * 2,
      z: ring.pos.z - ring.normal.z * 2,
    };
    const ahead = {
      x: ring.pos.x + ring.normal.x * 2,
      y: ring.pos.y + ring.normal.y * 2,
      z: ring.pos.z + ring.normal.z * 2,
    };
    expect(checkRingPass(ring, ahead, behind)).toBe(false);
    expect(checkRingPass(ring, v3(ring.pos.x, ring.pos.y + 30, ring.pos.z), ahead)).toBe(false);
  });
});
