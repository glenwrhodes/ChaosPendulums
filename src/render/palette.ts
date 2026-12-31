export type RGB = readonly [number, number, number];

/**
 * Neon rainbow by index: red (i = 0) through orange, yellow, green, cyan and
 * blue to violet (i = n - 1).
 */
export function rainbow(i: number, n: number): RGB {
  const f = n > 1 ? i / (n - 1) : 0;
  return hslToRgb(f * 285, 1, 0.6);
}

/** h in degrees, s and l in [0, 1]; returns 0-255 channels. */
export function hslToRgb(h: number, s: number, l: number): RGB {
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const hp = (((h % 360) + 360) % 360) / 60;
  const x = c * (1 - Math.abs((hp % 2) - 1));
  const [r, g, b] =
    hp < 1 ? [c, x, 0] : hp < 2 ? [x, c, 0] : hp < 3 ? [0, c, x] : hp < 4 ? [0, x, c] : hp < 5 ? [x, 0, c] : [c, 0, x];
  const m = l - c / 2;
  return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
}
