/**
 * Fixed-capacity ring buffer of 2D points (world metres). Once full, each new
 * point overwrites the oldest, so it always holds the most recent path.
 */
export class Trail {
  readonly xs: Float64Array;
  readonly ys: Float64Array;
  /** Index the next point will be written to. */
  private head = 0;
  private count = 0;

  constructor(readonly capacity: number) {
    this.xs = new Float64Array(capacity);
    this.ys = new Float64Array(capacity);
  }

  get length(): number {
    return this.count;
  }

  push(x: number, y: number): void {
    this.xs[this.head] = x;
    this.ys[this.head] = y;
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
  }

  /** Storage index of the i-th point, oldest (0) to newest (length - 1). */
  index(i: number): number {
    return (this.head - this.count + i + this.capacity) % this.capacity;
  }

  clear(): void {
    this.head = 0;
    this.count = 0;
  }
}
