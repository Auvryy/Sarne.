/**
 * Sarne Brand Mark — "The Sarne Monogram"
 * Compact single-path monochrome "S + R" ligature with fused crown and spine
 * using evenodd fill so counters stay crisp with zero mask IDs.
 */
export const BRAND_MARK_VIEWBOX = '0 0 32 32';

export const BRAND_MARK_PATH =
  'M 10.60 4.20 L 21.40 4.20 A 6.788 6.788 0 0 1 23.51 17.44 L 28.07 27.80 L 24.30 27.80 L 19.89 17.78 L 19.89 27.80 L 16.34 27.80 L 16.34 24.64 A 6.788 6.788 0 0 1 10.60 27.80 L 3.90 27.80 L 3.90 24.25 L 10.60 24.25 A 3.238 3.238 0 0 0 10.60 17.78 A 6.788 6.788 0 0 1 10.60 4.20 Z M 10.60 7.75 L 16.34 7.75 L 16.34 17.39 A 6.788 6.788 0 0 0 10.60 14.22 A 3.238 3.238 0 0 1 10.60 7.75 Z M 19.89 7.75 L 21.40 7.75 A 3.238 3.238 0 0 1 21.40 14.22 L 19.89 14.22 Z';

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
