/**
 * Sarne Brand Mark — "The Sarne Monogram"
 * Single compound monochrome path forming a connected-crown "S + R" ligature
 * using evenodd fill so the R bowl counter stays crisp with zero mask IDs.
 */
export const BRAND_MARK_VIEWBOX = '0 0 32 32';

export const BRAND_MARK_PATH =
  'M 9.00 5.00 L 22.95 5.00 A 6.350 6.350 0 0 1 25.25 17.27 L 29.28 27.00 L 25.65 27.00 L 21.80 17.70 L 21.80 27.00 L 18.40 27.00 L 18.40 8.40 L 9.00 8.40 A 2.950 2.950 0 0 0 9.00 14.30 L 9.75 14.30 A 6.350 6.350 0 0 1 9.75 27.00 L 2.80 27.00 L 2.80 23.60 L 9.75 23.60 A 2.950 2.950 0 0 0 9.75 17.70 L 9.00 17.70 A 6.350 6.350 0 0 1 9.00 5.00 Z M 21.80 8.40 L 22.95 8.40 A 2.950 2.950 0 0 1 22.95 14.30 L 21.80 14.30 Z';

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
  ctx.fill(new Path2D(BRAND_MARK_PATH), 'evenodd');
  ctx.restore();
}
