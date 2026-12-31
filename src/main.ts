import { DEFAULT_PARAMS, type Integrator, type Params } from "./physics/doublePendulum";
import {
  energyDrift,
  ensembleEnergies,
  makeEnsemble,
  pendulumEnergy,
  stepEnsemble,
  type EnergyDrift,
  type Ensemble,
} from "./physics/ensemble";
import { drawEnsemble, makeEnsembleStyle } from "./render/drawEnsemble";
import { drawBackground, drawMount, drawPivot, makeView, type View } from "./render/scene";
import { TrailLayers } from "./render/trailLayers";
import { FixedStepper } from "./sim/fixedStep";
import { TrailSet } from "./sim/trailSet";
import { Hud } from "./ui/hud";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

/** Physics step: 600 Hz, i.e. 10 steps per 60 fps frame. */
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
/** Each pendulum's energy at t = 0: the baseline the drift readout compares against. */
let E0 = ensembleEnergies(ensemble, params);
let drift: EnergyDrift = { max: 0, mean: 0 };

/** Integrator: RK4 unless the URL says ?method=euler. Press E to switch (restarts the run). */
let method: Integrator = new URLSearchParams(location.search).get("method") === "euler" ? "euler" : "rk4";

const bob = { x: 0, y: 0 }; // reused so sampling 300 trails allocates nothing
function lowerBob(i: number): { x: number; y: number } {
  const { theta1: t1, theta2: t2 } = ensemble;
  bob.x = params.L1 * Math.sin(t1[i]) + params.L2 * Math.sin(t2[i]);
  bob.y = params.L1 * Math.cos(t1[i]) + params.L2 * Math.cos(t2[i]);
  return bob;
}

/**
 * Trails: every lower bob sampled every TRAIL_EVERY physics steps (60 Hz),
 * drawn incrementally into TRAIL_LAYERS layers of TRAIL_SLICE samples each:
 * 10 x 15 samples = 2.5 s of trail, fading in 0.25 s slices.
 */
const TRAIL_EVERY = 10;
const TRAIL_LAYERS = 10;
const TRAIL_SLICE = 15;
const trails = new TrailSet(COUNT, TRAIL_LAYERS * TRAIL_SLICE);
const trailLayers = new TrailLayers({ layers: TRAIL_LAYERS, slice: TRAIL_SLICE });
trails.push(lowerBob);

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
    const { x: ax, y: ay } = lowerBob(0);
    const { x: bx, y: by } = lowerBob(COUNT - 1);
    return Math.hypot(ax - bx, ay - by);
  },
  /** Points currently held per trail. */
  get trailPoints() {
    return trails.length;
  },
  /** CPU time spent stepping and drawing the last frame, ms. */
  get frameMs() {
    return frameMs;
  },
  /** Integrator in use: "rk4" or "euler". */
  get method() {
    return method;
  },
  /** Relative energy drift from t = 0: worst pendulum and mean, as of the last frame. */
  get drift() {
    return { ...drift };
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

const currentView = (): View => makeView(cssW, cssH, params.L1 + params.L2);

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  trailLayers.resize(canvas.width, canvas.height, dpr);
  trailLayers.rebuild(trails, currentView(), style);
}

const hud = new Hud();

function render(view: View): void {
  drawBackground(ctx, view);
  drawMount(ctx, view);
  trailLayers.draw(ctx, view, trails, ensemble, params.L1, params.L2, style);
  drawEnsemble(ctx, view, ensemble, params.L1, params.L2, style);
  drawPivot(ctx, view);
  drift = energyDrift(ensemble, E0, params);
  hud.update({ method, drift, t: stepper.time, n: COUNT });
}

/** Put every pendulum back at its start, clear the trails and restart sim time at 0. */
function restart(): void {
  const fresh = makeEnsemble(COUNT, START_THETA1, START_THETA2, SPREAD);
  ensemble.theta1.set(fresh.theta1);
  ensemble.theta2.set(fresh.theta2);
  ensemble.omega1.set(fresh.omega1);
  ensemble.omega2.set(fresh.omega2);
  E0 = ensembleEnergies(ensemble, params);
  drift = { max: 0, mean: 0 };
  stepper.reset();
  trails.clear();
  trails.push(lowerBob);
  trailLayers.rebuild(trails, currentView(), style);
}

/** Switch integrator and restart, so the drift readout measures the new method from t = 0. */
function setMethod(m: Integrator): void {
  method = m;
  const url = new URL(location.href);
  if (m === "euler") url.searchParams.set("method", "euler");
  else url.searchParams.delete("method");
  history.replaceState(null, "", url);
  restart();
}

window.addEventListener("keydown", (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
  if (ev.key === "e" || ev.key === "E") setMethod(method === "rk4" ? "euler" : "rk4");
});

// Sim time comes only from rAF timestamps, so a recording harness that fakes
// the clock controls the simulation exactly.
function frame(timestamp: number): void {
  const t0 = performance.now(); // measurement only; never drives the sim
  const view = currentView();
  const n = stepper.advance(timestamp);
  const firstStep = stepper.steps - n + 1;
  for (let i = 0; i < n; i++) {
    stepEnsemble(ensemble, H, params, method);
    // Sample on the global step count, so trails are identical at any frame rate.
    if ((firstStep + i) % TRAIL_EVERY === 0) {
      trails.push(lowerBob);
      trailLayers.addNewest(trails, view, style);
    }
  }
  render(view);
  frameMs = performance.now() - t0;
  requestAnimationFrame(frame);
}

resize();
window.addEventListener("resize", resize);
requestAnimationFrame(frame);
