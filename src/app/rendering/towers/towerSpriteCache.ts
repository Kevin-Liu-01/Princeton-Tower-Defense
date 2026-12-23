import { POD_STAGGER_MS } from "../../constants/masterworkGeometry";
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
  cannonPose?: Tower["_cannonPose"];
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
const bases = new Map<string, HTMLCanvasElement>();
let baseScale = 0;
let baseResolution = 0;
const MAX_BASE_PIXELS = 2 * 1024 * 1024;

// Share masonry at the current camera scale. Retain at most 8 MiB;
// oversized close-ups use the vector path.
export function drawCachedBase(
  ctx: CanvasRenderingContext2D,
  position: { x: number; y: number },
  key: string,
  zoom: number,
  paint: (target: CanvasRenderingContext2D) => void
): boolean {
  if (typeof document === "undefined") {
    return false;
  }
  const resolution = ctx.getTransform().a;
  const scale = zoom * resolution;
  const x = Math.ceil(72 * scale);
  // The static Tesla crystal and its halo reach 149 units above the tile.
  const y = Math.ceil(152 * scale);
  const height = y + Math.ceil(46 * scale);
  const pixels = x * 2 * height;
  if (scale <= 0 || pixels * 14 > MAX_BASE_PIXELS) {
    return false;
  }
  if (scale !== baseScale || resolution !== baseResolution) {
    clearBases();
    baseScale = scale;
    baseResolution = resolution;
  }
  // Align blits to physical pixels. A fractional camera origin belongs
  // inside the vector transform, not in a second bilinear resampling.
  const px = position.x * resolution;
  const py = position.y * resolution;
  const left = Math.floor(px) - x;
  const top = Math.floor(py) - y;
  const dx = px - left;
  const dy = py - top;
  const variant = `${key}:${dx}:${dy}`;
  let canvas = bases.get(variant);
  if (canvas) {
    bases.delete(variant);
  } else {
    // All bases at this scale have identical dimensions. Recycle stale
    // camera positions so panning cannot permanently fill the cache.
    if ((bases.size + 1) * pixels > MAX_BASE_PIXELS) {
      const oldest = bases.entries().next().value;
      if (!oldest) {
        return false;
      }
      bases.delete(oldest[0]);
      canvas = oldest[1];
    } else {
      canvas = document.createElement("canvas");
      canvas.height = height;
    }
    canvas.width = x * 2;
    const target = canvas.getContext("2d");
    if (!target) {
      return false;
    }
    target.setTransform(scale, 0, 0, scale, dx, dy);
    target.lineJoin = "round";
    paint(target);
  }
  bases.set(variant, canvas);
  ctx.drawImage(
    canvas,
    left / resolution,
    top / resolution,
    canvas.width / resolution,
    height / resolution
  );
  return true;
}

function clearBases() {
  for (const base of bases.values()) {
    base.width = 1;
    base.height = 1;
  }
  bases.clear();
}
const MAX_ENTRIES = 64;
const MAX_PIXELS = 8 * 1024 * 1024; // 32 MiB of retained RGBA artwork.
const ANIMATION_FPS = 30;
let cachedPixels = 0;
const CACHEABLE_TYPES = new Set(["library", "club", "station", "mortar"]);

export function hasMovingTrain(tower: Tower): boolean {
  const progress = tower.trainAnimProgress ?? 0;
  return progress > 0 && progress < 1;
}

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
    !hasMovingTrain(tower) &&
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
  const aimed = type === "cannon" || type === "mortar";
  // Non-weapon masterworks depend only on branch and time. Their beam
  // origins are restored in camera space below, including on shared hits.
  const shared = activeTower?.capstone && upgrade && !aimed;
  const identity = shared
    ? "shared"
    : activeTower
      ? "id:" + activeTower.id
      : rotation;
  const lastAttack = shared ? undefined : activeTower?.lastAttack;
  const pressure = getScenePressure().skipDecorativeEffects;
  const key = `${type}:${level}:${upgrade ?? ""}:${identity}:${zoom}:${resolution}:${getEffectiveShadowBlur(1)}:${pressure}:${visualVariant}`;
  const slice = Math.floor(time * 60);
  const cycle = activeTower?.mortarCycleMs;
  const frame =
    cycle != null
      ? -2 - Math.floor(cycle / (POD_STAGGER_MS / (pressure ? 2 : 5)))
      : activeTower && pressure
        ? Math.floor(
            time * (aimed ? 12 : 7) +
              (shared
                ? ((type.codePointAt(1) ?? 0) * 0.37 +
                    (upgrade === "A" ? 0 : 0.5)) %
                  1
                : (activeTower.pos.x * 0.37 + activeTower.pos.y * 0.71) % 1)
          )
        : Math.floor(time * ANIMATION_FPS);
  let sprite = cache.get(key);
  if (!sprite) {
    // Masterworks don't draw the old ground effects or tall smoke plumes.
    // Leave room for a full turn, recoil and the highest animated pennant.
    const compact = activeTower?.capstone && upgrade;
    const cx = Math.ceil((compact ? 72 : 128) * zoom);
    const cy = Math.ceil((compact ? 174 : 224) * zoom);
    const width = cx * 2;
    const height = cy + Math.ceil((compact ? 46 : 96) * zoom);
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
  const delta = Math.abs(rotation - (sprite.lastRotation ?? 0)) % (2 * Math.PI);
  const changedAim =
    activeTower &&
    aimed &&
    Math.min(delta, 2 * Math.PI - delta) > (pressure ? 0.065 : 0.025);
  if (
    sprite.frame !== frame ||
    sprite.lastAttack !== lastAttack ||
    changedAim
  ) {
    sprite.lastRotation = rotation;
    sprite.context.clearRect(0, 0, sprite.width, sprite.height);
    sprite.context.save();
    drawTower(sprite.context, sprite.cx, sprite.cy);
    sprite.context.restore();
    sprite.frame = frame;
    if (activeTower) {
      sprite.lastAttack = lastAttack;
      sprite.cannonPose = activeTower._cannonPose;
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
    if (sprite.cannonPose) {
      activeTower._cannonPose = sprite.cannonPose;
    }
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
  clearBases();
  for (const sprite of cache.values()) {
    releaseSprite(sprite);
  }
  cache.clear();
  cachedPixels = 0;
}
