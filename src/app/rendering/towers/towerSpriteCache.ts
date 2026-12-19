import type { Tower } from "../../types";
import {
  getEffectiveShadowBlur,
  getScenePressure,
  interceptShadows,
} from "../performance";

interface CachedTowerSprite {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  frame: number;
  portalOffset?: number;
  orbOffset?: number;
  lastAttack?: number;
  lastRotation?: number;
  lastUse?: number;
  cx: number;
  cy: number;
  width: number;
  height: number;
  pixels: number;
}

const cache = new Map<string, CachedTowerSprite>();
const MAX_ENTRIES = 64;
const MAX_PIXELS = 8 * 1024 * 1024; // 32 MiB of retained RGBA artwork.
const ANIMATION_FPS = 30;
let cachedPixels = 0;
const CACHEABLE_TYPES = new Set(["library", "club", "station", "mortar"]);

/** Cache idle bodies only: attacks, spawn markers and targeting stay live. */
export function canCacheTowerSprite(tower: Tower, now: number): boolean {
  if (!CACHEABLE_TYPES.has(tower.type)) {
    return false;
  }
  // Arch rendering writes a screen-space portal anchor used by projectiles.
  const attackAge = now - tower.lastAttack;
  return (
    !(attackAge >= 0 && attackAge < 700) &&
    !(tower.spawnEffect && tower.spawnEffect > 0) &&
    !tower.selected &&
    !tower.showSpawnMarkers
  );
}

/** Exact zoom/resolution identity prevents size jumps and blurry Retina artwork. */
export function drawCachedTowerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  type: string,
  level: number,
  upgrade: string | undefined,
  rotation: number,
  zoom: number,
  time: number,
  drawTower: (offCtx: CanvasRenderingContext2D, cx: number, cy: number) => void,
  visualVariant = "",
  activeTower?: Tower
): void {
  const transform = ctx.getTransform();
  const resolution = Math.min(
    2,
    Math.max(
      1,
      Math.hypot(transform.a, transform.b),
      Math.hypot(transform.c, transform.d)
    )
  );
  // One slot per active gun, not one bitmap for each aim angle. Sample
  // recoil on the opening frame and spread idle animation across frames.
  const identity = activeTower ? activeTower.id : rotation;
  const key = `${type}:${level}:${upgrade ?? ""}:${identity}:${zoom}:${resolution}:${getEffectiveShadowBlur(1)}:${getScenePressure().skipDecorativeEffects}:${visualVariant}`;
  const slice = Math.floor(time * 60);
  const frame = activeTower
    ? Math.floor(
        time *
          (activeTower.type === "cannon" || activeTower.type === "mortar"
            ? 12
            : 7) +
          ((activeTower.pos.x * 0.37 + activeTower.pos.y * 0.71) % 1)
      )
    : Math.floor(time * ANIMATION_FPS);
  let sprite = cache.get(key);
  if (!sprite) {
    // Includes tall spires, wide upgrade models, smoke and ground effects.
    const cx = Math.ceil(128 * zoom);
    const cy = Math.ceil(224 * zoom);
    const width = cx * 2;
    const height = cy + Math.ceil(96 * zoom);
    const pixelWidth = Math.ceil(width * resolution);
    const pixelHeight = Math.ceil(height * resolution);
    const pixels = pixelWidth * pixelHeight;
    if (pixels > MAX_PIXELS || pixels <= 0) {
      drawTower(ctx, x, y);
      return;
    }
    while (cache.size >= MAX_ENTRIES || cachedPixels + pixels > MAX_PIXELS) {
      const oldest = cache.entries().next().value;
      if (!oldest) {
        break;
      }
      if (activeTower && oldest[1].lastUse === slice) {
        drawTower(ctx, x, y);
        return;
      }
      releaseSprite(oldest[1]);
      cache.delete(oldest[0]);
    }
    const canvas = document.createElement("canvas");
    canvas.width = pixelWidth;
    canvas.height = pixelHeight;
    const context = canvas.getContext("2d");
    if (!context) {
      drawTower(ctx, x, y);
      return;
    }
    interceptShadows(context);
    context.setTransform(resolution, 0, 0, resolution, 0, 0);
    sprite = {
      canvas,
      context,
      frame: -1,
      cx,
      cy,
      width: pixelWidth / resolution,
      height: pixelHeight / resolution,
      pixels,
    };
    cachedPixels += pixels;
  }
  sprite.lastUse = slice;
  cache.delete(key);
  cache.set(key, sprite);
  const aimed = activeTower && (type === "cannon" || type === "mortar");
  const changedAim =
    aimed && Math.abs((sprite.lastRotation ?? 0) - rotation) > 0.12;
  if (
    sprite.frame !== frame ||
    sprite.lastAttack !== activeTower?.lastAttack ||
    changedAim
  ) {
    sprite.lastRotation = rotation;
    sprite.context.clearRect(0, 0, sprite.width, sprite.height);
    sprite.context.save();
    drawTower(sprite.context, sprite.cx, sprite.cy);
    sprite.context.restore();
    sprite.frame = frame;
    if (activeTower) {
      sprite.lastAttack = activeTower.lastAttack;
      if (activeTower._portalScreenY !== undefined) {
        sprite.portalOffset = activeTower._portalScreenY - sprite.cy;
      }
      if (activeTower._orbScreenY !== undefined) {
        sprite.orbOffset = activeTower._orbScreenY - sprite.cy;
      }
    }
  }
  // Beam renderers must see this frame's camera space even on cache hits.
  if (activeTower) {
    if (sprite.portalOffset !== undefined) {
      activeTower._portalScreenY = y + sprite.portalOffset;
    }
    if (sprite.orbOffset !== undefined) {
      activeTower._orbScreenY = y + sprite.orbOffset;
    }
  }
  ctx.drawImage(
    sprite.canvas,
    x - sprite.cx,
    y - sprite.cy,
    sprite.width,
    sprite.height
  );
}

function releaseSprite(sprite: CachedTowerSprite): void {
  cachedPixels -= sprite.pixels;
  sprite.canvas.width = 1;
  sprite.canvas.height = 1;
}

export function clearTowerSpriteCache(): void {
  for (const sprite of cache.values()) {
    releaseSprite(sprite);
  }
  cache.clear();
  cachedPixels = 0;
}
