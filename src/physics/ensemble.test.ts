import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS as P, makeState, rk4Step } from "./doublePendulum";
import { makeEnsemble, pendulumEnergy, stepEnsemble } from "./ensemble";

describe("ensemble", () => {
  it("spreads upper angles evenly from theta1 to theta1 + spread, at rest", () => {
    const e = makeEnsemble(5, 1.9, 2.6, 4e-6);
    expect(e.theta1[0]).toBe(1.9);
    expect(e.theta1[4]).toBe(1.9 + 4e-6);
    expect(e.theta1[2] - 1.9).toBeCloseTo(2e-6, 15);
    expect([...e.theta2]).toEqual([2.6, 2.6, 2.6, 2.6, 2.6]);
    expect([...e.omega1, ...e.omega2].every((w) => w === 0)).toBe(true);
  });

  it("a single pendulum ignores the spread", () => {
    expect(makeEnsemble(1, 1.9, 2.6, 1).theta1[0]).toBe(1.9);
  });

  it("each member evolves bit-identically to stepping it alone", () => {
    const e = makeEnsemble(7, 1.9, 2.6, 1e-3);
    const solo = Array.from({ length: 7 }, (_, i) => makeState(e.theta1[i], 2.6));
    for (let k = 0; k < 3000; k++) {
      stepEnsemble(e, 1 / 600, P);
      solo.forEach((s) => rk4Step(s, 1 / 600, P));
    }
    solo.forEach((s, i) => {
      expect([e.theta1[i], e.theta2[i], e.omega1[i], e.omega2[i]]).toEqual([...s]);
    });
    // Energy read-back goes through the same function as the solo state.
    expect(pendulumEnergy(e, 3, P)).toBeCloseTo(-P.g * (2 * Math.cos(1.9 + 5e-4) + Math.cos(2.6)), 6);
  });
});
