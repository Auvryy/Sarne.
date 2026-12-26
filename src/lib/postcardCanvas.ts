import type { StorySummary } from './stories';
import { buildPostmarkSvg, buildStampSvg, svgToDataUrl } from './stamps';

const WIDTH = 1600;
const HEIGHT = 1066;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function wrapText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

function drawAirmailBorder(ctx: CanvasRenderingContext2D): void {
  const stripe = 14;
  const dash = 36;
  const gap = 16;
  const period = (dash + gap) * 2;
  const red = '#C5543E';
  const blue = '#45647B';

  // Top & Bottom
  for (let x = 0; x < WIDTH; x += period) {
    ctx.fillStyle = red;
    ctx.fillRect(x, 0, Math.min(dash, WIDTH - x), stripe);
    ctx.fillRect(x, HEIGHT - stripe, Math.min(dash, WIDTH - x), stripe);
    if (x + dash + gap < WIDTH) {
      ctx.fillStyle = blue;
      ctx.fillRect(x + dash + gap, 0, Math.min(dash, WIDTH - (x + dash + gap)), stripe);
      ctx.fillRect(
        x + dash + gap,
        HEIGHT - stripe,
        Math.min(dash, WIDTH - (x + dash + gap)),
        stripe
      );
    }
  }

  // Left & Right
  for (let y = 0; y < HEIGHT; y += period) {
    ctx.fillStyle = red;
    ctx.fillRect(0, y, stripe, Math.min(dash, HEIGHT - y));
    ctx.fillRect(WIDTH - stripe, y, stripe, Math.min(dash, HEIGHT - y));
    if (y + dash + gap < HEIGHT) {
      ctx.fillStyle = blue;
      ctx.fillRect(0, y + dash + gap, stripe, Math.min(dash, HEIGHT - (y + dash + gap)));
      ctx.fillRect(
        WIDTH - stripe,
        y + dash + gap,
        stripe,
        Math.min(dash, HEIGHT - (y + dash + gap))
      );
    }
  }
}

function drawSunburst(ctx: CanvasRenderingContext2D, cx: number, cy: number, radius: number): void {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = '#1E2E42';
  for (let i = 0; i < 10; i++) {
    ctx.save();
    ctx.rotate((i * Math.PI * 2) / 10);
    ctx.beginPath();
    ctx.roundRect(-radius * 0.13, -radius, radius * 0.26, radius * 0.68, radius * 0.13);
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();
}

export async function exportPostcardPng(
  story: StorySummary,
  side: 'message' | 'photo'
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.fillStyle = '#FCF8F0';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  if (side === 'message') {
    drawAirmailBorder(ctx);

    // Subtle paper grain border inset
    ctx.strokeStyle = 'rgba(24, 24, 27, 0.08)';
    ctx.lineWidth = 2;
    ctx.strokeRect(28, 28, WIDTH - 56, HEIGHT - 56);

    // Center divider
    const midX = 880;
    ctx.strokeStyle = '#DDD6C9';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(midX, 118);
    ctx.lineTo(midX, HEIGHT - 118);
    ctx.stroke();

    // Brand mark + wordmark
    drawSunburst(ctx, 134, 146, 30);
    ctx.fillStyle = '#1E2E42';
    ctx.font = '600 46px Inter, system-ui, sans-serif';
    ctx.fillText('Sarne', 184, 162);

    // Greeting + Note
    ctx.fillStyle = '#1E2E42';
    ctx.font = 'italic 48px Newsreader, Georgia, serif';
    ctx.fillText(story.postcard.greeting, 108, 290);

    const noteLines = wrapText(ctx, story.postcard.note, 680);
    let y = 382;
    for (const line of noteLines.slice(0, 8)) {
      ctx.fillText(line, 108, y);
      y += 68;
    }

    // Signature
    ctx.font = 'italic 54px Newsreader, Georgia, serif';
    ctx.textAlign = 'right';
    ctx.fillText(story.postcard.signature, midX - 88, Math.min(y + 62, HEIGHT - 140));
    ctx.textAlign = 'left';

    // Stamp + postmark on right
    const stampSvg = buildStampSvg(story.postcard.stampLabel, story.postcard.stampPalette);
    const postmarkSvg = buildPostmarkSvg(story.postcard.location);
    const [stampImg, postmarkImg] = await Promise.all([
      loadImage(svgToDataUrl(stampSvg)),
      loadImage(svgToDataUrl(postmarkSvg)),
    ]);

    ctx.save();
    ctx.translate(1335, 290);
    ctx.rotate((7 * Math.PI) / 180);
    ctx.shadowColor = 'rgba(24, 24, 27, 0.16)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 10;
    ctx.drawImage(stampImg, -108, -135, 216, 270);
    ctx.restore();

    ctx.save();
    ctx.translate(1150, 295);
    ctx.rotate((-5 * Math.PI) / 180);
    ctx.drawImage(postmarkImg, -155, -75, 310, 150);
    ctx.restore();

    // POSTED FROM section
    const rx = 960;
    const lineEnd = WIDTH - 108;
    ctx.fillStyle = '#52525B';
    ctx.font = '600 22px Inter, system-ui, sans-serif';
    ctx.fillText('POSTED FROM', rx, 665);

    ctx.fillStyle = '#1E2E42';
    ctx.font = 'italic 50px Newsreader, Georgia, serif';
    ctx.fillText(story.postcard.location, rx, 738);
    ctx.strokeStyle = '#CFC7B8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx, 764);
    ctx.lineTo(lineEnd, 764);
    ctx.stroke();

    ctx.fillStyle = '#3F3F46';
    ctx.font = '400 32px Inter, system-ui, sans-serif';
    ctx.fillText(story.formattedDate, rx, 836);
    ctx.beginPath();
    ctx.moveTo(rx, 862);
    ctx.lineTo(lineEnd, 862);
    ctx.stroke();
  } else {
    const pad = 42;
    const frameW = WIDTH - pad * 2;
    const frameH = HEIGHT - pad * 2 - 86;
    const img = await loadImage(story.coverImage);

    // Object-cover math
    const imgRatio = img.naturalWidth / img.naturalHeight;
    const boxRatio = frameW / frameH;
    let sx = 0;
    let sy = 0;
    let sw = img.naturalWidth;
    let sh = img.naturalHeight;
    if (imgRatio > boxRatio) {
      sw = img.naturalHeight * boxRatio;
      sx = (img.naturalWidth - sw) / 2;
    } else {
      sh = img.naturalWidth / boxRatio;
      sy = (img.naturalHeight - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, pad, pad, frameW, frameH);

    // Bottom caption strip
    ctx.fillStyle = '#18181B';
    ctx.font = 'italic 36px Newsreader, Georgia, serif';
    ctx.fillText(story.fullTitle, pad, HEIGHT - 50);

    ctx.fillStyle = '#68686E';
    ctx.font = '500 22px Inter, system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${story.postcard.location.toUpperCase()} · SARNE`, WIDTH - pad, HEIGHT - 52);
    ctx.textAlign = 'left';
  }

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png')
  );
  if (!blob) return;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `sarne-postcard-${story.slug}-${side}.png`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
