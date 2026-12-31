import type { Ensemble } from "../physics/ensemble";
import { layerOf, sliceAlpha, sliceInLayer, startsSlice, type LayerSchedule } from "../sim/layerSchedule";
import type { TrailSet } from "../sim/trailSet";
import type { EnsembleStyle } from "./drawEnsemble";
import type { View } from "./scene";

/**
 * Incremental neon trails for many pendulums.
 *
 * Re-stroking every trail's full history each frame does not scale to 300
 * trails, so each new sample's short segment is drawn ONCE into an offscreen
 * layer. Layers hold consecutive time slices; every frame they are composited
 * with a brightness that falls with age, and a layer is cleared and reused
 * when its slice expires (see layerSchedule.ts). Per frame that is ~300 short
 * curves plus one image draw per layer, however long the trails are.
 *
 * Segments run midpoint to midpoint with each sample as the curve's control
 * point, so trails are smooth even where samples are far apart.
 */
export class TrailLayers {
  private canvases: HTMLCanvasElement[] = [];
  private ctxs: CanvasRenderingContext2D[] = [];

  constructor(readonly schedule: LayerSchedule) {
    for (let j = 0; j < schedule.layers; j++) {
      const c = document.createElement("canvas");
      this.canvases.push(c);
      this.ctxs.push(c.getContext("2d")!);
    }
  }

  /** Match the main canvas size; clears every layer (call rebuild afterwards). */
  resize(pxW: number, pxH: number, dpr: number): void {
    for (let j = 0; j < this.canvases.length; j++) {
      this.canvases[j].width = pxW;
      this.canvases[j].height = pxH;
      const c = this.ctxs[j];
      c.setTransform(dpr, 0, 0, dpr, 0, 0);
      // "lighten" (per-channel max), not additive: consecutive pieces of a trail
      // overlap at their round caps without beading, coinciding rainbow trails
      // still max out to near-white, and dense fanned regions keep their colour
      // instead of summing to a white blowout.
      c.globalCompositeOperation = "lighten";
      c.lineJoin = "round";
      c.lineCap = "round";
    }
  }

  /** Redraw every visible segment from the retained sample history. */
  rebuild(trails: TrailSet, v: View, style: EnsembleStyle): void {
    for (const c of this.canvases) c.getContext("2d")!.clearRect(0, 0, c.width, c.height);
    const newest = trails.pushes - 1;
    const oldest = trails.pushes - trails.length;
    const qMin = Math.floor(newest / this.schedule.slice) - this.schedule.layers;
    for (let s = Math.max(1, oldest + 1); s <= newest; s++) {
      if (Math.floor(s / this.schedule.slice) > qMin) this.drawSegment(s, trails, v, style);
    }
  }

  /** Call right after each trails.push(): draws the newest sample's segment. */
  addNewest(trails: TrailSet, v: View, style: EnsembleStyle): void {
    const s = trails.pushes - 1;
    if (startsSlice(s, this.schedule)) {
      const c = this.canvases[layerOf(s, this.schedule)];
      this.ctxs[layerOf(s, this.schedule)].clearRect(0, 0, c.width, c.height);
    }
    if (s >= 1) this.drawSegment(s, trails, v, style);
  }

  /** The curve piece arriving at sample s, for every trail, into s's layer. */
  private drawSegment(s: number, trails: TrailSet, v: View, style: EnsembleStyle): void {
    const ctx = this.ctxs[layerOf(s, this.schedule)];
    const { xs, ys, capacity: cap } = trails;
    const { pivotX: ox, pivotY: oy, scale } = v;
    const sb = trails.slotOfSample(s);
    const sa = trails.slotOfSample(s - 1);
    const sz = s >= 2 && s - 2 >= trails.pushes - trails.length ? trails.slotOfSample(s - 2) : -1;

    groupPaths(ctx, style, trails.n, (i) => {
      const b = i * cap;
      const ax = ox + xs[b + sa] * scale;
      const ay = oy + ys[b + sa] * scale;
      const bx = ox + xs[b + sb] * scale;
      const by = oy + ys[b + sb] * scale;
      if (sz >= 0) {
        // From midpoint(s-2, s-1), bending through s-1, to midpoint(s-1, s).
        ctx.moveTo((ox + xs[b + sz] * scale + ax) / 2, (oy + ys[b + sz] * scale + ay) / 2);
        ctx.quadraticCurveTo(ax, ay, (ax + bx) / 2, (ay + by) / 2);
      } else {
        ctx.moveTo(ax, ay);
        ctx.lineTo((ax + bx) / 2, (ay + by) / 2);
      }
    });
  }

  /**
   * Composite the layers (oldest dimmest) and draw the live piece from the
   * newest sample up to each bob, at full brightness.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    v: View,
    trails: TrailSet,
    e: Ensemble,
    L1: number,
    L2: number,
    style: EnsembleStyle,
  ): void {
    const newest = trails.pushes - 1;
    if (newest < 0) return;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let j = 0; j < this.schedule.layers; j++) {
      const q = sliceInLayer(j, newest, this.schedule);
      if (q < 0) continue;
      const a = sliceAlpha(q, newest, this.schedule);
      if (a <= 0) continue;
      ctx.globalAlpha = a;
      ctx.drawImage(this.canvases[j], 0, 0, v.width, v.height);
    }
    ctx.globalAlpha = 1;
    // Live piece: same blending as inside the layers.
    ctx.globalCompositeOperation = "lighten";
    ctx.lineJoin = "round";
    ctx.lineCap = "round";

    const { xs, ys, capacity: cap } = trails;
    const { pivotX: ox, pivotY: oy, scale } = v;
    const sb = trails.slotOfSample(newest);
    const sa = newest >= 1 && trails.length >= 2 ? trails.slotOfSample(newest - 1) : -1;
    groupPaths(ctx, style, e.n, (i) => {
      const b = i * cap;
      const bx = ox + xs[b + sb] * scale;
      const by = oy + ys[b + sb] * scale;
      const hx = ox + (L1 * Math.sin(e.theta1[i]) + L2 * Math.sin(e.theta2[i])) * scale;
      const hy = oy + (L1 * Math.cos(e.theta1[i]) + L2 * Math.cos(e.theta2[i])) * scale;
      if (sa >= 0) {
        ctx.moveTo((ox + xs[b + sa] * scale + bx) / 2, (oy + ys[b + sa] * scale + by) / 2);
        ctx.quadraticCurveTo(bx, by, hx, hy);
      } else {
        ctx.moveTo(bx, by);
        ctx.lineTo(hx, hy);
      }
    });
    ctx.restore();
  }
}

/** Build one path per colour group from `piece(i)` and stroke it in the group's neon colour. */
function groupPaths(
  ctx: CanvasRenderingContext2D,
  style: EnsembleStyle,
  n: number,
  piece: (i: number) => void,
): void {
  style.groups.forEach(([r, g, b], gi) => {
    const start = gi * style.groupSize;
    const end = Math.min(n, start + style.groupSize);
    ctx.beginPath();
    for (let i = start; i < end; i++) piece(i);
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.8)`;
    ctx.lineWidth = 1.7;
    ctx.stroke();
  });
}
