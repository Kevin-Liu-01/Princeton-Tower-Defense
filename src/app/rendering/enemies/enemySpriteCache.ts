import type { EnemyType, MapTheme } from "../../types";
import {
  getScenePressure,
  getEffectiveShadowBlur,
  interceptShadows,
} from "../performance";
import { discardPose, nextPose, preparePose } from "../poseQueue";
import { clearHealthBars } from "./healthBar";

interface CachedSprite {
  slots?: string[];
  canvas: HTMLCanvasElement;
  bitmap?: ImageBitmap;
  context: CanvasRenderingContext2D;
  lastUse: number;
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
const DISPLAY_HZ = 60;
const LOOKAHEAD = 3;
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
  attackStart = 0,
  pulseScale = 1,
  dpr?: number,
  prepare?: "rider" | "enemy"
): void {
  // Gameplay already knows the backing scale; avoid reading a DOMMatrix per unit.
  if (dpr === undefined) {
    const transform = ctx.getTransform();
    dpr =
      Math.round((Math.hypot(transform.a, transform.b) / pulseScale) * 1000) /
      1000;
  }
  const resolution = Math.min(2, Math.max(1, dpr));
  // Only enemies that started a swing together can share its body.
  const key = `${type}:${size}:${zoom}:${region}:${resolution}:${getEffectiveShadowBlur(1)}:${attackStart}`;
  let sprite = cache.get(key);

  if (!sprite) {
    const padding = enemySpritePadding(type, size);
    const side = Math.ceil(padding * 2 * resolution);
    const pixels = side * side;
    if (pixels > MAX_PIXELS || side <= 0) {
      drawSprite(ctx, x, y, time);
      return;
    }
    let reusable: HTMLCanvasElement | undefined;
    while (cache.size >= MAX_ENTRIES || cachedPixels + pixels > MAX_PIXELS) {
      const oldestEntry = cache.entries().next().value;
      if (!oldestEntry) {
        break;
      }
      const [oldestKey, oldest] = oldestEntry;
      // A busy frame can exceed the budget. Never churn the entire cache
      // to make room for a one-off attack or a zoomed-in boss.
      if (oldest.lastUse === time) {
        drawSprite(ctx, x, y, time);
        return;
      }
      cachedPixels -= oldest.pixels;
      oldest.slots?.forEach(discardPose);

      oldest.bitmap?.close();
      // An expired swing often has exactly the backing store we need.
      if (!reusable && oldest.canvas.width === side) {
        reusable = oldest.canvas;
      } else {
        oldest.canvas.width = 1;
        oldest.canvas.height = 1;
      }
      cache.delete(oldestKey);
    }
    const canvas = reusable ?? document.createElement("canvas");
    if (!reusable) {
      canvas.width = side;
      canvas.height = side;
    }
    const context = canvas.getContext("2d");
    if (!context) {
      drawSprite(ctx, x, y, time);
      return;
    }
    interceptShadows(context);
    context.setTransform(resolution, 0, 0, resolution, 0, 0);
    sprite = {
      slots: prepare
        ? Array.from({ length: LOOKAHEAD }, (_, index) => key + ":" + index)
        : undefined,
      canvas,
      context,
      padding,
      pixels,
      lastUse: -1,
    };
    cachedPixels += pixels;
  }

  // Keep frequently drawn variants resident as types enter and leave the wave.
  if (sprite.lastUse !== time) {
    const previousTime = sprite.lastUse;
    sprite.lastUse = time;
    cache.delete(key);
    cache.set(key, sprite);

    // The display clock only selects a worker prediction. Never hold a pose
    // across renders, even when two frames land in the same clock slot.
    sprite.bitmap?.close();
    sprite.bitmap = undefined;
    if (prepare && sprite.slots && getScenePressure().forceShadowsOff) {
      const frame = Math.round(time * DISPLAY_HZ);
      const { slots } = sprite;
      const art =
        prepare === "enemy"
          ? {
              kind: "enemy" as const,
              type: type as EnemyType,
              region: region as MapTheme,
              size,
              zoom,
              attackStart,
              center: sprite.padding,
            }
          : {
              kind: "rider" as const,
              type,
              size,
              zoom,
              center: sprite.padding,
            };
      // Fill only the missing ticks after a skip. At steady state we
      // consume the current pose and queue just one replacement.
      const elapsed = frame - Math.round(previousTime * DISPLAY_HZ);
      for (let i = Math.max(1, LOOKAHEAD + 1 - elapsed); i < LOOKAHEAD; i++) {
        preparePose(
          slots[(frame + i) % LOOKAHEAD],
          frame + i,
          time + i / DISPLAY_HZ,
          sprite.canvas.width,
          resolution,
          art
        );
      }
      sprite.bitmap = nextPose(
        slots[frame % LOOKAHEAD],
        frame,
        time + LOOKAHEAD / DISPLAY_HZ,
        sprite.canvas.width,
        resolution,
        art,
        LOOKAHEAD
      );
    }
    if (!sprite.bitmap) {
      sprite.context.clearRect(
        0,
        0,
        sprite.canvas.width / resolution,
        sprite.canvas.height / resolution
      );
      sprite.context.save();
      drawSprite(sprite.context, sprite.padding, sprite.padding, time);
      sprite.context.restore();
    }
  }
  ctx.drawImage(
    sprite.bitmap ?? sprite.canvas,
    x - sprite.padding,
    y - sprite.padding,
    sprite.canvas.width / resolution,
    sprite.canvas.height / resolution
  );
}

export const drawCachedEnemySprite = drawCachedUnitBody;

export function clearEnemySpriteCache(): void {
  for (const sprite of cache.values()) {
    sprite.slots?.forEach(discardPose);
    sprite.bitmap?.close();
    sprite.canvas.width = 1;
    sprite.canvas.height = 1;
  }
  clearHealthBars();
  cache.clear();
  cachedPixels = 0;
}
