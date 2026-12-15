import type { GameMode, World } from "../sim/world";
import type { Settings } from "../core/settings";
import { LANDMARKS } from "../sim/landmarks";
import { formatTime, medalFor, medalLabel } from "./hud";

export type MenuHandlers = {
  onStart: (mode: GameMode) => void;
  onResume: () => void;
  onRestart: () => void;
  onMainMenu: () => void;
};

const CONTROLS = `
  <div class="controls-grid">
    <div><kbd>W</kbd><kbd>S</kbd> האצה / האטה</div>
    <div><kbd>A</kbd><kbd>D</kbd> הטיה ופנייה</div>
    <div><span class="mouse-icon">🖱️</span> כיוון הטיסה</div>
    <div><kbd>Space</kbd><kbd>Shift</kbd> עלייה / ירידה</div>
    <div><kbd>Shift</kbd> כפול · בוסט</div>
    <div><kbd>E</kbd> גלגול חבית</div>
    <div><kbd>C</kbd> מצלמת כדור</div>
    <div><kbd>Esc</kbd> השהיה</div>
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

  showMain(best: number | null, discovered = 0): void {
    this.render(`
      <div class="screen-card main-card">
        <div class="brand">
          <div class="brand-kicker">פרויקט פאן · אב־טיפוס M1</div>
          <h1>QWIDICH</h1>
          <p class="tagline">רוקט ליג׳ על מטאטאים. עשר טבעות בסלאלום — או צאו מהמגרש וטוסו מעל הוגוורטס, האגם השחור, היער האסור והוגסמיד.</p>
        </div>
        <div class="mode-grid">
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

  showResults(world: World): void {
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
      if (mode === "slalom" || mode === "free") {
        this.hide();
        this.handlers.onStart(mode);
      }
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
