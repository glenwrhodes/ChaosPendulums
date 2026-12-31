import { describe, expect, it } from "vitest";
import { fitGrowth, Series } from "./series";

describe("Series", () => {
  it("keeps the newest samples in order", () => {
    const s = new Series(3);
    [1, 2, 3, 4].forEach((v) => s.push(v / 10, v));
    expect(s.y).toEqual([2, 3, 4]);
    expect(s.t).toEqual([0.2, 0.3, 0.4]);
    s.clear();
    expect(s.length).toBe(0);
  });
});

describe("fitGrowth", () => {
  it("recovers the rate of a clean exponential inside the band", () => {
    const s = new Series(1000);
    for (let i = 0; i <= 120; i++) s.push(i / 10, 1e-8 * Math.exp(1.6 * (i / 10))); // exceeds 0.1 at t ~ 10.1
    const f = fitGrowth(s, 1e-6, 1e-1)!;
    expect(f.rate).toBeCloseTo(1.6, 10);
    expect(Math.exp(f.intercept)).toBeCloseTo(1e-8, 15);
    expect(f.t0).toBeCloseTo(2.9, 10); // first sample at or above 1e-6
    expect(f.t1).toBeCloseTo(10.0, 10); // last sample at or below 1e-1
  });

  it("fits through 'breathing' dips by following the upper envelope", () => {
    const s = new Series(1000);
    // Exponential growth whose value dips hard every ~1.3 s, like the fan does each swing.
    for (let i = 0; i <= 120; i++) {
      const t = i / 10;
      s.push(t, 1e-8 * Math.exp(1.6 * t) * (0.5 + 0.5 * Math.cos(5 * t)) + 1e-12);
    }
    const f = fitGrowth(s, 1e-6, 1e-1)!;
    expect(f.rate).toBeGreaterThan(1.45);
    expect(f.rate).toBeLessThan(1.75);
    expect(f.t1 - f.t0).toBeGreaterThan(5); // spans the whole climb, not one swing
  });

  it("ignores the saturated plateau and later dips back into the band", () => {
    const s = new Series(1000);
    for (let i = 0; i <= 80; i++) s.push(i / 10, 1e-7 * Math.exp(2 * (i / 10))); // passes 0.1 at t ~ 6.9
    s.push(8.1, 0.05); // a dip back into the band after saturating
    s.push(8.2, 0.06);
    expect(fitGrowth(s, 1e-6, 1e-1)!.rate).toBeCloseTo(2, 10);
  });

  it("returns null without enough points", () => {
    const s = new Series(10);
    [1e-3, 2e-3].forEach((y, i) => s.push(i, y));
    expect(fitGrowth(s, 1e-6, 1e-1)).toBeNull();
  });
});
