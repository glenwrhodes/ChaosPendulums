import { DEFAULT_PARAMS, energy, makeState, rk4Step, type Params, type State } from "./physics/doublePendulum";
import { bobPositions } from "./physics/geometry";
import { drawTrail } from "./render/drawTrail";
import { drawBackground, drawMount, drawPendulum, drawPivot, makeView } from "./render/scene";
import { FixedStepper } from "./sim/fixedStep";
import { Trail } from "./sim/trail";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

/** Physics step: 600 Hz, i.e. 10 RK4 steps per 60 fps frame. */
const H = 1 / 600;

const params: Params = { ...DEFAULT_PARAMS };
const stepper = new FixedStepper(H);

/** Trail: lower bob sampled every 4 physics steps (150 Hz), 3 s of history. */
const TRAIL_EVERY = 4;
const TRAIL_SECONDS = 3;
const TRAIL_CAPACITY = Math.round(TRAIL_SECONDS / (H * TRAIL_EVERY));

// Both bobs start high, so the elbow is bent and the lower arm flips within ~2.5 s.
const START_THETA1 = 1.9;
const START_THETA2 = 2.6;
/** The second pendulum's upper angle differs by one microradian. */
const NUDGE = 1e-6;

type RGB = readonly [number, number, number];
interface Pendulum {
  state: State;
  trail: Trail;
  rgb: RGB;
  css: string;
}

function makePendulum(theta1: number, theta2: number, rgb: RGB): Pendulum {
  const p: Pendulum = {
    state: makeState(theta1, theta2),
    trail: new Trail(TRAIL_CAPACITY),
    rgb,
    css: `rgb(${rgb.join(", ")})`,
  };
  const b = lowerBob(p.state);
  p.trail.push(b.x, b.y);
  return p;
}

function lowerBob(s: State): { x: number; y: number } {
  const b = bobPositions(s[0], s[1], params.L1, params.L2);
  return { x: b.x2, y: b.y2 };
}

const pendulums: Pendulum[] = [
  makePendulum(START_THETA1, START_THETA2, [255, 58, 216]), // neon magenta
  makePendulum(START_THETA1 + NUDGE, START_THETA2, [110, 255, 90]), // neon lime
];

const snapshot = (s: State) => ({ theta1: s[0], theta2: s[1], omega1: s[2], omega2: s[3] });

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
  nudge: NUDGE,
  /** First pendulum (kept for scripts written against the single-pendulum version). */
  get state() {
    return snapshot(pendulums[0].state);
  },
  get energy() {
    return energy(pendulums[0].state, params);
  },
  get pendulums() {
    return pendulums.map((p) => ({ ...snapshot(p.state), energy: energy(p.state, params) }));
  },
  /** Distance between the two lower bobs, in metres. */
  get separation() {
    const a = lowerBob(pendulums[0].state);
    const b = lowerBob(pendulums[1].state);
    return Math.hypot(a.x - b.x, a.y - b.y);
  },
  get trailPoints() {
    return pendulums[0].trail.length;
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
  for (const p of pendulums) {
    const head = lowerBob(p.state);
    drawTrail(ctx, view, p.trail, head.x, head.y, p.rgb);
  }
  for (const p of pendulums) {
    drawPendulum(ctx, view, { theta1: p.state[0], theta2: p.state[1], L1: params.L1, L2: params.L2 }, p.css);
  }
  drawPivot(ctx, view);
}

// Sim time comes only from rAF timestamps, so a recording harness that fakes
// the clock controls the simulation exactly.
function frame(timestamp: number): void {
  const n = stepper.advance(timestamp);
  const firstStep = stepper.steps - n + 1;
  for (let i = 0; i < n; i++) {
    // Sample on the global step count, so trails are identical at any frame rate.
    const sample = (firstStep + i) % TRAIL_EVERY === 0;
    for (const p of pendulums) {
      rk4Step(p.state, H, params);
      if (sample) {
        const b = lowerBob(p.state);
        p.trail.push(b.x, b.y);
      }
    }
  }
  render();
  requestAnimationFrame(frame);
}

resize();
window.addEventListener("resize", resize);
requestAnimationFrame(frame);
