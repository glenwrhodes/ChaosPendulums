const SUPERSCRIPT: Record<string, string> = {
  "-": "⁻",
  "0": "⁰",
  "1": "¹",
  "2": "²",
  "3": "³",
  "4": "⁴",
  "5": "⁵",
  "6": "⁶",
  "7": "⁷",
  "8": "⁸",
  "9": "⁹",
};

/**
 * A relative drift for the readout: "0" when exact, "3.12 × 10⁻⁸" when small,
 * and with a percentage once it reaches 1% ("0.207 (20.7%)", "1.66 (166%)").
 */
export function formatDrift(x: number): string {
  if (!Number.isFinite(x)) return "∞";
  if (x === 0) return "0";
  if (x >= 0.01) {
    const pct = x * 100;
    return `${x.toPrecision(3)} (${pct >= 100 ? pct.toFixed(0) : pct.toPrecision(3)}%)`;
  }
  const [mantissa, exp] = x.toExponential(2).split("e");
  const sup = String(Number(exp))
    .split("")
    .map((c) => SUPERSCRIPT[c])
    .join("");
  return `${mantissa} × 10${sup}`;
}

/** A power-of-ten-ish quantity: "1 × 10⁻⁶", "3.2 × 10⁻⁷" (up to 2 significant digits). */
export function formatSci(x: number): string {
  if (x === 0) return "0";
  const [m, exp] = x.toExponential(1).split("e");
  const mantissa = m.endsWith(".0") ? m.slice(0, -2) : m;
  const sup = String(Number(exp))
    .split("")
    .map((c) => SUPERSCRIPT[c])
    .join("");
  return `${mantissa} × 10${sup}`;
}

/**
 * Position of a drift on a log meter from 1e-12 (0) to 1 (1), clamped.
 */
export function driftMeter(x: number): number {
  if (!(x > 0)) return 0;
  return Math.min(1, Math.max(0, (Math.log10(x) + 12) / 12));
}
