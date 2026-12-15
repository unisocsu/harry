import { getBroom, type BroomId, type BroomSpec } from "./brooms";
import { PITCH, POINTS, SLALOM } from "./constants";
import { checkRingPass, createSlalomCourse, createSlalomSpawn, type SlalomRing } from "./course";
import { createPlayer, emptyCommand, stepPlayer, type FlightCommand, type PlayerState } from "./entities/player";
import { clone, v3, type Vec3 } from "./math";
import { checkOrbCollect, createGoldenOrbs, ORB_RESPAWN_SEC, type GoldenOrb } from "./orbs";

export type GameMode = "slalom" | "free";

export type SimEvent =
  | { type: "start" }
  | { type: "ring"; index: number; pos: Vec3; points: number }
  | { type: "orb"; index: number; pos: Vec3; points: number }
  | { type: "style"; points: number }
  | { type: "finish"; time: number; isBest: boolean; points: number }
  | { type: "boost" }
  | { type: "barrel" }
  | { type: "wall"; at: Vec3; speed: number };

export type ScoreBreakdown = {
  rings: number;
  orbs: number;
  style: number;
  medal: number;
  penalties: number;
};

export type World = {
  mode: GameMode;
  broom: BroomSpec;
  player: PlayerState;
  course: SlalomRing[];
  orbs: GoldenOrb[];
  nextRing: number;
  ringsPassed: number;
  orbsCollected: number;
  styleBonuses: number;
  score: number;
  combo: number;
  maxCombo: number;
  scoreBreakdown: ScoreBreakdown;
  started: boolean;
  finished: boolean;
  time: number;
  finishTime: number;
  best: number | null;
  events: SimEvent[];
  collisions: number;
  boosts: number;
  rolls: number;
};

export function createWorld(
  mode: GameMode,
  best: number | null = null,
  broomId: BroomId = "comet260",
): World {
  const broom = getBroom(broomId);
  const course = createSlalomCourse();
  let spawn = { pos: v3(0, 12, 34), yaw: Math.PI };
  if (mode === "slalom") spawn = createSlalomSpawn(course);

  return {
    mode,
    broom,
    player: createPlayer(spawn.pos, spawn.yaw, broom),
    course,
    orbs: createGoldenOrbs(),
    nextRing: 0,
    ringsPassed: 0,
    orbsCollected: 0,
    styleBonuses: 0,
    score: 0,
    combo: 1,
    maxCombo: 1,
    scoreBreakdown: { rings: 0, orbs: 0, style: 0, medal: 0, penalties: 0 },
    started: mode === "free",
    finished: false,
    time: 0,
    finishTime: 0,
    best,
    events: [],
    collisions: 0,
    boosts: 0,
    rolls: 0,
  };
}

function bumpCombo(world: World): void {
  world.combo = Math.min(POINTS.comboMax, Math.round((world.combo + POINTS.comboStep) * 10) / 10);
  world.maxCombo = Math.max(world.maxCombo, world.combo);
}

export function stepWorld(world: World, cmd: FlightCommand, dt: number): void {
  if (world.finished) {
    stepPlayer(world.player, emptyCommand(), dt, world.broom);
    return;
  }

  if (world.started) world.time += dt;

  const playerEvents = stepPlayer(world.player, cmd, dt, world.broom);
  for (const ev of playerEvents) {
    if (ev.type === "wall") {
      world.collisions++;
      world.combo = 1;
      const pen = Math.min(world.score, POINTS.wallPenalty);
      world.score -= pen;
      world.scoreBreakdown.penalties += pen;
      world.events.push({ type: "wall", at: ev.at, speed: ev.speed });
    } else if (ev.type === "boost") {
      world.boosts++;
      world.events.push({ type: "boost" });
    } else if (ev.type === "barrel") {
      world.rolls++;
      world.events.push({ type: "barrel" });
    }
  }

  for (const orb of world.orbs) {
    if (orb.collected) {
      if (world.mode === "free") {
        orb.respawnTimer -= dt;
        if (orb.respawnTimer <= 0) {
          orb.collected = false;
          orb.respawnTimer = 0;
        }
      }
      continue;
    }

    if (checkOrbCollect(orb, world.player.prevPos, world.player.pos)) {
      orb.collected = true;
      orb.respawnTimer = ORB_RESPAWN_SEC;
      world.orbsCollected++;
      const pts = Math.round(POINTS.orb * world.combo);
      world.score += pts;
      world.scoreBreakdown.orbs += pts;
      world.player.energy = Math.min(
        world.broom.stats.energyMax,
        world.player.energy + POINTS.orbEnergyBonus,
      );
      bumpCombo(world);
      world.events.push({ type: "orb", index: orb.index, pos: clone(orb.pos), points: pts });
    }
  }

  if (world.mode !== "slalom") return;

  const ring = world.course[world.nextRing];
  if (!ring) return;

  if (checkRingPass(ring, world.player.prevPos, world.player.pos)) {
    ring.passed = true;
    world.ringsPassed++;
    const ringPts = Math.round(POINTS.ring * world.combo);
    world.score += ringPts;
    world.scoreBreakdown.rings += ringPts;
    bumpCombo(world);
    world.events.push({ type: "ring", index: ring.index, pos: clone(ring.pos), points: ringPts });

    if (world.player.rollTime > 0) {
      world.styleBonuses++;
      world.score += POINTS.styleRollInRing;
      world.scoreBreakdown.style += POINTS.styleRollInRing;
      world.events.push({ type: "style", points: POINTS.styleRollInRing });
    }

    if (ring.index === 0 && !world.started) {
      world.started = true;
      world.time = 0;
      world.events.push({ type: "start" });
    }

    world.nextRing++;
    if (world.nextRing >= world.course.length) {
      world.finished = true;
      world.finishTime = world.time;
      const isBest = world.best === null || world.finishTime < world.best;
      if (isBest) world.best = world.finishTime;

      const medal = currentMedal(world.finishTime);
      const medalBonus =
        medal === "gold"
          ? POINTS.medals.gold
          : medal === "silver"
            ? POINTS.medals.silver
            : medal === "bronze"
              ? POINTS.medals.bronze
              : 0;
      const finishPts = POINTS.finishBase + medalBonus;
      world.score += finishPts;
      world.scoreBreakdown.medal += finishPts;

      world.events.push({ type: "finish", time: world.finishTime, isBest, points: world.score });
    }
  }
}

export function cameraTarget(world: World): Vec3 {
  if (world.mode === "slalom") {
    const ring = world.course[Math.min(world.nextRing, world.course.length - 1)];
    if (ring) return ring.pos;
  }
  return v3(0, 4.5, -PITCH.goalZ);
}

export function currentMedal(time: number): "gold" | "silver" | "bronze" | null {
  if (time <= SLALOM.medals.gold) return "gold";
  if (time <= SLALOM.medals.silver) return "silver";
  if (time <= SLALOM.medals.bronze) return "bronze";
  return null;
}

export function energyRatio(world: World): number {
  return world.player.energy / world.broom.stats.energyMax;
}
