import type {
  Position,
  DecorationType,
  DecorationHeightTag,
} from "../../types";
import { getDecorationVolumeSpec } from "../../utils";
import { usesMobileRenderBudget } from "../deviceProfile";
import { getScenePressure, interceptShadows } from "../performance";
import { nextPose } from "../poseQueue";
import type { CachedVisibleDecoration } from "./occlusion";
import { renderDecorationItem } from "./renderDecorationItem";

export interface DecorationSprite {
  canvas: HTMLCanvasElement;
  /** CSS-pixel offset from screenPos to the top-left corner of the sprite */
  offsetX: number;
  offsetY: number;
  cssWidth: number;
  cssHeight: number;
  extent: number;
  /** DPR the sprite was rendered at (may be reduced for large sprites) */
  spriteDpr: number;
}

const SPRITE_BASE_CSS: Record<DecorationHeightTag, number> = {
  ground: 80,
  landmark: 520,
  medium: 180,
  short: 110,
  tall: 300,
};

const MAX_SPRITE_CSS = 700;
// Half extents include the outermost ripples, sparks and motion. Unbounded
// effects (falls, large lakes, etc.) stay on the live rendering path.
const MOTION_RADIUS: Partial<Record<DecorationType, number>> = {
  torch: 80,
  fire: 64,
  fire_pit: 64,
  campfire: 72,
  fountain: 64,
  glowing_runes: 56,
  tentacle: 110,
  deep_water: 64,
  pond: 64,
  fishing_spot: 64,
  lava_pool: 72,
  poison_pool: 64,
};

export function animationExtent(
  dec: CachedVisibleDecoration["decoration"],
  zoom: number
) {
  const radius = MOTION_RADIUS[dec.type];
  return radius && Math.ceil(radius * dec.scale * zoom + 8);
}

export function drawSceneDecoration(
  ctx: CanvasRenderingContext2D,
  entry: CachedVisibleDecoration,
  screenPos: Position,
  zoom: number,
  dpr: number,
  decorTime: number,
  selectedMap: string,
  mapTheme: string,
  layer: { animationPixels: number } | null,
  spriteScale = 1
) {
  if (entry.sprite) {
    drawDecorationSprite(ctx, entry.sprite, screenPos, spriteScale);
    return;
  }
  const dec = entry.decoration;
  const radius = animationExtent(dec, zoom);
  // One buffer per visible prop, owned by the map/zoom/DPR layer. Limit
  // backing stores to 8 MiB and fall back to live drawing on overflow.
  const cacheable = layer && radius && getScenePressure().skipDecorativeEffects;
  if (cacheable && !entry.animation) {
    const side = Math.ceil(2 * radius * dpr);
    if (layer.animationPixels + side * side <= 2 * 1024 * 1024) {
      const buffer = document.createElement("canvas");
      buffer.width = side;
      buffer.height = side;
      const context = buffer.getContext("2d");
      if (context) {
        interceptShadows(context);
        context.scale(dpr, dpr);
        entry.animation = {
          context,
          slots: [{}, {}],
          frame: -1,
          phase: (layer.animationPixels * 0.618_034) % 1,
        };
        layer.animationPixels += side * side;
      }
    }
  }
  const animation = cacheable ? entry.animation : undefined;
  const target = animation?.context ?? ctx;
  const side = animation ? target.canvas.width / dpr : 0;
  const frame = Math.floor(decorTime * 20 + (animation?.phase ?? 0));
  if (!animation || animation.frame !== frame) {
    const params = {
      decorX: dec.x,
      decorY: dec.y,
      mapTheme,
      rotation: dec.rotation,
      scale: zoom * dec.scale,
      screenPos: animation ? { x: side / 2, y: side / 2 } : screenPos,
      selectedMap,
      shadowOnly: !!entry.shadowOnly,
      skipShadow:
        !entry.shadowOnly &&
        getDecorationVolumeSpec(dec.type, dec.heightTag).backgroundShadowOnly,
      type: dec.type,
      variant: dec.variant,
      zoom,
    };
    if (animation) {
      animation.frame = frame;
      animation.bitmap?.close();
      // These are clock-driven, not reactive like a swing. Preparing alternate
      // frames independently gives the worker 100 ms without retiming the art.
      const lookahead = usesMobileRenderBudget() ? 1 : 2;
      animation.bitmap = getScenePressure().forceShadowsOff
        ? nextPose(
            animation.slots[frame % lookahead],
            frame,
            (frame + lookahead - animation.phase) / 20,
            target.canvas.width,
            dpr,
            { kind: "scenery", params },
            lookahead
          )
        : undefined;
      if (!animation.bitmap) {
        target.clearRect(0, 0, side, side);
      }
    }
    if (!animation?.bitmap) {
      target.save();
      renderDecorationItem({ ...params, ctx: target, decorTime });
      target.restore();
    }
  }
  if (animation) {
    ctx.drawImage(
      animation.bitmap ?? target.canvas,
      screenPos.x - side / 2,
      screenPos.y - side / 2,
      side,
      side
    );
  }
}
const LARGE_SPRITE_DPR_CAP = 1.5;
const LARGE_SPRITE_THRESHOLD = 400;

function getSpriteCSS(
  heightTag: DecorationHeightTag,
  effectiveScale: number
): number {
  const base = SPRITE_BASE_CSS[heightTag] ?? 180;
  return Math.min(
    Math.ceil(base * Math.max(effectiveScale, 0.5)),
    MAX_SPRITE_CSS
  );
}

// Scan once at cache creation, not per frame. Keep a transparent texel for
// bilinear sampling and use the actual backing ratio, including DPR rounding.
function trimSprite(
  ctx: CanvasRenderingContext2D,
  cssSize: number,
  spriteDpr: number
): DecorationSprite {
  const { canvas } = ctx;
  const side = canvas.width;
  const normal = {
    canvas,
    cssWidth: cssSize,
    cssHeight: cssSize,
    offsetX: cssSize / 2,
    offsetY: cssSize / 2,
    extent: cssSize / 2,
    spriteDpr,
  };
  if (side < 96) {
    return normal;
  }
  const { data } = ctx.getImageData(0, 0, side, side);
  let left = side,
    top = side,
    right = 0,
    bottom = 0;
  for (let y = 0; y < side; y++) {
    const row = y * side;
    let x = 0;
    while (x < side && !data[(row + x) * 4 + 3]) {
      x++;
    }
    if (x === side) {
      continue;
    }
    top = Math.min(y, top);
    bottom = y;
    left = Math.min(x, left);
    x = side - 1;
    while (!data[(row + x) * 4 + 3]) {
      x--;
    }
    right = Math.max(x, right);
  }
  if (top === side) {
    return normal;
  }
  left = Math.max(0, left - 1);
  top = Math.max(0, top - 1);
  const w = Math.min(side, right + 2) - left;
  const h = Math.min(side, bottom + 2) - top;
  if (w * h > side * side * 0.75) {
    return normal;
  }
  const cropped = document.createElement("canvas");
  cropped.width = w;
  cropped.height = h;
  const target = cropped.getContext("2d");
  if (!target) {
    return normal;
  }
  target.drawImage(canvas, -left, -top);
  canvas.width = 1;
  const unit = cssSize / side;
  return {
    canvas: cropped,
    cssWidth: w * unit,
    cssHeight: h * unit,
    offsetX: cssSize / 2 - left * unit,
    offsetY: cssSize / 2 - top * unit,
    extent: cssSize / 2,
    spriteDpr,
  };
}

export function prerenderDecorationSprite(
  type: DecorationType,
  effectiveScale: number,
  rotation: number,
  variant: number,
  decorX: number,
  decorY: number,
  selectedMap: string,
  mapTheme: string,
  dpr: number,
  heightTag?: DecorationHeightTag,
  shadowOnly?: boolean,
  skipShadow?: boolean,
  zoom?: number
): DecorationSprite | null {
  if (typeof document === "undefined") {
    return null;
  }

  const vol = getDecorationVolumeSpec(type as string, heightTag);
  const cssSize = getSpriteCSS(vol.heightTag, effectiveScale);
  const spriteDpr =
    cssSize > LARGE_SPRITE_THRESHOLD
      ? Math.min(dpr, LARGE_SPRITE_DPR_CAP)
      : dpr;
  const pxSize = Math.ceil(cssSize * spriteDpr);

  const canvas = document.createElement("canvas");
  canvas.width = pxSize;
  canvas.height = pxSize;
  const ctx = canvas.getContext("2d", { willReadFrequently: pxSize >= 96 });
  if (!ctx) {
    return null;
  }

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.scale(spriteDpr, spriteDpr);

  const centerX = cssSize / 2;
  const centerY = cssSize / 2;

  ctx.save();
  renderDecorationItem({
    ctx,
    decorTime: 0,
    decorX,
    decorY,
    mapTheme,
    rotation,
    scale: effectiveScale,
    screenPos: { x: centerX, y: centerY },
    selectedMap,
    shadowOnly: !!shadowOnly,
    skipShadow: !!skipShadow,
    type,
    variant,
    zoom,
  });
  ctx.restore();

  return trimSprite(ctx, cssSize, spriteDpr);
}

/**
 * Draw a pre-rendered decoration sprite to the target context.
 * `ctx` must already have DPR scaling applied via `ctx.scale(dpr, dpr)`.
 */
export function drawDecorationSprite(
  ctx: CanvasRenderingContext2D,
  sprite: DecorationSprite,
  screenPos: Position,
  scale = 1
): void {
  const dx = screenPos.x - sprite.offsetX * scale;
  const dy = screenPos.y - sprite.offsetY * scale;
  ctx.drawImage(
    sprite.canvas,
    dx,
    dy,
    sprite.cssWidth * scale,
    sprite.cssHeight * scale
  );
}
