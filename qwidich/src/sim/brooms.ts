/**
 * מטאטאים, דמויות וכלכלת הנקודות — טהור, בלי Three.js ודפדפן.
 * הנקודות נצברות ממשחקי קווידיץ׳ ונשמרות בפרופיל (core/profile.ts).
 */
import { DEFAULT_MODS, type PlayerMods, type Role } from "./quidditch";

export type BroomId = "comet" | "nimbus2000" | "nimbus2001" | "firebolt";
export type CharacterId = "harry" | "hermione" | "ron" | "ginny" | "fred" | "george" | "oliver";

export type Broom = {
  id: BroomId;
  name: string;
  desc: string;
  price: number;
  color: number;
  mods: Partial<PlayerMods>;
};

export type Character = {
  id: CharacterId;
  name: string;
  role: Role;
  perkName: string;
  perkDesc: string;
  color: number;
  mods: Partial<PlayerMods>;
};

export const BROOMS: Broom[] = [
  {
    id: "comet",
    name: "שביט 260",
    desc: "מטאטא בית הספר. אמין, יציב, לא מהיר במיוחד.",
    price: 0,
    color: 0x8a6a3a,
    mods: {},
  },
  {
    id: "nimbus2000",
    name: "נימבוס 2000",
    desc: "מהיר וזריז — המטאטא הראשון שלך בקבוצה.",
    price: 150,
    color: 0xb88a3a,
    mods: { speedMult: 1.08, turnMult: 1.08, accelMult: 1.06 },
  },
  {
    id: "nimbus2001",
    name: "נימבוס 2001",
    desc: "מהירות שיא, פניות חדות והתחדשות אנרגיה משופרת.",
    price: 320,
    color: 0x3a8a5a,
    mods: { speedMult: 1.15, turnMult: 1.14, accelMult: 1.12, energyMult: 1.15 },
  },
  {
    id: "firebolt",
    name: "אש המחץ",
    desc: "המטאטא המהיר בעולם. כמעט בלתי אפשרי לעקוב אחריו.",
    price: 600,
    color: 0xd9532f,
    mods: { speedMult: 1.25, turnMult: 1.22, accelMult: 1.22, energyMult: 1.3 },
  },
];

/** ברירת המחדל של גריפינדור: הארי (מחפש), אוליבר ווד (שומר), פרד וג׳ורג׳ ויזלי (חובטים) */
export const CHARACTERS: Character[] = [
  {
    id: "harry",
    name: "הארי פוטר",
    role: "seeker",
    perkName: "אחיזת זהב",
    perkDesc: "טווח תפיסת סניטש וקוואפל +0.6 מ׳",
    color: 0x8f1d27,
    mods: { catchBonus: 0.6 },
  },
  {
    id: "oliver",
    name: "אוליבר ווד",
    role: "keeper",
    perkName: "מנהיג",
    perkDesc: "התחדשות אנרגיה +25% וחטיפה מהירה ב־25%",
    color: 0x2f5d9e,
    mods: { energyMult: 1.25, stealCooldownMult: 0.75 },
  },
  {
    id: "fred",
    name: "פרד ויזלי",
    role: "beater",
    perkName: "חביטה קטלנית",
    perkDesc: "טווח חבטת בלודג׳ר +0.8 מ׳",
    color: 0xd07a1f,
    mods: { bludgerRangeBonus: 0.8 },
  },
  {
    id: "george",
    name: "ג׳ורג׳ ויזלי",
    role: "beater",
    perkName: "אחים לתפארת",
    perkDesc: "טווח חבטת בלודג׳ר +0.5 מ׳ ומהירות טיסה +5%",
    color: 0xc0562b,
    mods: { bludgerRangeBonus: 0.5, speedMult: 1.05 },
  },
  {
    id: "hermione",
    name: "הרמיוני גריינג׳ר",
    role: "chaser",
    perkName: "דיוק מושלם",
    perkDesc: "פספוס בעיטות קטן ב־35%",
    color: 0x6a3f9e,
    mods: { shootAccuracy: 0.65 },
  },
  {
    id: "ginny",
    name: "ג׳יני ויזלי",
    role: "chaser",
    perkName: "זריזות",
    perkDesc: "מהירות טיסה +8% ופנייה חדה יותר",
    color: 0xb3452f,
    mods: { speedMult: 1.08, turnMult: 1.06 },
  },
  {
    id: "ron",
    name: "רון ויזלי",
    role: "keeper",
    perkName: "רפלקסים",
    perkDesc: "טווח ההצלה של השומר +0.7 מ׳",
    color: 0xc26a2b,
    mods: { saveBonus: 0.7 },
  },
];

export function getBroom(id: BroomId): Broom {
  return BROOMS.find((b) => b.id === id) ?? BROOMS[0]!;
}

export function getCharacter(id: CharacterId): Character {
  return CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0]!;
}

export type Profile = {
  /** יתרת נקודות לקנייה */
  points: number;
  ownedBrooms: BroomId[];
  equippedBroom: BroomId;
  character: CharacterId;
  matches: number;
  wins: number;
  /** סה״כ נקודות שנצברו אי פעם */
  totalEarned: number;
};

export function defaultProfile(): Profile {
  return {
    points: 0,
    ownedBrooms: ["comet"],
    equippedBroom: "comet",
    character: "harry",
    matches: 0,
    wins: 0,
    totalEarned: 0,
  };
}

const isBroomId = (v: unknown): v is BroomId => typeof v === "string" && BROOMS.some((b) => b.id === v);
const isCharacterId = (v: unknown): v is CharacterId =>
  typeof v === "string" && CHARACTERS.some((c) => c.id === v);

/** מנקה פרופיל שנשמר בעבר — שדות חסרים או לא חוקיים חוזרים לברירת מחדל */
export function sanitizeProfile(raw: unknown): Profile {
  const p = defaultProfile();
  if (!raw || typeof raw !== "object") return p;
  const r = raw as Partial<Profile>;
  if (typeof r.points === "number" && Number.isFinite(r.points)) p.points = Math.max(0, Math.floor(r.points));
  if (Array.isArray(r.ownedBrooms)) {
    for (const b of r.ownedBrooms) if (isBroomId(b) && !p.ownedBrooms.includes(b)) p.ownedBrooms.push(b);
  }
  if (!p.ownedBrooms.includes("comet")) p.ownedBrooms.unshift("comet");
  if (isBroomId(r.equippedBroom) && p.ownedBrooms.includes(r.equippedBroom)) p.equippedBroom = r.equippedBroom;
  if (isCharacterId(r.character)) p.character = r.character;
  if (typeof r.matches === "number" && Number.isFinite(r.matches)) p.matches = Math.max(0, Math.floor(r.matches));
  if (typeof r.wins === "number" && Number.isFinite(r.wins)) p.wins = Math.max(0, Math.floor(r.wins));
  if (typeof r.totalEarned === "number" && Number.isFinite(r.totalEarned)) p.totalEarned = Math.max(0, Math.floor(r.totalEarned));
  return p;
}

export type BuyResult = "bought" | "owned" | "poor" | "unknown";

export function buyBroom(p: Profile, id: BroomId): BuyResult {
  const b = BROOMS.find((x) => x.id === id);
  if (!b) return "unknown";
  if (p.ownedBrooms.includes(b.id)) return "owned";
  if (p.points < b.price) return "poor";
  p.points -= b.price;
  p.ownedBrooms.push(b.id);
  p.equippedBroom = b.id;
  return "bought";
}

export function equipBroom(p: Profile, id: BroomId): boolean {
  if (!p.ownedBrooms.includes(id)) return false;
  p.equippedBroom = id;
  return true;
}

export function selectCharacter(p: Profile, id: CharacterId): boolean {
  if (!isCharacterId(id)) return false;
  p.character = id;
  return true;
}

/** נקודות שמתקבלות על משחק קווידיץ׳: נקודות השער/סניטש של גריפינדור + 50 ניצחון / 10 השתתפות */
export function matchReward(m: { score: [number, number]; winner: number | null }): number {
  const won = m.winner === 0;
  return Math.max(0, Math.round(m.score[0])) + (won ? 50 : 10);
}

/** מוסיף את הרווח לפרופיל ומחזיר כמה נקודות נצברו */
export function applyMatchReward(p: Profile, m: { score: [number, number]; winner: number | null }): number {
  const earned = matchReward(m);
  p.points += earned;
  p.totalEarned += earned;
  p.matches += 1;
  if (m.winner === 0) p.wins += 1;
  return earned;
}

/** שילוב הבונוסים של המטאטא המחובר והדמות הנבחרת */
export function resolveMods(p: Profile): PlayerMods {
  const out: PlayerMods = { ...DEFAULT_MODS };
  for (const src of [getBroom(p.equippedBroom).mods, getCharacter(p.character).mods]) {
    const m = src as Partial<PlayerMods>;
    if (m.speedMult !== undefined) out.speedMult *= m.speedMult;
    if (m.accelMult !== undefined) out.accelMult *= m.accelMult;
    if (m.turnMult !== undefined) out.turnMult *= m.turnMult;
    if (m.energyMult !== undefined) out.energyMult *= m.energyMult;
    if (m.shootAccuracy !== undefined) out.shootAccuracy *= m.shootAccuracy;
    if (m.stealCooldownMult !== undefined) out.stealCooldownMult *= m.stealCooldownMult;
    if (m.catchBonus !== undefined) out.catchBonus += m.catchBonus;
    if (m.saveBonus !== undefined) out.saveBonus += m.saveBonus;
    if (m.bludgerRangeBonus !== undefined) out.bludgerRangeBonus += m.bludgerRangeBonus;
  }
  return out;
}
