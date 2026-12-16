/**
 * קלט מקלדת + עכבר + Pointer Lock.
 * שומר על מצב גולמי בלבד — תרגום לפקודות טיסה קורה ב-main.
 */

export type FrameInput = {
  throttle: number;
  turn: number;
  vertical: number;
  boost: boolean;
  barrelRoll: boolean;
  /** פעולה ראשית (E) — בקווידיץ': בעיטה/מסירה/חטיפה/חביטת בלודג'ר */
  action: boolean;
  /** החלפת שחקן (F) — בקווידיץ' */
  switchPlayer: boolean;
  mouseDX: number;
  mouseDY: number;
  pointerLocked: boolean;
};

export class Input {
  private keys = new Set<string>();
  private mouseDX = 0;
  private mouseDY = 0;
  private boostQueued = false;
  private rollQueued = false;
  private actionQueued = false;
  private switchQueued = false;
  private canvas: HTMLCanvasElement;
  private onLockChangeCallback: ((locked: boolean) => void) | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.onBlur);
    document.addEventListener("mousemove", this.onMouseMove);
    document.addEventListener("pointerlockchange", this.onPointerLockChange);
    canvas.addEventListener("contextmenu", this.onContextMenu);
  }

  setLockListener(cb: (locked: boolean) => void): void {
    this.onLockChangeCallback = cb;
  }

  get locked(): boolean {
    return document.pointerLockElement === this.canvas;
  }

  requestLock(): void {
    if (this.locked) return;
    try {
      const request = this.canvas.requestPointerLock.bind(this.canvas);
      const maybePromise = request() as unknown;
      if (maybePromise instanceof Promise) {
        maybePromise.catch(() => {
          /* דפדפן סירב — המשתמש יכול ללחוץ שוב */
        });
      }
    } catch {
      /* Pointer Lock לא נתמך — המשחק עדיין עובד עם קליק על המסך */
    }
  }

  releaseLock(): void {
    if (this.locked) document.exitPointerLock();
  }

  clear(): void {
    this.keys.clear();
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.boostQueued = false;
    this.rollQueued = false;
    this.actionQueued = false;
    this.switchQueued = false;
  }

  /** נקרא פעם אחת לפריים — מחזיר גם דלתאות עכבר ומאפס אותן */
  consume(): FrameInput {
    const k = (code: string): number => (this.keys.has(code) ? 1 : 0);
    const result: FrameInput = {
      throttle: Math.min(1, k("KeyW") + k("ArrowUp")) - Math.min(1, k("KeyS") + k("ArrowDown")),
      turn: Math.min(1, k("KeyA") + k("ArrowLeft")) - Math.min(1, k("KeyD") + k("ArrowRight")),
      vertical: k("Space") - k("Enter"),
      boost: this.boostQueued,
      barrelRoll: this.rollQueued,
      action: this.actionQueued,
      switchPlayer: this.switchQueued,
      mouseDX: this.mouseDX,
      mouseDY: this.mouseDY,
      pointerLocked: this.locked,
    };
    this.mouseDX = 0;
    this.mouseDY = 0;
    this.boostQueued = false;
    this.rollQueued = false;
    this.actionQueued = false;
    this.switchQueued = false;
    return result;
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (e.code === "Space" || e.code === "Enter" || e.code === "Tab" || e.code.startsWith("Arrow")) {
      e.preventDefault();
    }
    if (e.repeat) return;

    if (e.code === "KeyE") {
      this.rollQueued = true;
      this.actionQueued = true;
    }
    if (e.code === "KeyF") {
      this.switchQueued = true;
    }
    if (e.code === "ShiftLeft" || e.code === "ShiftRight") {
      this.boostQueued = true;
    }
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onBlur = (): void => {
    this.clear();
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (!this.locked) return;
    this.mouseDX += e.movementX;
    this.mouseDY += e.movementY;
  };

  private onPointerLockChange = (): void => {
    const locked = this.locked;
    if (!locked) {
      this.clear();
    }
    this.onLockChangeCallback?.(locked);
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };
}
