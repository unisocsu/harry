import { FLIGHT, PITCH, SLALOM } from "./constants";
import { checkRingPass, createSlalomCourse, createSlalomSpawn, type SlalomRing } from "./course";
import { createPlayer, emptyCommand, PITCH_BOUNDS, stepPlayer, type FlightCommand, type FlightMods, type PlayerState } from "./entities/player";
import { LANDMARKS, nearestLandmark, type LandmarkId } from "./landmarks";
import { clone, v3, type Vec3 } from "./math";
import { FREE_BOUNDS } from "./terrain";

export type GameMode = "slalom" | "free" | "quidditch";

export type SimEvent =
  | { type: "start" }
  | { type: "ring"; index: number; pos: Vec3 }
  | { type: "finish"; time: number; isBest: boolean }
  | { type: "boost" }
  | { type: "barrel" }
  | { type: "wall"; at: Vec3; speed: number }
  | { type: "discover"; id: LandmarkId; name: string };

export type World = {
  mode: GameMode;
  player: PlayerState;
  course: SlalomRing[];
  nextRing: number;
  ringsPassed: number;
  started: boolean;
  finished: boolean;
  time: number;
  finishTime: number;
  best: number | null;
  /** מקומות שכבר התגלו בטיסה חופשית (נשמרים בין משחקים דרך main) */
  discovered: LandmarkId[];
  events: SimEvent[];
  collisions: number;
  boosts: number;
  rolls: number;
};

export function createWorld(
  mode: GameMode,
  best: number | null = null,
  discovered: LandmarkId[] = [],
): World {
  const course = createSlalomCourse();
  let spawn = { pos: v3(0, 12, 34), yaw: Math.PI };
  if (mode === "slalom") spawn = createSlalomSpawn(course);

  return {
    mode,
    player: createPlayer(spawn.pos, spawn.yaw),
    course,
    nextRing: 0,
    ringsPassed: 0,
    started: mode === "free",
    finished: false,
    time: 0,
    finishTime: 0,
    best,
    discovered: [...discovered],
    events: [],
    collisions: 0,
    boosts: 0,
    rolls: 0,
  };
}

/** צעד סימולציה יחיד. כל השינוי בעולם קורה כאן. */
export function stepWorld(world: World, cmd: FlightCommand, dt: number, mods?: FlightMods): void {
  const bounds = world.mode === "free" ? FREE_BOUNDS : PITCH_BOUNDS;

  if (world.finished) {
    // עדיין מאפשרים למטאטא לדעוך בעדינות מאחורי מסך הסיום
    stepPlayer(world.player, emptyCommand(), dt, bounds, mods);
    return;
  }

  if (world.started) world.time += dt;

  const playerEvents = stepPlayer(world.player, cmd, dt, bounds, mods);
  for (const ev of playerEvents) {
    if (ev.type === "wall") {
      world.collisions++;
      world.events.push({ type: "wall", at: ev.at, speed: ev.speed });
    } else if (ev.type === "boost") {
      world.boosts++;
      world.events.push({ type: "boost" });
    } else if (ev.type === "barrel") {
      world.rolls++;
      world.events.push({ type: "barrel" });
    }
  }

  if (world.mode === "free") {
    checkDiscoveries(world);
    return;
  }

  const ring = world.course[world.nextRing];
  if (!ring) return;

  if (checkRingPass(ring, world.player.prevPos, world.player.pos)) {
    ring.passed = true;
    world.ringsPassed++;
    world.events.push({ type: "ring", index: ring.index, pos: clone(ring.pos) });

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
      world.events.push({ type: "finish", time: world.finishTime, isBest });
    }
  }
}

/** טיסה מעל מקום שטרם התגלה — מסמן אותו כאירוע גילוי */
function checkDiscoveries(world: World): void {
  const p = world.player.pos;
  for (const lm of LANDMARKS) {
    if (world.discovered.includes(lm.id)) continue;
    const dx = p.x - lm.pos.x;
    const dz = p.z - lm.pos.z;
    if (dx * dx + dz * dz <= lm.radius * lm.radius) {
      world.discovered.push(lm.id);
      world.events.push({ type: "discover", id: lm.id, name: lm.name });
    }
  }
}

/** נקודת המטרה של מצלמת הכדור — הטבעת הבאה, או המקום הקרוב במצב חופשי. */
export function cameraTarget(world: World): Vec3 {
  if (world.mode === "slalom") {
    const ring = world.course[Math.min(world.nextRing, world.course.length - 1)];
    if (ring) return ring.pos;
    return v3(0, 4.5, -PITCH.goalZ);
  }
  const near = nearestLandmark(world.player.pos);
  return v3(near.landmark.pos.x, near.landmark.labelY, near.landmark.pos.z);
}

export function currentMedal(time: number): "gold" | "silver" | "bronze" | null {
  if (time <= SLALOM.medals.gold) return "gold";
  if (time <= SLALOM.medals.silver) return "silver";
  if (time <= SLALOM.medals.bronze) return "bronze";
  return null;
}

export function energyRatio(world: World): number {
  return world.player.energy / FLIGHT.energyMax;
}
