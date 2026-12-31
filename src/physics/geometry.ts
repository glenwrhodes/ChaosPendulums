/**
 * Double pendulum geometry.
 *
 * Angles are measured from straight down, counter-clockwise positive as seen
 * on screen with y pointing DOWN (so positive theta swings the bob to the right).
 * Positions are in metres, relative to the pivot, with +y downward to match canvas.
 */
export interface BobPositions {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export function bobPositions(
  theta1: number,
  theta2: number,
  L1: number,
  L2: number,
): BobPositions {
  const x1 = L1 * Math.sin(theta1);
  const y1 = L1 * Math.cos(theta1);
  return {
    x1,
    y1,
    x2: x1 + L2 * Math.sin(theta2),
    y2: y1 + L2 * Math.cos(theta2),
  };
}
