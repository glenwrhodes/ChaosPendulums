import { describe, expect, it } from "vitest";
import { Trail } from "./trail";

const points = (t: Trail) => Array.from({ length: t.length }, (_, i) => t.xs[t.index(i)]);

describe("Trail", () => {
  it("returns points oldest to newest before it fills", () => {
    const t = new Trail(4);
    [1, 2, 3].forEach((x) => t.push(x, -x));
    expect(t.length).toBe(3);
    expect(points(t)).toEqual([1, 2, 3]);
    expect(t.ys[t.index(2)]).toBe(-3);
  });

  it("keeps only the most recent `capacity` points once it wraps", () => {
    const t = new Trail(4);
    [1, 2, 3, 4, 5, 6, 7].forEach((x) => t.push(x, 0));
    expect(t.length).toBe(4);
    expect(points(t)).toEqual([4, 5, 6, 7]);
  });

  it("clear empties it", () => {
    const t = new Trail(3);
    t.push(1, 1);
    t.clear();
    expect(t.length).toBe(0);
    t.push(9, 9);
    expect(points(t)).toEqual([9]);
  });
});
