import { describe, expect, it } from "vitest";
import { uiScale } from "./layout";

describe("uiScale", () => {
  it("is 1 at 1280x720 and below", () => {
    expect(uiScale(1280, 720)).toBe(1);
    expect(uiScale(800, 600)).toBe(1);
  });

  it("is 1.35 at 1920x1080 and caps there", () => {
    expect(uiScale(1920, 1080)).toBe(1.35);
    expect(uiScale(3840, 2160)).toBe(1.35);
  });

  it("follows the tighter side in between (a wide but short window stays small)", () => {
    expect(uiScale(1600, 900)).toBeCloseTo(1.125, 3);
    expect(uiScale(2560, 820)).toBeCloseTo(1.025, 3);
  });
});
