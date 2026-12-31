import { describe, expect, it } from "vitest";
import { FixedStepper } from "./fixedStep";

describe("FixedStepper", () => {
  it("first timestamp only starts the clock", () => {
    const c = new FixedStepper(1 / 600);
    expect(c.advance(12345)).toBe(0);
    expect(c.time).toBe(0);
  });

  it("one second of 60 fps frames is exactly 600 steps (no float drift)", () => {
    const c = new FixedStepper(1 / 600);
    let total = 0;
    for (let i = 0; i <= 60; i++) total += c.advance((i * 1000) / 60);
    expect(total).toBe(600);
    expect(c.time).toBeCloseTo(1, 12);
  });

  it("same timestamps give the same steps, whatever the frame pattern", () => {
    const a = new FixedStepper(1 / 600);
    const b = new FixedStepper(1 / 600);
    [0, 7, 40, 41, 90, 133].forEach((t) => a.advance(t));
    [0, 50, 133].forEach((t) => b.advance(t));
    expect(a.steps).toBe(b.steps);
  });

  it("reset restarts sim time at 0 without a jump", () => {
    const c = new FixedStepper(1 / 600);
    c.advance(0);
    c.advance(1000);
    c.reset();
    expect(c.time).toBe(0);
    expect(c.advance(1100)).toBe(60); // only the 100 ms since reset
  });

  it("speed scales sim time; speed 0 pauses without a jump on resume", () => {
    const c = new FixedStepper(1 / 600);
    c.advance(0);
    expect(c.advance(100, 0.5)).toBe(30); // 100 ms at half speed
    expect(c.advance(200, 2)).toBe(120); // 100 ms at double speed
    expect(c.advance(300, 0)).toBe(0); // paused
    expect(c.advance(5000, 0)).toBe(0); // still paused for a while
    expect(c.advance(5100, 1)).toBe(60); // resumes with only the last 100 ms
  });

  it("clamps long gaps and ignores backwards time", () => {
    const c = new FixedStepper(1 / 600, 0.1);
    c.advance(0);
    expect(c.advance(5000)).toBe(60); // 5 s gap counts as 0.1 s
    expect(c.advance(4000)).toBe(0);
  });
});
