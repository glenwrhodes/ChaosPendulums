import { bobPositions } from "../physics/geometry";

/** Maps world metres (pivot-relative, +y down) to CSS pixels. */
export interface View {
  width: number;
  height: number;
  pivotX: number;
  pivotY: number;
  /** pixels per metre */
  scale: number;
}

export const COLORS = {
  bg: "#04060b",
  bgGlow: "rgba(18, 40, 70, 0.55)",
  gridMinor: "rgba(90, 170, 230, 0.045)",
  gridMajor: "rgba(90, 170, 230, 0.10)",
  steel: "#5b6b7f",
  rod: "rgba(225, 240, 255, 0.85)",
  rodGlow: "rgba(120, 220, 255, 0.8)",
  bob1: "#36f3ff",
  bob2: "#ff3ad8",
};

/**
 * Fit a double pendulum of total reach `reach` metres into the canvas. The
 * pivot is centred and the full circle the outer bob can sweep (it flips over
 * the top) spans 94% of the shorter side.
 */
export function makeView(width: number, height: number, reach: number): View {
  const scale = (Math.min(width, height) * 0.47) / reach;
  return { width, height, pivotX: width / 2, pivotY: height / 2, scale };
}

export function drawBackground(ctx: CanvasRenderingContext2D, v: View): void {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, v.width, v.height);

  // Soft lab glow behind the pivot.
  const r = Math.max(v.width, v.height) * 0.7;
  const glow = ctx.createRadialGradient(v.pivotX, v.pivotY, 0, v.pivotX, v.pivotY, r);
  glow.addColorStop(0, COLORS.bgGlow);
  glow.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, v.width, v.height);

  // Grid anchored on the pivot: minor every 0.25 m, major every 1 m.
  drawGrid(ctx, v, v.scale * 0.25, COLORS.gridMinor);
  drawGrid(ctx, v, v.scale, COLORS.gridMajor);
}

function drawGrid(ctx: CanvasRenderingContext2D, v: View, step: number, color: string): void {
  if (step < 4) return;
  ctx.beginPath();
  const x0 = v.pivotX % step;
  for (let x = x0; x <= v.width; x += step) {
    const px = Math.round(x) + 0.5;
    ctx.moveTo(px, 0);
    ctx.lineTo(px, v.height);
  }
  const y0 = v.pivotY % step;
  for (let y = y0; y <= v.height; y += step) {
    const py = Math.round(y) + 0.5;
    ctx.moveTo(0, py);
    ctx.lineTo(v.width, py);
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  ctx.stroke();
}

/**
 * The fixed bearing plate behind the pivot. Round so the rods can sweep
 * through any angle (a double pendulum flips over the top) without clipping it.
 */
export function drawMount(ctx: CanvasRenderingContext2D, v: View): void {
  const R = Math.max(14, v.scale * 0.11);
  const { pivotX: cx, pivotY: cy } = v;

  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fillStyle = "#0a111c";
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = COLORS.steel;
  ctx.stroke();

  // Four bolts.
  ctx.fillStyle = COLORS.steel;
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * R * 0.68, cy + Math.sin(a) * R * 0.68, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // Alignment ticks just outside the plate: 0° is straight down.
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    ctx.moveTo(cx + Math.cos(a) * (R + 4), cy + Math.sin(a) * (R + 4));
    ctx.lineTo(cx + Math.cos(a) * (R + 10), cy + Math.sin(a) * (R + 10));
  }
  ctx.strokeStyle = "rgba(91, 107, 127, 0.7)";
  ctx.lineWidth = 1;
  ctx.stroke();
}

export interface PendulumPose {
  theta1: number;
  theta2: number;
  L1: number;
  L2: number;
}

/**
 * Draw one pendulum additively ("lighter"), so pendulums lying on top of each
 * other fuse into one brighter shape and only show their own colours once
 * they separate.
 */
export function drawPendulum(
  ctx: CanvasRenderingContext2D,
  v: View,
  p: PendulumPose,
  lowerColor: string = COLORS.bob2,
): void {
  const b = bobPositions(p.theta1, p.theta2, p.L1, p.L2);
  const x1 = v.pivotX + b.x1 * v.scale;
  const y1 = v.pivotY + b.y1 * v.scale;
  const x2 = v.pivotX + b.x2 * v.scale;
  const y2 = v.pivotY + b.y2 * v.scale;

  ctx.save();
  ctx.globalCompositeOperation = "lighter";
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  // Rods with a faint neon halo.
  ctx.shadowColor = COLORS.rodGlow;
  ctx.shadowBlur = 10;
  ctx.strokeStyle = COLORS.rod;
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(v.pivotX, v.pivotY);
  ctx.lineTo(x1, y1);
  ctx.lineTo(x2, y2);
  ctx.stroke();

  const r = Math.max(6, v.scale * 0.05);
  drawBob(ctx, x1, y1, r, COLORS.bob1);
  drawBob(ctx, x2, y2, r, lowerColor);
  ctx.restore();
}

/** Pivot pin, drawn once on top of all pendulums. */
export function drawPivot(ctx: CanvasRenderingContext2D, v: View): void {
  ctx.beginPath();
  ctx.arc(v.pivotX, v.pivotY, 4.5, 0, Math.PI * 2);
  ctx.fillStyle = "#0b1220";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#c9d6e6";
  ctx.stroke();
}

function drawBob(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
  ctx.shadowColor = color;
  ctx.shadowBlur = r * 2.5;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = color;
  ctx.fill();

  // Hot white core.
  ctx.shadowBlur = 0;
  ctx.beginPath();
  ctx.arc(x, y, r * 0.45, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
  ctx.fill();
}
