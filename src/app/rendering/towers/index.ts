import {
  TOWER_COLORS,
  ISO_PRISM_W_FACTOR,
  ISO_PRISM_D_FACTOR,
} from "../../constants";
import { MASTERWORKS } from "../../constants/masterworkGeometry";
import { getGameSettings } from "../../hooks/useSettings";
import type {
  Tower,
  TowerType,
  TowerUpgrade,
  Enemy,
  Position,
} from "../../types";
import {
  gridToWorld,
  worldToScreenRounded,
  isoTileDiamondHalfH,
} from "../../utils";
import { getScenePressure } from "../performance";
import { renderArchTower } from "./arch";
import { drawStar, renderCannonTower } from "./cannon";
import { drawCapstoneModel } from "./capstoneModels";
import { renderClubTower } from "./club";
import { renderLabTower } from "./lab";
import { renderLibraryTower } from "./library";
import { renderMortarTower } from "./mortar";
import { renderStationTower } from "./station";
import {
  drawTowerPassiveEffects,
  getTowerFoundationSize,
  getTowerVisualMetrics,
} from "./towerHelpers";
import {
  drawCachedTowerSprite,
  canCacheTowerSprite,
  hasMovingTrain,
} from "./towerSpriteCache";

export {
  getTowerFoundationSize,
  getTowerParticleWorldPos,
  getTowerYShift,
  getTowerVisualMetrics,
} from "./towerHelpers";
export {
  renderStationRange,
  renderTowerRange,
  renderTowerPreview,
  renderTowerGroundTransition,
} from "./towerRange";

const TOWER_SPRITE_ROTATION: Partial<Record<TowerType, number>> = {
  cannon: Math.PI * 0.75,
  mortar: -Math.PI * 0.5,
};

// Full artwork envelopes, including roofs, barrels, smoke and foundations.
// These deliberately differ from the compact gameplay hitbox metrics.
const SPRITE_ENVELOPES: Record<
  TowerType,
  { above: number; below: number; halfWidth: number; levelRise: number }
> = {
  arch: { above: 130, below: 44, halfWidth: 64, levelRise: 7 },
  cannon: { above: 70, below: 30, halfWidth: 58, levelRise: 13 },
  club: { above: 92, below: 30, halfWidth: 48, levelRise: 16 },
  lab: { above: 102, below: 30, halfWidth: 55, levelRise: 18 },
  library: { above: 102, below: 38, halfWidth: 58, levelRise: 16 },
  mortar: { above: 62, below: 34, halfWidth: 64, levelRise: 9 },
  station: { above: 95, below: 42, halfWidth: 80, levelRise: 7 },
};

export function drawTowerSprite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  type: TowerType,
  level: 1 | 2 | 3 | 4 = 1,
  upgrade?: TowerUpgrade,
  time: number = 0,
  capstone = false
): void {
  const tower: Tower = {
    id: "__sprite__",
    capstone,
    lastAttack: 0,
    level,
    pos: { x: 0, y: 0 },
    rotation: TOWER_SPRITE_ROTATION[type] ?? 0,
    type,
    upgrade,
  };

  const colors = TOWER_COLORS[type];
  const envelope = SPRITE_ENVELOPES[type];
  const model = capstone && upgrade ? MASTERWORKS[type] : null;
  const above = model
    ? model.rise[upgrade === "A" ? 0 : 1]
    : envelope.above + level * envelope.levelRise;
  const below = model ? model.radius + 4 : envelope.below;
  const halfWidth = model ? model.radius * 2 + 6 : envelope.halfWidth;
  const zoom = (size * 0.94) / Math.max(above + below, halfWidth * 2);
  const screenPos: Position = {
    x,
    y: y + ((above - below) * zoom) / 2,
  };

  if (capstone && upgrade) {
    drawCapstoneModel(ctx, screenPos, tower, zoom, time);
    return;
  }
  ctx.save();
  switch (type) {
    case "cannon": {
      renderCannonTower(
        ctx,
        screenPos,
        tower,
        zoom,
        time,
        colors,
        [],
        "",
        0,
        0,
        1
      );
      break;
    }
    case "library": {
      renderLibraryTower(ctx, screenPos, tower, zoom, time, colors);
      break;
    }
    case "lab": {
      renderLabTower(
        ctx,
        screenPos,
        tower,
        zoom,
        time,
        colors,
        [],
        "",
        0,
        0,
        1
      );
      break;
    }
    case "arch": {
      renderArchTower(ctx, screenPos, tower, zoom, time, colors);
      break;
    }
    case "club": {
      renderClubTower(ctx, screenPos, tower, zoom, time, colors);
      break;
    }
    case "station": {
      renderStationTower(ctx, screenPos, tower, zoom, time, colors);
      break;
    }
    case "mortar": {
      renderMortarTower(ctx, screenPos, tower, zoom, time, colors);
      break;
    }
  }
  ctx.restore();
}

export function renderTower(
  ctx: CanvasRenderingContext2D,
  tower: Tower,
  canvasWidth: number,
  canvasHeight: number,
  dpr: number,
  hoveredTower: string | null,
  selectedTower: string | null,
  enemies: Enemy[],
  selectedMap: string,
  frameNowMs: number,
  cameraOffset?: Position,
  cameraZoom?: number
) {
  const worldPos = gridToWorld(tower.pos);
  const screenPos = worldToScreenRounded(
    worldPos,
    canvasWidth,
    canvasHeight,
    dpr,
    cameraOffset,
    cameraZoom
  );
  const zoom = cameraZoom || 1;
  screenPos.y -= isoTileDiamondHalfH(zoom);
  const time = frameNowMs / 1000;
  const isHovered = hoveredTower === tower.id;
  const isSelected = selectedTower === tower.id;
  const colors = TOWER_COLORS[tower.type];
  const gameSettings = getGameSettings();
  const animated = gameSettings.animation.towerAnimations;
  const liveWeapon =
    animated && (tower.type === "cannon" || tower.type === "mortar");

  drawTowerPassiveEffects(ctx, screenPos, tower, zoom, time, colors);

  const glowShadowY = screenPos.y + 6 * zoom;

  if (isSelected || isHovered) {
    const glowFnd = getTowerFoundationSize(tower);
    const glowRx = glowFnd.w * zoom * ISO_PRISM_W_FACTOR * 1.15;
    const glowRy = glowFnd.d * zoom * ISO_PRISM_D_FACTOR * 1.15;
    const innerRx = glowRx * 0.9;
    const innerRy = glowRy * 0.9;

    ctx.save();
    ctx.shadowColor = isSelected ? "#c9a227" : "#ffffff";
    ctx.shadowBlur = 16 * zoom;

    ctx.beginPath();
    ctx.ellipse(screenPos.x, glowShadowY, glowRx, glowRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = isSelected
      ? "rgba(255, 215, 0, 0.15)"
      : "rgba(255,255,255,0.1)";
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(screenPos.x, glowShadowY, innerRx, innerRy, 0, 0, Math.PI * 2);
    ctx.fillStyle = isSelected
      ? "rgba(255, 215, 0, 0.25)"
      : "rgba(255,255,255,0.2)";
    ctx.fill();

    if (isSelected) {
      const ringPulse = 1 + Math.sin(time * 4) * 0.05;
      const ringRx = glowRx * 1.05 * ringPulse;
      const ringRy = glowRy * 1.05 * ringPulse;
      ctx.strokeStyle = "rgba(255, 215, 0, 0.6)";
      ctx.lineWidth = 2 * zoom;
      ctx.setLineDash([8 * zoom, 4 * zoom]);
      ctx.beginPath();
      ctx.ellipse(screenPos.x, glowShadowY, ringRx, ringRy, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }

  const shadowFnd = getTowerFoundationSize(tower);
  const shadowW = shadowFnd.w * zoom * ISO_PRISM_W_FACTOR * 1.1;
  const shadowH = shadowFnd.d * zoom * ISO_PRISM_D_FACTOR * 1.1;
  const shadowGrad = ctx.createRadialGradient(
    screenPos.x,
    glowShadowY,
    0,
    screenPos.x,
    glowShadowY,
    shadowW
  );
  shadowGrad.addColorStop(0, "rgba(0,0,0,0.4)");
  shadowGrad.addColorStop(0.6, "rgba(0,0,0,0.2)");
  shadowGrad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = shadowGrad;
  ctx.beginPath();
  ctx.ellipse(screenPos.x, glowShadowY, shadowW, shadowH, 0, 0, Math.PI * 2);
  ctx.fill();

  const drawTowerBody = (
    targetCtx: CanvasRenderingContext2D,
    targetX: number,
    targetY: number
  ): void => {
    const targetPosition = { x: targetX, y: targetY };

    if (tower.capstone && tower.upgrade) {
      drawCapstoneModel(
        targetCtx,
        targetPosition,
        tower,
        zoom,
        animated ? time : 0,
        true
      );
      return;
    }
    switch (tower.type) {
      case "cannon": {
        renderCannonTower(
          targetCtx,
          targetPosition,
          tower,
          zoom,
          time,
          colors,
          enemies,
          selectedMap,
          canvasWidth,
          canvasHeight,
          dpr,
          cameraOffset,
          cameraZoom
        );
        break;
      }
      case "library": {
        renderLibraryTower(
          targetCtx,
          targetPosition,
          tower,
          zoom,
          time,
          colors
        );
        break;
      }
      case "lab": {
        renderLabTower(
          targetCtx,
          targetPosition,
          tower,
          zoom,
          time,
          colors,
          enemies,
          selectedMap,
          canvasWidth,
          canvasHeight,
          dpr,
          cameraOffset,
          cameraZoom
        );
        break;
      }
      case "arch": {
        renderArchTower(targetCtx, targetPosition, tower, zoom, time, colors);
        break;
      }
      case "club": {
        renderClubTower(targetCtx, targetPosition, tower, zoom, time, colors);
        break;
      }
      case "station": {
        renderStationTower(
          targetCtx,
          targetPosition,
          tower,
          zoom,
          time,
          colors
        );
        break;
      }
      case "mortar": {
        renderMortarTower(targetCtx, targetPosition, tower, zoom, time, colors);
        break;
      }
    }
  };

  const busy =
    getScenePressure().skipDecorativeEffects &&
    !hasMovingTrain(tower) &&
    !tower.showSpawnMarkers &&
    !(tower.spawnEffect && tower.spawnEffect > 0) &&
    !isSelected &&
    !tower.selected;
  // Aim, recoil and reload belong to one gun. Paint them over the cached
  // base directly rather than round-tripping a fresh sprite every frame.
  if (!liveWeapon && (busy || canCacheTowerSprite(tower, frameNowMs))) {
    drawCachedTowerSprite(
      ctx,
      screenPos.x,
      screenPos.y,
      tower.type,
      tower.level,
      tower.upgrade,
      tower.rotation ?? 0,
      zoom,
      animated ? time : 0,
      drawTowerBody,
      `${tower.capstone ?? false}:${tower.mortarAutoAim !== false}`,
      busy || tower.type === "mortar" ? tower : undefined
    );
  } else {
    drawTowerBody(ctx, screenPos.x, screenPos.y);
  }

  if (gameSettings.ui.showTowerBadges) {
    if (tower.level > 1) {
      const starY = screenPos.y + 20 * zoom - tower.level * 8 * zoom;
      ctx.fillStyle = "#c9a227";
      ctx.shadowColor = "#c9a227";
      ctx.shadowBlur = 6 * zoom;
      drawStar(ctx, screenPos.x, starY, 8 * zoom, 4 * zoom, "#c9a227");
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#8b6914";
      ctx.font = `bold ${8 * zoom}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        tower.capstone ? "5" : tower.level.toString(),
        screenPos.x,
        starY + 1 * zoom
      );
    }

    if (tower.level === 4 && tower.upgrade) {
      const badgeY = screenPos.y + 35 * zoom - tower.level * 8 * zoom;
      ctx.fillStyle = tower.upgrade === "A" ? "#ff6b6b" : "#4ecdc4";
      ctx.beginPath();
      ctx.arc(screenPos.x, badgeY, 6 * zoom, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.font = `bold ${8 * zoom}px Arial`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(tower.upgrade, screenPos.x, badgeY);

      if (tower.capstone) {
        ctx.strokeStyle = "#fde68a";
        ctx.lineWidth = 1.5 * zoom;
        ctx.beginPath();
        ctx.arc(screenPos.x, badgeY, 9 * zoom, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
  }
}
