import { describe, expect, it } from "vitest";
import { angleSpread, FULL_SPREAD, wrap } from "./spread";

const std = (xs: number[]) => {
  const m = xs.reduce((a, b) => a + b, 0) / xs.length;
  return Math.sqrt(xs.reduce((a, b) => a + (b - m) ** 2, 0) / xs.length);
};

describe("angleSpread", () => {
  it("is 0 for identical angles and for fewer than two", () => {
    expect(angleSpread([2.6, 2.6, 2.6])).toBe(0);
    expect(angleSpread([1])).toBe(0);
  });

  it("matches the ordinary standard deviation for tight sets, even tiny ones", () => {
    const xs = [2.6, 2.6 + 1e-3, 2.6 + 3e-3, 2.6 - 2e-3];
    expect(angleSpread(xs)).toBeCloseTo(std(xs), 12);
    const tiny = Array.from({ length: 300 }, (_, i) => 29.4 + 1e-9 * i);
    expect(angleSpread(tiny) / std(tiny)).toBeCloseTo(1, 4);
  });

  it("ignores whole turns: flipping some members over doesn't change it", () => {
    const xs = [0.1, 0.2, 0.3, 0.4];
    const flipped = [0.1 + 2 * Math.PI, 0.2 - 4 * Math.PI, 0.3, 0.4 + 6 * Math.PI];
    expect(angleSpread(flipped)).toBeCloseTo(angleSpread(xs), 12);
  });

  it("works across the +-pi seam", () => {
    expect(angleSpread([Math.PI - 0.01, -Math.PI + 0.01])).toBeCloseTo(0.01, 12);
  });

  it("levels off at pi/sqrt(3) for evenly scattered angles", () => {
    const xs = Array.from({ length: 3600 }, (_, i) => (2 * Math.PI * i) / 3600 + 17);
    expect(angleSpread(xs)).toBeCloseTo(FULL_SPREAD, 2);
  });
});

describe("wrap", () => {
  it("maps into (-pi, pi]", () => {
    expect(wrap(3 * Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrap(-Math.PI)).toBeCloseTo(Math.PI, 12);
    expect(wrap(0.5 + 8 * Math.PI)).toBeCloseTo(0.5, 12);
  });
});
