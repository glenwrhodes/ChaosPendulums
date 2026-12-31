import { describe, expect, it } from "vitest";
import { DEFAULT_PARAMS as P, eulerStep, makeState, rk4Step } from "./doublePendulum";
import { energyDrift, ensembleEnergies, makeEnsemble, pendulumEnergy, stepEnsemble } from "./ensemble";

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

  it("steps members with Euler when asked, matching a solo Euler run", () => {
    const e = makeEnsemble(3, 1.9, 2.6, 1e-3);
    const solo = makeState(e.theta1[2], 2.6);
    for (let k = 0; k < 600; k++) {
      stepEnsemble(e, 1 / 600, P, "euler");
      eulerStep(solo, 1 / 600, P);
    }
    expect([e.theta1[2], e.theta2[2], e.omega1[2], e.omega2[2]]).toEqual([...solo]);
  });

  it("reports worst and mean relative energy drift from the baseline", () => {
    const e = makeEnsemble(4, 1.9, 2.6, 1e-3);
    const E0 = ensembleEnergies(e, P);
    expect(energyDrift(e, E0, P)).toEqual({ max: 0, mean: 0 });
    // Fake drifts of 1%, 2%, 3%, 4% by scaling the baselines.
    const scaled = E0.map((E, i) => E / (1 + 0.01 * (i + 1)));
    const d = energyDrift(e, scaled, P);
    expect(d.max).toBeCloseTo(0.04, 12);
    expect(d.mean).toBeCloseTo(0.025, 12);
  });
});
