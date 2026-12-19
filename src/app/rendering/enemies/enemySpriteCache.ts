import {
  getScenePressure,
  getEffectiveShadowBlur,
  interceptShadows,
} from "../performance";
import { clearHealthBars } from "./healthBar";

interface CachedSprite {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  frame: number;
  padding: number;
  pixels: number;
}

const cache = new Map<string, CachedSprite>();
// Preserve extra room for soft shadows and the widest animated boss poses.
export function enemySpritePadding(type: string, size: number): number {
  if (
    getEffectiveShadowBlur(1) > 0 ||
    type === "doom_herald" ||
    type === "will_o_wisp" ||
    type === "plaguebearer" ||
    type === "death_knight" ||
    type === "senior"
  ) {
    return Math.ceil(size * 4);
  }
  return Math.ceil(size * 2.75 + 2);
}

const MAX_ENTRIES = 96;
const MAX_PIXELS = 4 * 1024 * 1024; // 16 MiB of RGBA backing stores.
const ANIMATION_FPS = 30;
let cachedPixels = 0;

/**
 * Share matching body poses. World movement, facing, shadows, attack effects,
 * health bars and hit feedback are composited separately.
 * Each visual variant owns one reusable bitmap, not a history of time slices.
 */
// Defenders and enemies compete for the same bounded allocation. The
// namespace on defender keys prevents collisions with hostile unit types.
export function drawCachedUnitBody(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: string,
  size: number,
  zoom: number,
  time: number,
  region: string,
  drawSprite: (
    offCtx: CanvasRenderingContext2D,
    cx: number,
    cy: number,
    spriteTime: number
  ) => void,
  pose = 0,
  pulseScale = 1
): void {
  // Match the destination's backing resolution, including Retina canvases.
  const transform = ctx.getTransform();
  const resolution = Math.min(
    2,
    Math.max(
      1,
      Math.round((Math.hypot(transform.a, transform.b) / pulseScale) * 1000) /
        1000
    )
  );
  const key = `${type}:${pose}:${size}:${zoom}:${region}:${resolution}:${getEffectiveShadowBlur(1)}`;
  const fps = getScenePressure().skipDecorativeEffects ? 12 : ANIMATION_FPS;
  const frame = Math.floor(time * fps);
  let sprite = cache.get(key);

  if (!sprite) {
    const padding = enemySpritePadding(type, size);
    const side = Math.ceil(padding * 2 * resolution);
    const pixels = side * side;
    if (pixels > MAX_PIXELS || side <= 0) {
      drawSprite(ctx, x, y, time);
      return;
    }
    while (cache.size >= MAX_ENTRIES || cachedPixels + pixels > MAX_PIXELS) {
      const oldestEntry = cache.entries().next().value;
      if (!oldestEntry) {
        break;
      }
      const [oldestKey, oldest] = oldestEntry;
      // A busy frame can exceed the budget. Never churn the entire cache
      // to make room for a one-off attack or a zoomed-in boss.
      if (oldest.frame === frame) {
        drawSprite(ctx, x, y, time);
        return;
      }
      cachedPixels -= oldest.pixels;
      oldest.canvas.width = 1;
      oldest.canvas.height = 1;
      cache.delete(oldestKey);
    }
    const canvas = document.createElement("canvas");
    canvas.width = side;
    canvas.height = side;
    const context = canvas.getContext("2d");
    if (!context) {
      drawSprite(ctx, x, y, time);
      return;
    }
    interceptShadows(context);
    context.setTransform(resolution, 0, 0, resolution, 0, 0);
    sprite = { canvas, context, frame: -1, padding, pixels };
    cachedPixels += pixels;
  }

  // Keep frequently drawn variants resident as types enter and leave the wave.
  cache.delete(key);
  cache.set(key, sprite);
  if (sprite.frame !== frame) {
    sprite.context.clearRect(
      0,
      0,
      sprite.canvas.width / resolution,
      sprite.canvas.height / resolution
    );
    sprite.context.save();
    drawSprite(sprite.context, sprite.padding, sprite.padding, frame / fps);
    sprite.context.restore();
    sprite.frame = frame;
  }
  ctx.drawImage(
    sprite.canvas,
    x - sprite.padding,
    y - sprite.padding,
    sprite.canvas.width / resolution,
    sprite.canvas.height / resolution
  );
}

export const drawCachedEnemySprite = drawCachedUnitBody;

export function clearEnemySpriteCache(): void {
  for (const sprite of cache.values()) {
    sprite.canvas.width = 1;
    sprite.canvas.height = 1;
  }
  clearHealthBars();
  cache.clear();
  cachedPixels = 0;
}
