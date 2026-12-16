/**
 * סימולציית קווידיץ' מלאה — 7 על 7.
 * צוות 0 (גריפינדור, השחקן) תוקף את הטבעות ב־+Z; צוות 1 (סליטרין) תוקף את אלו שב־-Z.
 * הכל טהור ודטרמיניסטי (RNG עם זרע) — אפשר לבדוק בלי Three.js.
 */
import { PITCH } from "./constants";
import {
  createPlayer,
  emptyCommand,
  forwardVector,
  stepPlayer,
  type FlightBounds,
  type FlightCommand,
  type PlayerState,
} from "./entities/player";
import { clamp, clone, expDamp, normalize, v3, type Vec3 } from "./math";

export type Role = "chaser" | "beater" | "keeper" | "seeker";
export type Team = 0 | 1;

/** בונוסים משולבים של מטאטא + דמות שמשפיעים על השחקן הנשלט */
export type PlayerMods = {
  speedMult: number;
  accelMult: number;
  turnMult: number;
  energyMult: number;
  /** בונוס טווח תפיסה (סניטש/קוואפל חופשי) במטרים */
  catchBonus: number;
  /** בונוס טווח הצלה לשומר במטרים */
  saveBonus: number;
  /** מכפיל פספוס בעיטות — קטן מ־1 = מדויק יותר */
  shootAccuracy: number;
  /** בונוס טווח חבטת בלודג'ר במטרים */
  bludgerRangeBonus: number;
  /** מכפיל זמן ההמתנה לחטיפה — קטן מ־1 = מהיר יותר */
  stealCooldownMult: number;
};

export const DEFAULT_MODS: PlayerMods = {
  speedMult: 1,
  accelMult: 1,
  turnMult: 1,
  energyMult: 1,
  catchBonus: 0,
  saveBonus: 0,
  shootAccuracy: 1,
  bludgerRangeBonus: 0,
  stealCooldownMult: 1,
};

export const TEAM_NAMES: [string, string] = ["גריפינדור", "סליטרין"];
export const ROLE_NAMES: Record<Role, string> = {
  chaser: "מרדף",
  beater: "חובט",
  keeper: "שומר",
  seeker: "מחפש",
};

export const QUIDDITCH = {
  squads: 7,
  quafflePoints: 10,
  snitchPoints: 150,
  /** גבולות הטיסה של השחקן במשחק (מגרש + שוליים) */
  bounds: { halfW: 31, halfL: 53, ceiling: 27, minHeight: 1.2 } as FlightBounds,
  /** גבולות שחקני AI */
  aiHalfW: 29,
  aiHalfL: 51,
  aiMinY: 1.5,
  aiMaxY: 25,
  goalZ: PITCH.goalZ,
  hoopX: [-PITCH.goalRingSpread, 0, PITCH.goalRingSpread] as number[],
  hoopY: [...PITCH.goalRingHeights] as number[],
  hoopHit: 1.5,
  // מהירויות
  speedChaser: 17,
  speedBeater: 17.5,
  speedKeeper: 15,
  speedSeeker: 19,
  aiAccel: 3.2,
  // קוואפל
  carryOffset: 1.45,
  catchRange: 2.0,
  passCatchRange: 2.4,
  keeperCatchRange: 2.6,
  shootRange: 19,
  shootSpeed: 27,
  passSpeed: 23,
  passTimeout: 1.9,
  stealRange: 3.0,
  stealCooldown: 1.15,
  stealChance: 0.52,
  actionCooldown: 0.9,
  // בלודג'רים
  bludgerSpeed: 27,
  bludgerHitRange: 3.8,
  bludgerHitRadius: 1.65,
  bludgerHomeSpeed: 10,
  bludgerHomingTime: 1.7,
  hitCooldown: 1.1,
  stunTime: 1.45,
  // סניטש
  snitchSpawnAt: 8,
  /** טווח תפיסה אוטומטית של מחפשי AI */
  snitchCatchRange: 3.4,
  /** טווח נדיב ללחיצת E של השחקן — זינוק אל הסניטש */
  snitchLungeRange: 9,
  // החלפת שחקן
  switchCooldown: 0.35,
  autoSwitchEvery: 2.2,
  autoSwitchGrace: 4,
} as const;

/** שמות ברירת המחדל של השחקנים בכל קבוצה (לפי תפקיד וסלוט) */
const TEAM_ROSTERS: Record<Team, Record<Role, string[]>> = {
  0: {
    chaser: ["הרמיוני גריינג׳ר", "ג׳יני ויזלי", "אנג׳לינה ג׳ונסון"],
    beater: ["פרד ויזלי", "ג׳ורג׳ ויזלי"],
    keeper: ["אוליבר ווד"],
    seeker: ["הארי פוטר"],
  },
  1: {
    chaser: ["מרקוס פלינט", "אדריאן פיוסי", "גרהאם מונטגיו"],
    beater: ["וינסנט קראב", "גרגורי גויל"],
    keeper: ["מיילס בלטשלי"],
    seeker: ["דראקו מלפוי"],
  },
};

export type QPlayer = {
  id: number;
  team: Team;
  role: Role;
  /** שם השחקן (לדוגמה: הארי פוטר, אוליבר ווד, פרד וג׳ורג׳ ויזלי) */
  name: string;
  /** מקום בקבוצה (לפיזור) */
  slot: number;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  home: Vec3;
  stun: number;
  actionCooldown: number;
  catchCooldown: number;
  /** אנימציית חביטה במחבט */
  swing: number;
};

export type QBall = {
  kind: "quaffle" | "bludger" | "snitch";
  pos: Vec3;
  prevPos: Vec3;
  vel: Vec3;
  /** שחקן שמחזיק את הקוואפל */
  owner: number | null;
  /** יעד המסירה (קוואפל) או יעד הבלודג'ר */
  target: number | null;
  /** לקבוצה של מי שירה/חבט */
  team: Team | null;
  /** מי חבט בבלודג'ר לאחרונה */
  lastHitBy: number | null;
  /** זמן שנותר לרדיפה של בלודג'ר */
  homing: number;
  /** זמן שנותר למסירה באוויר */
  passTime: number;
  /** האם הכדור הוא בעיטה לשער (אסור לתפוס אותו חוץ מהשומר) */
  shot: boolean;
  active: boolean;
  spin: number;
};

export type QuidditchEvent =
  | { type: "goal"; team: Team; by: number; points: number }
  | { type: "save"; by: number; team: Team }
  | { type: "miss"; by: number; team: Team }
  | { type: "pass"; from: number; to: number }
  | { type: "steal"; by: number; team: Team }
  | { type: "bludger"; by: number; team: Team; target: number }
  | { type: "snitch"; by: number; team: Team; points: number }
  | { type: "end"; winner: Team }
  | { type: "switch"; active: number };

export type QuidditchMatch = {
  players: QPlayer[];
  /** אינ�декс השחקן הנשלט (תמיד מצוות 0) */
  active: number;
  /** מצב הטיסה של השחקן הנשלט — משותף עם world.player */
  flight: PlayerState;
  quaffle: QBall;
  bludgers: [QBall, QBall];
  snitch: QBall;
  score: [number, number];
  time: number;
  phase: "playing" | "ended";
  winner: Team | null;
  snitchBy: number | null;
  goals: [number, number];
  saves: number;
  steals: number;
  events: QuidditchEvent[];
  rngState: number;
  autoSwitchTimer: number;
};

function rng(m: QuidditchMatch): number {
  // mulberry32 — דטרמיניסטי לפי rngState
  m.rngState = (m.rngState + 0x6d2b79f5) >>> 0;
  let t = m.rngState;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

const dist = (a: Vec3, b: Vec3): number => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

function ball(kind: QBall["kind"]): QBall {
  return {
    kind,
    pos: v3(0, 6, 0),
    prevPos: v3(0, 6, 0),
    vel: v3(0, 0, 0),
    owner: null,
    target: null,
    team: null,
    lastHitBy: null,
    homing: 0,
    passTime: 0,
    shot: false,
    active: true,
    spin: 0,
  };
}

/** מיקומי פתיחה של קבוצה. team0 בצד -Z, team1 בצד +Z */
function homeFor(team: Team, role: Role, slot: number): Vec3 {
  const s = team === 0 ? 1 : -1;
  let x = 0;
  let y = 5;
  let z = 0;
  if (role === "chaser") {
    x = [-9, 0, 9][slot] ?? 0;
    z = slot === 1 ? 2 : -7;
    y = slot === 1 ? 5 : 4;
  } else if (role === "beater") {
    x = slot === 0 ? -11 : 11;
    z = -15;
    y = 7;
  } else if (role === "keeper") {
    z = -(QUIDDITCH.goalZ - 4);
    y = 4.5;
  } else {
    z = -22;
    y = 11;
  }
  return v3(x * s, y, z * s);
}

function makePlayer(id: number, team: Team, role: Role, slot: number): QPlayer {
  const home = homeFor(team, role, slot);
  const name = TEAM_ROSTERS[team][role][slot] ?? ROLE_NAMES[role];
  return {
    id,
    team,
    role,
    name,
    slot,
    home,
    pos: clone(home),
    vel: v3(0, 0, 0),
    yaw: team === 0 ? 0 : Math.PI,
    pitch: 0,
    stun: 0,
    actionCooldown: 0,
    catchCooldown: 0,
    swing: 0,
  };
}

export function createQuidditch(
  seed = 20260616,
  startRole: Role = "seeker",
  activeName?: string,
): QuidditchMatch {
  const players: QPlayer[] = [];
  const roles: Role[] = ["chaser", "chaser", "chaser", "beater", "beater", "keeper", "seeker"];
  const slots: Record<Role, number> = { chaser: 0, beater: 0, keeper: 0, seeker: 0 };
  for (const team of [0, 1] as Team[]) {
    for (const role of roles) {
      const slot = slots[role]++;
      players.push(makePlayer(players.length, team, role, slot));
    }
  }
  // השחקן מתחיל בתפקיד של הדמות שנבחרה (ברירת מחדל: המחפש — הארי פוטר)
  const active = players.find((p) => p.team === 0 && p.role === startRole)?.id ?? 6;
  if (activeName) players[active]!.name = activeName;
  const flight = createPlayer(players[active]!.home, 0);
  flight.pos.y = 5;

  const quaffle = ball("quaffle");
  quaffle.pos = v3(0, 6.5, 0);
  quaffle.prevPos = clone(quaffle.pos);

  const b1 = ball("bludger");
  b1.pos = v3(-16, 9, -12);
  b1.prevPos = clone(b1.pos);
  const b2 = ball("bludger");
  b2.pos = v3(16, 9, 12);
  b2.prevPos = clone(b2.pos);

  const snitch = ball("snitch");
  snitch.active = false;
  snitch.pos = v3(0, 14, 0);
  snitch.prevPos = clone(snitch.pos);

  return {
    players,
    active,
    flight,
    quaffle,
    bludgers: [b1, b2],
    snitch,
    score: [0, 0],
    time: 0,
    phase: "playing",
    winner: null,
    snitchBy: null,
    goals: [0, 0],
    saves: 0,
    steals: 0,
    events: [],
    rngState: seed >>> 0,
    autoSwitchTimer: 1.5,
  };
}

export function activePlayer(m: QuidditchMatch): QPlayer {
  return m.players[m.active]!;
}

export function playerById(m: QuidditchMatch, id: number): QPlayer {
  return m.players[id]!;
}

/** מחזיר את כל השחקנים של קבוצה לפי תפקיד */
export function teamPlayers(m: QuidditchMatch, team: Team, role?: Role): QPlayer[] {
  return m.players.filter((p) => p.team === team && (role === undefined || p.role === role));
}

/** כיוון השער שהקבוצה תוקפת */
export const attackSign = (team: Team): 1 | -1 => (team === 0 ? 1 : -1);

/** נקודת הטבעת שהקבוצה תוקפת */
export function hoopPos(team: Team, xi: number, yi: number): Vec3 {
  return v3(QUIDDITCH.hoopX[xi] ?? 0, QUIDDITCH.hoopY[yi] ?? 3, attackSign(team) * QUIDDITCH.goalZ);
}

function syncFlightToEntity(m: QuidditchMatch): void {
  const p = activePlayer(m);
  p.pos = clone(m.flight.pos);
  p.vel = clone(m.flight.vel);
  p.yaw = m.flight.yaw;
  p.pitch = m.flight.pitch;
}

/** החלפת השחקן הנשלט — מעביר את מצב הטיסה */
export function setActive(m: QuidditchMatch, idx: number): void {
  if (idx === m.active) return;
  const cur = m.players[m.active]!;
  cur.pos = clone(m.flight.pos);
  cur.vel = clone(m.flight.vel);
  cur.yaw = m.flight.yaw;
  cur.pitch = m.flight.pitch;
  m.active = idx;
  const nxt = m.players[idx]!;
  m.flight.pos = clone(nxt.pos);
  m.flight.prevPos = clone(nxt.pos);
  m.flight.vel = clone(nxt.vel);
  m.flight.yaw = nxt.yaw;
  m.flight.pitch = nxt.pitch;
  m.events.push({ type: "switch", active: idx });
}

/** ===== פעולות שחקן ===== */

function attemptSteal(m: QuidditchMatch, thief: QPlayer, cooldownMult = 1): boolean {
  thief.actionCooldown = QUIDDITCH.stealCooldown * cooldownMult;
  if (rng(m) < QUIDDITCH.stealChance) {
    m.quaffle.owner = thief.id;
    thief.catchCooldown = 0;
    m.steals++;
    m.events.push({ type: "steal", by: thief.id, team: thief.team });
    return true;
  }
  return false;
}

function shoot(m: QuidditchMatch, p: QPlayer, accuracy = 1): void {
  const q = m.quaffle;
  p.actionCooldown = QUIDDITCH.actionCooldown + 0.3;
  const keeper = teamPlayers(m, (1 - p.team) as Team, "keeper")[0];
  // בוחר טבעת רחוקה מהשומר
  let best: Vec3 | null = null;
  let bestScore = -Infinity;
  for (let xi = 0; xi < QUIDDITCH.hoopX.length; xi++) {
    for (let yi = 0; yi < QUIDDITCH.hoopY.length; yi++) {
      const h = hoopPos(p.team, xi, yi);
      const kd = keeper ? Math.hypot(h.x - keeper.pos.x, h.y - keeper.pos.y) : 0;
      const score = kd + rng(m) * 1.5;
      if (score > bestScore) {
        bestScore = score;
        best = h;
      }
    }
  }
  if (!best) return;
  const from = v3(p.pos.x, p.pos.y, p.pos.z);
  // כיוון אל הטבעת + פספוס שגדל עם המרחק
  const d = dist(from, best);
  const err = (0.35 + d * 0.035) * (0.4 + rng(m) * 0.9) * accuracy;
  const target = v3(
    best.x + (rng(m) - 0.5) * 2 * err,
    best.y + (rng(m) - 0.5) * 2 * err,
    best.z,
  );
  const dir = normalize({ x: target.x - from.x, y: target.y - from.y, z: target.z - from.z });
  // מעט פיצוי כבידה
  dir.y += (2.2 * d) / (QUIDDITCH.shootSpeed * QUIDDITCH.shootSpeed);
  const dn = normalize(dir);
  q.owner = null;
  q.prevPos = clone(from);
  q.pos = v3(from.x + dn.x * QUIDDITCH.carryOffset, from.y + dn.y * QUIDDITCH.carryOffset, from.z + dn.z * QUIDDITCH.carryOffset);
  q.vel = v3(dn.x * QUIDDITCH.shootSpeed, dn.y * QUIDDITCH.shootSpeed, dn.z * QUIDDITCH.shootSpeed);
  q.shot = true;
  q.team = p.team;
  q.target = null;
  q.passTime = 0;
  q.lastHitBy = p.id;
}

function passBall(m: QuidditchMatch, from: QPlayer, to: QPlayer): void {
  const q = m.quaffle;
  from.actionCooldown = QUIDDITCH.actionCooldown;
  const lead = 0.22;
  const tx = to.pos.x + to.vel.x * lead;
  const ty = to.pos.y + to.vel.y * lead;
  const tz = to.pos.z + to.vel.z * lead;
  const d = Math.hypot(tx - from.pos.x, ty - from.pos.y, tz - from.pos.z);
  const dir = normalize({ x: tx - from.pos.x, y: ty - from.pos.y, z: tz - from.pos.z });
  const speed = Math.max(15, Math.min(QUIDDITCH.passSpeed, d * 1.5 + 6));
  q.owner = null;
  q.prevPos = clone(from.pos);
  q.pos = v3(from.pos.x + dir.x * QUIDDITCH.carryOffset, from.pos.y + dir.y * QUIDDITCH.carryOffset, from.pos.z + dir.z * QUIDDITCH.carryOffset);
  q.vel = v3(dir.x * speed, dir.y * speed + (1.2 * d) / speed, dir.z * speed);
  q.shot = false;
  q.team = from.team;
  q.target = to.id;
  q.passTime = QUIDDITCH.passTimeout;
  q.lastHitBy = from.id;
  m.events.push({ type: "pass", from: from.id, to: to.id });
}

function hitBludger(m: QuidditchMatch, beater: QPlayer, rangeBonus = 0): boolean {
  if (beater.actionCooldown > 0) return false;
  const maxRange = QUIDDITCH.bludgerHitRange + rangeBonus;
  // ближайший свободный блиджер
  let bi = -1;
  let bd = Infinity;
  m.bludgers.forEach((b, i) => {
    if (b.homing > 0.25) return;
    const d = dist(beater.pos, b.pos);
    if (d < maxRange && d < bd) {
      bd = d;
      bi = i;
    }
  });
  if (bi < 0) return false;
  const b = m.bludgers[bi]!;
  const opp = m.players.filter((p) => p.team !== beater.team && p.stun <= 0);
  const carrier = opp.find((p) => m.quaffle.owner === p.id);
  let target = carrier;
  if (!target) {
    let nd = Infinity;
    for (const p of opp) {
      const d = dist(beater.pos, p.pos);
      if (d < nd) {
        nd = d;
        target = p;
      }
    }
  }
  beater.swing = 0.35;
  beater.actionCooldown = QUIDDITCH.hitCooldown;
  if (!target) return false;
  const dir = normalize({ x: target.pos.x - b.pos.x, y: target.pos.y - b.pos.y, z: target.pos.z - b.pos.z });
  b.vel = v3(dir.x * QUIDDITCH.bludgerSpeed, dir.y * QUIDDITCH.bludgerSpeed, dir.z * QUIDDITCH.bludgerSpeed);
  b.target = target.id;
  b.team = beater.team;
  b.lastHitBy = beater.id;
  b.homing = QUIDDITCH.bludgerHomingTime;
  return true;
}

/** פעולת E של השחקן הנשלט */
function playerAction(m: QuidditchMatch, mods: PlayerMods): void {
  const p = activePlayer(m);
  const q = m.quaffle;
  if (p.role === "chaser") {
    if (q.owner === p.id) {
      shoot(m, p, mods.shootAccuracy);
    } else if (q.owner !== null) {
      const owner = m.players[q.owner]!;
      if (owner.team !== p.team && p.actionCooldown <= 0 && dist(p.pos, owner.pos) <= QUIDDITCH.stealRange) {
        attemptSteal(m, p, mods.stealCooldownMult);
      } else if (owner.team === p.team && owner.id !== p.id && dist(p.pos, owner.pos) <= 26) {
        // קרא למסירה
        passBall(m, owner, p);
      }
    }
  } else if (p.role === "beater") {
    hitBludger(m, p, mods.bludgerRangeBonus);
  } else if (p.role === "seeker") {
    attemptSnitchCatch(m, p, mods);
  }
}

/**
 * ניסיון תפיסת סניטש בלחיצת E.
 * אם המחפש שלך לא רחוק מהסניטש — תופס תמיד, אלא אם המחפש השני קרוב יותר (ואז הוא תופס).
 */
function attemptSnitchCatch(m: QuidditchMatch, p: QPlayer, mods: PlayerMods): boolean {
  const s = m.snitch;
  if (!s.active) return false;
  const d = dist(p.pos, s.pos);
  // טווח נדיב ללחיצת E — מספיק להתקרב ואפשר "לזנק" אל הסניטש
  if (d > QUIDDITCH.snitchLungeRange + mods.catchBonus) return false;
  const rival = m.players.find((q) => q.role === "seeker" && q.team !== p.team);
  if (rival && dist(rival.pos, s.pos) < d) {
    catchSnitch(m, rival);
    return true;
  }
  // זינוק אל הסניטש לפני התפיסה
  m.flight.pos = clone(s.pos);
  m.flight.prevPos = clone(s.pos);
  m.flight.vel = v3(0, 0, 0);
  syncFlightToEntity(m);
  catchSnitch(m, p);
  return true;
}

/** ===== AI ===== */

function steer(_m: QuidditchMatch, p: QPlayer, target: Vec3, speed: number, dt: number, stopDist = 0.6): void {
  const dx = target.x - p.pos.x;
  const dy = target.y - p.pos.y;
  const dz = target.z - p.pos.z;
  const d = Math.hypot(dx, dy, dz);
  let tx = 0;
  let ty = 0;
  let tz = 0;
  if (d > stopDist) {
    const s = Math.min(speed, d * 2.4);
    tx = (dx / d) * s;
    ty = (dy / d) * s;
    tz = (dz / d) * s;
  }
  if (p.stun > 0) {
    tx = 0;
    ty = 0;
    tz = 0;
  }
  const k = QUIDDITCH.aiAccel;
  p.vel.x = expDamp(p.vel.x, tx, k, dt);
  p.vel.y = expDamp(p.vel.y, ty, k, dt);
  p.vel.z = expDamp(p.vel.z, tz, k, dt);
  p.pos.x += p.vel.x * dt;
  p.pos.y += p.vel.y * dt;
  p.pos.z += p.vel.z * dt;
  p.pos.x = clamp(p.pos.x, -QUIDDITCH.aiHalfW, QUIDDITCH.aiHalfW);
  p.pos.z = clamp(p.pos.z, -QUIDDITCH.aiHalfL, QUIDDITCH.aiHalfL);
  p.pos.y = clamp(p.pos.y, QUIDDITCH.aiMinY, QUIDDITCH.aiMaxY);
  const sp = Math.hypot(p.vel.x, p.vel.y, p.vel.z);
  if (sp > 0.6) {
    p.yaw = Math.atan2(p.vel.x, p.vel.z);
    p.pitch = clamp(Math.asin(clamp(p.vel.y / sp, -1, 1)), -0.55, 0.55);
  }
  p.vel.y *= 1 - 0.4 * dt;
}

function bestPassTarget(m: QuidditchMatch, from: QPlayer): QPlayer | null {
  const q = m.quaffle;
  const s = attackSign(from.team);
  const user = activePlayer(m);
  let best: QPlayer | null = null;
  let bestScore = -Infinity;
  for (const t of m.players) {
    if (t.team !== from.team || t.id === from.id || t.role === "keeper" || t.stun > 0) continue;
    if (t.role === "chaser") continue;
    if (q.owner === t.id) continue;
    const d = dist(from.pos, t.pos);
    if (d > 28 || d < 4) continue;
    const advance = t.pos.z * s;
    const openness = Math.min(...m.players.filter((o) => o.team !== from.team).map((o) => dist(o.pos, t.pos)), 12);
    let score = advance * 0.45 + openness * 0.8;
    // מחבט לא מקבל מסירה לרוב
    if (t.role === "beater") score -= 12;
    if (t.role === "seeker") score -= 18;
    if (t.id === user.id && from.team === 0) score += 6;
    if (score > bestScore) {
      bestScore = score;
      best = t;
    }
  }
  return best;
}

function aiChaser(m: QuidditchMatch, p: QPlayer, dt: number): void {
  const q = m.quaffle;
  const s = attackSign(p.team);
  const enemyGoal = v3(0, 4.5, s * QUIDDITCH.goalZ);
  if (q.owner === p.id) {
    // נושא את הקוואפל — מתקדם לשער ובובע
    const target = v3(clamp(p.pos.x * 0.55, -12, 12), 5.5 + Math.sin(m.time * 1.1 + p.id) * 1.6, s * (QUIDDITCH.goalZ - 12));
    steer(m, p, target, QUIDDITCH.speedChaser * 0.95, dt, 1.5);
    const dz = Math.abs(enemyGoal.z - p.pos.z);
    const pressure = m.players.some((o) => o.team !== p.team && o.stun <= 0 && dist(o.pos, p.pos) < 3.2);
    if (p.actionCooldown <= 0 && (dz < QUIDDITCH.shootRange || (pressure && dz < 30))) {
      if (pressure && rng(m) < 0.4) {
        const t = bestPassTarget(m, p);
        if (t) {
          passBall(m, p, t);
          return;
        }
      }
      shoot(m, p);
    } else if (p.actionCooldown <= 0 && pressure) {
      const t = bestPassTarget(m, p);
      if (t && rng(m) < 0.06) passBall(m, p, t);
    }
    return;
  }
  if (q.owner === null) {
    // כדור חופשי/במסירה/בבעיטה
    if (q.shot) {
      // לא רודפים אחרי בעיטה — חוזרים לעמדת תמיכה
      const support = v3(p.slot === 1 ? 0 : (p.slot - 1) * 14, 7, s * 12);
      steer(m, p, support, QUIDDITCH.speedChaser * 0.7, dt, 1.2);
      return;
    }
    const team = teamPlayers(m, p.team, "chaser");
    const nearest = team.slice().sort((a, b) => dist(a.pos, q.pos) - dist(b.pos, q.pos))[0];
    if (nearest?.id === p.id || (q.target !== null && q.target === p.id)) {
      steer(m, p, q.pos, QUIDDITCH.speedChaser, dt, 0.2);
    } else {
      // תמיכה: צור עומק לפני השער
      const lane = p.slot === 0 ? -11 : p.slot === 2 ? 11 : 0;
      const targetPoint = v3(lane, 7, s * (QUIDDITCH.goalZ - 16));
      steer(m, p, targetPoint, QUIDDITCH.speedChaser * 0.78, dt, 1.5);
    }
    return;
  }
  const owner = m.players[q.owner]!;
  if (owner.team === p.team) {
    // תמיכה בהתקפה
    const lanes = [-13, 0, 13];
    const lane = lanes[p.slot] ?? 0;
    const target =
      owner.id === p.id ? v3(lane, 6.5, s * (QUIDDITCH.goalZ - 14))
        : v3(clamp(owner.pos.x * 0.5 + lane, -14, 14), 6.5 + Math.sin(m.time * 1.3 + p.slot) * 1.2, s * (QUIDDITCH.goalZ - 15 - p.slot * 2));
    steer(m, p, target, QUIDDITCH.speedChaser * 0.82, dt, 1.4);
  } else {
    // הגנה: הקרוב תוקף, השאר מכסים
    const chasers = teamPlayers(m, p.team, "chaser");
    const nearest = chasers.slice().sort((a, b) => dist(a.pos, owner.pos) - dist(b.pos, owner.pos))[0];
    if (nearest?.id === p.id) {
      steer(m, p, owner.pos, QUIDDITCH.speedChaser * 1.05, dt, 0.4);
      if (p.stun <= 0 && p.actionCooldown <= 0 && dist(p.pos, owner.pos) <= QUIDDITCH.stealRange) {
        attemptSteal(m, p);
      }
    } else {
      const ownGoal = v3(0, 5, -s * (QUIDDITCH.goalZ - 14));
      const towardOwn = normalize({ x: ownGoal.x - owner.pos.x, y: 0, z: ownGoal.z - owner.pos.z });
      const markOffset = (p.slot - 1) * 7;
      const target = v3(
        owner.pos.x + towardOwn.x * 8 + markOffset,
        6,
        owner.pos.z + towardOwn.z * 8,
      );
      steer(m, p, target, QUIDDITCH.speedChaser * 0.82, dt, 1.5);
      if (p.actionCooldown <= 0 && dist(p.pos, owner.pos) <= QUIDDITCH.stealRange + 0.4) {
        attemptSteal(m, p);
      }
    }
  }
}

function aiKeeper(m: QuidditchMatch, p: QPlayer, dt: number): void {
  const q = m.quaffle;
  const own = -attackSign(p.team);
  const goalZ = own * QUIDDITCH.goalZ;
  // אם השומר מחזיק בכדור — מוסר לשחקן פנוי
  if (q.owner === p.id) {
    const t = bestPassTarget(m, p);
    if (t && p.actionCooldown <= 0) passBall(m, p, t);
    else steer(m, p, v3(clamp(p.pos.x, -9, 9), 6, goalZ - own * 5), QUIDDITCH.speedKeeper * 0.7, dt, 0.8);
    return;
  }
  // כדור חופשי ליד השער — צא לתפוס
  const looseNear = q.owner === null && !q.shot && Math.abs(q.pos.z - goalZ) < 15 && Math.abs(q.pos.x) < 13;
  if (looseNear) {
    steer(m, p, q.pos, QUIDDITCH.speedKeeper * 1.2, dt, 0.2);
    return;
  }
  // עקוב אחרי הכדור או הנושא
  const focus = q.owner !== null ? m.players[q.owner]!.pos : q.pos;
  let tx = clamp(focus.x, -PITCH.goalRingSpread - 2.5, PITCH.goalRingSpread + 2.5);
  let ty = clamp(focus.y, 2.5, 6.5);
  // בעיטת יריב — צפה לנקודת החיתוך עם המישור
  if (q.shot && q.team !== null && q.team !== p.team) {
    const vz = q.vel.z;
    if (Math.abs(vz) > 4 && Math.sign(vz) === own) {
      const tCross = (goalZ - q.pos.z) / vz;
      if (tCross > 0 && tCross < 2.5) {
        tx = clamp(q.pos.x + q.vel.x * tCross, -PITCH.goalRingSpread - 2.5, PITCH.goalRingSpread + 2.5);
        ty = clamp(q.pos.y + q.vel.y * tCross - 1.1 * tCross * tCross, 1.8, 6.8);
      }
    }
  }
  steer(m, p, v3(tx, ty, goalZ + own * 2.4), QUIDDITCH.speedKeeper, dt, 0.5);
}

function aiBeater(m: QuidditchMatch, p: QPlayer, dt: number): void {
  const q = m.quaffle;
  // בחר בלודג'ר הזמין הקרוב ביותר
  let best = m.bludgers[0]!;
  let bestD = dist(p.pos, best.pos) + best.homing * 6;
  for (const b of m.bludgers) {
    const d = dist(p.pos, b.pos) + b.homing * 6;
    if (d < bestD) {
      bestD = d;
      best = b;
    }
  }
  // אם יש נושא כדור מיריב — עדיף לרדוף אחרי בלודג'ר שיכול לפגוע בו
  const enemyCarrier = q.owner !== null && m.players[q.owner]!.team !== p.team ? m.players[q.owner]! : null;
  const ownCarrier = q.owner !== null && m.players[q.owner]!.team === p.team ? m.players[q.owner]! : null;
  let target: Vec3 = best.pos;
  if (ownCarrier) {
    // הגן על נושא הכדור: הישאר בינו לבין שחקן יריב מאיים/בלודג'ר
    const threat = m.bludgers.some((b) => dist(b.pos, ownCarrier.pos) < 14 && b.team !== p.team);
    if (threat) {
      const danger = m.bludgers.slice().sort((a, b) => dist(a.pos, ownCarrier.pos) - dist(b.pos, ownCarrier.pos))[0]!;
      target = danger.pos;
    } else if (best.homing > 0.2 && best.team === p.team) {
      // הכדור שלנו בדרכו ליריב — הישאר קרוב ליד נושא הכדור
      target = v3(ownCarrier.pos.x + (p.slot === 0 ? -4 : 4), ownCarrier.pos.y + 1.2, ownCarrier.pos.z + (p.team === 0 ? 3 : -3));
    }
  } else if (enemyCarrier && best.homing <= 0.2) {
    // רמז: ההומניג יבחר את הנושא אוטומטית
  }
  steer(m, p, target, QUIDDITCH.speedBeater, dt, 0.4);
  if (p.stun <= 0 && p.actionCooldown <= 0 && dist(p.pos, best.pos) <= QUIDDITCH.bludgerHitRange) {
    hitBludger(m, p);
  }
}

function aiSeeker(m: QuidditchMatch, p: QPlayer, dt: number): void {
  const sn = m.snitch;
  if (sn.active) {
    steer(m, p, sn.pos, QUIDDITCH.speedSeeker, dt, 0.15);
  } else {
    const a = m.time * 0.35 + (p.team === 0 ? 0 : Math.PI);
    steer(m, p, v3(Math.cos(a) * 10, 12 + Math.sin(m.time * 0.9 + p.id) * 2, Math.sin(a) * 16), QUIDDITCH.speedSeeker * 0.5, dt, 1.2);
  }
}

function aiStep(m: QuidditchMatch, p: QPlayer, dt: number): void {
  if (p.stun > 0) {
    // שחקן המום עודכן גם ב-steer — כאן רק מאטים
    const k = 1 / (1 + 3 * dt);
    p.vel.x *= k;
    p.vel.y *= k;
    p.vel.z *= k;
    p.pos.x += p.vel.x * dt;
    p.pos.y = clamp(p.pos.y + p.vel.y * dt, QUIDDITCH.aiMinY, QUIDDITCH.aiMaxY);
    p.pos.z += p.vel.z * dt;
    stopAIPositions(p);
    return;
  }
  switch (p.role) {
    case "chaser":
      aiChaser(m, p, dt);
      break;
    case "keeper":
      aiKeeper(m, p, dt);
      break;
    case "beater":
      aiBeater(m, p, dt);
      break;
    case "seeker":
      aiSeeker(m, p, dt);
      break;
  }
  stopAIPositions(p);
}

function stopAIPositions(p: QPlayer): void {
  p.pos.x = clamp(p.pos.x, -QUIDDITCH.aiHalfW, QUIDDITCH.aiHalfW);
  p.pos.z = clamp(p.pos.z, -QUIDDITCH.aiHalfL, QUIDDITCH.aiHalfL);
  p.pos.y = clamp(p.pos.y, QUIDDITCH.aiMinY, QUIDDITCH.aiMaxY);
}

/** ===== עדכון כדורים ===== */

function stepQuaffle(m: QuidditchMatch, dt: number, mods: PlayerMods): void {
  const q = m.quaffle;
  q.spin += dt * 9;
  if (q.owner !== null) {
    const o = m.players[q.owner]!;
    const dir = forwardVector(o.yaw, o.pitch);
    q.prevPos = clone(q.pos);
    q.pos = v3(
      o.pos.x + dir.x * QUIDDITCH.carryOffset,
      o.pos.y + dir.y * QUIDDITCH.carryOffset,
      o.pos.z + dir.z * QUIDDITCH.carryOffset,
    );
    q.vel = clone(o.vel);
    q.shot = false;
    q.target = null;
    q.team = o.team;
    q.passTime = 0;
    return;
  }

  q.prevPos = clone(q.pos);
  // תנועה
  q.pos.x += q.vel.x * dt;
  q.pos.y += q.vel.y * dt;
  q.pos.z += q.vel.z * dt;
  if (q.shot) {
    // כדור בעיטה עף ישר כמעט (גרר קטן וכבידה קלה)
    q.vel.y -= 2.2 * dt;
    const k = 1 / (1 + 0.06 * dt);
    q.vel.x *= k;
    q.vel.y *= k;
    q.vel.z *= k;
  } else {
    // מסירה — גרר חזק יותר
    const k = 1 / (1 + 0.35 * dt);
    q.vel.x *= k;
    q.vel.y *= k;
    q.vel.z *= k;
    q.vel.y -= 1.2 * dt;
  }
  // רצפה/תקרה
  if (q.pos.y < 0.9) {
    q.pos.y = 0.9;
    q.vel.y = Math.abs(q.vel.y) * 0.45;
    q.vel.x *= 0.7;
    q.vel.z *= 0.7;
  }
  // מחוץ למגרש — מחזירים פנימה
  if (Math.abs(q.pos.x) > QUIDDITCH.aiHalfW + 3) {
    q.pos.x = Math.sign(q.pos.x) * (QUIDDITCH.aiHalfW + 3);
    q.vel.x *= -0.4;
  }
  if (Math.abs(q.pos.z) > QUIDDITCH.aiHalfL + 2) {
    q.pos.z = Math.sign(q.pos.z) * (QUIDDITCH.aiHalfL + 2);
    q.vel.z *= -0.4;
  }

  // ===== בעיטת שער =====
  if (q.shot && q.team !== null) {
    const s = attackSign(q.team);
    const planeZ = s * QUIDDITCH.goalZ;
    const crossed = s > 0 ? q.prevPos.z < planeZ && q.pos.z >= planeZ : q.prevPos.z > planeZ && q.pos.z <= planeZ;
    if (crossed) {
      const denom = q.pos.z - q.prevPos.z;
      const t = Math.abs(denom) > 1e-6 ? (planeZ - q.prevPos.z) / denom : 0;
      const cx = q.prevPos.x + (q.pos.x - q.prevPos.x) * t;
      const cy = q.prevPos.y + (q.pos.y - q.prevPos.y) * t;
      // האם עבר בטבעת כלשהי?
      let scored = false;
      for (const hx of QUIDDITCH.hoopX) {
        for (const hy of QUIDDITCH.hoopY) {
          if (Math.abs(cx - hx) <= QUIDDITCH.hoopHit && Math.abs(cy - hy) <= QUIDDITCH.hoopHit) scored = true;
        }
      }
      const shooter = q.lastHitBy ?? 0;
      const shooterTeam = q.team;
      if (scored) {
        const team = q.team;
        m.score[team] += QUIDDITCH.quafflePoints;
        m.goals[team]++;
        m.events.push({ type: "goal", team, by: shooter, points: QUIDDITCH.quafflePoints });
        // הוצאה מחדש מהמרכז
        q.pos = v3(0, 6.5, 0);
        q.prevPos = clone(q.pos);
        q.vel = v3(0, 0, 0);
        q.shot = false;
        q.team = null;
        q.target = null;
        q.lastHitBy = null;
        return;
      }
      // פספוס — חוזר למגרש
      q.shot = false;
      q.team = null;
      q.target = null;
      q.pos.z = planeZ - s * 0.6;
      q.vel.z *= -0.45;
      q.vel.x *= 0.6;
      q.vel.y *= 0.6;
      m.events.push({ type: "miss", by: shooter, team: shooterTeam });
      q.lastHitBy = null;
      // נשאר חופשי
    }
  }

  // ===== השומר תופס בעיטה =====
  if (q.shot && q.team !== null) {
    for (const p of m.players) {
      if (p.role !== "keeper" || p.team === q.team || p.stun > 0) continue;
      const kRange = QUIDDITCH.keeperCatchRange + (p.id === m.active ? mods.saveBonus : 0);
      if (dist(p.pos, q.pos) <= kRange) {
        q.owner = p.id;
        q.shot = false;
        q.team = null;
        q.target = null;
        q.vel = v3(0, 0, 0);
        m.saves++;
        p.actionCooldown = 0.5;
        m.events.push({ type: "save", by: p.id, team: p.team });
        return;
      }
    }
    return;
  }

  // ===== מסירה =====
  if (q.target !== null) {
    q.passTime -= dt;
    const rec = m.players[q.target]!;
    const canCatch = rec.stun <= 0 && rec.catchCooldown <= 0 && dist(rec.pos, q.pos) <= QUIDDITCH.passCatchRange;
    if (canCatch) {
      q.owner = rec.id;
      q.target = null;
      q.team = rec.team;
      return;
    }
    // יריב חוטף מסירה במקרה שהוא ממש על הכדור
    for (const p of m.players) {
      if (p.team === q.team || p.role === "keeper" || p.stun > 0 || p.catchCooldown > 0) continue;
      if (dist(p.pos, q.pos) <= 1.5) {
        q.owner = p.id;
        q.target = null;
        q.team = p.team;
        return;
      }
    }
    if (q.passTime <= 0) {
      q.target = null;
      q.team = null;
    }
    return;
  }

  // ===== כדור חופשי — מי שמגיע תופס =====
  if (!q.shot) {
    let best: QPlayer | null = null;
    let bd = Infinity;
    for (const p of m.players) {
      if (p.stun > 0 || p.catchCooldown > 0) continue;
      const d = dist(p.pos, q.pos);
      let range = p.role === "keeper" ? QUIDDITCH.keeperCatchRange : QUIDDITCH.catchRange;
      if (p.id === m.active) range += mods.catchBonus + (p.role === "keeper" ? mods.saveBonus : 0);
      if (d <= range && d < bd) {
        bd = d;
        best = p;
      }
    }
    if (best) {
      q.owner = best.id;
      q.team = best.team;
      q.target = null;
      q.lastHitBy = null;
      best.catchCooldown = 0.25;
    }
  }
}

function stepBludgers(m: QuidditchMatch, dt: number): void {
  for (const b of m.bludgers) {
    b.spin += dt * 5;
    b.prevPos = clone(b.pos);
    if (b.homing > 0) {
      b.homing -= dt;
      const target = b.target !== null ? m.players[b.target] : null;
      if (!target || target.stun > 0) {
        b.target = null;
        b.homing = 0;
      } else {
        // הכוונה מראש? פשוט לוטוס ישר אל השחקן
        const dir = normalize({ x: target.pos.x - b.pos.x, y: target.pos.y - b.pos.y, z: target.pos.z - b.pos.z });
        b.vel.x = expDamp(b.vel.x, dir.x * QUIDDITCH.bludgerSpeed, 1.8, dt);
        b.vel.y = expDamp(b.vel.y, dir.y * QUIDDITCH.bludgerSpeed, 1.8, dt);
        b.vel.z = expDamp(b.vel.z, dir.z * QUIDDITCH.bludgerSpeed, 1.8, dt);
      }
    }
    if (b.homing <= 0) {
      // ריחוף סיבובי חסר מנוחה במרכז המגרש
      const i = m.bludgers.indexOf(b);
      const a = m.time * 0.45 + i * Math.PI;
      const tx = Math.cos(a) * 19;
      const ty = 8 + Math.sin(m.time * 1.3 + i * 2) * 3.2;
      const tz = Math.sin(a) * 26;
      const dir = normalize({ x: tx - b.pos.x, y: ty - b.pos.y, z: tz - b.pos.z });
      b.vel.x = expDamp(b.vel.x, dir.x * QUIDDITCH.bludgerHomeSpeed, 1.6, dt);
      b.vel.y = expDamp(b.vel.y, dir.y * QUIDDITCH.bludgerHomeSpeed, 1.6, dt);
      b.vel.z = expDamp(b.vel.z, dir.z * QUIDDITCH.bludgerHomeSpeed, 1.6, dt);
      b.target = null;
      b.team = null;
      b.lastHitBy = null;
    }
    b.pos.x += b.vel.x * dt;
    b.pos.y = clamp(b.pos.y + b.vel.y * dt, 2.2, QUIDDITCH.aiMaxY);
    b.pos.z += b.vel.z * dt;

    // התנגשות עם שחקן מהקבוצה היריבה
    if (b.team !== null && b.homing > 0.05) {
      for (const p of m.players) {
        if (p.team === b.team || p.stun > 0) continue;
        if (dist(p.pos, b.pos) <= QUIDDITCH.bludgerHitRadius) {
          stunPlayer(m, p, b);
          b.homing = 0;
          b.target = null;
          b.vel.x *= -0.35;
          b.vel.y *= 0.3;
          b.vel.z *= -0.35;
          break;
        }
      }
    }
  }
}

function stunPlayer(m: QuidditchMatch, p: QPlayer, b: QBall): void {
  p.stun = QUIDDITCH.stunTime;
  p.actionCooldown = QUIDDITCH.stunTime;
  p.catchCooldown = 1.2;
  p.swing = 0;
  p.vel.x = b.vel.x * 0.3;
  p.vel.z = b.vel.z * 0.3;
  p.vel.y = 2;
  if (m.quaffle.owner === p.id) {
    const q = m.quaffle;
    q.owner = null;
    q.shot = false;
    q.target = null;
    q.team = null;
    const dir = normalize(b.vel);
    q.pos = v3(p.pos.x + dir.x * 1.5, p.pos.y + 0.4, p.pos.z + dir.z * 1.5);
    q.prevPos = clone(q.pos);
    q.vel = v3(b.vel.x * 0.35, 3.5, b.vel.z * 0.35);
  }
  m.events.push({ type: "bludger", by: b.lastHitBy ?? -1, team: (b.team ?? 0), target: p.id });
}

function stepSnitch(m: QuidditchMatch, dt: number, mods: PlayerMods): void {
  const s = m.snitch;
  if (!s.active) {
    if (m.time >= QUIDDITCH.snitchSpawnAt) {
      s.active = true;
      s.pos = v3(0, 17, 0);
      s.prevPos = clone(s.pos);
    }
    return;
  }
  s.spin += dt * 22;
  // תנועה פראית אך חלקה בתוך המגרש — איטית מספיק כדי שאפשר יהיה להשיג אותה
  const t = m.time;
  const speedScale = 1 + Math.min(t, 120) / 240; // מואץ בהדרגה (עד פי 1.5)
  const nx = Math.sin(t * 1.37) * 9 + Math.sin(t * 2.9 + 1.2) * 3;
  const ny = 10 + Math.sin(t * 1.71 + 0.6) * 3.5 + Math.sin(t * 3.3) * 1.2;
  const nz = Math.cos(t * 1.13) * 16 + Math.sin(t * 2.3 + 2.1) * 4;
  // נגזרת אנליטית → מהירות
  const vx = (Math.cos(t * 1.37) * 1.37 * 9 + Math.cos(t * 2.9 + 1.2) * 2.9 * 3) * speedScale * 0.32;
  const vy = (Math.cos(t * 1.71 + 0.6) * 1.71 * 3.5 + Math.cos(t * 3.3) * 3.3 * 1.2) * speedScale * 0.32;
  const vz = (-Math.sin(t * 1.13) * 1.13 * 16 + Math.cos(t * 2.3 + 2.1) * 2.3 * 4) * speedScale * 0.32;
  s.prevPos = clone(s.pos);
  s.pos = v3(clamp(nx, -18, 18), clamp(ny, 4, 20), clamp(nz, -30, 30));
  s.vel = v3(vx, vy, vz);

  // תפיסה: המחפש שנשלט בידי השחקן תופס רק בלחיצת E; שאר המחפשים (AI) תופסים אוטומטית
  const active = activePlayer(m);
  const userSeeker = active.role === "seeker" && active.stun <= 0 ? active : null;
  const userDist = userSeeker ? dist(userSeeker.pos, s.pos) : Infinity;
  const userRange = QUIDDITCH.snitchCatchRange + mods.catchBonus;
  for (const p of m.players) {
    if (p.role !== "seeker" || p.stun > 0 || p.id === m.active) continue;
    const d = dist(p.pos, s.pos);
    if (d > QUIDDITCH.snitchCatchRange) continue;
    // אם המחפש של השחקן קרוב יותר (ובטווח) — לו יש קדימות ללחיצת E
    if (userSeeker && userSeeker.team !== p.team && userDist <= userRange && userDist <= d) continue;
    catchSnitch(m, p);
    return;
  }
}

function catchSnitch(m: QuidditchMatch, p: QPlayer): void {
  const team = p.team;
  m.score[team] += QUIDDITCH.snitchPoints;
  m.snitch.active = false;
  m.snitchBy = p.id;
  m.events.push({ type: "snitch", by: p.id, team, points: QUIDDITCH.snitchPoints });
  m.phase = "ended";
  const a = m.score[0];
  const b = m.score[1];
  m.winner = a === b ? team : a > b ? 0 : 1;
  m.events.push({ type: "end", winner: m.winner });
}

/** ===== צעד ראשי ===== */

export type QuidditchInput = {
  cmd: FlightCommand;
  action?: boolean;
  switchPlayer?: boolean;
  /** בונוסי המטאטא והדמות של השחקן */
  mods?: PlayerMods;
};

export function stepQuidditch(m: QuidditchMatch, input: QuidditchInput, dt: number): void {
  if (m.phase === "ended") return;
  m.time += dt;
  const mods = input.mods ?? DEFAULT_MODS;

  // טיימרים
  for (const p of m.players) {
    if (p.stun > 0) p.stun = Math.max(0, p.stun - dt);
    if (p.actionCooldown > 0) p.actionCooldown = Math.max(0, p.actionCooldown - dt);
    if (p.catchCooldown > 0) p.catchCooldown = Math.max(0, p.catchCooldown - dt);
    if (p.swing > 0) p.swing = Math.max(0, p.swing - dt);
  }

  // החלפת שחקן (F)
  if (input.switchPlayer) {
    // מחזור: מרדפים → חובטים → שומר → מחפש → חוזר
    const order = teamPlayers(m, 0).map((p) => p.id);
    const pos = order.indexOf(m.active);
    const next = order[(pos + 1) % order.length]!;
    setActive(m, next);
    m.autoSwitchTimer = QUIDDITCH.autoSwitchGrace;
  }

  // שחקן המשתמש
  const act = activePlayer(m);
  const userCmd = act.stun > 0 ? emptyCommand() : input.cmd;
  stepPlayer(m.flight, userCmd, dt, QUIDDITCH.bounds, {
    speedMult: mods.speedMult,
    accelMult: mods.accelMult,
    turnMult: mods.turnMult,
    energyMult: mods.energyMult,
  });
  syncFlightToEntity(m);

  if (input.action && act.stun <= 0) playerAction(m, mods);
  // אם השחקן תפס את הסניטש בלחיצת E — המשחק נגמר, אין טעם להמשיך בצעד
  if (m.snitchBy !== null) return;

  // AI לכל השאר
  for (const p of m.players) {
    if (p.id === m.active) continue;
    aiStep(m, p, dt);
  }

  // כדורים
  stepQuaffle(m, dt, mods);
  stepBludgers(m, dt);
  stepSnitch(m, dt, mods);

  //החלפה אוטומטית לשחקן הקרוב לכדור
  if (m.phase === "playing") {
    m.autoSwitchTimer = Math.max(0, m.autoSwitchTimer - dt);
    if (m.autoSwitchTimer <= 0) {
      m.autoSwitchTimer = QUIDDITCH.autoSwitchEvery;
      const candidate = autoSwitchCandidate(m);
      if (candidate !== m.active && activePlayer(m).stun <= 0) setActive(m, candidate);
    }
  }
}

function autoSwitchCandidate(m: QuidditchMatch): number {
  const sn = m.snitch;
  const q = m.quaffle;
  // אם הסניטש באוויר וקרוב למחפש שלנו — עבור אליו
  if (sn.active) {
    const seekers = teamPlayers(m, 0, "seeker");
    if (seekers[0] && dist(seekers[0].pos, sn.pos) < 26) return seekers[0].id;
  }
  const chasers = teamPlayers(m, 0, "chaser");
  if (q.owner !== null) {
    const owner = m.players[q.owner]!;
    if (owner.team === 0) return owner.id;
    // יריב מחזיק — הקרוב אליו
    let best = m.active;
    let bd = Infinity;
    for (const c of m.players) {
      if (c.team !== 0 || c.stun > 0 || c.role === "keeper" || c.role === "seeker") continue;
      const d = dist(c.pos, owner.pos);
      if (d < bd) {
        bd = d;
        best = c.id;
      }
    }
    return best;
  }
  // כדור חופשי
  if (!q.shot) {
    let best: number = chasers[1]?.id ?? m.active;
    let bd = Infinity;
    for (const c of chasers) {
      if (c.stun > 0) continue;
      const d = dist(c.pos, q.pos);
      if (d < bd) {
        bd = d;
        best = c.id;
      }
    }
    return best;
  }
  return m.active;
}

/** מטרת מצלמת הכדור במשחק קווידיץ' */
export function quidditchCameraTarget(m: QuidditchMatch): Vec3 {
  const sn = m.snitch;
  if (sn.active) {
    const seekers = teamPlayers(m, 0, "seeker");
    if (seekers[0] && dist(seekers[0].pos, sn.pos) < 24) return clone(sn.pos);
  }
  const q = m.quaffle;
  if (q.owner !== null) return v3(m.players[q.owner]!.pos.x, m.players[q.owner]!.pos.y + 0.8, m.players[q.owner]!.pos.z);
  if (q.shot || q.pos.y > 3) return clone(q.pos);
  return v3(0, 5, 0);
}

/** תווית קצרה למצב המשחק */
export function quidditchStatus(m: QuidditchMatch): string {
  if (m.phase === "ended") return "המשחק הסתיים";
  if (m.snitch.active) {
    const act = activePlayer(m);
    if (act.role === "seeker") {
      const d = dist(act.pos, m.snitch.pos);
      const rival = m.players.find((p) => p.role === "seeker" && p.team !== act.team);
      const rivalCloser = rival !== undefined && dist(rival.pos, m.snitch.pos) < d;
      if (d <= QUIDDITCH.snitchLungeRange + 0.6) {
        return rivalCloser ? "המחפש היריב קרוב יותר! הזדרזו!" : "לחצו E לתפיסת הסניטש!";
      }
      if (d <= 28) return `הסניטש במרחק ${Math.round(d)} מ׳ — טוסו אליו ולחצו E!`;
    }
    return "הסניטש באוויר!";
  }
  if (m.quaffle.owner === null && !m.quaffle.shot) return "קוואפל חופשי";
  if (m.quaffle.shot) return "בעיטה לשער!";
  if (m.quaffle.owner !== null) {
    const o = m.players[m.quaffle.owner]!;
    return `${TEAM_NAMES[o.team]} · ${ROLE_NAMES[o.role]} מחזיק בקוואפל`;
  }
  return "";
}
