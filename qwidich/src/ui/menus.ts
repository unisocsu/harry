import type { GameMode, World } from "../sim/world";
import type { Settings } from "../core/settings";
import { LANDMARKS } from "../sim/landmarks";
import { ROLE_NAMES, TEAM_NAMES, activePlayer, type QuidditchMatch } from "../sim/quidditch";
import {
  BROOMS,
  CHARACTERS,
  defaultProfile,
  getBroom,
  getCharacter,
  type BroomId,
  type CharacterId,
  type Profile,
} from "../sim/brooms";
import { formatTime, medalFor, medalLabel } from "./hud";

export type MenuHandlers = {
  onStart: (mode: GameMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
  onSelectCharacter: (id: CharacterId) => void;
  onBuyBroom: (id: BroomId) => void;
  onEquipBroom: (id: BroomId) => void;
};

const CONTROLS = `
  <div class="controls-grid">
    <div><kbd>W</kbd><kbd>S</kbd> / חצים האצה / האטה</div>
    <div><kbd>A</kbd><kbd>D</kbd> / חצים הטיה ופנייה</div>
    <div><span class="mouse-icon">🖱️</span> כיוון הטיסה</div>
    <div><kbd>Space</kbd><kbd>Enter</kbd> עלייה / ירידה</div>
    <div><kbd>Shift</kbd> כפול · בוסט</div>
    <div><kbd>E</kbd> גלגול חבית · בקווידיץ׳: פעולה</div>
    <div><kbd>F</kbd> החלפת שחקן (קווידיץ׳)</div>
    <div><kbd>C</kbd> מצלמת כדור · <kbd>Esc</kbd> השהיה</div>
  </div>
`;

const SETTINGS_FORM = `
  <div class="settings">
    <label class="setting-row">
      <span>רגישות עכבר</span>
      <input type="range" min="0.3" max="2" step="0.05" data-setting="sensitivity" />
      <output data-setting-out="sensitivity"></output>
    </label>
    <label class="setting-row check">
      <span>היפוך ציר Y</span>
      <input type="checkbox" data-setting="invertY" />
    </label>
    <label class="setting-row check">
      <span>צמצום תנועה (בלי FOV וקווי מהירות)</span>
      <input type="checkbox" data-setting="reduceMotion" />
    </label>
  </div>
`;

export class Menus {
  private overlay: HTMLElement;
  private handlers: MenuHandlers;
  private settings: Settings;
  private onSettingsChange: (settings: Settings) => void;
  private shareText = "";
  private shareResetTimer = 0;

  constructor(
    ui: HTMLElement,
    handlers: MenuHandlers,
    settings: Settings,
    onSettingsChange: (settings: Settings) => void,
  ) {
    this.overlay = document.createElement("div");
    this.overlay.className = "screen";
    ui.appendChild(this.overlay);
    this.handlers = handlers;
    this.settings = settings;
    this.onSettingsChange = onSettingsChange;
    this.overlay.addEventListener("click", this.onClick);
  }

  get visible(): boolean {
    return this.overlay.classList.contains("visible");
  }

  hide(): void {
    this.overlay.classList.remove("visible");
    this.overlay.innerHTML = "";
  }

  showMain(best: number | null, discovered = 0, profile: Profile = defaultProfile()): void {
    const char = getCharacter(profile.character);
    const broom = getBroom(profile.equippedBroom);
    const hex = (c: number): string => `#${c.toString(16).padStart(6, "0")}`;
    const roster = CHARACTERS.map((c) => {
      const sel = c.id === profile.character;
      return `<button class="char-card${sel ? " selected" : ""}" data-character="${c.id}">
        <span class="char-top"><span class="char-dot" style="background:${hex(c.color)}"></span><strong>${c.name}</strong><span class="char-role">${ROLE_NAMES[c.role]}</span></span>
        <span class="char-perk">${c.perkName}: ${c.perkDesc}</span>
        ${sel ? `<em>נבחר ✓</em>` : `<em>לחצו לבחירה</em>`}
      </button>`;
    }).join("");
    const shop = BROOMS.map((b) => {
      const owned = profile.ownedBrooms.includes(b.id);
      const equipped = profile.equippedBroom === b.id;
      const canBuy = profile.points >= b.price;
      const label = equipped
        ? `<em>מצויד ✓</em>`
        : owned
          ? `<em>לחצו להתקנה</em>`
          : canBuy
            ? `<em>לחצו לקנייה</em>`
            : `<em>חסרים ${b.price - profile.points} נק׳</em>`;
      const attr = equipped
        ? "disabled"
        : owned
          ? `data-equip-broom="${b.id}"`
          : canBuy
            ? `data-buy-broom="${b.id}"`
            : "disabled";
      return `<button class="broom-card${equipped ? " equipped" : ""}${!owned && !canBuy ? " locked" : ""}" ${attr}>
        <span class="char-top"><span class="char-dot" style="background:${hex(b.color)}"></span><strong>${b.name}</strong></span>
        <span class="broom-desc">${b.desc}</span>
        <span class="broom-price">${owned ? "בבעלותך" : `${b.price} נקודות`}</span>
        ${label}
      </button>`;
    }).join("");
    this.render(`
      <div class="screen-card main-card">
        <div class="brand">
          <div class="brand-kicker">פרויקט פאן · אב־טיפוס M1</div>
          <h1>QWIDICH</h1>
          <p class="tagline">רוקט ליג׳ על מטאטאים. עשר טבעות בסלאלום, משחק קווידיץ׳ 7 על 7 — או צאו מהמגרש וטוסו מעל הוגוורטס, האגם השחור, היער האסור והוגסמיד.</p>
          <div class="wallet-row">
            <span class="wallet">💰 ${profile.points} נקודות</span>
            <span class="wallet-sub">${char.name} (${ROLE_NAMES[char.role]}) · ${broom.name}</span>
          </div>
        </div>
        <div class="mode-grid">
          <button class="mode-card mode-quidditch" data-mode="quidditch">
            <span class="mode-emoji">🏆</span>
            <strong>קווידיץ׳ 7 על 7</strong>
            <span>גריפינדור נגד סליטרין: 3 מרדפים, 2 חובטים, שומר ומחפש. קוואפל שווה 10 נק׳, בלודג׳רים מפילים שחקנים, והסניטש שווה 150 וסוגר את המשחק.</span>
            <em>משחק בתור ${char.name} (${ROLE_NAMES[char.role]}) · על ${broom.name}</em>
          </button>
          <button class="mode-card" data-mode="slalom">
            <span class="mode-emoji">⏱️</span>
            <strong>סלאלום</strong>
            <span>10 טבעות ברצף בין קירות המגרש. נגד השעון.</span>
            <em>שיא אישי: ${best === null ? "—" : formatTime(best)}</em>
          </button>
          <button class="mode-card" data-mode="free">
            <span class="mode-emoji">🧹</span>
            <strong>טיסה חופשית</strong>
            <span>צאו מהמגרש וגלו את העולם: הטירה, האגם והדיונון הענק, הערבה המפליקה, הצריף של האגריד, היער האסור, מגדל הינשופים, הוגסמיד והרכבת.</span>
            <em>התגלו ${discovered}/${LANDMARKS.length} מקומות · בלי טיימר</em>
          </button>
        </div>
        <div class="shop-section">
          <h3>בחרו בתור מי לשחק</h3>
          <div class="char-grid">${roster}</div>
        </div>
        <div class="shop-section">
          <h3>חנות המטאטאים <small>נקודות נצברות בקווידיץ׳: 10 לכל שער, 150 לסניטש, 50 לניצחון</small></h3>
          <div class="broom-grid">${shop}</div>
        </div>
        ${CONTROLS}
        <details class="settings-details">
          <summary>הגדרות שליטה ונגישות</summary>
          ${SETTINGS_FORM}
        </details>
        <p class="tiny">טיפ: לחץ Shift פעמיים לבוסט, ו־E לגלגול חבית באמצע פנייה.</p>
        <p class="disclaimer">פרויקט חובבים לא מסחרי. כל הדמויות והעיצובים מקוריים. אינו קשור ל־Warner Bros.</p>
      </div>
    `);
  }

  showPause(): void {
    this.render(`
      <div class="screen-card">
        <div class="brand-kicker">המטאטא ממתין</div>
        <h2>השהיה</h2>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="resume">המשך (Esc)</button>
          <button class="btn" data-action="restart">התחלה מחדש</button>
          <button class="btn btn-ghost" data-action="menu">תפריט ראשי</button>
        </div>
        ${CONTROLS}
        <details class="settings-details" open>
          <summary>הגדרות</summary>
          ${SETTINGS_FORM}
        </details>
        <p class="tiny">אם הסמן השתחרר — לחץ על "המשך" כדי לחזור לטיסה.</p>
      </div>
    `);
  }

  showResults(world: World, quidditch?: QuidditchMatch | null, earned = 0, balance = 0): void {
    if (quidditch) {
      this.showQuidditchResults(quidditch, earned, balance);
      return;
    }
    const time = world.finishTime;
    const medal = medalFor(time);
    const emoji = medal === "gold" ? "🥇" : medal === "silver" ? "🥈" : medal === "bronze" ? "🥉" : "🧹";
    const isBest = world.best !== null && Math.abs(world.best - time) < 1e-6;
    this.shareText = `סיימתי את הסלאלום של Qwidich ב־${formatTime(time)} ${emoji} — נסו לנצח אותי 🧹`;
    this.render(`
      <div class="screen-card results-card">
        <div class="brand-kicker">המסלול הושלם</div>
        <div class="medal-big">${emoji}</div>
        <div class="result-time">${formatTime(time)}</div>
        <div class="result-sub">${isBest ? "שיא אישי חדש!" : `שיא אישי: ${world.best === null ? "—" : formatTime(world.best)}`}</div>
        <div class="medal-line ${medal ?? "none"}">${medalLabel(medal)}</div>
        <div class="result-stats">
          <span>${world.boosts} בוסטים</span>
          <span>${world.rolls} גלגולים</span>
          <span>${world.collisions} פגיעות קיר</span>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="restart">עוד סיבוב (Enter)</button>
          <button class="btn" data-action="share">שתף תוצאה</button>
          <button class="btn btn-ghost" data-action="menu">תפריט</button>
        </div>
      </div>
    `);
  }

  private showQuidditchResults(m: QuidditchMatch, earned: number, balance: number): void {
    const won = m.winner === 0;
    const emoji = won ? "🏆" : "🧹";
    const snitchCatcher = m.snitchBy !== null ? m.players[m.snitchBy]! : null;
    const act = activePlayer(m);
    this.shareText = `שיחקתי קווידיץ׳ ב-Qwidich: ${TEAM_NAMES[0]} ${m.score[0]} — ${m.score[1]} ${TEAM_NAMES[1]} 🏆`;
    this.render(`
      <div class="screen-card results-card">
        <div class="brand-kicker">${won ? "ניצחון!" : "המשחק נגמר"}</div>
        <div class="medal-big">${emoji}</div>
        <div class="result-time">${m.score[0]} — ${m.score[1]}</div>
        <div class="result-sub">${TEAM_NAMES[0]} נגד ${TEAM_NAMES[1]} · ${won ? "גריפינדור ניצחה" : "סליטרין ניצחה"}</div>
        <div class="medal-line ${won ? "gold" : "none"}">
          ${snitchCatcher ? `תופס הסניטש: ${ROLE_NAMES[snitchCatcher.role]} של ${TEAM_NAMES[snitchCatcher.team]} (+150)` : ""}
        </div>
        <div class="reward-line">💰 הרווחת <strong>+${earned}</strong> נקודות · יתרה: <strong>${balance}</strong></div>
        <div class="result-stats">
          <span>${m.goals[0]} שערי גריפינדור</span>
          <span>${m.goals[1]} שערי סליטרין</span>
          <span>${m.saves} הצלות</span>
          <span>${m.steals} חטיפות</span>
          <span>זמן משחק ${Math.floor(m.time / 60)}:${String(Math.floor(m.time % 60)).padStart(2, "0")}</span>
          <span>שיחקת כ${ROLE_NAMES[act.role]}</span>
        </div>
        <div class="btn-row">
          <button class="btn btn-primary" data-action="restart">משחק חדש (Enter)</button>
          <button class="btn" data-action="share">שתף תוצאה</button>
          <button class="btn btn-ghost" data-action="menu">תפריט</button>
        </div>
      </div>
    `);
  }

  private render(html: string): void {
    this.overlay.innerHTML = html;
    this.overlay.classList.add("visible");
    this.bindSettings();
  }

  private bindSettings(): void {
    const sens = this.overlay.querySelector<HTMLInputElement>('[data-setting="sensitivity"]');
    const invert = this.overlay.querySelector<HTMLInputElement>('[data-setting="invertY"]');
    const reduce = this.overlay.querySelector<HTMLInputElement>('[data-setting="reduceMotion"]');
    const out = this.overlay.querySelector<HTMLOutputElement>('[data-setting-out="sensitivity"]');

    if (sens) {
      sens.value = String(this.settings.sensitivity);
      if (out) out.textContent = `${Math.round(this.settings.sensitivity * 100)}%`;
      sens.addEventListener("input", () => {
        this.settings.sensitivity = Number(sens.value);
        if (out) out.textContent = `${Math.round(this.settings.sensitivity * 100)}%`;
        this.onSettingsChange(this.settings);
      });
    }
    if (invert) {
      invert.checked = this.settings.invertY;
      invert.addEventListener("change", () => {
        this.settings.invertY = invert.checked;
        this.onSettingsChange(this.settings);
      });
    }
    if (reduce) {
      reduce.checked = this.settings.reduceMotion;
      reduce.addEventListener("change", () => {
        this.settings.reduceMotion = reduce.checked;
        this.onSettingsChange(this.settings);
      });
    }
  }

  private onClick = (event: MouseEvent): void => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    const modeEl = target.closest<HTMLElement>("[data-mode]");
    if (modeEl) {
      const mode = modeEl.dataset.mode;
      if (mode === "slalom" || mode === "free" || mode === "quidditch") {
        this.hide();
        this.handlers.onStart(mode);
      }
      return;
    }

    const charEl = target.closest<HTMLElement>("[data-character]");
    if (charEl?.dataset.character) {
      this.handlers.onSelectCharacter(charEl.dataset.character as CharacterId);
      return;
    }
    const buyEl = target.closest<HTMLElement>("[data-buy-broom]");
    if (buyEl?.dataset.buyBroom) {
      this.handlers.onBuyBroom(buyEl.dataset.buyBroom as BroomId);
      return;
    }
    const equipEl = target.closest<HTMLElement>("[data-equip-broom]");
    if (equipEl?.dataset.equipBroom) {
      this.handlers.onEquipBroom(equipEl.dataset.equipBroom as BroomId);
      return;
    }

    const actionEl = target.closest<HTMLElement>("[data-action]");
    if (!actionEl) return;
    switch (actionEl.dataset.action) {
      case "resume":
        this.hide();
        this.handlers.onResume();
        break;
      case "restart":
        this.hide();
        this.handlers.onRestart();
        break;
      case "menu":
        this.hide();
        this.handlers.onMainMenu();
        break;
      case "share": {
        const share = this.shareText;
        const done = (label: string) => {
          actionEl.textContent = label;
          window.clearTimeout(this.shareResetTimer);
          this.shareResetTimer = window.setTimeout(() => {
            actionEl.textContent = "שתף תוצאה";
          }, 2200);
        };
        if (navigator.clipboard?.writeText) {
          navigator.clipboard.writeText(share).then(
            () => done("הועתק ✓"),
            () => done("לא הצלחתי להעתיק"),
          );
        } else {
          done("לא נתמך בדפדפן הזה");
        }
        break;
      }
      default:
        break;
    }
  };
}
