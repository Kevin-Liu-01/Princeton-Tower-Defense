import {
  interceptShadows,
  refreshShadowCache,
} from "../../../../rendering/performance";
import { MAP_WIDTH } from "../worldMapData";
import type { LevelNode } from "../worldMapData";
import {
  getLevelNodeY,
  getWorldLevelById,
  getWorldMapY,
  isWorldLevelUnlocked,
  seededRandom,
} from "../worldMapUtils";
import { drawDecorationGroundLayer } from "./decorationGroundLayer";
import { drawPathConnections } from "./pathConnections";
import { drawRoads } from "./roads";
import { drawStructureLandmarkLayer } from "./structureLandmarkLayer";
import { drawTerrainBackdrop } from "./terrainBackdrop";

export interface MapFrame {
  width: number;
  height: number;
  mapHeight: number;
  scale: number;
  mobile: boolean;
  isMobile: boolean;
  time: number;
  levels: LevelNode[];
  unlockedMaps: string[];
}

type Surface = HTMLCanvasElement | OffscreenCanvas;

function context(surface: Surface, frame: MapFrame) {
  const ctx = surface.getContext("2d") as CanvasRenderingContext2D | null;
  if (!ctx) {
    throw new Error("Map canvas unavailable");
  }
  if (frame.mobile) {
    refreshShadowCache();
    interceptShadows(ctx);
  }
  ctx.setTransform(frame.scale, 0, 0, frame.scale, 0, 0);
  return ctx;
}

// The terrain is immutable between resizes. Reuse one isolated transparent
// surface for all three animated passes to preserve their compositing order.
export function createBackdrop(create: (w: number, h: number) => Surface) {
  let terrain: Surface | undefined;
  let layer: Surface | undefined;
  let geometry = "";
  return (target: Surface, frame: MapFrame) => {
    const {
      width,
      height,
      mapHeight,
      scale,
      time,
      isMobile,
      levels,
      unlockedMaps,
    } = frame;
    const key = [width, height, mapHeight, scale, isMobile].join(":");
    const getLevelY = (pct: number) => getLevelNodeY(pct, mapHeight);
    const scene = {
      width: MAP_WIDTH,
      height: mapHeight,
      isMobile,
      time,
      getLevelY,
      getY: (pct: number) => getWorldMapY(pct, mapHeight),
      seededRandom,
    };
    if (!terrain || geometry !== key) {
      terrain = create(width, height);
      const ctx = context(terrain, frame);
      drawTerrainBackdrop({ ...scene, ctx });
      drawRoads({ ...scene, ctx });
      if (isMobile) {
        drawFogEdges(ctx, MAP_WIDTH, mapHeight);
      }
      geometry = key;
    }
    if (!layer || layer.width !== width || layer.height !== height) {
      layer = create(width, height);
    }
    if (target.width !== width || target.height !== height) {
      target.width = width;
      target.height = height;
    }
    const output = context(target, frame);
    output.setTransform(1, 0, 0, 1, 0, 0);
    output.drawImage(terrain, 0, 0);
    const scratch = layer;
    const paint = (draw: (ctx: CanvasRenderingContext2D) => void) => {
      const ctx = context(scratch, frame);
      if (ctx.reset) {
        ctx.reset();
      } else {
        scratch.width = width;
      }
      ctx.setTransform(scale, 0, 0, scale, 0, 0);
      draw(ctx);
      output.drawImage(scratch, 0, 0);
    };
    paint((ctx) => drawDecorationGroundLayer({ ...scene, ctx }));
    paint((ctx) =>
      drawPathConnections({
        ctx,
        allLevels: levels,
        getLevelById: getWorldLevelById,
        getLevelY,
        height: mapHeight,
        isLevelUnlocked: (id) => isWorldLevelUnlocked(id, unlockedMaps),
        time,
      })
    );
    paint((ctx) => drawStructureLandmarkLayer({ ...scene, ctx }));
  };
}
export function drawFogEdges(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number
) {
  const leftFog = ctx.createLinearGradient(0, 0, 70, 0);
  leftFog.addColorStop(0, "rgba(15, 20, 8, 0.98)");
  leftFog.addColorStop(0.4, "rgba(20, 25, 10, 0.6)");
  leftFog.addColorStop(0.7, "rgba(25, 30, 12, 0.25)");
  leftFog.addColorStop(1, "rgba(25, 30, 12, 0)");
  ctx.fillStyle = leftFog;
  ctx.fillRect(0, 0, 70, height);

  const rightFog = ctx.createLinearGradient(width - 70, 0, width, 0);
  rightFog.addColorStop(0, "rgba(30, 10, 5, 0)");
  rightFog.addColorStop(0.3, "rgba(35, 12, 5, 0.25)");
  rightFog.addColorStop(0.6, "rgba(40, 15, 8, 0.6)");
  rightFog.addColorStop(1, "rgba(30, 8, 3, 0.98)");
  ctx.fillStyle = rightFog;
  ctx.fillRect(width - 70, 0, 70, height);

  const topFog = ctx.createLinearGradient(0, 0, 0, 45);
  topFog.addColorStop(0, "rgba(10, 5, 2, 0.85)");
  topFog.addColorStop(0.5, "rgba(15, 8, 4, 0.35)");
  topFog.addColorStop(1, "rgba(20, 10, 5, 0)");
  ctx.fillStyle = topFog;
  ctx.fillRect(0, 0, width, 45);

  const bottomFog = ctx.createLinearGradient(0, height - 25, 0, height);
  bottomFog.addColorStop(0, "rgba(15, 8, 3, 0)");
  bottomFog.addColorStop(0.5, "rgba(12, 6, 2, 0.35)");
  bottomFog.addColorStop(1, "rgba(10, 5, 2, 0.85)");
  ctx.fillStyle = bottomFog;
  ctx.fillRect(0, height - 25, width, 45);

  const cornerSize = 120;
  const tlGrad = ctx.createRadialGradient(0, 0, 0, 0, 0, cornerSize);
  tlGrad.addColorStop(0, "rgba(5,3,1,0.5)");
  tlGrad.addColorStop(1, "rgba(5,3,1,0)");
  ctx.fillStyle = tlGrad;
  ctx.fillRect(0, 0, cornerSize, cornerSize);

  const trGrad = ctx.createRadialGradient(width, 0, 0, width, 0, cornerSize);
  trGrad.addColorStop(0, "rgba(5,3,1,0.5)");
  trGrad.addColorStop(1, "rgba(5,3,1,0)");
  ctx.fillStyle = trGrad;
  ctx.fillRect(width - cornerSize, 0, cornerSize, cornerSize);

  const blGrad = ctx.createRadialGradient(0, height, 0, 0, height, cornerSize);
  blGrad.addColorStop(0, "rgba(5,3,1,0.5)");
  blGrad.addColorStop(1, "rgba(5,3,1,0)");
  ctx.fillStyle = blGrad;
  ctx.fillRect(0, height - cornerSize, cornerSize, cornerSize);

  const brGrad = ctx.createRadialGradient(
    width,
    height,
    0,
    width,
    height,
    cornerSize
  );
  brGrad.addColorStop(0, "rgba(5,3,1,0.5)");
  brGrad.addColorStop(1, "rgba(5,3,1,0)");
  ctx.fillStyle = brGrad;
  ctx.fillRect(width - cornerSize, height - cornerSize, cornerSize, cornerSize);
}
