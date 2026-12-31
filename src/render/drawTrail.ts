import type { Trail } from "../sim/trail";
import type { View } from "./scene";

/** Number of alpha steps the trail is split into (one path each). */
const BANDS = 24;

/**
 * Draw a fading neon trail: oldest end transparent and thin, newest end bright,
 * thick and whitening toward the head. `headX/headY` (world metres) is the
 * bob's current position, so the trail always meets the bob exactly even
 * between samples.
 */
export function drawTrail(
  ctx: CanvasRenderingContext2D,
  v: View,
  trail: Trail,
  headX: number,
  headY: number,
  rgb: readonly [number, number, number],
): void {
  const n = trail.length;
  if (n < 1) return;
  const total = n + 1; // samples + live head
  const px = (i: number) => v.pivotX + (i < n ? trail.xs[trail.index(i)] : headX) * v.scale;
  const py = (i: number) => v.pivotY + (i < n ? trail.ys[trail.index(i)] : headY) * v.scale;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineJoin = "round";
  ctx.lineCap = "butt";
  const [r, g, b] = rgb;

  for (let band = 0; band < BANDS; band++) {
    const i0 = Math.floor((band * (total - 1)) / BANDS);
    const i1 = Math.floor(((band + 1) * (total - 1)) / BANDS);
    if (i1 <= i0) continue;
    const f = (band + 1) / BANDS; // 0 = oldest, 1 = newest
    const alpha = f ** 1.6;

    ctx.beginPath();
    ctx.moveTo(px(i0), py(i0));
    for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(px(i), py(i));

    // Soft outer glow.
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, ${(alpha * 0.16).toFixed(3)})`;
    ctx.lineWidth = 1.5 + 7 * f;
    ctx.stroke();

    // Bright core, mixing toward white near the head.
    const w = 0.55 * f ** 4;
    const cr = Math.round(r + (255 - r) * w);
    const cg = Math.round(g + (255 - g) * w);
    const cb = Math.round(b + (255 - b) * w);
    ctx.strokeStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
    ctx.lineWidth = 0.6 + 1.9 * f;
    ctx.stroke();
  }
  ctx.restore();
}
