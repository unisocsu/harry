import { SLALOM } from "../sim/constants";
import type { GameMode, World } from "../sim/world";
import { currentMedal } from "../sim/world";

export function formatTime(t: number): string {
  const total = Math.max(0, t);
  const minutes = Math.floor(total / 60);
  const seconds = Math.floor(total % 60);
  const tenths = Math.floor((total * 10) % 10);
  return `${minutes}:${String(seconds).padStart(2, "0")}.${tenths}`;
}

function fmtTime(t: number): string {
  return formatTime(t);
}

type FlashKind = "wall" | "ring" | "finish" | "boost";

/** כל ה-HUD ב-DOM. הקריאה היא מהעולם — לא כותבת אליו. */
export class Hud {
  readonly root: HTMLDivElement;
  private speedEl: HTMLElement;
  private energyFill: HTMLElement;
  private energyWrap: HTMLElement;
  private boostEl: HTMLElement;
  private rollEl: HTMLElement;
  private timerEl: HTMLElement;
  private timerLabel: HTMLElement;
  private objectiveEl: HTMLElement;
  private subEl: HTMLElement;
  private bestEl: HTMLElement;
  private bestLabelEl: HTMLElement;
  private hintEl: HTMLElement;
  private flashEl: HTMLElement;
  private toastEl: HTMLElement;
  private minimap: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lastHint = "";
  private toastTimer = 0;

  constructor(ui: HTMLElement) {
    this.root = document.createElement("div");
    this.root.className = "hud";
    this.root.innerHTML = `
      <div class="hud-panel hud-left">
        <div class="speed-row"><span class="speed" data-el="speed">0</span><span class="speed-unit">קמ״ש</span></div>
        <div class="bar-wrap" data-el="energyWrap">
          <div class="bar-label"><span>אנרגיה</span><span data-el="energyNum">100</span></div>
          <div class="bar"><i data-el="energyFill"></i></div>
        </div>
        <div class="status-row">
          <span class="pill" data-el="boost">בוסט מוכן</span>
          <span class="pill pill-dim" data-el="roll">גלגול מוכן</span>
        </div>
      </div>

      <div class="hud-panel hud-top">
        <div class="timer-label" data-el="timerLabel">זמן</div>
        <div class="timer" data-el="timer">0:00.0</div>
        <div class="objective" data-el="objective">טיסה חופשית</div>
      </div>

      <div class="hud-panel hud-right">
        <div class="best-label" data-el="bestLabel">שיא אישי</div>
        <div class="best" data-el="best">—</div>
        <div class="sub" data-el="sub"></div>
      </div>

      <div class="hud-panel minimap-panel"><canvas class="minimap" data-el="minimap" width="150" height="126"></canvas></div>

      <div class="reticle"><i></i></div>
      <div class="hint" data-el="hint"></div>
      <div class="flash" data-el="flash"></div>
      <div class="toast" data-el="toast"></div>
    `;
    ui.appendChild(this.root);

    const q = <T extends HTMLElement>(name: string): T => {
      const el = this.root.querySelector<T>(`[data-el="${name}"]`);
      if (!el) throw new Error(`HUD element missing: ${name}`);
      return el;
    };

    this.speedEl = q("speed");
    this.energyFill = q("energyFill");
    this.energyWrap = q("energyWrap");
    this.boostEl = q("boost");
    this.rollEl = q("roll");
    this.timerEl = q("timer");
    this.timerLabel = q("timerLabel");
    this.objectiveEl = q("objective");
    this.subEl = q("sub");
    this.bestEl = q("best");
    this.bestLabelEl = q("bestLabel");
    this.hintEl = q("hint");
    this.flashEl = q("flash");
    this.toastEl = q("toast");
    this.minimap = q<HTMLCanvasElement>("minimap");
    const ctx = this.minimap.getContext("2d");
    if (!ctx) throw new Error("minimap context unavailable");
    this.ctx = ctx;
  }

  show(visible: boolean): void {
    this.root.classList.toggle("visible", visible);
  }

  flash(kind: FlashKind): void {
    this.flashEl.className = "flash";
    void this.flashEl.offsetWidth;
    this.flashEl.classList.add(`flash-${kind}`);
  }

  toast(text: string, ms = 2200): void {
    this.toastEl.textContent = text;
    this.toastEl.classList.add("visible");
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.remove("visible"), ms);
  }

  update(world: World, ballCam: boolean): void {
    const p = world.player;
    const kmh = Math.round(p.speed * 3.6);
    this.speedEl.textContent = String(kmh);

    this.energyFill.style.width = `${p.energy}%`;
    this.energyWrap.classList.toggle("low", p.energy < 25);

    if (p.boostTime > 0) {
      this.boostEl.textContent = "בוסט!";
      this.boostEl.classList.add("active");
    } else if (p.energy >= 40) {
      this.boostEl.textContent = "בוסט מוכן";
      this.boostEl.classList.remove("active");
    } else {
      this.boostEl.textContent = "אין אנרגיה";
      this.boostEl.classList.remove("active");
    }

    if (p.rollCooldown > 0) {
      this.rollEl.textContent = `גלגול ${p.rollCooldown.toFixed(1)}`;
      this.rollEl.classList.add("pill-dim");
    } else {
      this.rollEl.textContent = "גלגול מוכן";
      this.rollEl.classList.remove("pill-dim");
    }

    this.timerEl.textContent = fmtTime(world.mode === "slalom" && !world.started ? 0 : world.time);
    this.timerLabel.textContent = world.mode === "slalom" ? "זמן" : "זמן טיסה";

    if (world.mode === "slalom") {
      if (world.finished) {
        this.objectiveEl.textContent = "סיום!";
      } else if (!world.started) {
        this.objectiveEl.textContent = "עבור בטבעת 1 כדי להתחיל";
      } else {
        this.objectiveEl.textContent = `טבעת ${Math.min(world.nextRing + 1, world.course.length)} / ${world.course.length}`;
      }
    } else {
      this.objectiveEl.textContent = "טיסה חופשית";
    }

    const nextRing = world.course[world.nextRing];
    if (world.mode === "slalom" && nextRing) {
      const d = Math.hypot(
        nextRing.pos.x - p.pos.x,
        nextRing.pos.y - p.pos.y,
        nextRing.pos.z - p.pos.z,
      );
      this.subEl.textContent = `לטבעת הבאה: ${Math.round(d)} מ׳`;
    } else {
      this.subEl.textContent = `גובה: ${Math.round(p.pos.y)} מ׳`;
    }

    if (world.mode === "slalom") {
      this.bestLabelEl.textContent = "שיא אישי";
      this.bestEl.textContent = world.best === null ? "—" : fmtTime(world.best);
      this.bestEl.classList.toggle(
        "gold",
        world.best !== null && currentMedal(world.best) === "gold",
      );
    } else {
      this.bestLabelEl.textContent = "שיא מהירות";
      this.bestEl.textContent = `${Math.round(p.topSpeed * 3.6)} קמ״ש`;
      this.bestEl.classList.remove("gold");
    }

    const hint = world.mode === "slalom" && world.finished
      ? "Enter · עוד סיבוב"
      : ballCam
        ? "מצלמת כדור · C להחלפה · Esc לעצירה"
        : "C למצלמת כדור · Shift כפול לבוסט · E לגלגול · Esc לעצירה";
    if (hint !== this.lastHint) {
      this.hintEl.textContent = hint;
      this.lastHint = hint;
    }

    this.drawMinimap(world);
  }

  private drawMinimap(world: World): void {
    const ctx = this.ctx;
    const W = this.minimap.width;
    const H = this.minimap.height;
    ctx.clearRect(0, 0, W, H);

    const scale = Math.min((W - 14) / 50, (H - 14) / 90);
    const cx = W / 2;
    const cy = H / 2;
    const mapX = (x: number): number => cx + x * scale;
    const mapY = (z: number): number => cy + z * scale;

    // מגרש
    ctx.fillStyle = "rgba(24,52,34,0.75)";
    ctx.strokeStyle = "rgba(190,215,255,0.35)";
    ctx.lineWidth = 1;
    const pw = 50 * scale;
    const ph = 90 * scale;
    ctx.fillRect(cx - pw / 2, cy - ph / 2, pw, ph);
    ctx.strokeRect(cx - pw / 2, cy - ph / 2, pw, ph);

    // קו אמצע
    ctx.strokeStyle = "rgba(190,215,255,0.18)";
    ctx.beginPath();
    ctx.moveTo(cx - pw / 2, cy);
    ctx.lineTo(cx + pw / 2, cy);
    ctx.stroke();

    if (world.mode === "slalom") {
      for (const ring of world.course) {
        const isNext = ring.index === world.nextRing && !world.finished;
        const done = ring.index < world.nextRing;
        ctx.beginPath();
        ctx.arc(mapX(ring.pos.x), mapY(ring.pos.z), isNext ? 4 : 2.6, 0, Math.PI * 2);
        ctx.fillStyle = isNext
          ? "#ffd166"
          : done
            ? "rgba(100,201,141,0.85)"
            : "rgba(168,192,235,0.45)";
        ctx.fill();
        if (isNext) {
          ctx.strokeStyle = "rgba(255,209,102,0.6)";
          ctx.beginPath();
          ctx.arc(mapX(ring.pos.x), mapY(ring.pos.z), 7, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // שחקן
    const px = mapX(world.player.pos.x);
    const py = mapY(world.player.pos.z);
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(Math.PI - world.player.yaw);
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(4.5, 5);
    ctx.lineTo(0, 2.6);
    ctx.lineTo(-4.5, 5);
    ctx.closePath();
    ctx.fillStyle = "#ff5a5f";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.85)";
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.restore();
  }
}

export function medalFor(time: number): "gold" | "silver" | "bronze" | null {
  return currentMedal(time);
}

export function medalLabel(medal: "gold" | "silver" | "bronze" | null): string {
  switch (medal) {
    case "gold":
      return `🥇 זהב · עד ${SLALOM.medals.gold} שנ׳`;
    case "silver":
      return `🥈 כסף · עד ${SLALOM.medals.silver} שנ׳`;
    case "bronze":
      return `🥉 ארד · עד ${SLALOM.medals.bronze} שנ׳`;
    default:
      return "סיים את המסלול כדי לזכות במדליה";
  }
}

export function modeLabel(mode: GameMode): string {
  return mode === "slalom" ? "סלאלום" : "טיסה חופשית";
}
