import { HEDGE_PALETTES, HEDGE_FLOWER_PALETTES } from "./foliagePalettes";
export {
  drawTree,
  drawBush,
  drawPine,
  drawSwampTree,
  drawCharredTree,
} from "./woodland";
function traceOrganicEllipse(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  seed: number,
  bumpiness: number = 0.12,
  rotation: number = 0
): void {
  const pts = 28;
  ctx.beginPath();
  for (let i = 0; i <= pts; i++) {
    const ang = (i / pts) * Math.PI * 2;
    const n1 = Math.sin(ang * 3 + seed) * bumpiness;
    const n2 = Math.sin(ang * 5 + seed * 2.3) * bumpiness * 0.5;
    const n3 = Math.sin(ang * 7 + seed * 4.1) * bumpiness * 0.25;
    const variation = 1 + n1 + n2 + n3;
    const lx = Math.cos(ang) * rx * variation;
    const ly = Math.sin(ang) * ry * variation;
    const px = cx + lx * Math.cos(rotation) - ly * Math.sin(rotation);
    const py = cy + lx * Math.sin(rotation) + ly * Math.cos(rotation);
    if (i === 0) {
      ctx.moveTo(px, py);
    } else {
      ctx.lineTo(px, py);
    }
  }
  ctx.closePath();
}

function drawLeafMark(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  size: number,
  angle: number
): void {
  ctx.beginPath();
  ctx.ellipse(cx, cy, size * 1.6, size * 0.5, angle, 0, Math.PI * 2);
  ctx.fill();
}

export function drawHedge(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  s: number,
  variant: number,
  decorX: number,
  decorY: number
): void {
  const hp = HEDGE_PALETTES[variant % HEDGE_PALETTES.length];
  const hSeed = decorX * 73 + decorY * 41;

  const wMul = 1 + Math.sin(hSeed * 0.13) * 0.08;
  const hMul = 1 + Math.cos(hSeed * 0.17) * 0.06;
  const hw = 22 * s * wMul;
  const hd = 10 * s;
  const hh = 20 * s * hMul;

  ctx.fillStyle = "rgba(0,0,0,0.22)";
  ctx.beginPath();
  ctx.ellipse(x + 3 * s, y + 5 * s, hw * 0.6, hd * 0.55, 0.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = hp.stem;
  ctx.fillRect(x - 3 * s, y - 2 * s, 2 * s, 4 * s);
  ctx.fillRect(x + 2 * s, y - 1 * s, 1.5 * s, 3 * s);
  ctx.fillStyle = hp.stemDark;
  ctx.fillRect(x - hw * 0.2, y - 1 * s, 1.5 * s, 3 * s);

  // Left face (shadow side) — organic curved silhouette
  ctx.fillStyle = hp.shadowFace;
  ctx.beginPath();
  ctx.moveTo(x - hw * 0.48, y + 1 * s);
  ctx.lineTo(x - hw * 0.5, y - hh * 0.15);
  ctx.quadraticCurveTo(
    x - hw * 0.46,
    y - hh * 0.6,
    x - hw * 0.28,
    y - hh * 0.82
  );
  ctx.quadraticCurveTo(
    x - hw * 0.1,
    y - hh * 0.98,
    x,
    y - hh * 0.88 + hd * 0.35
  );
  ctx.lineTo(x, y + hd * 0.45);
  ctx.closePath();
  ctx.fill();

  // Right face (lit side)
  const rfG = ctx.createLinearGradient(x, y, x + hw * 0.5, y);
  rfG.addColorStop(0, hp.litFace);
  rfG.addColorStop(1, hp.litFaceEdge);
  ctx.fillStyle = rfG;
  ctx.beginPath();
  ctx.moveTo(x + hw * 0.48, y + 1 * s);
  ctx.lineTo(x + hw * 0.5, y - hh * 0.15);
  ctx.quadraticCurveTo(
    x + hw * 0.46,
    y - hh * 0.55,
    x + hw * 0.28,
    y - hh * 0.78
  );
  ctx.quadraticCurveTo(
    x + hw * 0.1,
    y - hh * 0.92,
    x,
    y - hh * 0.88 + hd * 0.35
  );
  ctx.lineTo(x, y + hd * 0.45);
  ctx.closePath();
  ctx.fill();

  // Top surface — rounded elliptical crown
  const topG = ctx.createRadialGradient(
    x - 2 * s,
    y - hh * 0.88,
    0,
    x,
    y - hh * 0.85,
    hw * 0.45
  );
  topG.addColorStop(0, hp.topBright);
  topG.addColorStop(0.5, hp.topMid);
  topG.addColorStop(1, hp.topDark);
  ctx.fillStyle = topG;
  ctx.beginPath();
  ctx.ellipse(x, y - hh * 0.85, hw * 0.44, hd * 0.42, 0, 0, Math.PI * 2);
  ctx.fill();

  // Layered leaf clusters on left face
  for (let i = 0; i < 14; i++) {
    const lx = x - hw * 0.33 + Math.sin(hSeed + i * 2.7) * hw * 0.14;
    const ly =
      y - hh * 0.1 - i * hh * 0.052 + Math.cos(hSeed + i * 1.9) * 1.5 * s;
    const lr = (2.8 + Math.sin(hSeed + i * 3.1) * 0.9) * s;
    ctx.fillStyle = hp.leftLeaf[i % 4];
    traceOrganicEllipse(
      ctx,
      lx,
      ly,
      lr * 1.4,
      lr * 0.85,
      hSeed + i * 7,
      0.16,
      0.3 * ((i % 5) - 2)
    );
    ctx.fill();
  }

  // Layered leaf clusters on right face
  for (let i = 0; i < 14; i++) {
    const rx = x + hw * 0.33 + Math.sin(hSeed + i * 2.3) * hw * 0.11;
    const ry =
      y - hh * 0.1 - i * hh * 0.052 + Math.cos(hSeed + i * 1.7) * 1.5 * s;
    const rr = (2.8 + Math.sin(hSeed + i * 2.9) * 0.9) * s;
    ctx.fillStyle = hp.rightLeaf[i % 4];
    traceOrganicEllipse(
      ctx,
      rx,
      ry,
      rr * 1.4,
      rr * 0.85,
      hSeed + i * 9,
      0.16,
      -0.3 * ((i % 5) - 2)
    );
    ctx.fill();
  }

  // Top crown leaf clusters
  for (let i = 0; i < 10; i++) {
    const angle = (i / 10) * Math.PI * 2;
    const dist = hw * 0.26 + Math.sin(hSeed + i * 3.7) * 2 * s;
    const tx = x + Math.cos(angle) * dist;
    const ty = y - hh * 0.85 + Math.sin(angle) * hd * 0.24;
    const tr = (3.2 + Math.sin(hSeed + i * 4.1) * 1.2) * s;
    ctx.fillStyle = hp.topLeaf[i % 3];
    traceOrganicEllipse(ctx, tx, ty, tr, tr * 0.75, hSeed + i * 13, 0.15);
    ctx.fill();
  }

  // Highlight clusters on top-right (sun-facing)
  ctx.globalAlpha = 0.4;
  for (let i = 0; i < 6; i++) {
    const hlx = x + hw * 0.08 + Math.sin(hSeed + i * 5.3) * hw * 0.2;
    const hly = y - hh * 0.88 + Math.cos(hSeed + i * 3.3) * hd * 0.14;
    ctx.fillStyle = hp.highlight;
    traceOrganicEllipse(
      ctx,
      hlx,
      hly,
      (2.2 + Math.sin(hSeed + i * 2.1)) * s,
      (1.6 + Math.sin(hSeed + i * 2.1) * 0.5) * s,
      hSeed + i * 17,
      0.14
    );
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Subtle dark leaf edges
  ctx.fillStyle = "rgba(15,50,15,0.25)";
  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * Math.PI * 2;
    const ex = x + Math.cos(angle) * hw * 0.4;
    const ey = y - hh * 0.85 + Math.sin(angle) * hd * 0.36;
    ctx.beginPath();
    ctx.arc(ex, ey, 1.8 * s, angle - 0.5, angle + 0.5);
    ctx.fill();
  }

  // Leaf texture marks on faces
  ctx.globalAlpha = 0.35;
  for (let i = 0; i < 8; i++) {
    const side = i < 4 ? -1 : 1;
    const faceX = x + side * hw * 0.28 + Math.sin(hSeed + i * 2.9) * hw * 0.08;
    const faceY = y - hh * 0.15 - (i % 4) * hh * 0.16;
    ctx.fillStyle = side < 0 ? hp.leftLeaf[i % 4] : hp.rightLeaf[i % 4];
    drawLeafMark(
      ctx,
      faceX,
      faceY,
      1.2 * s,
      side * 0.4 + Math.sin(hSeed + i * 1.7) * 0.3
    );
  }
  ctx.globalAlpha = 1;

  // Flowers integrated into foliage (even variants)
  if (variant % 2 === 0) {
    const flwC = HEDGE_FLOWER_PALETTES[variant % HEDGE_FLOWER_PALETTES.length];
    for (let f = 0; f < 7; f++) {
      const fx = x + Math.sin(hSeed + f * 4.7) * hw * 0.32;
      const fy =
        y - hh * 0.2 - f * hh * 0.09 + Math.cos(hSeed + f * 3.1) * 2 * s;
      ctx.fillStyle = flwC[f % flwC.length];
      for (let p = 0; p < 5; p++) {
        const pa = (p / 5) * Math.PI * 2 + hSeed * 0.01;
        ctx.beginPath();
        ctx.ellipse(
          fx + Math.cos(pa) * 1.3 * s,
          fy + Math.sin(pa) * 0.8 * s,
          1.2 * s,
          0.55 * s,
          pa,
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
      ctx.fillStyle = "#ffd740";
      ctx.beginPath();
      ctx.arc(fx, fy, 0.7 * s, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Bird perched on top (variant 1 or 3)
  if (variant % 4 === 1 || variant % 4 === 3) {
    const birdColors = ["#5a3a2a", "#3a4a6a", "#6a4a3a", "#4a5a3a"];
    const bx = x + 3 * s;
    const by = y - hh * 0.95;
    ctx.fillStyle = birdColors[variant % birdColors.length];
    ctx.beginPath();
    ctx.ellipse(bx, by, 2.5 * s, 1.5 * s, -0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bx + 2 * s, by - 1 * s, 1.2 * s, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffa000";
    ctx.beginPath();
    ctx.moveTo(bx + 3.2 * s, by - 1 * s);
    ctx.lineTo(bx + 4.5 * s, by - 0.8 * s);
    ctx.lineTo(bx + 3.2 * s, by - 0.5 * s);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = "#111";
    ctx.beginPath();
    ctx.arc(bx + 2.5 * s, by - 1.3 * s, 0.4 * s, 0, Math.PI * 2);
    ctx.fill();
  }
}
