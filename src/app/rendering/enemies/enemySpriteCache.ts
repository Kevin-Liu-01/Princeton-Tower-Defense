import type { EnemyType, MapTheme } from "../../types";
import { usesMobileRenderBudget } from "../deviceProfile";
import {
  getScenePressure,
  getEffectiveShadowBlur,
  interceptShadows,
} from "../performance";
import { discardPose, nextPose, preparePose } from "../poseQueue";
import { clearHealthBars } from "./healthBar";

interface CachedSprite {
  alternateKey?: string;
  canvas: HTMLCanvasElement;
  bitmap?: ImageBitmap;
  context: CanvasRenderingContext2D;
  frame: number;
  phase: number;
  lastUse: number;
  action?: string;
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
const FIRST_SWING = 14;
const swingPhase = (pose: number) => (pose * 0.618_034) % 1;
let cachedPixels = 0;
let nextPhase = 0;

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
  pulseScale = 1,
  dpr?: number,
  action?: string,
  prepare?: "rider" | "enemy",
  nextSwingTime?: number
): void {
  // Gameplay already knows the backing scale; avoid reading a DOMMatrix per unit.
  if (dpr === undefined) {
    const transform = ctx.getTransform();
    dpr =
      Math.round((Math.hypot(transform.a, transform.b) / pulseScale) * 1000) /
      1000;
  }
  const resolution = Math.min(2, Math.max(1, dpr));
  const busy = getScenePressure().skipDecorativeEffects;
  const fps = !busy ? ANIMATION_FPS : action === undefined ? 12 : 24;
  const desktopEnemy = prepare === "enemy" && busy && !usesMobileRenderBudget();
  const variant = `${type}:${size}:${zoom}:${region}:${resolution}:${getEffectiveShadowBlur(1)}:${fps}`;
  const key = `${variant}:${pose}`;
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
      if (oldest.lastUse === time) {
        drawSprite(ctx, x, y, time);
        return;
      }
      cachedPixels -= oldest.pixels;
      discardPose(oldestKey);
      if (oldest.alternateKey) {
        discardPose(oldest.alternateKey);
      }
      oldest.bitmap?.close();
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
    sprite = {
      alternateKey:
        prepare === "rider" || (desktopEnemy && pose === FIRST_SWING)
          ? key + ":odd"
          : undefined,
      canvas,
      context,
      frame: -1,
      padding,
      pixels,
      phase: prepare === "enemy" && pose ? swingPhase(pose) : nextPhase,
      lastUse: -1,
    };
    // Spread expensive pose refreshes across display frames instead of
    // repainting every variant in a wave on the same 12 Hz tick.
    nextPhase = (nextPhase + 0.618_034) % 1;
    cachedPixels += pixels;
  }

  // Keep frequently drawn variants resident as types enter and leave the wave.
  if (sprite.lastUse !== time) {
    sprite.lastUse = time;
    cache.delete(key);
    cache.set(key, sprite);
  }
  const phase = busy ? sprite.phase : 0;
  const frame = Math.floor(time * fps + phase);
  if (sprite.frame !== frame || sprite.action !== action) {
    // Separate even and odd ticks so speculative wind-ups cannot displace
    // the current pose. Target direction and impact stay on the main canvas.
    const ahead = sprite.alternateKey ? 2 : 1;
    sprite.bitmap?.close();
    sprite.bitmap =
      prepare && getScenePressure().forceShadowsOff
        ? nextPose(
            sprite.alternateKey && frame % 2 ? sprite.alternateKey : key,
            frame,
            (frame + ahead - phase) / fps,
            sprite.canvas.width,
            resolution,
            prepare === "enemy"
              ? {
                  kind: "enemy",
                  type: type as EnemyType,
                  region: region as MapTheme,
                  size,
                  zoom,
                  pose,
                  center: sprite.padding,
                }
              : { kind: "rider", type, size, zoom, center: sprite.padding },
            ahead
          )
        : undefined;
    if (!sprite.bitmap) {
      sprite.context.clearRect(
        0,
        0,
        sprite.canvas.width / resolution,
        sprite.canvas.height / resolution
      );
      sprite.context.save();
      drawSprite(
        sprite.context,
        sprite.padding,
        sprite.padding,
        busy ? time : frame / fps
      );
      sprite.context.restore();
    }
    sprite.frame = frame;
    sprite.action = action;
    // Idle enemies have no attack timestamp yet. Warm the opening pose for
    // the next body tick, but only for types that have actually attacked.
    const opening = desktopEnemy && pose === 0;
    if (
      prepare === "enemy" &&
      (opening || (nextSwingTime !== undefined && pose > 2)) &&
      getScenePressure().forceShadowsOff
    ) {
      const next = opening ? FIRST_SWING : pose - 2;
      const nextKey = `${variant}:${next}`;
      const phaseOffset = swingPhase(next);
      // Leave at least half a body tick for speculative work. A known
      // swing, in contrast, must land on its actual animation boundary.
      const nextFrame =
        nextSwingTime === undefined
          ? Math.ceil(time * fps + phaseOffset + 0.5)
          : Math.floor(nextSwingTime * fps + phaseOffset);
      const nextTime = nextSwingTime ?? (nextFrame - phaseOffset) / fps;
      const target = cache.get(nextKey);
      if (
        (!opening || (target && time - target.lastUse < 3)) &&
        target?.frame !== nextFrame
      ) {
        preparePose(
          target?.alternateKey && nextFrame % 2 ? target.alternateKey : nextKey,
          nextFrame,
          nextTime,
          sprite.canvas.width,
          resolution,
          {
            kind: "enemy",
            type: type as EnemyType,
            region: region as MapTheme,
            size,
            zoom,
            pose: next,
            center: sprite.padding,
          }
        );
      }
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
  for (const [key, sprite] of cache) {
    discardPose(key);
    if (sprite.alternateKey) {
      discardPose(sprite.alternateKey);
    }
    sprite.bitmap?.close();
    sprite.canvas.width = 1;
    sprite.canvas.height = 1;
  }
  clearHealthBars();
  cache.clear();
  cachedPixels = 0;
  nextPhase = 0;
}
