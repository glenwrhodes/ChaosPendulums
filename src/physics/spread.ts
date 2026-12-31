/**
 * How widely a set of angles is spread, in radians, treating angles that
 * differ by whole turns as the same direction.
 *
 * Each angle is measured from the set's circular mean direction, wrapped into
 * (-pi, pi], and the RMS of those offsets is returned. For small spreads this
 * is the ordinary standard deviation (computed from differences, so it stays
 * accurate down to ~1e-12 rad even after many flips); for angles scattered
 * evenly round the circle it levels off at pi / sqrt(3) ~ 1.81.
 */
export function angleSpread(angles: ArrayLike<number>): number {
  const n = angles.length;
  if (n < 2) return 0;
  let s = 0;
  let c = 0;
  for (let i = 0; i < n; i++) {
    s += Math.sin(angles[i]);
    c += Math.cos(angles[i]);
  }
  const mean = Math.atan2(s, c);
  let sum = 0;
  for (let i = 0; i < n; i++) {
    const d = wrap(angles[i] - mean);
    sum += d * d;
  }
  // Offsets are about the circular mean, which for tight sets matches the
  // arithmetic mean only to ~1e-16 relative; remove the residual mean offset.
  let m = 0;
  for (let i = 0; i < n; i++) m += wrap(angles[i] - mean);
  m /= n;
  return Math.sqrt(Math.max(0, sum / n - m * m));
}

/** Uniformly scattered angles settle at this spread. */
export const FULL_SPREAD = Math.PI / Math.sqrt(3);

/** Wrap an angle into (-pi, pi]. */
export function wrap(a: number): number {
  const t = 2 * Math.PI;
  const r = a - t * Math.round(a / t);
  return r <= -Math.PI ? r + t : r;
}
