/**
 * Sarne Brand Mark — "The Solar Oculus"
 * Single-path monochrome geometric mark (exact 180-deg rotational symmetry):
 * opposing circular aperture slots carving a sculptural negative-space "S"
 * through a balanced solar disc. Zero masks or duplicate IDs.
 */
export const BRAND_MARK_VIEWBOX = '0 0 32 32';

export const BRAND_MARK_PATH =
  'M 29.11 10.55 L 11.60 10.55 A 1.8 1.8 0 0 0 11.60 14.15 L 30.08 14.15 A 14.2 14.2 0 0 1 2.89 21.45 L 20.40 21.45 A 1.8 1.8 0 0 0 20.40 17.85 L 1.92 17.85 A 14.2 14.2 0 0 1 29.11 10.55 Z';

export function drawBrandMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  color = '#1E2E42'
): void {
  const scale = radius / 14.2;
  ctx.save();
  ctx.translate(cx - 16 * scale, cy - 16 * scale);
  ctx.scale(scale, scale);
  ctx.fillStyle = color;
  ctx.fill(new Path2D(BRAND_MARK_PATH));
  ctx.restore();
}
