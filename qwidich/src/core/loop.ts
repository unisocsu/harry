/** לופ קבוע: 60Hz סימולציה, רינדור לפי קצב המסך. */

export const STEP = 1 / 60;

export type LoopHooks = {
  /** פעם אחת לפריים, לפני כל הצעדים — כאן קוראים לקלט */
  beginFrame?: () => void;
  /** האם לבצע סימולציה בפריים הזה (תפריט/השהיה = false) */
  playing: () => boolean;
  step: (dt: number, index: number, count: number) => void;
  /** alpha = חלק הפריים שטרם סומלץ, לאינטרפולציה */
  draw: (alpha: number, frameDt: number) => void;
};

export function startLoop(hooks: LoopHooks): () => void {
  let last = performance.now();
  let accumulator = 0;
  let running = true;

  const frame = (now: number): void => {
    if (!running) return;
    const frameDt = Math.min((now - last) / 1000, 0.1);
    last = now;
    accumulator += frameDt;

    hooks.beginFrame?.();

    let steps = 0;
    if (hooks.playing()) {
      while (accumulator >= STEP && steps < 5) {
        steps++;
        hooks.step(STEP, steps, 5);
        accumulator -= STEP;
      }
      // טאב ברקע / פריים איטי מאוד — לא מנסים "להדביק" אינסוף זמן
      if (steps >= 5) accumulator = 0;
    } else {
      accumulator = 0;
    }

    hooks.draw(steps > 0 ? accumulator / STEP : 0, frameDt);
    requestAnimationFrame(frame);
  };

  requestAnimationFrame(frame);
  return () => {
    running = false;
  };
}
