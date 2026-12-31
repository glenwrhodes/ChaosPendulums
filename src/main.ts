import { DEFAULT_PARAMS, type Params } from "./physics/doublePendulum";
import { makeEnsemble, pendulumEnergy, stepEnsemble, type Ensemble } from "./physics/ensemble";
import { drawEnsemble, makeEnsembleStyle } from "./render/drawEnsemble";
import { drawBackground, drawMount, drawPivot, makeView } from "./render/scene";
import { FixedStepper } from "./sim/fixedStep";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

/** Physics step: 600 Hz, i.e. 10 RK4 steps per 60 fps frame. */
const H = 1 / 600;

const params: Params = { ...DEFAULT_PARAMS };
const stepper = new FixedStepper(H);

// Both bobs start high, so the elbow is bent and the lower arm flips within ~2.5 s.
const START_THETA1 = 1.9;
const START_THETA2 = 2.6;
const COUNT = 300;
/**
 * Upper angles span [START_THETA1, START_THETA1 + SPREAD]. With 1e-6 the two
 * ends are exactly the earlier magenta/lime pair: they split at ~7-8 s and the
 * whole fan has opened by ~11 s.
 */
const SPREAD = 1e-6;

const ensemble: Ensemble = makeEnsemble(COUNT, START_THETA1, START_THETA2, SPREAD);
const style = makeEnsembleStyle(COUNT);

function lowerBob(i: number): { x: number; y: number } {
  const { theta1: t1, theta2: t2 } = ensemble;
  return {
    x: params.L1 * Math.sin(t1[i]) + params.L2 * Math.sin(t2[i]),
    y: params.L1 * Math.cos(t1[i]) + params.L2 * Math.cos(t2[i]),
  };
}

const snapshot = (i: number) => ({
  theta1: ensemble.theta1[i],
  theta2: ensemble.theta2[i],
  omega1: ensemble.omega1[i],
  omega2: ensemble.omega2[i],
});

let frameMs = 0;

/** Read-only handle for recording scripts: always reflects the latest frame. */
const chaos = {
  get t() {
    return stepper.time;
  },
  get steps() {
    return stepper.steps;
  },
  h: H,
  params,
  count: COUNT,
  spread: SPREAD,
  /** Pendulum 0 (kept for scripts written against the single-pendulum version). */
  get state() {
    return snapshot(0);
  },
  get energy() {
    return pendulumEnergy(ensemble, 0, params);
  },
  /** Every pendulum's state and energy (built on demand). */
  get pendulums() {
    return Array.from({ length: COUNT }, (_, i) => ({ ...snapshot(i), energy: pendulumEnergy(ensemble, i, params) }));
  },
  /** Distance between the lower bobs of the first and last pendulum (the two ends of the fan), metres. */
  get separation() {
    const a = lowerBob(0);
    const b = lowerBob(COUNT - 1);
    return Math.hypot(a.x - b.x, a.y - b.y);
  },
  /** CPU time spent stepping and drawing the last frame, ms. */
  get frameMs() {
    return frameMs;
  },
};
declare global {
  interface Window {
    chaos: typeof chaos;
  }
}
window.chaos = chaos;

let cssW = 0;
let cssH = 0;

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function render(): void {
  const view = makeView(cssW, cssH, params.L1 + params.L2);
  drawBackground(ctx, view);
  drawMount(ctx, view);
  drawEnsemble(ctx, view, ensemble, params.L1, params.L2, style);
  drawPivot(ctx, view);
}

// Sim time comes only from rAF timestamps, so a recording harness that fakes
// the clock controls the simulation exactly.
function frame(timestamp: number): void {
  const t0 = performance.now(); // measurement only; never drives the sim
  const n = stepper.advance(timestamp);
  for (let i = 0; i < n; i++) stepEnsemble(ensemble, H, params);
  render();
  frameMs = performance.now() - t0;
  requestAnimationFrame(frame);
}

resize();
window.addEventListener("resize", resize);
requestAnimationFrame(frame);
