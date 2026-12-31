import type { Integrator } from "../physics/doublePendulum";

/** Everything the controls panel can change. Mirrored in the URL. */
export interface Settings {
  /** Number of pendulums. */
  count: number;
  /** Total range of the upper starting angle across the ensemble, radians. */
  spread: number;
  /** Sim seconds per real second. */
  speed: number;
  /** Trail length in sim seconds (0 = no trails). */
  trail: number;
  method: Integrator;
  paused: boolean;
}

export const DEFAULTS: Settings = {
  count: 300,
  spread: 1e-6,
  speed: 1,
  trail: 2.5,
  method: "rk4",
  paused: false,
};

export const LIMITS = {
  count: { min: 1, max: 600 },
  spread: { min: 1e-12, max: 1e-2 },
  speed: { min: 0.05, max: 4 },
  trail: { min: 0, max: 6 },
} as const;

/** URL parameter name for each setting. */
const KEYS: Record<keyof Settings, string> = {
  count: "n",
  spread: "spread",
  speed: "speed",
  trail: "trail",
  method: "method",
  paused: "paused",
};

const clamp = (x: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, x));

/** Fill in, validate and clamp a (partial) settings object. */
export function normalize(s: Partial<Settings>): Settings {
  const num = (v: unknown, d: number) => (typeof v === "number" && Number.isFinite(v) ? v : d);
  return {
    count: Math.round(clamp(num(s.count, DEFAULTS.count), LIMITS.count.min, LIMITS.count.max)),
    spread: clamp(num(s.spread, DEFAULTS.spread), LIMITS.spread.min, LIMITS.spread.max),
    speed: clamp(num(s.speed, DEFAULTS.speed), LIMITS.speed.min, LIMITS.speed.max),
    trail: clamp(num(s.trail, DEFAULTS.trail), LIMITS.trail.min, LIMITS.trail.max),
    method: s.method === "euler" ? "euler" : "rk4",
    paused: s.paused === true,
  };
}

/** Read settings from a query string such as "?n=100&spread=1e-4&trail=1". */
export function parseSettings(search: string): Settings {
  const q = new URLSearchParams(search);
  const num = (k: keyof Settings) => {
    const raw = q.get(KEYS[k]);
    return raw === null || raw.trim() === "" ? undefined : Number(raw);
  };
  const paused = q.get(KEYS.paused);
  return normalize({
    count: num("count"),
    spread: num("spread"),
    speed: num("speed"),
    trail: num("trail"),
    method: q.get(KEYS.method) === "euler" ? "euler" : "rk4",
    paused: paused === "1" || paused === "true",
  });
}

/**
 * Write settings into a query string, keeping only values that differ from the
 * defaults, and leaving any unrelated parameters alone.
 */
export function toSearch(s: Settings, existing = ""): string {
  const q = new URLSearchParams(existing);
  (Object.keys(KEYS) as (keyof Settings)[]).forEach((k) => {
    if (s[k] === DEFAULTS[k]) q.delete(KEYS[k]);
    else q.set(KEYS[k], k === "paused" ? "1" : String(s[k]));
  });
  const str = q.toString();
  return str ? `?${str}` : "";
}

/** Settings whose change means rebuilding the pendulums and restarting at t = 0. */
export function needsRestart(a: Settings, b: Settings): boolean {
  return a.count !== b.count || a.spread !== b.spread || a.method !== b.method;
}
