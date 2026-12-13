export type MovementInput = {
  forward: number;
  right: number;
  sprint: boolean;
};

export class Input {
  private readonly pressed = new Set<string>();

  constructor() {
    window.addEventListener("keydown", this.onKeyDown);
    window.addEventListener("keyup", this.onKeyUp);
    window.addEventListener("blur", this.clear);
  }

  read(): MovementInput {
    const forward =
      Number(this.pressed.has("KeyW") || this.pressed.has("ArrowUp")) -
      Number(this.pressed.has("KeyS") || this.pressed.has("ArrowDown"));
    const right =
      Number(this.pressed.has("KeyD") || this.pressed.has("ArrowRight")) -
      Number(this.pressed.has("KeyA") || this.pressed.has("ArrowLeft"));

    return {
      forward,
      right,
      sprint: this.pressed.has("ShiftLeft") || this.pressed.has("ShiftRight")
    };
  }

  dispose(): void {
    window.removeEventListener("keydown", this.onKeyDown);
    window.removeEventListener("keyup", this.onKeyUp);
    window.removeEventListener("blur", this.clear);
    this.clear();
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space"].includes(event.code)) {
      event.preventDefault();
    }
    this.pressed.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  private readonly clear = (): void => {
    this.pressed.clear();
  };
}