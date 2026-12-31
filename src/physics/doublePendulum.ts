/**
 * Ideal double pendulum: point masses m1, m2 on massless rigid rods L1, L2.
 * Angles are measured from straight down (same convention as geometry.ts).
 *
 * State layout (length 4): [theta1, theta2, omega1, omega2].
 */
export type State = Float64Array;

export interface Params {
  m1: number;
  m2: number;
  L1: number;
  L2: number;
  g: number;
}

export const DEFAULT_PARAMS: Params = { m1: 1, m2: 1, L1: 1, L2: 1, g: 9.81 };

export function makeState(theta1: number, theta2: number, omega1 = 0, omega2 = 0): State {
  return Float64Array.of(theta1, theta2, omega1, omega2);
}

/**
 * Time derivative of the state, written into `out`:
 * [omega1, omega2, alpha1, alpha2] from the Lagrangian equations of motion.
 */
export function derivatives(
  t1: number,
  t2: number,
  w1: number,
  w2: number,
  p: Params,
  out: State,
): void {
  const { m1, m2, L1, L2, g } = p;
  const d = t1 - t2;
  const sinD = Math.sin(d);
  const cosD = Math.cos(d);
  const den = 2 * m1 + m2 - m2 * Math.cos(2 * d);

  out[0] = w1;
  out[1] = w2;
  out[2] =
    (-g * (2 * m1 + m2) * Math.sin(t1) -
      m2 * g * Math.sin(t1 - 2 * t2) -
      2 * sinD * m2 * (w2 * w2 * L2 + w1 * w1 * L1 * cosD)) /
    (L1 * den);
  out[3] =
    (2 * sinD * (w1 * w1 * L1 * (m1 + m2) + g * (m1 + m2) * Math.cos(t1) + w2 * w2 * L2 * m2 * cosD)) /
    (L2 * den);
}

// Scratch buffers so stepping allocates nothing per frame.
const k1 = new Float64Array(4);
const k2 = new Float64Array(4);
const k3 = new Float64Array(4);
const k4 = new Float64Array(4);

/** Advance `s` in place by one classic fourth-order Runge-Kutta step of size h. */
export function rk4Step(s: State, h: number, p: Params): void {
  const [a, b, c, d] = s;
  derivatives(a, b, c, d, p, k1);
  const h2 = h / 2;
  derivatives(a + h2 * k1[0], b + h2 * k1[1], c + h2 * k1[2], d + h2 * k1[3], p, k2);
  derivatives(a + h2 * k2[0], b + h2 * k2[1], c + h2 * k2[2], d + h2 * k2[3], p, k3);
  derivatives(a + h * k3[0], b + h * k3[1], c + h * k3[2], d + h * k3[3], p, k4);
  const h6 = h / 6;
  for (let i = 0; i < 4; i++) {
    s[i] += h6 * (k1[i] + 2 * k2[i] + 2 * k3[i] + k4[i]);
  }
}

/**
 * Advance `s` in place by one explicit (forward) Euler step: s += h * f(s).
 * The simplest method, first order; on this system it steadily pumps energy in.
 * Here only for comparison with RK4.
 */
export function eulerStep(s: State, h: number, p: Params): void {
  derivatives(s[0], s[1], s[2], s[3], p, k1);
  for (let i = 0; i < 4; i++) s[i] += h * k1[i];
}

export type Integrator = "rk4" | "euler";

export const INTEGRATORS: Record<Integrator, { step: (s: State, h: number, p: Params) => void; label: string }> = {
  rk4: { step: rk4Step, label: "RK4" },
  euler: { step: eulerStep, label: "Euler" },
};

/** Total mechanical energy (kinetic + potential, pivot height = 0). */
export function energy(s: State, p: Params): number {
  const { m1, m2, L1, L2, g } = p;
  const [t1, t2, w1, w2] = s;
  const kinetic =
    0.5 * m1 * L1 * L1 * w1 * w1 +
    0.5 * m2 * (L1 * L1 * w1 * w1 + L2 * L2 * w2 * w2 + 2 * L1 * L2 * w1 * w2 * Math.cos(t1 - t2));
  const potential = -(m1 + m2) * g * L1 * Math.cos(t1) - m2 * g * L2 * Math.cos(t2);
  return kinetic + potential;
}
