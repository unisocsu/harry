import { describe, expect, it } from "vitest";
import {
  BROOMS,
  CHARACTERS,
  applyMatchReward,
  buyBroom,
  defaultProfile,
  equipBroom,
  getBroom,
  getCharacter,
  matchReward,
  resolveMods,
  sanitizeProfile,
  selectCharacter,
  type BroomId,
  type Profile,
} from "../brooms";
import { DEFAULT_MODS, activePlayer, createQuidditch } from "../quidditch";


function richProfile(points: number): Profile {
  return { ...defaultProfile(), points };
}

describe("חנות מטאטאים ודמויות", () => {
  it("לכל מטאטא יש מזהה ייחודי ומחיר הגיוני", () => {
    const ids = new Set(BROOMS.map((b) => b.id));
    expect(ids.size).toBe(BROOMS.length);
    expect(BROOMS[0]!.price).toBe(0);
    for (const b of BROOMS) expect(b.price).toBeGreaterThanOrEqual(0);
  });

  it("לכל דמות יש תפקיד קווידיץ׳ חוקי", () => {
    const roles = new Set(["chaser", "beater", "keeper", "seeker"]);
    for (const c of CHARACTERS) expect(roles.has(c.role)).toBe(true);
    const ids = new Set(CHARACTERS.map((c) => c.id));
    expect(ids.size).toBe(CHARACTERS.length);
  });

  it("פרופיל ברירת מחדל מחזיק רק את השביט 260 עם 0 נקודות", () => {
    const p = defaultProfile();
    expect(p.points).toBe(0);
    expect(p.ownedBrooms).toEqual(["comet"]);
    expect(p.equippedBroom).toBe("comet");
  });

  it("sanitizeProfile מנקה ערכים פגומים", () => {
    const p = sanitizeProfile({
      points: -50,
      ownedBrooms: ["comet", "firebolt", "not-a-broom"],
      equippedBroom: "nimbus2001",
      character: "voldemort",
      matches: 3.7,
    });
    expect(p.points).toBe(0);
    expect(p.ownedBrooms).toEqual(["comet", "firebolt"]);
    expect(p.equippedBroom).toBe("comet");
    expect(p.character).toBe("harry");
    expect(p.matches).toBe(3);
    expect(sanitizeProfile(null).ownedBrooms).toEqual(["comet"]);
  });

  it("קנייה מורידה נקודות, מוסיפה לבעלות ומציידת", () => {
    const p = richProfile(200);
    expect(buyBroom(p, "nimbus2000")).toBe("bought");
    expect(p.points).toBe(50);
    expect(p.ownedBrooms).toContain("nimbus2000");
    expect(p.equippedBroom).toBe("nimbus2000");
    expect(buyBroom(p, "nimbus2000")).toBe("owned");
    expect(p.points).toBe(50);
  });

  it("קנייה ללא מספיק נקודות נכשלת ולא משנה כלום", () => {
    const p = richProfile(100);
    expect(buyBroom(p, "firebolt")).toBe("poor");
    expect(p.points).toBe(100);
    expect(p.ownedBrooms).toEqual(["comet"]);
    expect(p.equippedBroom).toBe("comet");
    expect(buyBroom(p, "nope" as BroomId)).toBe("unknown");
  });

  it("אי אפשר לצייד מטאטא שלא נקנה", () => {
    const p = defaultProfile();
    expect(equipBroom(p, "firebolt")).toBe(false);
    expect(p.equippedBroom).toBe("comet");
    p.ownedBrooms.push("firebolt");
    expect(equipBroom(p, "firebolt")).toBe(true);
    expect(p.equippedBroom).toBe("firebolt");
  });

  it("בחירת דמות משנה את הפרופיל ודוחה מזהים לא חוקיים", () => {
    const p = defaultProfile();
    expect(selectCharacter(p, "ginny")).toBe(true);
    expect(p.character).toBe("ginny");
    expect(selectCharacter(p, "draco" as never)).toBe(false);
    expect(p.character).toBe("ginny");
    expect(getCharacter("ginny").role).toBe("chaser");
  });

  it("רווח משחק = נקודות גריפינדור + 50 ניצחון / 10 השתתפות", () => {
    expect(matchReward({ score: [160, 20], winner: 0 })).toBe(210);
    expect(matchReward({ score: [60, 150], winner: 1 })).toBe(70);
    const p = defaultProfile();
    const earned = applyMatchReward(p, { score: [160, 20], winner: 0 });
    expect(earned).toBe(210);
    expect(p.points).toBe(210);
    expect(p.totalEarned).toBe(210);
    expect(p.matches).toBe(1);
    expect(p.wins).toBe(1);
    applyMatchReward(p, { score: [30, 150], winner: 1 });
    expect(p.points).toBe(250);
    expect(p.matches).toBe(2);
    expect(p.wins).toBe(1);
  });

  it("resolveMods משלב מטאטא ודמות ומתחיל מברירת המחדל", () => {
    const p = defaultProfile();
    p.equippedBroom = "firebolt";
    p.character = "harry";
    const m = resolveMods(p);
    expect(m.speedMult).toBeCloseTo(1.25);
    expect(m.energyMult).toBeCloseTo(1.3);
    expect(m.catchBonus).toBeCloseTo(0.6);
    expect(m.saveBonus).toBe(0);
    expect(m.shootAccuracy).toBe(DEFAULT_MODS.shootAccuracy);
  });

  it("הדמות שנבחרה קובעת את השחקן הפעיל בפתיחת משחק קווידיץ׳", () => {
    const asKeeper = createQuidditch(7, "keeper");
    expect(activePlayer(asKeeper).role).toBe("keeper");
    expect(activePlayer(asKeeper).team).toBe(0);
    const asSeeker = createQuidditch(7, "seeker");
    expect(activePlayer(asSeeker).role).toBe("seeker");
    const asBeater = createQuidditch(7, "beater");
    expect(activePlayer(asBeater).role).toBe("beater");
    const asChaser = createQuidditch(7, "chaser");
    expect(activePlayer(asChaser).role).toBe("chaser");
  });

  it("getBroom מחזיר ברירת מחדל למזהה לא מוכר", () => {
    expect(getBroom("missing" as BroomId).id).toBe("comet");
  });

  it("ג׳ורג׳ ויזלי נוסף כחובט לצד פרד", () => {
    expect(getCharacter("george").role).toBe("beater");
    expect(getCharacter("fred").role).toBe("beater");
    expect(getCharacter("oliver").role).toBe("keeper");
    expect(getCharacter("harry").role).toBe("seeker");
  });

  it("ברירת המחדל: הארי מחפש, אוליבר ווד שומר, פרד וג׳ורג׳ חובטים", () => {
    const m = createQuidditch(11);
    const g = m.players.filter((p) => p.team === 0);
    expect(activePlayer(m).role).toBe("seeker");
    expect(activePlayer(m).name).toBe("הארי פוטר");
    expect(g.find((p) => p.role === "keeper")?.name).toBe("אוליבר ווד");
    expect(g.filter((p) => p.role === "beater").map((p) => p.name)).toEqual(["פרד ויזלי", "ג׳ורג׳ ויזלי"]);
  });

  it("הדמות הנבחרת מקבלת את המקום שלה בהרכב", () => {
    const asGeorge = createQuidditch(12, "beater", "ג׳ורג׳ ויזלי");
    expect(activePlayer(asGeorge).role).toBe("beater");
    expect(activePlayer(asGeorge).name).toBe("ג׳ורג׳ ויזלי");
    const asRon = createQuidditch(12, "keeper", "רון ויזלי");
    expect(asRon.players.find((p) => p.team === 0 && p.role === "keeper")?.name).toBe("רון ויזלי");
    expect(activePlayer(asRon).name).toBe("רון ויזלי");
  });
});
