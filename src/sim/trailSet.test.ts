import { describe, expect, it } from "vitest";
import { TrailSet } from "./trailSet";

/** Trail i's x values, oldest to newest. */
const xsOf = (t: TrailSet, i: number) =>
  Array.from({ length: t.length }, (_, k) => t.xs[i * t.capacity + t.slot(k)]);

describe("TrailSet", () => {
  it("keeps each trail's points in order, separately", () => {
    const t = new TrailSet(3, 4);
    for (let s = 1; s <= 3; s++) t.push((i) => ({ x: 10 * i + s, y: -s }));
    expect(t.length).toBe(3);
    expect(xsOf(t, 0)).toEqual([1, 2, 3]);
    expect(xsOf(t, 2)).toEqual([21, 22, 23]);
    expect(t.ys[1 * 4 + t.slot(2)]).toBe(-3);
  });

  it("keeps only the newest `capacity` points once it wraps", () => {
    const t = new TrailSet(2, 4);
    for (let s = 1; s <= 7; s++) t.push((i) => ({ x: 100 * i + s, y: 0 }));
    expect(t.length).toBe(4);
    expect(xsOf(t, 0)).toEqual([4, 5, 6, 7]);
    expect(xsOf(t, 1)).toEqual([104, 105, 106, 107]);
  });

  it("finds retained points by global sample number after wrapping", () => {
    const t = new TrailSet(2, 4);
    for (let s = 0; s < 7; s++) t.push((i) => ({ x: 100 * i + s, y: 0 }));
    expect(t.pushes).toBe(7);
    expect(t.xs[t.slotOfSample(6)]).toBe(6); // newest
    expect(t.xs[t.slotOfSample(3)]).toBe(3); // oldest retained
    expect(t.xs[1 * 4 + t.slotOfSample(5)]).toBe(105);
  });

  it("clear empties every trail", () => {
    const t = new TrailSet(2, 3);
    t.push(() => ({ x: 1, y: 1 }));
    t.clear();
    expect(t.length).toBe(0);
    t.push((i) => ({ x: 9 + i, y: 0 }));
    expect(xsOf(t, 1)).toEqual([10]);
  });
});
