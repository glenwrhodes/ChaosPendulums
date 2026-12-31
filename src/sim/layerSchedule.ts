/**
 * Bookkeeping for incremental trail layers. Samples are numbered 0, 1, 2, ...
 * Consecutive runs of `slice` samples form slices; slice q is drawn into layer
 * q % layers. With `layers` layers the newest `layers` slices are visible, and
 * a layer is cleared and reused when its next slice begins.
 */
export interface LayerSchedule {
  layers: number;
  slice: number;
}

/** Layer that sample s is drawn into. */
export function layerOf(s: number, { layers, slice }: LayerSchedule): number {
  return Math.floor(s / slice) % layers;
}

/** True when sample s begins a new slice (its layer must be cleared first). */
export function startsSlice(s: number, { slice }: LayerSchedule): boolean {
  return s % slice === 0;
}

/**
 * Slice index currently held by `layer` when the newest sample is `newest`,
 * or -1 if that layer holds nothing yet.
 */
export function sliceInLayer(layer: number, newest: number, { layers, slice }: LayerSchedule): number {
  const qNewest = Math.floor(newest / slice);
  const q = qNewest - ((((qNewest - layer) % layers) + layers) % layers);
  return q >= 0 ? q : -1;
}

/**
 * Brightness of slice q given the newest sample: 1 for the newest samples,
 * falling smoothly to 0 at the age where the slice is about to be recycled.
 */
export function sliceAlpha(q: number, newest: number, { layers, slice }: LayerSchedule): number {
  const centre = q * slice + (slice - 1) / 2;
  const f = Math.min(1, Math.max(0, 1 - (newest - centre) / (layers * slice)));
  return f ** 1.6;
}
