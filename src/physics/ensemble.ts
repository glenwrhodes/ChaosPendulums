import { energy, INTEGRATORS, type Integrator, type Params } from "./doublePendulum";

/**
 * Many double pendulums stored as flat arrays (structure of arrays), so
 * hundreds can be stepped per frame without per-pendulum objects.
 */
export interface Ensemble {
  readonly n: number;
  readonly theta1: Float64Array;
  readonly theta2: Float64Array;
  readonly omega1: Float64Array;
  readonly omega2: Float64Array;
}

/**
 * `n` pendulums at rest whose upper angles are evenly spread over
 * [theta1, theta1 + spread]: pendulum 0 starts exactly at theta1, the last at
 * theta1 + spread. All share theta2.
 */
export function makeEnsemble(n: number, theta1: number, theta2: number, spread: number): Ensemble {
  const e: Ensemble = {
    n,
    theta1: new Float64Array(n),
    theta2: new Float64Array(n).fill(theta2),
    omega1: new Float64Array(n),
    omega2: new Float64Array(n),
  };
  for (let i = 0; i < n; i++) {
    e.theta1[i] = theta1 + (n > 1 ? (spread * i) / (n - 1) : 0);
  }
  return e;
}

const scratch = new Float64Array(4);

function load(e: Ensemble, i: number): Float64Array {
  scratch[0] = e.theta1[i];
  scratch[1] = e.theta2[i];
  scratch[2] = e.omega1[i];
  scratch[3] = e.omega2[i];
  return scratch;
}

/**
 * One step of size h for every pendulum with the chosen integrator (RK4 by
 * default). Uses the single-pendulum step functions, so each pendulum evolves
 * bit-identically to stepping it alone.
 */
export function stepEnsemble(e: Ensemble, h: number, p: Params, method: Integrator = "rk4"): void {
  const step = INTEGRATORS[method].step;
  for (let i = 0; i < e.n; i++) {
    const s = load(e, i);
    step(s, h, p);
    e.theta1[i] = s[0];
    e.theta2[i] = s[1];
    e.omega1[i] = s[2];
    e.omega2[i] = s[3];
  }
}

export function pendulumEnergy(e: Ensemble, i: number, p: Params): number {
  return energy(load(e, i), p);
}

/** Every pendulum's current total energy (record at the start as the baseline). */
export function ensembleEnergies(e: Ensemble, p: Params): Float64Array {
  const out = new Float64Array(e.n);
  for (let i = 0; i < e.n; i++) out[i] = pendulumEnergy(e, i, p);
  return out;
}

export interface EnergyDrift {
  /** Largest relative drift |E - E0| / |E0| over all pendulums. */
  max: number;
  /** Mean relative drift over all pendulums. */
  mean: number;
}

/** Relative energy drift of every pendulum from its baseline E0. */
export function energyDrift(e: Ensemble, E0: Float64Array, p: Params): EnergyDrift {
  let max = 0;
  let sum = 0;
  for (let i = 0; i < e.n; i++) {
    const d = Math.abs((pendulumEnergy(e, i, p) - E0[i]) / E0[i]);
    if (d > max) max = d;
    sum += d;
  }
  return { max, mean: e.n > 0 ? sum / e.n : 0 };
}
