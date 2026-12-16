import {
  ROLE_NAMES,
  TEAM_NAMES,
  activePlayer,
  quidditchStatus,
  type QuidditchMatch,
} from "../sim/quidditch";

function fmtClock(t: number): string {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${String(s).padStart(2, "0")}`;
}

/**
 * לוח תוצאה ומידע למשחק הקווידיץ' (DOM נפרד מה-HUD של הטיסה).
 */
export class QuidditchHud {
  readonly root: HTMLDivElement;
  private score0: HTMLElement;
  private score1: HTMLElement;
  private clock: HTMLElement;
  private role: HTMLElement;
  private status: HTMLElement;
  private hint: HTMLElement;
  private toastEl: HTMLElement;
  private toastTimer = 0;

  constructor(ui: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "qhud";
    this.root.innerHTML = `
      <div class="qhud-board">
        <div class="qhud-team qhud-home">
          <span class="qhud-name">${TEAM_NAMES[0]}</span>
          <span class="qhud-score" data-q="score0">0</span>
        </div>
        <div class="qhud-mid">
          <div class="qhud-clock" data-q="clock">0:00</div>
          <div class="qhud-role" data-q="role"></div>
        </div>
        <div class="qhud-team qhud-away">
          <span class="qhud-score" data-q="score1">0</span>
          <span class="qhud-name">${TEAM_NAMES[1]}</span>
        </div>
      </div>
      <div class="qhud-status" data-q="status"></div>
      <div class="qhud-hint" data-q="hint"></div>
      <div class="qhud-toast" data-q="toast"></div>
    `;
    ui.appendChild(this.root);
    const q = (name: string): HTMLElement => {
      const el = this.root.querySelector<HTMLElement>(`[data-q="${name}"]`);
      if (!el) throw new Error(`QuidditchHud element missing: ${name}`);
      return el;
    };
    this.score0 = q("score0");
    this.score1 = q("score1");
    this.clock = q("clock");
    this.role = q("role");
    this.status = q("status");
    this.hint = q("hint");
    this.toastEl = q("toast");
  }

  show(visible: boolean): void {
    this.root.classList.toggle("visible", visible);
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add("visible");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove("visible"), ms);
  }

  update(m: QuidditchMatch, characterName?: string): void {
    this.score0.textContent = String(m.score[0]);
    this.score1.textContent = String(m.score[1]);
    this.clock.textContent = fmtClock(m.time);
    const act = activePlayer(m);
    this.role.textContent = `אתה: ${characterName ? `${characterName} · ` : ""}${ROLE_NAMES[act.role]} · ${TEAM_NAMES[act.team]}`;
    this.status.textContent = quidditchStatus(m);
    this.hint.textContent =
      "W/S האצה · A/D פנייה · עכבר כיוון · Space/Shift גובה · Shift כפול בוסט · E פעולה (בעיטה/מסירה/ניסיון חטיפה/חביטת בלודג'ר) · F החלפת שחקן · C מצלמת כדור · Esc השהיה";
  }
}
