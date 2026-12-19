import { getScenePressure } from "../performance";
// Healthy armored enemies share identical bars. Damaged bars stay exact and live.
const fullBars = new Map<string, HTMLCanvasElement>();
const MAX_BARS = 48;
const PAD = 3;

export function clearHealthBars() {
  for (const canvas of fullBars.values()) {
    canvas.width = 1;
    canvas.height = 1;
  }
  fullBars.clear();
}

export function drawHealthBar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  zoom: number,
  armor: number,
  hpPercent: number,
  dpr: number
) {
  if (getScenePressure().skipDecorativeEffects && hpPercent < 1) {
    // Preserve the exact damage and armor boundaries without four gradients per hit.
    const hp = Math.max(0, hpPercent);
    const red = Math.min(hp, 1 - armor);
    ctx.fillStyle = "#111118";
    ctx.fillRect(x - 1, y - 1, width + 2, height + 2);
    ctx.fillStyle = hp > 0.5 ? "#ef4444" : hp > 0.25 ? "#dc2626" : "#b91c1c";
    ctx.fillRect(x, y, width * red, height);
    if (hp > red) {
      ctx.fillStyle = "#d6d3d1";
      ctx.fillRect(x + width * red, y, width * (hp - red), height);
    }
    ctx.fillStyle = "rgba(255,255,255,.3)";
    ctx.fillRect(x, y, width * hp, height * 0.28);
    return;
  }
  const scale = Math.min(2, Math.max(1, dpr));
  const w = Math.ceil((width + PAD * 2) * scale);
  const h = Math.ceil((height + PAD * 2) * scale);
  if (hpPercent !== 1 || w * h > 16_384 || typeof document === "undefined") {
    paint(ctx, x, y, width, height, zoom, armor, hpPercent);
    return;
  }
  const key = `${width}:${zoom}:${armor}:${scale}`;
  let canvas = fullBars.get(key);
  if (!canvas) {
    canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const off = canvas.getContext("2d");
    if (!off) {
      paint(ctx, x, y, width, height, zoom, armor, hpPercent);
      return;
    }
    off.scale(scale, scale);
    paint(off, PAD, PAD, width, height, zoom, armor, 1);
    if (fullBars.size >= MAX_BARS) {
      const oldest = fullBars.keys().next().value;
      if (oldest !== undefined) {
        fullBars.delete(oldest);
      }
    }
    fullBars.set(key, canvas);
  }
  ctx.drawImage(canvas, x - PAD, y - PAD, w / scale, h / scale);
}

function paint(
  ctx: CanvasRenderingContext2D,
  barX: number,
  barY: number,
  barWidth: number,
  barHeight: number,
  zoom: number,
  armor: number,
  hpPercent: number
) {
  const cornerRadius = 3 * zoom;

  ctx.fillStyle = "rgba(10, 10, 15, 0.98)";
  ctx.beginPath();
  ctx.roundRect(
    barX - 2,
    barY - 2,
    barWidth + 4,
    barHeight + 4,
    cornerRadius + 1
  );
  ctx.fill();

  ctx.fillStyle = "rgba(15, 15, 20, 0.95)";
  ctx.beginPath();
  ctx.roundRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2, cornerRadius);
  ctx.fill();

  ctx.fillStyle = "#1f1f23";
  ctx.beginPath();
  ctx.roundRect(barX, barY, barWidth, barHeight, Math.max(0, cornerRadius - 1));
  ctx.fill();

  const healthThreshold = 1 - armor;
  const redHealthPercent = Math.min(hpPercent, healthThreshold);
  const redWidth = barWidth * redHealthPercent;
  const armorPercent = Math.max(0, hpPercent - healthThreshold);
  const whiteWidth = barWidth * armorPercent;

  if (redWidth > 0) {
    const hpGradient = ctx.createLinearGradient(
      barX,
      barY,
      barX,
      barY + barHeight
    );
    if (hpPercent > 0.5) {
      hpGradient.addColorStop(0, "#f87171");
      hpGradient.addColorStop(0.5, "#ef4444");
      hpGradient.addColorStop(1, "#dc2626");
    } else if (hpPercent > 0.25) {
      hpGradient.addColorStop(0, "#f87171");
      hpGradient.addColorStop(0.5, "#dc2626");
      hpGradient.addColorStop(1, "#b91c1c");
    } else {
      hpGradient.addColorStop(0, "#dc2626");
      hpGradient.addColorStop(0.5, "#b91c1c");
      hpGradient.addColorStop(1, "#991b1b");
    }
    ctx.fillStyle = hpGradient;
    ctx.beginPath();
    const leftRadius = Math.max(0, cornerRadius - 1);
    const rightRadius =
      whiteWidth > 0 ? 0 : hpPercent > 0.95 ? Math.max(0, cornerRadius - 1) : 0;
    ctx.roundRect(barX, barY, redWidth, barHeight, [
      leftRadius,
      rightRadius,
      rightRadius,
      leftRadius,
    ]);
    ctx.fill();

    const shineGrad = ctx.createLinearGradient(
      barX,
      barY,
      barX,
      barY + barHeight * 0.4
    );
    shineGrad.addColorStop(0, "rgba(255, 255, 255, 0.25)");
    shineGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = shineGrad;
    ctx.beginPath();
    ctx.roundRect(barX, barY, redWidth, barHeight * 0.4, [leftRadius, 0, 0, 0]);
    ctx.fill();
  }

  if (whiteWidth > 0) {
    const armorStartX = barX + redWidth;
    const armorGrad = ctx.createLinearGradient(
      armorStartX,
      barY,
      armorStartX,
      barY + barHeight
    );
    armorGrad.addColorStop(0, "#f5f5f4");
    armorGrad.addColorStop(0.3, "#e7e5e4");
    armorGrad.addColorStop(0.5, "#d6d3d1");
    armorGrad.addColorStop(0.7, "#a8a29e");
    armorGrad.addColorStop(1, "#78716c");
    ctx.fillStyle = armorGrad;
    ctx.beginPath();
    const rightRadius = hpPercent > 0.95 ? Math.max(0, cornerRadius - 1) : 0;
    ctx.roundRect(armorStartX, barY, whiteWidth, barHeight, [
      0,
      rightRadius,
      rightRadius,
      0,
    ]);
    ctx.fill();

    const armorShine = ctx.createLinearGradient(
      armorStartX,
      barY,
      armorStartX,
      barY + barHeight * 0.4
    );
    armorShine.addColorStop(0, "rgba(255, 255, 255, 0.6)");
    armorShine.addColorStop(1, "rgba(255, 255, 255, 0.1)");
    ctx.fillStyle = armorShine;
    ctx.beginPath();
    ctx.roundRect(armorStartX, barY, whiteWidth, barHeight * 0.4, [
      0,
      rightRadius,
      0,
      0,
    ]);
    ctx.fill();

    ctx.strokeStyle = "rgba(0, 0, 0, 0.3)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(armorStartX, barY);
    ctx.lineTo(armorStartX, barY + barHeight);
    ctx.stroke();
  }

  ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(barX - 1, barY - 1, barWidth + 2, barHeight + 2, cornerRadius);
  ctx.stroke();
}
