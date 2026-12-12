# 05 · טכנולוגיה

## 1. סטאק — הבחירות והנימוקים

| רכיב | בחירה | למה לא אחרת |
|---|---|---|
| שפה | **TypeScript** | גדול מספיק כדי להצטער על JS רגיל |
| Build | **Vite** | התחלה ב־2 שניות, HMR, דיפלוי סטטי בקלות |
| רינדור | **Three.js** | אקוסיסטם עצום, קל למצוא דוגמאות, מספיק למשחק ארקיידי |
| פיזיקה | **אין! סימולציה ארקיידית מותאמת** | פיזיקה אמיתית = תחושה מרופטת. אנחנו רוצים שליטה, לא ריאליזם |
| קול | **Web Audio API** (עטיפה קטנה) | בלי ספריות כבדות, שליטה מלאה |
| מצב | **מכונה פשוטה + EventBus** | לא צריך Redux למשחק של 10 מסכים |
| בדיקות | **Vitest** (סימולציה) + **Playwright** (smoke) | המתמטיקה חייבת בדיקות; ה־UI לא |

**גודל יעד:** מתחת ל־5MB ל־bundle הראשי (בלי נכסים). טעינה ראשונה < 3 שנ' ב־4G.

## 2. ארכיטקטורה — הפרדה קדושה

```
┌─────────────────────────────────────────────────┐
│  core/        לופ, זמן, קלט, הגדרות             │
├─────────────────────────────────────────────────┤
│  sim/         ← המציאות. אין לה מושג על Three   │
│               שחקנים, כדורים, פיזיקה, חוקים     │
├─────────────────────────────────────────────────┤
│  render/      ← המציאות נראית. קורא, לא כותב    │
│               סצנה, מצלמות, אפקטים, אינטרפולציה  │
├─────────────────────────────────────────────────┤
│  ui/          HUD, תפריטים, DOM                   │
└─────────────────────────────────────────────────┘
```

**החוק הברזלי:** `sim/` אסור שייבא מ־`three`. אף פעם.
זה מה שמאפשר: בדיקות יחידה מהירות, סימולציית בוטים מהירה פי 100, ורשת בעתיד.

### לופ המשחק

```ts
// 60 Hz פיזי, רינדור לפי רענון המסך
let acc = 0;
const STEP = 1 / 60;

function frame(now: number) {
  const dt = Math.min((now - last) / 1000, 0.1); // clamp לטאבים ברקע
  last = now;
  acc += dt;

  while (acc >= STEP) {
    input.beginStep();
    sim.step(STEP);      // דטרמיניסטי
    acc -= STEP;
  }

  render.draw(sim.world, acc / STEP); // alpha interpolation
  requestAnimationFrame(frame);
}
```

**למה fixed timestep:** כדי שהמשחק יתנהג אותו דבר ב־60fps וב־144fps, וכדי שבוטים יוכלו לסיים 100 משחקים בפחות מדקה.

## 3. מבנה תיקיות (יעד)

```text
qwidich/
├── index.html
├── package.json
├── vite.config.ts
├── public/
│   ├── models/          *.glb (low-poly, מקורי)
│   ├── audio/           *.ogg
│   └── ui/              אייקונים, פונטים
└── src/
    ├── main.ts                 נקודת כניסה
    ├── core/
    │   ├── loop.ts             הלופ הקבוע
    │   ├── input.ts            מקלדת, עכבר, גיימפד
    │   ├── settings.ts         localStorage
    │   └── events.ts           EventBus
    ├── sim/
    │   ├── world.ts            העולם + מעדכן
    │   ├── entities/
    │   │   ├── player.ts
    │   │   ├── ball.ts
    │   │   └── snitch.ts
    │   ├── rules.ts            ניקוד, סיום משחק, פרנזי
    │   ├── ai/
    │   │   ├── brain.ts        תפקיד → החלטה
    │   │   ├── chaser.ts
    │   │   ├── keeper.ts
    │   │   ├── beater.ts
    │   │   └── seeker.ts
    │   └── math/               וקטורים, קונוסים, מהירות
    ├── render/
    │   ├── scene.ts
    │   ├── pitch.ts            מגרש, טבעות, קהל
    │   ├── models.ts           טעינת GLB
    │   ├── camera.ts           Chase / Ball / Cinematic
    │   └── fx.ts               ניצוצות, עשן, טריילים
    ├── ui/
    │   ├── hud.ts
    │   ├── menus.ts
    │   └── results.ts
    └── data/
        ├── teams.json
        └── stadiums.json
```

## 4. מודל נתונים

```jsonc
// data/teams.json
{
  "teams": [
    {
      "id": "gryffindor",
      "name": "Gryffindor",
      "colors": { "primary": "#7F0909", "secondary": "#FFC500" },
      "emblem": "lion",
      "stats": { "speed": 1.0, "power": 1.0, "agility": 1.0 },
      "roster": [
        { "role": "chaser", "name": "A. Wood", "number": 4 },
        { "role": "seeker", "name": "H. Potter", "number": 7 }
      ]
    }
  ]
}
```

```ts
// sim/world.ts — הסטטוס היחיד
type World = {
  phase: "kickoff" | "play" | "frenzy" | "overtime" | "ended";
  clock: number;              // שניות מהפתיחה
  score: { home: number; away: number };
  players: Player[];
  balls: Ball[];              // קוואפל + 3 בלאדג'רים
  snitch: Snitch | null;
  possession: string | null;  // id של השחקן עם הקוואפל
};
```

**עיקרון:** העולם הוא אובייקט **אחד** שאפשר לשכפל, להריץ מהר, ולבדוק.

## 5. AI — איך בוטים חושבים

לא Behavior Trees כבדים. **Utility AI** פשוט:

```ts
type Action = { name: string; score: number; execute(): void };

// כל שחקן, כל 100ms:
const actions = brain.think(player, world);
const best = actions.sort((a, b) => b.score - a.score)[0];
best.execute();
```

| תפקיד | ההחלטות שהוא שוקל |
|---|---|
| רודף | לתפוס כדור, למסור, לקלוע, לתקל, לתמוך, לחזור להגנה |
| שוער | לעמוד בשער, לצאת לכדור חופשי, להדוף, למסור מהר |
| חובט | לחבט ביריב, להגן על חבר, לחטוף בלאדג'ר, להתרחק |
| מחפש | לרדוף סניץ', לחסום מחפש יריב, לשחק זמן |

**מרחקי החלטה:** כל בוט "חושב" ב־10Hz. בין לבין הוא מבצע תנועה חלקה.
זה מספיק חכם וזול.

## 6. ביצועים — תקציב

| מדד | יעד |
|---|---|
| FPS | 60 ב־1080p על GPU אינטגרלי |
| Draw calls | < 150 |
| משולשים | < 150k |
| קפיצות פריים | < 1% מעל 20ms |
| זיכרון | < 300MB |
| זמן טעינה | < 3 שנ' |

**טכניקות:** `InstancedMesh` לקהל, LOD למטאטאים, frustum culling, טקסטורות אטלס, בלי post-processing כבד (רק bloom עדין).

## 7. רשת (עתידי — לא MVP)

- **מודל:** authoritative server, 20Hz, לקוח מנבא + reconciliation.
- **למה לא P2P:** בגלל תקל וחבטה — צריך שופט אחד.
- **ספרייה:** Colyseus (ניהול חדרים מובנה) או socket.io + קוד ידני.
- **תשתית:** Fly.io / Railway / Render — הכי זול לשני חדרים.

## 8. דיפלוי

```bash
npm run build      # → dist/
```

- **GitHub Pages** — דרך GitHub Actions, `base: './'` ב־Vite.
- הקישור: `https://unisocsu.github.io/harry-potter-games/qwidich/`
- כל push ל־`main` = דיפלוי אוטומטי. זה מה שמאפשר לחברים פשוט ללחוץ על לינק.

## 9. בדיקות

| מה | איך | מתי |
|---|---|---|
| מתמטיקה של סימולציה | Vitest — זריקה פוגעת, תפיסה, קיר | כל commit |
| חוקי משחק | Vitest — פרנזי מתחיל ב־120, סניץ' מסיים | כל commit |
| בוט נגד בוט | סקריפט שמריץ 100 משחקים ומדפיס סטטיסטיקה | שבועי |
| Smoke | Playwright — נטען, מתחיל משחק, יש ניקוד | לפני push |
| תחושה | **אני משחק** | כל יום |

## 10. קונבנציות קוד

- שמות באנגלית, הערות בעברית מותרות (ואפילו מומלצות).
- אין `any`. יש `unknown` + narrowing.
- כל קובץ עד 300 שורות. אם עבר — מפצלים.
- אין קסם מספרים בקוד: הכל ב־`sim/constants.ts`.
- `npm run lint` לפני כל commit (ESLint + Prettier).
