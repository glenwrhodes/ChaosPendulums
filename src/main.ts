import { DEFAULT_PARAMS, energy, makeState, rk4Step, type Params } from "./physics/doublePendulum";
import { drawBackground, drawMount, drawPendulum, makeView } from "./render/scene";
import { FixedStepper } from "./sim/fixedStep";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

/** Physics step: 600 Hz, i.e. 10 RK4 steps per 60 fps frame. */
const H = 1 / 600;

const params: Params = { ...DEFAULT_PARAMS };
// Both bobs start high, so the elbow is bent and the lower arm flips within ~2.5 s.
const state = makeState(1.9, 2.6);
const stepper = new FixedStepper(H);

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
  drawPendulum(ctx, view, { theta1: state[0], theta2: state[1], L1: params.L1, L2: params.L2 });
}

// Sim time comes only from rAF timestamps, so a recording harness that fakes
// the clock controls the simulation exactly.
function frame(timestamp: number): void {
  const n = stepper.advance(timestamp);
  for (let i = 0; i < n; i++) rk4Step(state, H, params);
  render();
  requestAnimationFrame(frame);
}

resize();
window.addEventListener("resize", resize);
requestAnimationFrame(frame);
