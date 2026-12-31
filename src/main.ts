import { DEFAULT_PARAMS, type Params } from "./physics/doublePendulum";
import {
  energyDrift,
  ensembleEnergies,
  makeEnsemble,
  pendulumEnergy,
  stepEnsemble,
  type EnergyDrift,
  type Ensemble,
} from "./physics/ensemble";
import { angleSpread } from "./physics/spread";
import { drawEnsemble, makeEnsembleStyle, type EnsembleStyle } from "./render/drawEnsemble";
import { drawBackground, drawMount, drawPivot, makeView, type View } from "./render/scene";
import { TrailLayers } from "./render/trailLayers";
import { FixedStepper } from "./sim/fixedStep";
import { fitGrowth, Series, type GrowthFit } from "./sim/series";
import { TrailSet } from "./sim/trailSet";
import { Controls } from "./ui/controls";
import { Hud } from "./ui/hud";
import { uiScale } from "./ui/layout";
import { SpreadGraph } from "./ui/spreadGraph";
import { needsRestart, normalize, parseSettings, toSearch, type Settings } from "./ui/settings";

const canvas = document.getElementById("stage") as HTMLCanvasElement;
const ctx = canvas.getContext("2d")!;

/** Physics step: 600 Hz, i.e. 10 steps per 60 fps frame at 1x speed. */
const H = 1 / 600;

const params: Params = { ...DEFAULT_PARAMS };
const stepper = new FixedStepper(H);

// Both bobs start high, so the elbow is bent and the lower arm flips within ~2.5 s.
// Pendulum i starts at START_THETA1 + spread * i / (count - 1). With the default
// spread of 1e-6 the two ends split at ~7-8 s and the fan has opened by ~11 s.
const START_THETA1 = 1.9;
const START_THETA2 = 2.6;

/**
 * Trails: every lower bob sampled every TRAIL_EVERY physics steps (60 sim Hz),
 * drawn incrementally into about TRAIL_LAYERS fading layers (time slices)
 * whose size comes from the trail-length setting.
 */
const TRAIL_EVERY = 10;
const TRAIL_LAYERS = 10;
const SAMPLES_PER_SECOND = 1 / (H * TRAIL_EVERY);

/**
 * Fan width: RMS spread of the lower-arm angles, sampled every SPREAD_EVERY
 * physics steps (0.1 sim s) for the graph. The exponential stretch is fitted
 * between FIT_LO and FIT_HI radians, below where the fan saturates.
 */
const SPREAD_EVERY = 60;
const FIT_LO = 1e-6;
const FIT_HI = 0.1;
const fanWidth = new Series(600); // 60 s of history
let growth: GrowthFit | null = null;

function sampleFanWidth(): void {
  fanWidth.push(stepper.time, angleSpread(ensemble.theta2));
  growth = fitGrowth(fanWidth, FIT_LO, FIT_HI);
}

/** Current settings: from the URL at load, then from the panel and keys. */
let settings: Settings = parseSettings(location.search);

let ensemble: Ensemble;
let style: EnsembleStyle;
/** Each pendulum's energy at t = 0: the baseline the drift readout compares against. */
let E0: Float64Array;
let drift: EnergyDrift = { max: 0, mean: 0 };
/** Null when trails are off. */
let trails: TrailSet | null = null;
let trailLayers: TrailLayers | null = null;

const bob = { x: 0, y: 0 }; // reused so sampling hundreds of trails allocates nothing
function lowerBob(i: number): { x: number; y: number } {
  const { theta1: t1, theta2: t2 } = ensemble;
  bob.x = params.L1 * Math.sin(t1[i]) + params.L2 * Math.sin(t2[i]);
  bob.y = params.L1 * Math.cos(t1[i]) + params.L2 * Math.cos(t2[i]);
  return bob;
}

let cssW = 0;
let cssH = 0;
const currentView = (): View => makeView(cssW, cssH, params.L1 + params.L2);

/** (Re)create the trails for the current trail length, starting from where the bobs are now. */
function buildTrails(): void {
  if (settings.trail <= 0) {
    trails = null;
    trailLayers = null;
    return;
  }
  // About TRAIL_LAYERS slices, with the layer count flexing so layers x slice
  // matches the requested length (e.g. 0.75 s = 45 samples = 9 layers x 5).
  const samples = Math.max(2, Math.round(settings.trail * SAMPLES_PER_SECOND));
  const slice = Math.max(1, Math.round(samples / TRAIL_LAYERS));
  const layers = Math.max(1, Math.round(samples / slice));
  trails = new TrailSet(settings.count, layers * slice);
  trailLayers = new TrailLayers({ layers, slice });
  trailLayers.resize(canvas.width, canvas.height, window.devicePixelRatio || 1);
  trails.push(lowerBob);
  trailLayers.rebuild(trails, currentView(), style);
}

/** Build the pendulums from the current settings and restart at t = 0. */
function restart(): void {
  ensemble = makeEnsemble(settings.count, START_THETA1, START_THETA2, settings.spread);
  style = makeEnsembleStyle(settings.count);
  E0 = ensembleEnergies(ensemble, params);
  drift = { max: 0, mean: 0 };
  stepper.reset();
  buildTrails();
  fanWidth.clear();
  sampleFanWidth();
}

const hud = new Hud();
const graph = new SpreadGraph();
const controls = new Controls({
  change: (patch) => apply(patch),
  reset: () => restart(),
});

/** Change settings: restart, rebuild trails or just carry on, as each change needs. */
function apply(patch: Partial<Settings>): void {
  const next = normalize({ ...settings, ...patch });
  const restartNeeded = needsRestart(settings, next);
  const trailChanged = next.trail !== settings.trail;
  settings = next;
  if (restartNeeded) restart();
  else if (trailChanged) buildTrails();
  history.replaceState(null, "", location.pathname + toSearch(settings, location.search) + location.hash);
  showPanels();
}

/** Reflect the settings in the panels and the clean (recording) view. */
function showPanels(): void {
  controls.show(settings);
  graph.setVisible(settings.graph);
  document.body.classList.toggle("clean", settings.clean);
}

window.addEventListener("keydown", (ev) => {
  if (ev.ctrlKey || ev.metaKey || ev.altKey || ev.repeat) return;
  if (ev.key === " ") {
    ev.preventDefault(); // no page scroll, no clicking a focused button
    apply({ paused: !settings.paused });
  } else if (ev.key === "r" || ev.key === "R") {
    restart();
  } else if (ev.key === "e" || ev.key === "E") {
    apply({ method: settings.method === "rk4" ? "euler" : "rk4" });
  } else if (ev.key === "g" || ev.key === "G") {
    apply({ graph: !settings.graph });
  } else if (ev.key === "h" || ev.key === "H") {
    apply({ clean: !settings.clean });
  }
});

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
  /** Current settings (count, spread, speed, trail, method, paused). */
  get settings() {
    return { ...settings };
  },
  get count() {
    return settings.count;
  },
  get spread() {
    return settings.spread;
  },
  /** Integrator in use: "rk4" or "euler". */
  get method() {
    return settings.method;
  },
  /** Pendulum 0 (kept for scripts written against the single-pendulum version). */
  get state() {
    return snapshot(0);
  },
  get energy() {
    return pendulumEnergy(ensemble, 0, params);
  },
  /** Every pendulum's state and energy (built on demand). */
  get pendulums() {
    return Array.from({ length: settings.count }, (_, i) => ({
      ...snapshot(i),
      energy: pendulumEnergy(ensemble, i, params),
    }));
  },
  /** Distance between the lower bobs of the first and last pendulum (the two ends of the fan), metres. */
  get separation() {
    const { x: ax, y: ay } = lowerBob(0);
    const { x: bx, y: by } = lowerBob(settings.count - 1);
    return Math.hypot(ax - bx, ay - by);
  },
  /** Points currently held per trail (0 when trails are off). */
  get trailPoints() {
    return trails?.length ?? 0;
  },
  /** Relative energy drift from t = 0: worst pendulum and mean, as of the last frame. */
  get drift() {
    return { ...drift };
  },
  /** Latest fan width: RMS spread of the lower-arm angles, radians (sampled every 0.1 sim s). */
  get fanWidth() {
    return fanWidth.length ? fanWidth.y[fanWidth.length - 1] : 0;
  },
  /** Fitted exponential growth rate of the fan width, per second (null until enough data). */
  get growthRate() {
    return growth ? growth.rate : null;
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

function resize(): void {
  const dpr = window.devicePixelRatio || 1;
  cssW = window.innerWidth;
  cssH = window.innerHeight;
  canvas.width = Math.round(cssW * dpr);
  canvas.height = Math.round(cssH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  document.documentElement.style.setProperty("--ui", String(uiScale(cssW, cssH)));
  if (trails && trailLayers) {
    trailLayers.resize(canvas.width, canvas.height, dpr);
    trailLayers.rebuild(trails, currentView(), style);
  }
}

function render(view: View): void {
  drawBackground(ctx, view);
  drawMount(ctx, view);
  if (trails && trailLayers) trailLayers.draw(ctx, view, trails, ensemble, params.L1, params.L2, style);
  drawEnsemble(ctx, view, ensemble, params.L1, params.L2, style);
  drawPivot(ctx, view);
  drift = energyDrift(ensemble, E0, params);
  hud.update({
    method: settings.method,
    drift,
    t: stepper.time,
    n: settings.count,
    speed: settings.speed,
    paused: settings.paused,
  });
  graph.draw(fanWidth, stepper.time, growth, settings.method === "euler" ? "#ff6a3d" : "#36f3ff");
}

// Sim time comes only from rAF timestamps (scaled by the speed setting), so a
// recording harness that fakes the clock controls the simulation exactly.
function frame(timestamp: number): void {
  const t0 = performance.now(); // measurement only; never drives the sim
  const view = currentView();
  const n = stepper.advance(timestamp, settings.paused ? 0 : settings.speed);
  const firstStep = stepper.steps - n + 1;
  for (let i = 0; i < n; i++) {
    stepEnsemble(ensemble, H, params, settings.method);
    // Sample on the global step count, so trails are identical at any frame rate.
    if (trails && trailLayers && (firstStep + i) % TRAIL_EVERY === 0) {
      trails.push(lowerBob);
      trailLayers.addNewest(trails, view, style);
    }
    if ((firstStep + i) % SPREAD_EVERY === 0) sampleFanWidth();
  }
  render(view);
  frameMs = performance.now() - t0;
  requestAnimationFrame(frame);
}

resize();
restart();
showPanels();
window.addEventListener("resize", resize);
requestAnimationFrame(frame);
