import { ISO_Y_RATIO } from "../../constants/isometric";
import type { EnemyType } from "../../types";
import { setShadowBlur, clearShadow } from "../performance";

const TAU = Math.PI * 2;

// These attacks are drawn outside the shared body bitmap, in right-facing
// coordinates. Pivot the moving part at its attachment, not the whole actor.
function pivot(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angle: number
) {
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.translate(-x, -y);
}

function drawTongue(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  zoom: number,
  phase: number,
  angle: number
) {
  const x = 0,
    y = 0;
  const tongueOut = Math.sin(phase * Math.PI);
  size *= 1.35;
  const hop = Math.max(0, Math.sin(time * 4)) * size * 0.04;
  pivot(ctx, x, y + size * 0.12 - hop, angle);
  // Tongue attack (enhanced)
  if (tongueOut > 0) {
    const tongueLen = size * 0.6 * tongueOut;
    const tongueWave = Math.sin(time * 12) * size * 0.015 * tongueOut;
    const tongueGrad = ctx.createLinearGradient(
      x,
      y + size * 0.12 - hop,
      x + tongueLen,
      y + size * 0.12 - hop
    );
    tongueGrad.addColorStop(0, "#bb2233");
    tongueGrad.addColorStop(0.3, "#cc3344");
    tongueGrad.addColorStop(0.6, "#dd4455");
    tongueGrad.addColorStop(1, "#ee5566");
    ctx.strokeStyle = tongueGrad;
    ctx.lineWidth = 5 * zoom;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.12 - hop);
    ctx.bezierCurveTo(
      x + tongueLen * 0.3,
      y + size * 0.03 - hop - tongueLen * 0.1 + tongueWave,
      x + tongueLen * 0.6,
      y + size * 0.01 - hop - tongueLen * 0.05 - tongueWave,
      x + tongueLen,
      y + size * 0.12 - hop
    );
    ctx.stroke();
    ctx.strokeStyle = "rgba(200,100,120,0.3)";
    ctx.lineWidth = 2 * zoom;
    ctx.beginPath();
    ctx.moveTo(x, y + size * 0.12 - hop);
    ctx.bezierCurveTo(
      x + tongueLen * 0.3,
      y + size * 0.03 - hop - tongueLen * 0.1 + tongueWave,
      x + tongueLen * 0.6,
      y + size * 0.01 - hop - tongueLen * 0.05 - tongueWave,
      x + tongueLen,
      y + size * 0.12 - hop
    );
    ctx.stroke();
    ctx.lineCap = "butt";
    const tipGrad = ctx.createRadialGradient(
      x + tongueLen,
      y + size * 0.12 - hop,
      0,
      x + tongueLen,
      y + size * 0.12 - hop,
      size * 0.025
    );
    tipGrad.addColorStop(0, `rgba(240,80,100,${0.7 + tongueOut * 0.2})`);
    tipGrad.addColorStop(0.5, `rgba(220,60,80,${0.5 + tongueOut * 0.15})`);
    tipGrad.addColorStop(1, `rgba(200,40,60,0.2)`);
    ctx.fillStyle = tipGrad;
    ctx.beginPath();
    ctx.arc(x + tongueLen, y + size * 0.12 - hop, size * 0.025, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = `rgba(200,180,140,${tongueOut * 0.35})`;
    ctx.lineWidth = 0.6 * zoom;
    for (let ms2 = 0; ms2 < 4; ms2++) {
      ctx.beginPath();
      ctx.moveTo(x + tongueLen, y + size * 0.12 - hop);
      ctx.quadraticCurveTo(
        x + tongueLen + size * 0.015,
        y + size * (0.03 + ms2 * 0.02) - hop,
        x + tongueLen + size * 0.025 * Math.cos(ms2 * 0.5 - 0.75),
        y +
          size * (0.04 + ms2 * 0.025) -
          hop +
          Math.sin(time * 8 + ms2) * size * 0.005
      );
      ctx.stroke();
    }
  }
}

function drawIceBeam(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  zoom: number,
  attackPhase: number,
  angle: number
) {
  const float = Math.sin(time * 1.8) * size * 0.06;
  size *= 1.35;
  const orbX = size * 0.18;
  const orbY = -size * 0.22 + float;
  pivot(ctx, orbX, orbY, angle + Math.atan2(0.3, 0.8));
  // Ice beam from staff
  ctx.strokeStyle = `rgba(147, 197, 253, ${attackPhase * 0.8})`;
  ctx.lineWidth = (3 + attackPhase * 4) * zoom;
  setShadowBlur(ctx, 15 * zoom, "#60a5fa");
  ctx.beginPath();
  ctx.moveTo(orbX, orbY);
  ctx.lineTo(orbX + attackPhase * size * 0.8, orbY - attackPhase * size * 0.3);
  ctx.stroke();
  clearShadow(ctx);

  // Ice shards projectiles
  ctx.fillStyle = `rgba(191, 219, 254, ${attackPhase * 0.9})`;
  for (let shard = 0; shard < 5; shard++) {
    const shardProgress = (attackPhase + shard * 0.15) % 1;
    const sx = orbX + shardProgress * size * 0.8;
    const sy =
      orbY -
      shardProgress * size * 0.3 +
      Math.sin(shard * 2 + time * 10) * size * 0.08;
    ctx.beginPath();
    ctx.moveTo(sx, sy - size * 0.03);
    ctx.lineTo(sx + size * 0.02, sy);
    ctx.lineTo(sx, sy + size * 0.03);
    ctx.lineTo(sx - size * 0.02, sy);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGaze(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  zoom: number,
  attackPhase: number,
  angle: number
) {
  size *= 1.45;
  const eyeFlash = Math.sin(attackPhase * Math.PI * 3) * 0.5 + 0.5;
  const jawSnap = Math.sin(attackPhase * Math.PI) * 0.5;
  const x = Math.cos(time * 2.5) * size * 0.12 + jawSnap * size * 0.12;
  const y = size * (-0.046 + Math.sin(time * 2.5) * 0.036);
  // Petrification eye beams when attacking
  if (eyeFlash > 0.3) {
    const beamAlpha = (eyeFlash - 0.3) * 1.4 * (1 + jawSnap * 0.6);
    ctx.save();
    pivot(ctx, x, y - size * 0.35, angle);
    // Wide petrification cone with gradient layers
    setShadowBlur(
      ctx,
      (15 + jawSnap * 10) * zoom,
      `rgba(0,255,100,${beamAlpha})`
    );
    const coneGrad = ctx.createLinearGradient(
      x,
      y - size * 0.35,
      x + size * 0.55,
      y - size * 0.35
    );
    coneGrad.addColorStop(0, `rgba(120,255,160,${beamAlpha * 0.55})`);
    coneGrad.addColorStop(0.3, `rgba(80,220,120,${beamAlpha * 0.35})`);
    coneGrad.addColorStop(0.7, `rgba(60,180,100,${beamAlpha * 0.15})`);
    coneGrad.addColorStop(1, "rgba(40,150,80,0)");
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(x, y - size * 0.35);
    ctx.lineTo(x + size * 0.55, y - size * 0.45);
    ctx.lineTo(x + size * 0.55, y - size * 0.22);
    ctx.closePath();
    ctx.fill();
    // Inner bright cone
    const innerCone = ctx.createLinearGradient(
      x,
      y - size * 0.35,
      x + size * 0.4,
      y - size * 0.35
    );
    innerCone.addColorStop(0, `rgba(200,255,220,${beamAlpha * 0.4})`);
    innerCone.addColorStop(1, "rgba(150,255,180,0)");
    ctx.fillStyle = innerCone;
    ctx.beginPath();
    ctx.moveTo(x, y - size * 0.35);
    ctx.lineTo(x + size * 0.4, y - size * 0.4);
    ctx.lineTo(x + size * 0.4, y - size * 0.28);
    ctx.closePath();
    ctx.fill();
    // Individual beam lines from each eye
    ctx.lineWidth = 2.5 * zoom;
    for (const side of [-1, 1]) {
      const eyeX = x + side * size * 0.04;
      const eyeY = y - size * 0.35;
      ctx.strokeStyle = `rgba(120,255,160,${beamAlpha * 0.65})`;
      ctx.beginPath();
      ctx.moveTo(eyeX, eyeY);
      ctx.lineTo(eyeX + size * 0.48, eyeY + side * size * 0.045);
      ctx.stroke();
      // Beam shimmer
      ctx.strokeStyle = `rgba(200,255,220,${beamAlpha * 0.3})`;
      ctx.lineWidth = 1 * zoom;
      ctx.beginPath();
      ctx.moveTo(eyeX, eyeY);
      ctx.quadraticCurveTo(
        eyeX + size * 0.25,
        eyeY + side * size * 0.02 + Math.sin(time * 15) * size * 0.01,
        eyeX + size * 0.48,
        eyeY + side * size * 0.04
      );
      ctx.stroke();
    }
    ctx.restore();
    const hitX = x + Math.cos(angle) * size * 0.35;
    const hitY = y + size * 0.2 + Math.sin(angle) * size * 0.35;
    // Petrification ring on ground with stone chips
    const petrifyR = beamAlpha * size * 0.35;
    ctx.strokeStyle = `rgba(160,160,140,${beamAlpha * 0.45})`;
    ctx.lineWidth = 2 * zoom;
    ctx.beginPath();
    ctx.ellipse(hitX, hitY, petrifyR, petrifyR * ISO_Y_RATIO, 0, 0, TAU);
    ctx.stroke();
    ctx.strokeStyle = `rgba(140,140,120,${beamAlpha * 0.25})`;
    ctx.lineWidth = 1 * zoom;
    ctx.beginPath();
    ctx.ellipse(
      hitX,
      hitY,
      petrifyR * 1.3,
      petrifyR * 1.3 * ISO_Y_RATIO,
      0,
      0,
      TAU
    );
    ctx.stroke();
    // Stone chip particles around petrification zone
    for (let sc = 0; sc < 5; sc++) {
      const scAngle = sc * 1.3 + time * 4;
      const scDist = petrifyR * (0.6 + Math.sin(time * 5 + sc) * 0.3);
      const scx = hitX + Math.cos(scAngle) * scDist;
      const scy = hitY + Math.sin(scAngle) * scDist * ISO_Y_RATIO;
      ctx.fillStyle = `rgba(180,175,155,${beamAlpha * 0.35})`;
      ctx.beginPath();
      ctx.arc(scx, scy, size * 0.005, 0, TAU);
      ctx.fill();
    }
    clearShadow(ctx);
  }
}

function drawDrakeBreath(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  zoom: number,
  phase: number,
  angle: number
) {
  size *= 1.9;
  const fireBreath = Math.sin(phase * Math.PI);
  const headX = size * 0.2;
  const headY = -size * 0.22 - Math.abs(Math.sin(time * 3.5)) * size * 0.015;
  pivot(ctx, headX + size * 0.13, headY + size * 0.015, angle);
  // Fire breath cone attack with ember particles
  if (fireBreath > 0.2) {
    const coneLen = size * 0.5 * fireBreath;
    const coneGrad = ctx.createLinearGradient(
      headX + size * 0.13,
      headY,
      headX + size * 0.13 + coneLen,
      headY
    );
    coneGrad.addColorStop(0, `rgba(255,255,220,${fireBreath * 0.8})`);
    coneGrad.addColorStop(0.15, `rgba(255,220,100,${fireBreath * 0.6})`);
    coneGrad.addColorStop(0.4, `rgba(255,130,0,${fireBreath * 0.4})`);
    coneGrad.addColorStop(0.7, `rgba(255,50,0,${fireBreath * 0.25})`);
    coneGrad.addColorStop(1, "rgba(200,30,0,0)");
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(headX + size * 0.13, headY + size * 0.015);
    ctx.lineTo(headX + size * 0.13 + coneLen, headY - size * 0.1 * fireBreath);
    ctx.lineTo(headX + size * 0.13 + coneLen, headY + size * 0.12 * fireBreath);
    ctx.closePath();
    ctx.fill();

    // Bright core beam
    ctx.fillStyle = `rgba(255,255,200,${fireBreath * 0.3})`;
    ctx.beginPath();
    ctx.moveTo(headX + size * 0.13, headY + size * 0.02);
    ctx.lineTo(
      headX + size * 0.13 + coneLen * 0.7,
      headY - size * 0.02 * fireBreath
    );
    ctx.lineTo(
      headX + size * 0.13 + coneLen * 0.7,
      headY + size * 0.05 * fireBreath
    );
    ctx.closePath();
    ctx.fill();

    // Ember sparks in breath
    setShadowBlur(ctx, 2 * zoom, "#ff6600");
    for (let be = 0; be < 8; be++) {
      const bePhase = (time * 3 + be * 0.125) % 1;
      const bex = headX + size * 0.14 + bePhase * coneLen;
      const bey =
        headY +
        size * 0.02 +
        Math.sin(time * 8 + be * 2) * size * 0.04 * bePhase * fireBreath;
      const beAlpha = (1 - bePhase) * fireBreath * 0.6;
      ctx.fillStyle = `rgba(255,${Math.floor(200 - bePhase * 150)},0,${beAlpha})`;
      ctx.beginPath();
      ctx.arc(bex, bey, size * 0.006 * (1 - bePhase * 0.5), 0, TAU);
      ctx.fill();
    }
    clearShadow(ctx);
  }
}

function drawSalamanderBreath(
  ctx: CanvasRenderingContext2D,
  size: number,
  time: number,
  zoom: number,
  phase: number,
  angle: number
) {
  size *= 1.7;
  const attackIntensity = Math.sin(phase * Math.PI);
  const headX2 = size * 0.22 + Math.sin(time * 3.5) * size * 0.025;
  const headY2 = -size * 0.02 + Math.sin(time * 3.5 + 0.3) * size * 0.012;
  pivot(ctx, headX2 + size * 0.1, headY2 + size * 0.008, angle);
  // Fire breath / flame burst during attack

  const breathLen = attackIntensity * size * 0.35;

  // Flame cone
  const breathGrad = ctx.createLinearGradient(
    headX2 + size * 0.1,
    headY2,
    headX2 + size * 0.1 + breathLen,
    headY2
  );
  breathGrad.addColorStop(0, `rgba(255,255,200,${attackIntensity * 0.7})`);
  breathGrad.addColorStop(0.2, `rgba(255,200,50,${attackIntensity * 0.5})`);
  breathGrad.addColorStop(0.5, `rgba(255,120,0,${attackIntensity * 0.35})`);
  breathGrad.addColorStop(1, "rgba(255,50,0,0)");
  ctx.fillStyle = breathGrad;
  ctx.beginPath();
  ctx.moveTo(headX2 + size * 0.1, headY2 + size * 0.008);
  ctx.lineTo(
    headX2 + size * 0.1 + breathLen,
    headY2 - size * 0.06 * attackIntensity
  );
  ctx.lineTo(
    headX2 + size * 0.1 + breathLen,
    headY2 + size * 0.07 * attackIntensity
  );
  ctx.closePath();
  ctx.fill();

  // Breath ember particles
  setShadowBlur(ctx, 2 * zoom, "#ff6600");
  for (let be = 0; be < 6; be++) {
    const bePhase = (time * 4 + be * 0.17) % 1;
    const bex = headX2 + size * 0.11 + bePhase * breathLen;
    const bey =
      headY2 +
      size * 0.01 +
      Math.sin(time * 9 + be * 2.5) * size * 0.03 * bePhase * attackIntensity;
    const beAlpha = (1 - bePhase) * attackIntensity * 0.5;
    ctx.fillStyle = `rgba(255,${Math.floor(200 - bePhase * 150)},0,${beAlpha})`;
    ctx.beginPath();
    ctx.arc(bex, bey, size * 0.005 * (1 - bePhase * 0.4), 0, TAU);
    ctx.fill();
  }
  clearShadow(ctx);
}

export const directedAttacks: Partial<Record<EnemyType, typeof drawTongue>> = {
  giant_toad: drawTongue,
  ice_witch: drawIceBeam,
  basilisk: drawGaze,
  volcanic_drake: drawDrakeBreath,
  salamander: drawSalamanderBreath,
};
