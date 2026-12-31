import { describe, expect, it } from "vitest";
import { driftMeter, formatDrift, formatSci } from "./format";

describe("formatSci", () => {
  it("drops a trailing .0 and keeps two significant digits otherwise", () => {
    expect(formatSci(1e-6)).toBe("1 × 10⁻⁶");
    expect(formatSci(3.2e-7)).toBe("3.2 × 10⁻⁷");
    expect(formatSci(1e-12)).toBe("1 × 10⁻¹²");
  });
});

describe("formatDrift", () => {
  it("shows small drifts in scientific notation with superscripts", () => {
    expect(formatDrift(3.1234e-8)).toBe("3.12 × 10⁻⁸");
    expect(formatDrift(5e-10)).toBe("5.00 × 10⁻¹⁰");
    expect(formatDrift(0.00987)).toBe("9.87 × 10⁻³");
  });

  it("adds a percentage from 1% up", () => {
    expect(formatDrift(0.207)).toBe("0.207 (20.7%)");
    expect(formatDrift(1.66)).toBe("1.66 (166%)");
  });

  it("handles exact zero and non-finite values", () => {
    expect(formatDrift(0)).toBe("0");
    expect(formatDrift(Infinity)).toBe("∞");
    expect(formatDrift(NaN)).toBe("∞");
  });
});

describe("driftMeter", () => {
  it("maps 1e-12..1 onto 0..1 on a log scale, clamped", () => {
    expect(driftMeter(1e-12)).toBe(0);
    expect(driftMeter(1e-6)).toBeCloseTo(0.5, 12);
    expect(driftMeter(1)).toBe(1);
    expect(driftMeter(50)).toBe(1);
    expect(driftMeter(0)).toBe(0);
  });
});
