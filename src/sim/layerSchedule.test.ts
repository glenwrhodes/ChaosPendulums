import { describe, expect, it } from "vitest";
import { layerOf, sliceAlpha, sliceInLayer, startsSlice } from "./layerSchedule";

const S = { layers: 4, slice: 10 };

describe("layer schedule", () => {
  it("assigns slices to layers round-robin and flags slice starts", () => {
    expect([0, 9, 10, 39, 40, 55].map((s) => layerOf(s, S))).toEqual([0, 0, 1, 3, 0, 1]);
    expect([0, 1, 10, 40, 41].map((s) => startsSlice(s, S))).toEqual([true, false, true, true, false]);
  });

  it("knows which slice each layer holds", () => {
    // Newest sample 57 is in slice 5 (layer 1); layers hold slices 4, 5, 2, 3.
    expect([0, 1, 2, 3].map((j) => sliceInLayer(j, 57, S))).toEqual([4, 5, 2, 3]);
    // Early on, layers not yet written are empty.
    expect([0, 1, 2, 3].map((j) => sliceInLayer(j, 12, S))).toEqual([0, 1, -1, -1]);
  });

  it("fades from bright (newest) to ~0 for the slice about to be recycled", () => {
    expect(sliceAlpha(5, 59, S)).toBeGreaterThan(0.8);
    const ages = [5, 4, 3, 2].map((q) => sliceAlpha(q, 59, S));
    ages.slice(1).forEach((a, i) => expect(a).toBeLessThan(ages[i])); // older is dimmer
    expect(sliceAlpha(2, 59, S)).toBeLessThan(0.05);
    expect(sliceAlpha(1, 59, S)).toBe(0);
  });
});
