import { describe, expect, it } from "vitest";
import { hslToRgb, rainbow } from "./palette";

describe("palette", () => {
  it("converts HSL primaries", () => {
    expect(hslToRgb(0, 1, 0.5)).toEqual([255, 0, 0]);
    expect(hslToRgb(120, 1, 0.5)).toEqual([0, 255, 0]);
    expect(hslToRgb(240, 1, 0.5)).toEqual([0, 0, 255]);
  });

  it("runs red at index 0 to violet at the last index", () => {
    const [r0, g0, b0] = rainbow(0, 300);
    expect(r0).toBe(255);
    expect(g0).toBe(b0);
    const [r, g, b] = rainbow(299, 300);
    expect(b).toBe(255);
    expect(r).toBeGreaterThan(g); // violet, not blue
  });
});
