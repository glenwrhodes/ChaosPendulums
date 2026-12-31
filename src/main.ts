import { DEFAULT_PARAMS, energy, makeState, rk4Step, type Params } from "./physics/doublePendulum";
import { bobPositions } from "./physics/geometry";
import { drawTrail } from "./render/drawTrail";
import { drawBackground, drawMount, drawPendulum, makeView } from "./render/scene";
import { FixedStepper } from "./sim/fixedStep";
import { Trail } from "./sim/trail";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

/** Physics step: 600 Hz, i.e. 10 RK4 steps per 60 fps frame. */
const H = 1 / 600;

const params: Params = { ...DEFAULT_PARAMS };
// Both bobs start high, so the elbow is bent and the lower arm flips within ~2.5 s.
const state = makeState(1.9, 2.6);
const stepper = new FixedStepper(H);

/** Trail: lower bob sampled every 4 physics steps (150 Hz), 3 s of history. */
const TRAIL_EVERY = 4;
const TRAIL_SECONDS = 3;
const TRAIL_RGB = [255, 58, 216] as const; // matches the magenta lower bob
const trail = new Trail(Math.round(TRAIL_SECONDS / (H * TRAIL_EVERY)));

function lowerBob(): { x: number; y: number } {
  const b = bobPositions(state[0], state[1], params.L1, params.L2);
  return { x: b.x2, y: b.y2 };
}
const start = lowerBob();
trail.push(start.x, start.y);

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
  get state() {
    return { theta1: state[0], theta2: state[1], omega1: state[2], omega2: state[3] };
  },
  get energy() {
    return energy(state, params);
  },
  get trailPoints() {
    return trail.length;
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
  const head = lowerBob();
  drawTrail(ctx, view, trail, head.x, head.y, TRAIL_RGB);
  drawPendulum(ctx, view, { theta1: state[0], theta2: state[1], L1: params.L1, L2: params.L2 });
}

// Sim time comes only from rAF timestamps, so a recording harness that fakes
// the clock controls the simulation exactly.
function frame(timestamp: number): void {
  const n = stepper.advance(timestamp);
  const firstStep = stepper.steps - n + 1;
  for (let i = 0; i < n; i++) {
    rk4Step(state, H, params);
    // Sample on the global step count, so the trail is identical at any frame rate.
    if ((firstStep + i) % TRAIL_EVERY === 0) {
      const p = lowerBob();
      trail.push(p.x, p.y);
    }
  }
  render();
  requestAnimationFrame(frame);
}

resize();
window.addEventListener("resize", resize);
requestAnimationFrame(frame);
