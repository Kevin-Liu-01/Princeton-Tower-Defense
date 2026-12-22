import { ISO_Y_RATIO } from "../../constants/isometric";
import { Iso } from "../towers/isometricSolids";
import type { Point } from "../towers/isometricSolids";
import type { RockPalette, RegionRockConfig } from "./rockPalettes";
function drawMossPatches(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  pal: RockPalette
): void {
  ctx.globalAlpha = 0.55;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.ellipse(x - 3 * s, y - 5 * s, 4 * s, 2 * s, 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.accentAlt;
  ctx.beginPath();
  ctx.ellipse(x + 5 * s, y - 2 * s, 3 * s, 1.5 * s, -0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawFrostPatches(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  pal: RockPalette
): void {
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.ellipse(x - 2 * s, y - 13 * s, 5 * s, 2 * s, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.accentAlt;
  ctx.beginPath();
  ctx.ellipse(x + 4 * s, y - 10 * s, 3.5 * s, 1.5 * s, -0.15, 0, Math.PI * 2);
  ctx.fill();
  // Sparkle dots
  ctx.globalAlpha = 0.7;
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(x - 1 * s, y - 14 * s, 0.8 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x + 5 * s, y - 11 * s, 0.6 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawLavaCracks(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  pal: RockPalette,
  time: number
): void {
  const pulse = 0.6 + 0.4 * Math.sin(time * 1.8);
  ctx.globalAlpha = 0.7 * pulse;
  ctx.strokeStyle = pal.accent;
  ctx.lineWidth = 1.6 * s;
  ctx.shadowColor = pal.accent;
  ctx.shadowBlur = 6 * s;
  ctx.beginPath();
  ctx.moveTo(x - 4 * s, y - 10 * s);
  ctx.lineTo(x - 2 * s, y - 5 * s);
  ctx.lineTo(x - 5 * s, y - 1 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x + 3 * s, y - 9 * s);
  ctx.lineTo(x + 5 * s, y - 3 * s);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.shadowColor = "transparent";
  // Hot spots at crack intersections
  ctx.globalAlpha = 0.5 * pulse;
  ctx.fillStyle = pal.accentAlt;
  ctx.beginPath();
  ctx.arc(x - 2 * s, y - 5 * s, 1.5 * s, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawSlimePatches(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  pal: RockPalette
): void {
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.ellipse(x - 4 * s, y - 3 * s, 5 * s, 2.5 * s, 0.25, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = pal.accentAlt;
  ctx.beginPath();
  ctx.ellipse(x + 3 * s, y - 7 * s, 3 * s, 1.8 * s, -0.3, 0, Math.PI * 2);
  ctx.fill();
  // Drip highlight
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = "#90c070";
  ctx.beginPath();
  ctx.ellipse(x - 3 * s, y + 1 * s, 2 * s, 3.5 * s, 0.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

function drawSandWear(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  pal: RockPalette
): void {
  ctx.globalAlpha = 0.35;
  ctx.fillStyle = pal.accent;
  ctx.beginPath();
  ctx.ellipse(x - 1 * s, y + 3 * s, 10 * s, 3 * s, 0.05, 0, Math.PI * 2);
  ctx.fill();
  // Wind-worn streaks on face
  ctx.globalAlpha = 0.2;
  ctx.strokeStyle = pal.accentAlt;
  ctx.lineWidth = 1.2 * s;
  ctx.beginPath();
  ctx.moveTo(x - 8 * s, y - 4 * s);
  ctx.lineTo(x - 2 * s, y - 5 * s);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - 6 * s, y - 1 * s);
  ctx.lineTo(x + 2 * s, y - 2 * s);
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawAccent(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  pal: RockPalette,
  config: RegionRockConfig,
  time: number
): void {
  switch (config.accentType) {
    case "moss": {
      drawMossPatches(ctx, x, y, s, pal);
      break;
    }
    case "frost": {
      drawFrostPatches(ctx, x, y, s, pal);
      break;
    }
    case "lava": {
      drawLavaCracks(ctx, x, y, s, pal, time);
      break;
    }
    case "slime": {
      drawSlimePatches(ctx, x, y, s, pal);
      break;
    }
    case "sand": {
      drawSandWear(ctx, x, y, s, pal);
      break;
    }
  }
}

function crag(p: Iso, pal: RockPalette, h: number, w: number, lean: number) {
  const low: Point[] = [
    [-w, -2],
    [-w * 0.69, w * 0.33],
    [w * 0.18, w * ISO_Y_RATIO],
    [w * 0.81, w * 0.26],
    [w, 0],
  ];
  const cap: Point[] = low.map(([x, y], i) => [
    x * 0.67 + lean,
    y * 0.65 - h + (i % 2) * 2,
  ]);
  p.poly([...low, ...[...cap].toReversed()], pal.dark);
  for (let i = 0; i < 4; i++) {
    const a = low[i],
      b = low[i + 1],
      c = cap[i + 1],
      d = cap[i];
    p.poly([a, b, c, d], [pal.mid, pal.base, pal.dark, pal.base][i]);
    p.poly([a, c, d], i > 1 ? "#120d2828" : "#fff1c72b");
    p.line([d, c], pal.light, 1);
  }
  p.poly(
    [...cap, [w * 0.4 + lean, -h - 4], [lean - w * 0.15, -h - 6]],
    pal.light
  );
  p.line(
    [cap[2], [cap[2][0] - 2, cap[2][1] + 4], [cap[2][0] + 1, cap[2][1] + 6]],
    pal.dark,
    0.9
  );
}
function outcrop(variant: number) {
  return (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    s: number,
    pal: RockPalette,
    config: RegionRockConfig,
    time: number
  ) => {
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s, s);
    const p = new Iso(ctx),
      h = [15, 9, 25][variant];
    p.oval(3, 3, 19, 19 * ISO_Y_RATIO, "#18161b57");
    crag(p, pal, h, variant === 2 ? 11 : 16, variant === 1 ? -2 : 3);
    const capOffset =
      config.accentType === "frost" ? 9 : config.accentType === "lava" ? 10 : 2;
    drawAccent(ctx, 1, -h + capOffset, 0.82, pal, config, time);
    ctx.translate(-11, 4);
    crag(p, pal, 6, 6, 0);
    ctx.translate(19, 2);
    crag(p, pal, 4, 5, -1);
    ctx.restore();
  };
}
export const drawBoulderRock = outcrop(0);
export const drawSlabRock = outcrop(1);
export const drawSpireRock = outcrop(2);
