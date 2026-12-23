import { ENEMY_DATA } from "../constants/enemies";
import { renderDecorationItem } from "./decorations/renderDecorationItem";
import { drawEnemySprite, enemyAttackPhase } from "./enemies/renderEnemy";
import {
  interceptShadows,
  refreshShadowCache,
  updateScenePressure,
} from "./performance";
import type { PoseRequest, PoseResult } from "./poseQueue";
import {
  drawArmor,
  drawMount as drawHorse,
  drawShield,
} from "./troops/cavalry";
import { drawHead, drawMount } from "./troops/centaur";
import { veteranLayers } from "./troops/stationVeterans";

const riderLayers = {
  ...veteranLayers,
  "defender:cavalry:mount": drawHorse,
  "defender:cavalry:armor": drawArmor,
  "defender:cavalry:shield": drawShield,
  "defender:centaur:mount": drawMount,
  "defender:centaur:head": drawHead,
};

const surfaces = new Map<number, OffscreenCanvas>();
let pixels = 0;
function surface(side: number) {
  let canvas = surfaces.get(side);
  if (!canvas) {
    while (pixels + side * side > 2 * 1024 * 1024) {
      const oldest = surfaces.keys().next().value;
      if (oldest === undefined) {
        break;
      }
      pixels -= oldest * oldest;
      surfaces.delete(oldest);
    }
    canvas = new OffscreenCanvas(side, side);
    surfaces.set(side, canvas);
    pixels += side * side;
  }
  return canvas;
}

// The queue is only used for pressure-managed sprites with shadows off.
updateScenePressure(300);
refreshShadowCache();
function paintPose(data: PoseRequest) {
  const { art, time, resolution, side, id } = data;
  const canvas = surface(side);
  // Sprite painters use just the common subset of the two Canvas2D APIs.
  // Avoid synchronizing the GPU for each tiny, frequently transferred bitmap.
  const ctx = canvas.getContext("2d", {
    willReadFrequently: true,
  }) as unknown as CanvasRenderingContext2D;
  interceptShadows(ctx);
  ctx.save();
  ctx.setTransform(resolution, 0, 0, resolution, 0, 0);
  if (art.kind === "enemy") {
    const enemy = ENEMY_DATA[art.type];
    drawEnemySprite(
      ctx,
      art.center,
      art.center,
      art.size,
      art.type,
      enemy.color,
      0,
      time,
      enemy.flying,
      art.zoom,
      enemyAttackPhase(time * 1000, art.attackStart),
      art.region
    );
  } else if (art.kind === "rider") {
    const paint = riderLayers[art.type as keyof typeof riderLayers];
    paint(ctx, art.center, art.center, art.size, time, art.zoom);
  } else {
    renderDecorationItem({ ...art.params, ctx, decorTime: time });
  }
  ctx.restore();
  return { id, bitmap: canvas.transferToImageBitmap() };
}

self.addEventListener("message", ({ data }: MessageEvent<PoseRequest[]>) => {
  // A burst can outlive its own presentation time. Acknowledge every job
  // to free its reservation, but don't rasterize art we already missed.
  for (let start = 0; start < data.length; start += 12) {
    const poses: PoseResult[] = [];
    const transfer: ImageBitmap[] = [];
    for (let i = start; i < Math.min(data.length, start + 12); i++) {
      const job = data[i];
      if (Date.now() > job.deadline) {
        poses.push({ id: job.id, pixels: job.side * job.side });
      } else {
        const pose = paintPose(job);
        poses.push(pose);
        transfer.push(pose.bitmap);
      }
    }
    self.postMessage(poses, { transfer });
  }
});
