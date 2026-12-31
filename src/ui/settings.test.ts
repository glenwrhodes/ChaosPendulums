import { describe, expect, it } from "vitest";
import { DEFAULTS, needsRestart, normalize, parseSettings, toSearch } from "./settings";

describe("settings", () => {
  it("an empty query gives the defaults", () => {
    expect(parseSettings("")).toEqual(DEFAULTS);
  });

  it("reads every URL parameter", () => {
    expect(parseSettings("?n=100&spread=1e-4&speed=0.5&trail=1&method=euler&paused=1&graph=1&clean=1")).toEqual({
      count: 100,
      spread: 1e-4,
      speed: 0.5,
      trail: 1,
      method: "euler",
      paused: true,
      graph: true,
      clean: true,
    });
  });

  it("clamps out-of-range values and ignores junk", () => {
    const s = parseSettings("?n=99999&spread=5&speed=-3&trail=abc&method=leapfrog");
    expect(s.count).toBe(600);
    expect(s.spread).toBe(1e-2);
    expect(s.speed).toBe(0.05);
    expect(s.trail).toBe(DEFAULTS.trail);
    expect(s.method).toBe("rk4");
    expect(normalize({ count: 12.6 }).count).toBe(13);
  });

  it("writes only non-default values and round-trips", () => {
    expect(toSearch(DEFAULTS)).toBe("");
    const s = { ...DEFAULTS, count: 50, trail: 0, paused: true, graph: true };
    const q = toSearch(s);
    expect(q).toBe("?n=50&trail=0&paused=1&graph=1");
    expect(parseSettings(q)).toEqual(s);
  });

  it("keeps unrelated parameters and drops ones reset to default", () => {
    expect(toSearch({ ...DEFAULTS, speed: 2 }, "?foo=bar&n=10")).toBe("?foo=bar&speed=2");
  });

  it("only count, spread and method changes need a restart", () => {
    expect(
      needsRestart(DEFAULTS, { ...DEFAULTS, speed: 2, trail: 1, paused: true, graph: true, clean: true }),
    ).toBe(false);
    expect(needsRestart(DEFAULTS, { ...DEFAULTS, count: 10 })).toBe(true);
    expect(needsRestart(DEFAULTS, { ...DEFAULTS, spread: 1e-3 })).toBe(true);
    expect(needsRestart(DEFAULTS, { ...DEFAULTS, method: "euler" })).toBe(true);
  });
});
