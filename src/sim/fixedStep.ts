/**
 * Turns requestAnimationFrame timestamps into a whole number of fixed physics
 * steps. Sim time depends only on the timestamps it is fed, so a recording
 * harness driving rAF with a fake clock gets exactly reproducible frames.
 */
export class FixedStepper {
  /** Total physics steps taken. Sim time = steps * h. */
  steps = 0;
  private last: number | null = null;
  /** Sim time owed so far (seconds of real time, clamped, times speed). */
  private elapsed = 0;

  /**
   * @param h physics step in seconds
   * @param maxFrame largest frame gap honoured (s); longer gaps such as a
   *   backgrounded tab are clamped so the sim doesn't lurch forward.
   */
  constructor(
    readonly h: number,
    readonly maxFrame = 0.1,
  ) {}

  get time(): number {
    return this.steps * this.h;
  }

  /** Restart sim time at 0 from the current moment (the clock keeps running). */
  reset(): void {
    this.steps = 0;
    this.elapsed = 0;
  }

  /**
   * Feed a rAF timestamp (ms); returns how many steps to run this frame.
   * `speed` scales sim time (0 = paused). The clock keeps tracking timestamps
   * while paused, so resuming never jumps.
   */
  advance(timestampMs: number, speed = 1): number {
    if (this.last === null) {
      this.last = timestampMs;
      return 0;
    }
    const frame = Math.min(Math.max((timestampMs - this.last) / 1000, 0), this.maxFrame);
    this.last = timestampMs;
    this.elapsed += frame * Math.max(0, speed);
    // Target computed from total elapsed time (not a running remainder), with a
    // tiny epsilon so 0.1 / (1/600) = 59.999... still counts as 60 steps.
    const target = Math.floor(this.elapsed / this.h + 1e-9);
    const n = target - this.steps;
    this.steps = target;
    return n;
  }
}
