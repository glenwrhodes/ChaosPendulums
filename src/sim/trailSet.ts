/**
 * Recent paths for `n` trails that are always sampled together (one point per
 * trail per push). Because every trail gets a point at the same moment, they
 * share a single ring position, and the points live in two flat arrays:
 * trail i's slot k is at [i * capacity + k].
 */
export class TrailSet {
  readonly xs: Float32Array;
  readonly ys: Float32Array;
  /** Slot the next push writes to. */
  private head = 0;
  private count = 0;
  /** Total pushes ever made; the newest point is sample number `pushes - 1`. */
  pushes = 0;

  constructor(
    readonly n: number,
    readonly capacity: number,
  ) {
    this.xs = new Float32Array(n * capacity);
    this.ys = new Float32Array(n * capacity);
  }

  /** Points held per trail (same for every trail). */
  get length(): number {
    return this.count;
  }

  /** Append one point to every trail: `at(i)` returns trail i's new point. */
  push(at: (i: number) => { x: number; y: number }): void {
    const slot = this.head;
    for (let i = 0; i < this.n; i++) {
      const p = at(i);
      this.xs[i * this.capacity + slot] = p.x;
      this.ys[i * this.capacity + slot] = p.y;
    }
    this.head = (this.head + 1) % this.capacity;
    if (this.count < this.capacity) this.count++;
    this.pushes++;
  }

  /** Ring slot holding global sample number `s` (must still be retained). */
  slotOfSample(s: number): number {
    return this.slot(s - (this.pushes - this.count));
  }

  /** Ring slot of the k-th point, oldest (0) to newest (length - 1); same for all trails. */
  slot(k: number): number {
    return (this.head - this.count + k + this.capacity) % this.capacity;
  }

  clear(): void {
    this.head = 0;
    this.count = 0;
    this.pushes = 0;
  }
}
