import type { Ensemble } from "../physics/ensemble";
import { rainbow, type RGB } from "./palette";
import type { View } from "./scene";

/** Neighbouring pendulums share one path per group (adjacent hues are ~1° apart). */
const MAX_GROUPS = 60;
/** Per-bob glow strength: ~300 stacked bloom white, a lone bob shows a faint aura. */
const GLOW_ALPHA = 0.022;

export interface EnsembleStyle {
  groupSize: number;
  /** Colour of each group, taken from its middle member. */
  groups: RGB[];
  /** Soft radial glow sprite per group, pre-rendered once. */
  glows: HTMLCanvasElement[];
}

const GLOW_PX = 64;

function makeGlowSprite([r, g, b]: RGB): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = c.height = GLOW_PX;
  const x = c.getContext("2d")!;
  const h = GLOW_PX / 2;
  const grad = x.createRadialGradient(h, h, 0, h, h, h);
  grad.addColorStop(0, `rgba(${r}, ${g}, ${b}, 1)`);
  grad.addColorStop(0.2, `rgba(${r}, ${g}, ${b}, 0.55)`);
  grad.addColorStop(0.5, `rgba(${r}, ${g}, ${b}, 0.12)`);
  grad.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
  x.fillStyle = grad;
  x.fillRect(0, 0, GLOW_PX, GLOW_PX);
  return c;
}

export function makeEnsembleStyle(n: number): EnsembleStyle {
  const groupSize = Math.max(1, Math.ceil(n / MAX_GROUPS));
  const groups: RGB[] = [];
  for (let start = 0; start < n; start += groupSize) {
    const mid = Math.min(n - 1, start + Math.floor(groupSize / 2));
    groups.push(rainbow(mid, n));
  }
  return { groupSize, groups, glows: groups.map(makeGlowSprite) };
}

/**
 * Draw every pendulum as thin arms and small bobs, additively. While they are
 * all on top of each other the rainbow sums to one white-hot pendulum with a
 * glow; as they separate each strand shows its own colour.
 */
export function drawEnsemble(
  ctx: CanvasRenderingContext2D,
  v: View,
  e: Ensemble,
  L1: number,
  L2: number,
  style: EnsembleStyle,
): void {
  const { pivotX: ox, pivotY: oy, scale } = v;
  const a1 = L1 * scale;
  const a2 = L2 * scale;
  const rUpper = Math.max(2.5, scale * 0.02);
  const rLower = Math.max(3, scale * 0.028);

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  style.groups.forEach(([r, g, b], gi) => {
    const start = gi * style.groupSize;
    const end = Math.min(e.n, start + style.groupSize);

    // Arms: pivot -> upper bob -> lower bob, for every member of the group.
    ctx.beginPath();
    for (let i = start; i < end; i++) {
      const x1 = ox + a1 * Math.sin(e.theta1[i]);
      const y1 = oy + a1 * Math.cos(e.theta1[i]);
      ctx.moveTo(ox, oy);
      ctx.lineTo(x1, y1);
      ctx.lineTo(x1 + a2 * Math.sin(e.theta2[i]), y1 + a2 * Math.cos(e.theta2[i]));
    }
    // Glow: invisible for one strand; ~60 groups stacked sum to a soft halo
    // that stays below white, so the bobs still read as the hottest points.
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.018)`;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.strokeStyle = `rgba(${r}, ${g}, ${b}, 0.55)`;
    ctx.lineWidth = 1.2;
    ctx.stroke();

    // Bobs: a faint soft glow sprite per bob (only blooms where many are
    // stacked), then a solid dot.
    const glow = style.glows[gi];
    const gU = rUpper * 9;
    const gL = rLower * 9;
    ctx.globalAlpha = GLOW_ALPHA;
    ctx.beginPath();
    for (let i = start; i < end; i++) {
      const x1 = ox + a1 * Math.sin(e.theta1[i]);
      const y1 = oy + a1 * Math.cos(e.theta1[i]);
      const x2 = x1 + a2 * Math.sin(e.theta2[i]);
      const y2 = y1 + a2 * Math.cos(e.theta2[i]);
      ctx.drawImage(glow, x1 - gU / 2, y1 - gU / 2, gU, gU);
      ctx.drawImage(glow, x2 - gL / 2, y2 - gL / 2, gL, gL);
      ctx.moveTo(x1 + rUpper, y1);
      ctx.arc(x1, y1, rUpper, 0, Math.PI * 2);
      ctx.moveTo(x2 + rLower, y2);
      ctx.arc(x2, y2, rLower, 0, Math.PI * 2);
    }
    ctx.globalAlpha = 1;
    ctx.fillStyle = `rgba(${r}, ${g}, ${b}, 0.9)`;
    ctx.fill();
  });
  ctx.restore();
}
