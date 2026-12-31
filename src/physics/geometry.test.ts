import { describe, expect, it } from "vitest";
import { bobPositions } from "./geometry";

describe("bobPositions", () => {
  it("hangs straight down at zero angles", () => {
    const p = bobPositions(0, 0, 1, 2);
    expect(p.x1).toBeCloseTo(0);
    expect(p.y1).toBeCloseTo(1);
    expect(p.x2).toBeCloseTo(0);
    expect(p.y2).toBeCloseTo(3);
  });

  it("positive angle swings right; pi/2 is horizontal", () => {
    const p = bobPositions(Math.PI / 2, Math.PI / 2, 1, 1);
    expect(p.x1).toBeCloseTo(1);
    expect(p.y1).toBeCloseTo(0);
    expect(p.x2).toBeCloseTo(2);
    expect(p.y2).toBeCloseTo(0);
  });

  it("keeps rod lengths for arbitrary angles", () => {
    const p = bobPositions(2.3, -0.7, 1.2, 0.8);
    expect(Math.hypot(p.x1, p.y1)).toBeCloseTo(1.2, 12);
    expect(Math.hypot(p.x2 - p.x1, p.y2 - p.y1)).toBeCloseTo(0.8, 12);
  });
});
