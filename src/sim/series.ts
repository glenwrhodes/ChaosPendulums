/** A time series of (t, value) samples, oldest first, keeping the newest `capacity`. */
export class Series {
  readonly t: number[] = [];
  readonly y: number[] = [];

  constructor(readonly capacity: number) {}

  get length(): number {
    return this.t.length;
  }

  push(t: number, y: number): void {
    this.t.push(t);
    this.y.push(y);
    if (this.t.length > this.capacity) {
      this.t.shift();
      this.y.shift();
    }
  }

  clear(): void {
    this.t.length = 0;
    this.y.length = 0;
  }
}

export interface GrowthFit {
  /** Exponential growth rate (per second): y ~ exp(rate * t). */
  rate: number;
  /** ln(y) at t = 0 on the fitted line. */
  intercept: number;
  /** Time span the fit used. */
  t0: number;
  t1: number;
}

/**
 * Least-squares fit of ln(y) = intercept + rate * t to the straight stretch on
 * a log plot, before saturation.
 *
 * The fit uses the running maximum of y (the widest it has been so far), not
 * the raw samples: the fan "breathes" as the pendulums swing, so the raw
 * spread dips briefly every swing, but its upper envelope grows cleanly.
 * Samples count while that envelope is within [lo, hi]; the fit stops when it
 * first passes hi. Null with fewer than 5 points.
 */
export function fitGrowth(s: Series, lo: number, hi: number): GrowthFit | null {
  let n = 0;
  let st = 0;
  let sy = 0;
  let stt = 0;
  let sty = 0;
  let t0 = 0;
  let t1 = 0;
  let envelope = 0;
  for (let i = 0; i < s.length; i++) {
    envelope = Math.max(envelope, s.y[i]);
    const y = envelope;
    if (y > hi) break; // saturating: stop at the first exit through the top
    if (y < lo) continue;
    const t = s.t[i];
    const ly = Math.log(y);
    if (n === 0) t0 = t;
    t1 = t;
    n++;
    st += t;
    sy += ly;
    stt += t * t;
    sty += t * ly;
  }
  if (n < 5) return null;
  const den = n * stt - st * st;
  if (den === 0) return null;
  const rate = (n * sty - st * sy) / den;
  return { rate, intercept: (sy - rate * st) / n, t0, t1 };
}
