import { describe, expect, it } from "vitest";
import {
  DEFAULT_PARAMS as P,
  derivatives,
  energy,
  eulerStep,
  makeState,
  rk4Step,
  type State,
} from "./doublePendulum";

function run(s: State, h: number, T: number): State {
  const n = Math.round(T / h);
  for (let i = 0; i < n; i++) rk4Step(s, h, P);
  return s;
}

describe("double pendulum", () => {
  it("hanging at rest is an equilibrium with energy -(m1+m2)gL1 - m2gL2", () => {
    const d = new Float64Array(4);
    derivatives(0, 0, 0, 0, P, d);
    d.forEach((v) => expect(Math.abs(v)).toBe(0)); // may be -0
    expect(energy(makeState(0, 0), P)).toBeCloseTo(-3 * P.g, 12);
  });

  it("small swings follow the slow normal mode: period 2π/√(g(2-√2)), θ2 = √2·θ1", () => {
    const a = 1e-3;
    const s = makeState(a, Math.SQRT2 * a);
    const T = (2 * Math.PI) / Math.sqrt(P.g * (2 - Math.SQRT2));
    run(s, T / 2000, T / 2);
    // Half a period later the mode has swung to the other side.
    expect(s[0] / a).toBeCloseTo(-1, 4);
    expect(s[1] / a).toBeCloseTo(-Math.SQRT2, 4);
    run(s, T / 2000, T / 2);
    expect(s[0] / a).toBeCloseTo(1, 4);
    expect(s[1] / a).toBeCloseTo(Math.SQRT2, 4);
  });

  it("RK4 is fourth order: halving the step cuts the error ~16x", () => {
    const start = () => makeState(1.9, 2.6);
    const ref = run(start(), 0.0001, 1);
    const err = (h: number) => {
      const s = run(start(), h, 1);
      return Math.hypot(...s.map((v, i) => v - ref[i]));
    };
    // From this violent start, steps >= 0.02 are not yet in the asymptotic range.
    const ratio = err(0.01) / err(0.005);
    expect(ratio).toBeGreaterThan(13);
    expect(ratio).toBeLessThan(19);
  });

  it("identical starts stay bit-identical; a 1e-6 rad nudge stays tiny, then blows up (chaos)", () => {
    const a = makeState(1.9, 2.6);
    const same = makeState(1.9, 2.6);
    const nudged = makeState(1.9 + 1e-6, 2.6);
    const gap = () => Math.hypot(a[0] - nudged[0], a[1] - nudged[1]);
    const step = () => [a, same, nudged].forEach((s) => rk4Step(s, 1 / 600, P));

    for (let i = 0; i < 4 * 600; i++) step();
    expect([...same]).toEqual([...a]);
    expect(gap()).toBeLessThan(1e-3); // still moving as one at t = 4 s

    let widest = 0;
    for (let i = 0; i < 8 * 600; i++) {
      step();
      widest = Math.max(widest, gap());
    }
    expect(widest).toBeGreaterThan(0.5); // clearly apart by t = 12 s
  });

  it("an Euler step is s + h * f(s)", () => {
    const s = makeState(1.9, 2.6, 0.3, -0.4);
    const d = new Float64Array(4);
    derivatives(1.9, 2.6, 0.3, -0.4, P, d);
    const expected = [...s].map((v, i) => v + 0.01 * d[i]);
    eulerStep(s, 0.01, P);
    expect([...s]).toEqual(expected);
  });

  it("over 5 s at h = 1/600, Euler drifts energy by > 5% while RK4 stays < 1e-7", () => {
    const a = makeState(1.9, 2.6);
    const b = makeState(1.9, 2.6);
    const E0 = energy(a, P);
    for (let i = 0; i < 5 * 600; i++) {
      rk4Step(a, 1 / 600, P);
      eulerStep(b, 1 / 600, P);
    }
    expect(Math.abs((energy(a, P) - E0) / E0)).toBeLessThan(1e-7);
    expect(Math.abs((energy(b, P) - E0) / E0)).toBeGreaterThan(0.05);
  });

  it("conserves energy to < 1e-6 relative over 20 s of chaotic motion at h = 1/600", () => {
    const s = makeState(1.9, 2.6);
    const E0 = energy(s, P);
    let worst = 0;
    for (let i = 0; i < 20 * 600; i++) {
      rk4Step(s, 1 / 600, P);
      worst = Math.max(worst, Math.abs((energy(s, P) - E0) / E0));
    }
    expect(worst).toBeLessThan(1e-6);
  });
});
