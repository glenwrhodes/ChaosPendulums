import { FULL_SPREAD } from "../physics/spread";
import type { GrowthFit, Series } from "../sim/series";
import { formatSci } from "./format";

/** log10 range of the y axis. */
const Y_MIN = -8;
const Y_MAX = 1;
/** Seconds of history shown; the window scrolls once the run is longer. */
const WINDOW = 30;

const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "4": "⁴", "6": "⁶", "8": "⁸" };
const decadeLabel = (d: number) => (d === 0 ? "1" : `10${String(d).split("").map((c) => SUP[c]).join("")}`);

/**
 * Live log-scale graph of how wide the fan is over time, with the straight
 * (exponential) stretch fitted and the growth rate shown underneath.
 */
export class SpreadGraph {
  private readonly panel = document.getElementById("graph")!;
  private readonly canvas = document.getElementById("graph-canvas") as HTMLCanvasElement;
  private readonly ctx = this.canvas.getContext("2d")!;
  private readonly now = document.getElementById("graph-now")!;
  private readonly rate = document.getElementById("graph-rate")!;
  private w = 0;
  private h = 0;
  private px = 0;

  setVisible(on: boolean): void {
    this.panel.hidden = !on;
  }

  get visible(): boolean {
    return !this.panel.hidden;
  }

  /** Size the backing store for the canvas's on-screen size, including the panel's CSS scale. */
  private fit(): void {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    const shown = this.canvas.getBoundingClientRect().width; // after transform: scale(--ui)
    const k = (window.devicePixelRatio || 1) * (w > 0 && shown > 0 ? shown / w : 1);
    const px = Math.round(w * k);
    if (w === this.w && h === this.h && px === this.px) return;
    this.w = w;
    this.h = h;
    this.px = px;
    this.canvas.width = px;
    this.canvas.height = Math.round(h * k);
    this.ctx.setTransform(k, 0, 0, k, 0, 0);
  }

  draw(s: Series, t: number, growth: GrowthFit | null, color: string): void {
    if (!this.visible) return;
    this.fit();
    const { ctx, w, h } = this;
    const L = 30; // room for y labels
    const R = 12; // room for the last time label
    const T = 6;
    const B = 15; // room for x labels
    const pw = w - L - R;
    const ph = h - T - B;
    const tMax = Math.max(WINDOW, t);
    const tMin = tMax - WINDOW;
    const X = (tt: number) => L + ((tt - tMin) / WINDOW) * pw;
    const Y = (v: number) => T + ((Y_MAX - Math.log10(v)) / (Y_MAX - Y_MIN)) * ph;

    ctx.clearRect(0, 0, w, h);
    ctx.font = "9px ui-monospace, Consolas, monospace";
    ctx.textBaseline = "middle";

    // Decade grid (labels every other decade).
    for (let d = Y_MIN; d <= Y_MAX; d++) {
      const y = Math.round(Y(10 ** d)) + 0.5;
      ctx.strokeStyle = d % 2 === 0 ? "rgba(90, 170, 230, 0.16)" : "rgba(90, 170, 230, 0.07)";
      ctx.beginPath();
      ctx.moveTo(L, y);
      ctx.lineTo(L + pw, y);
      ctx.stroke();
      if (d % 2 === 0) {
        ctx.fillStyle = "rgba(159, 179, 200, 0.6)";
        ctx.textAlign = "right";
        ctx.fillText(decadeLabel(d), L - 4, y);
      }
    }
    // Time grid every 5 s.
    ctx.textAlign = "center";
    ctx.textBaseline = "top";
    for (let tt = Math.ceil(tMin / 5) * 5; tt <= tMax + 1e-9; tt += 5) {
      const x = Math.round(X(tt)) + 0.5;
      ctx.strokeStyle = "rgba(90, 170, 230, 0.07)";
      ctx.beginPath();
      ctx.moveTo(x, T);
      ctx.lineTo(x, T + ph);
      ctx.stroke();
      ctx.fillStyle = "rgba(159, 179, 200, 0.5)";
      ctx.fillText(`${tt}s`, x, T + ph + 3);
    }

    // Plateau: angles scattered evenly round the circle.
    const yFull = Y(FULL_SPREAD);
    ctx.save();
    ctx.setLineDash([3, 3]);
    ctx.strokeStyle = "rgba(255, 210, 61, 0.45)";
    ctx.beginPath();
    ctx.moveTo(L, yFull);
    ctx.lineTo(L + pw, yFull);
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = "rgba(255, 210, 61, 0.7)";
    ctx.textAlign = "right";
    ctx.textBaseline = "bottom";
    ctx.fillText("fully mixed", L + pw - 2, yFull - 1);

    ctx.save();
    ctx.beginPath();
    ctx.rect(L, T, pw, ph);
    ctx.clip();

    // The measured curve (zero, i.e. not yet split at all, is skipped).
    ctx.strokeStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = 6;
    ctx.lineWidth = 1.6;
    ctx.lineJoin = "round";
    ctx.beginPath();
    let started = false;
    let lastX = 0;
    let lastY = 0;
    for (let i = 0; i < s.length; i++) {
      if (s.t[i] < tMin - 0.2 || !(s.y[i] > 0)) continue;
      lastX = X(s.t[i]);
      lastY = Y(Math.max(s.y[i], 10 ** (Y_MIN - 1)));
      if (!started) ctx.moveTo(lastX, lastY);
      else ctx.lineTo(lastX, lastY);
      started = true;
    }
    ctx.stroke();
    ctx.shadowBlur = 0;

    // Fitted straight line, on top, over the stretch it was fitted to.
    if (growth) {
      const pad = 0.5;
      const a = growth.t0 - pad;
      const b = growth.t1 + pad;
      ctx.setLineDash([5, 3]);
      ctx.strokeStyle = "rgba(255, 58, 216, 0.95)";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(X(a), Y(Math.exp(growth.intercept + growth.rate * a)));
      ctx.lineTo(X(b), Y(Math.exp(growth.intercept + growth.rate * b)));
      ctx.stroke();
      ctx.setLineDash([]);
    }

    if (started) {
      ctx.beginPath();
      ctx.arc(lastX, lastY, 2.5, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
    }
    ctx.restore();

    // Readouts.
    const latest = s.length ? s.y[s.length - 1] : 0;
    this.now.textContent = latest > 0 ? `${latest < 0.01 ? formatSci(latest) : latest.toFixed(2)} rad` : "0";
    this.rate.textContent = growth
      ? `×10 per ${(Math.LN10 / growth.rate).toFixed(2)} s (λ ${growth.rate.toFixed(2)}/s)`
      : "measuring…";
  }
}
