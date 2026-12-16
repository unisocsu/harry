import { describe, expect, it } from "vitest";
import { emptyCommand } from "../entities/player";
import { v3 } from "../math";
import {
  QUIDDITCH,
  activePlayer,
  createQuidditch,
  setActive,
  stepQuidditch,
  type QuidditchMatch,
} from "../quidditch";

const STEP = 1 / 60;
const cmd0 = emptyCommand();

/** מיקום הסניטש לפי הנוסחה בזמן t (לפני ה-clamp) */
function snitchPosAt(t: number) {
  return v3(
    Math.sin(t * 1.37) * 9 + Math.sin(t * 2.9 + 1.2) * 3,
    10 + Math.sin(t * 1.71 + 0.6) * 3.5 + Math.sin(t * 3.3) * 1.2,
    Math.cos(t * 1.13) * 16 + Math.sin(t * 2.3 + 2.1) * 4,
  );
}

/** מרחיק שחקנים לא רצויים כדי לבדוד מכניקה מסוימת */
function parkEveryoneExcept(m: QuidditchMatch, keep: number[]): void {
  for (const p of m.players) {
    if (keep.includes(p.id)) continue;
    p.pos = v3(0, 22, -46);
    p.vel = v3(0, 0, 0);
  }
}

describe("Quidditch match", () => {
  it("creates 7v7 squads with canonical roles and balls", () => {
    const m = createQuidditch(1);
    expect(m.players).toHaveLength(14);
    for (const team of [0, 1] as const) {
      const squad = m.players.filter((p) => p.team === team);
      expect(squad.filter((p) => p.role === "chaser")).toHaveLength(3);
      expect(squad.filter((p) => p.role === "beater")).toHaveLength(2);
      expect(squad.filter((p) => p.role === "keeper")).toHaveLength(1);
      expect(squad.filter((p) => p.role === "seeker")).toHaveLength(1);
    }
    expect(m.bludgers).toHaveLength(2);
    expect(m.quaffle.kind).toBe("quaffle");
    expect(m.snitch.kind).toBe("snitch");
    expect(m.score).toEqual([0, 0]);
    expect(m.phase).toBe("playing");
    expect(m.players[m.active]!.team).toBe(0);
  });

  it("lets a chaser pick up the loose quaffle", () => {
    const m = createQuidditch(2, "chaser");
    parkEveryoneExcept(m, [1]);
    m.players[1]!.pos = v3(0, 5.5, -1);
    m.flight.pos = v3(0, 5.5, -1);
    for (let i = 0; i < 10; i++) stepQuidditch(m, { cmd: { ...cmd0, throttle: 1 } }, STEP);
    expect(m.quaffle.owner).toBe(1);
  });

  it("awards 10 points when a shot passes through a hoop", () => {
    const m = createQuidditch(3);
    parkEveryoneExcept(m, [1]);
    const hoop = { x: QUIDDITCH.hoopX[1]!, y: QUIDDITCH.hoopY[1]! };
    // בעיטה ממש לפני מישור הטבעת
    m.quaffle.owner = null;
    m.quaffle.shot = true;
    m.quaffle.team = 0;
    m.quaffle.lastHitBy = 1;
    m.quaffle.pos = v3(hoop.x, hoop.y, QUIDDITCH.goalZ - 1);
    m.quaffle.prevPos = { ...m.quaffle.pos };
    m.quaffle.vel = v3(0, 0, QUIDDITCH.shootSpeed);
    for (let i = 0; i < 10; i++) stepQuidditch(m, { cmd: cmd0 }, STEP);
    expect(m.score[0]).toBe(10);
    expect(m.goals[0]).toBe(1);
    expect(m.events.some((e) => e.type === "goal" && e.team === 0)).toBe(true);
    // הכדור חוזר למרכז
    expect(m.quaffle.pos.z).toBeCloseTo(0, 5);
    expect(m.quaffle.owner).toBeNull();
  });

  it("misses and bounces back when a shot does not go through a hoop", () => {
    const m = createQuidditch(4);
    parkEveryoneExcept(m, [1]);
    m.quaffle.owner = null;
    m.quaffle.shot = true;
    m.quaffle.team = 0;
    m.quaffle.lastHitBy = 1;
    m.quaffle.pos = v3(QUIDDITCH.hoopX[2]! + 6, 4.5, QUIDDITCH.goalZ - 1);
    m.quaffle.prevPos = { ...m.quaffle.pos };
    m.quaffle.vel = v3(0, 0, QUIDDITCH.shootSpeed);
    for (let i = 0; i < 10; i++) stepQuidditch(m, { cmd: cmd0 }, STEP);
    expect(m.score).toEqual([0, 0]);
    expect(m.quaffle.shot).toBe(false);
    expect(m.events.some((e) => e.type === "miss")).toBe(true);
    expect(m.quaffle.pos.z).toBeLessThan(QUIDDITCH.goalZ);
  });

  it("keeper saves a shot aimed at their hoops", () => {
    const m = createQuidditch(5);
    const keeper = m.players.find((p) => p.team === 1 && p.role === "keeper")!;
    parkEveryoneExcept(m, [keeper.id]);
    keeper.pos = v3(0, 3, QUIDDITCH.goalZ - 0.2);
    keeper.vel = v3(0, 0, 0);
    m.quaffle.owner = null;
    m.quaffle.shot = true;
    m.quaffle.team = 0;
    m.quaffle.lastHitBy = 1;
    m.quaffle.pos = v3(0, 3, QUIDDITCH.goalZ - 3);
    m.quaffle.prevPos = { ...m.quaffle.pos };
    m.quaffle.vel = v3(0, 0, QUIDDITCH.shootSpeed);
    for (let i = 0; i < 10; i++) stepQuidditch(m, { cmd: cmd0 }, STEP);
    expect(m.score[0]).toBe(0);
    expect(m.quaffle.owner).toBe(keeper.id);
    expect(m.saves).toBe(1);
    expect(m.events.some((e) => e.type === "save" && e.by === keeper.id)).toBe(true);
  });

  it("a beater's bat sends a bludger that stuns the opposing carrier and drops the quaffle", () => {
    const m = createQuidditch(6);
    const beater = m.players.find((p) => p.team === 0 && p.role === "beater")!;
    const carrier = m.players.find((p) => p.team === 1 && p.role === "chaser")!;
    setActive(m, beater.id);
    beater.pos = v3(0.6, 6, 0);
    beater.vel = v3(0, 0, 0);
    m.flight.pos = v3(0.6, 6, 0);
    m.flight.vel = v3(0, 0, 0);
    carrier.pos = v3(0, 8, 18);
    carrier.vel = v3(0, 0, 0);
    const b = m.bludgers[0]!;
    b.pos = v3(0, 6.5, 0.2);
    b.prevPos = { ...b.pos };
    b.vel = v3(0, 0, 0);
    b.homing = 0;
    m.quaffle.owner = carrier.id;
    m.quaffle.team = 1;
    m.quaffle.pos = v3(0, 8, 19.5);

    stepQuidditch(m, { cmd: cmd0, action: true }, STEP);
    expect(beater.swing).toBeGreaterThan(0);
    expect(m.quaffle.owner).toBe(carrier.id); // עדיין לא נפגע
    for (let i = 0; i < 120; i++) stepQuidditch(m, { cmd: cmd0 }, STEP);
    const hit = m.events.find((e) => e.type === "bludger");
    expect(hit).toBeTruthy();
    if (hit && hit.type === "bludger") {
      expect(hit.by).toBe(beater.id);
      expect(hit.target).toBe(carrier.id);
    }
    expect(m.quaffle.owner).not.toBe(carrier.id);
  });

  it("switches the controlled player with F within team 0", () => {
    const m = createQuidditch(7);
    const before = m.active;
    stepQuidditch(m, { cmd: cmd0, switchPlayer: true }, STEP);
    expect(m.active).not.toBe(before);
    expect(m.players[m.active]!.team).toBe(0);
    expect(m.events.some((e) => e.type === "switch")).toBe(true);
  });

  it("snitch catch scores 150 and ends the match", () => {
    const m = createQuidditch(8, "chaser");
    const seeker = m.players.find((p) => p.team === 0 && p.role === "seeker")!;
    parkEveryoneExcept(m, [seeker.id]);
    m.time = 20;
    const sn = m.snitch;
    sn.active = true;
    // מיקום הסניטש לפי הנוסחה ב-time+dt
    sn.pos = snitchPosAt(m.time + STEP);
    seeker.pos = { ...sn.pos };
    seeker.vel = v3(0, 0, 0);
    stepQuidditch(m, { cmd: cmd0 }, STEP);
    expect(m.phase).toBe("ended");
    expect(m.score[0]).toBe(150);
    expect(m.winner).toBe(0);
    expect(m.events.some((e) => e.type === "snitch" && e.by === seeker.id)).toBe(true);
    expect(m.events.some((e) => e.type === "end")).toBe(true);
    // אחרי סיום אין שינוי
    const snapshot = { score: [...m.score], time: m.time };
    stepQuidditch(m, { cmd: { ...cmd0, throttle: 1 } }, STEP);
    expect(m.score).toEqual(snapshot.score);
    expect(m.time).toBe(snapshot.time);
  });

  it("seeker catches the snitch by pressing E when close (not automatically)", () => {
    const m = createQuidditch(21, "seeker");
    const seeker = activePlayer(m);
    const rival = m.players.find((p) => p.team === 1 && p.role === "seeker")!;
    parkEveryoneExcept(m, [seeker.id, rival.id]);
    m.time = 20;
    m.snitch.active = true;
    const target = snitchPosAt(20 + STEP);
    m.snitch.pos = { ...target };
    m.snitch.prevPos = { ...target };
    rival.pos = v3(target.x + 2, target.y, target.z);
    rival.vel = v3(0, 0, 0);
    m.flight.pos = { ...target };
    m.flight.vel = v3(0, 0, 0);
    seeker.pos = { ...target };

    // בלי E — לא נתפס אוטומטית
    stepQuidditch(m, { cmd: cmd0 }, STEP);
    expect(m.phase).toBe("playing");

    // עם E — נתפס מיד
    stepQuidditch(m, { cmd: cmd0, action: true }, STEP);
    expect(m.phase).toBe("ended");
    expect(m.score[0]).toBe(150);
    expect(m.snitchBy).toBe(seeker.id);
    expect(m.winner).toBe(0);
  });

  it("pressing E far from the snitch does not catch it", () => {
    const m = createQuidditch(22, "seeker");
    const seeker = activePlayer(m);
    const rival = m.players.find((p) => p.team === 1 && p.role === "seeker")!;
    parkEveryoneExcept(m, [seeker.id, rival.id]);
    m.snitch.active = true;
    m.snitch.pos = v3(0, 12, 0);
    m.snitch.prevPos = v3(0, 12, 0);
    m.flight.pos = v3(12, 12, 0);
    m.flight.vel = v3(0, 0, 0);
    seeker.pos = v3(12, 12, 0);
    stepQuidditch(m, { cmd: cmd0, action: true }, STEP);
    expect(m.phase).toBe("playing");
    expect(m.score).toEqual([0, 0]);
  });

  it("if the rival seeker is closer, pressing E gives the snitch to the rival", () => {
    const m = createQuidditch(23, "seeker");
    const seeker = activePlayer(m);
    const rival = m.players.find((p) => p.team === 1 && p.role === "seeker")!;
    parkEveryoneExcept(m, [seeker.id, rival.id]);
    m.snitch.active = true;
    m.snitch.pos = v3(0, 12, 0);
    m.snitch.prevPos = v3(0, 12, 0);
    m.flight.pos = v3(2, 12, 0);
    m.flight.vel = v3(0, 0, 0);
    seeker.pos = v3(2, 12, 0);
    rival.pos = v3(0.5, 12, 0);
    rival.vel = v3(0, 0, 0);
    stepQuidditch(m, { cmd: cmd0, action: true }, STEP);
    expect(m.phase).toBe("ended");
    expect(m.snitchBy).toBe(rival.id);
    expect(m.score[1]).toBe(150);
    expect(m.score[0]).toBe(0);
  });

  it("AI seeker gives priority to the user's seeker when the user is closer", () => {
    const m = createQuidditch(24, "seeker");
    const seeker = activePlayer(m);
    const rival = m.players.find((p) => p.team === 1 && p.role === "seeker")!;
    parkEveryoneExcept(m, [seeker.id, rival.id]);
    m.time = 20;
    m.snitch.active = true;
    const target = snitchPosAt(20 + STEP);
    m.snitch.pos = { ...target };
    m.snitch.prevPos = { ...target };
    m.flight.pos = { ...target };
    m.flight.vel = v3(0, 0, 0);
    seeker.pos = { ...target };
    rival.pos = v3(target.x + 2, target.y, target.z);
    rival.vel = v3(0, 0, 0);

    // המחפש היריב בתוך הטווח אך רחוק יותר — הוא לא תופס אוטומטית
    stepQuidditch(m, { cmd: cmd0 }, STEP);
    expect(m.phase).toBe("playing");

    // השחקן לוחץ E ותופס
    stepQuidditch(m, { cmd: cmd0, action: true }, STEP);
    expect(m.phase).toBe("ended");
    expect(m.snitchBy).toBe(seeker.id);
    expect(m.score[0]).toBe(150);
  });

  it("pressing E from lunge range (a few meters) catches the snitch", () => {
    const m = createQuidditch(25, "seeker");
    const seeker = activePlayer(m);
    const rival = m.players.find((p) => p.team === 1 && p.role === "seeker")!;
    parkEveryoneExcept(m, [seeker.id, rival.id]);
    m.snitch.active = true;
    m.snitch.pos = v3(0, 12, 0);
    m.snitch.prevPos = v3(0, 12, 0);
    m.flight.pos = v3(7, 12, 0);
    m.flight.vel = v3(0, 0, 0);
    seeker.pos = v3(7, 12, 0);
    rival.pos = v3(0, 12, 20);
    rival.vel = v3(0, 0, 0);
    stepQuidditch(m, { cmd: cmd0, action: true }, STEP);
    expect(m.phase).toBe("ended");
    expect(m.snitchBy).toBe(seeker.id);
    expect(seeker.pos.x).toBeCloseTo(0, 5);
    expect(seeker.pos.z).toBeCloseTo(0, 5);
  });

  it("if the rival seeker is closer, E gives the snitch to the rival even from lunge range", () => {
    const m = createQuidditch(26, "seeker");
    const seeker = activePlayer(m);
    const rival = m.players.find((p) => p.team === 1 && p.role === "seeker")!;
    parkEveryoneExcept(m, [seeker.id, rival.id]);
    m.snitch.active = true;
    m.snitch.pos = v3(0, 12, 0);
    m.snitch.prevPos = v3(0, 12, 0);
    m.flight.pos = v3(8, 12, 0);
    m.flight.vel = v3(0, 0, 0);
    seeker.pos = v3(8, 12, 0);
    rival.pos = v3(5, 12, 0);
    rival.vel = v3(0, 0, 0);
    stepQuidditch(m, { cmd: cmd0, action: true }, STEP);
    expect(m.phase).toBe("ended");
    expect(m.snitchBy).toBe(rival.id);
    expect(m.score[1]).toBe(150);
  });

  it("the snitch moves slowly enough for a seeker to chase it", () => {
    const m = createQuidditch(27);
    m.time = 30;
    m.snitch.active = true;
    for (let i = 0; i < 120; i++) stepQuidditch(m, { cmd: cmd0, switchPlayer: false }, STEP);
    const speed = Math.hypot(m.snitch.vel.x, m.snitch.vel.y, m.snitch.vel.z);
    expect(speed).toBeLessThan(QUIDDITCH.speedSeeker);
    expect(m.snitch.pos.y).toBeGreaterThanOrEqual(4);
    expect(m.snitch.pos.y).toBeLessThanOrEqual(20);
  });

  it("runs a full simulated passage without errors and keeps everyone on the pitch", () => {
    const m = createQuidditch(9);
    for (let i = 0; i < 900; i++) {
      const cmd = { ...cmd0, throttle: 1, turn: Math.sin(i * 0.05) * 0.4 };
      stepQuidditch(m, { cmd, action: i % 37 === 0, switchPlayer: i % 211 === 0 }, STEP);
      if (m.phase === "ended") break;
    }
    for (const p of m.players) {
      expect(Number.isFinite(p.pos.x + p.pos.y + p.pos.z)).toBe(true);
      expect(Math.abs(p.pos.x)).toBeLessThanOrEqual(QUIDDITCH.aiHalfW + 2);
      expect(Math.abs(p.pos.z)).toBeLessThanOrEqual(QUIDDITCH.aiHalfL + 2);
      expect(p.pos.y).toBeGreaterThan(0);
    }
    const act = activePlayer(m);
    expect(act.team).toBe(0);
    expect(m.score[0]).toBeGreaterThanOrEqual(0);
    expect(m.score[1]).toBeGreaterThanOrEqual(0);
    expect(m.snitchBy === null || m.phase === "ended").toBe(true);
  });
});
