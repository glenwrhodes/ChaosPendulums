/**
 * Scale for the on-screen panels: 1 at 1280x720 and below, growing with the
 * viewport up to 1.35 at 1920x1080 and beyond, so the readouts stay legible in
 * a full-HD recording without crowding a small window.
 */
export function uiScale(width: number, height: number): number {
  const s = Math.min(width / 1422, height / 800);
  return Math.min(1.35, Math.max(1, s));
}
