import { getFacingRightToward } from "../game/unitMovement";
import type { Position } from "../types";

export const ENEMY_SWING_MS = 450;

interface Actor {
  pos: Position;
  facingRight?: boolean;
  rotation?: number;
}

// Attack timers count down. Ease into the hit over the first sixth of
// the swing rather than growing the entire sprite in one frame.
export function attackPulse(phase: number): number {
  if (phase <= 0) {
    return 0;
  }
  const t = phase > 5 / 6 ? (1 - Math.min(1, phase)) * 6 : phase * 1.2;
  return t * t * (3 - 2 * t);
}

// Lock a swing to its actual hit, even if pathing picks another target
// or the victim dies before the animation ends.
export function attackFacing(
  actor: Actor,
  attacking: boolean,
  target?: Position
) {
  const facing =
    actor.facingRight ??
    (actor.rotation === undefined ||
      Math.cos(actor.rotation + Math.PI / 4) >= 0);
  return attacking && target
    ? getFacingRightToward(actor.pos, target, facing)
    : facing;
}

// Inverse of the sprite's translation, horizontal reflection and attack pulse.
export function localAim(
  target: Position | undefined,
  x: number,
  y: number,
  scaleX: number,
  scaleY: number
) {
  return target && { x: (target.x - x) / scaleX, y: (target.y - y) / scaleY };
}

// Undo the torso transform around its pivot without querying the Canvas CTM.
export function unleanAim(
  target: Position | undefined,
  x: number,
  y: number,
  angle: number,
  width = 1,
  lunge = 0
) {
  if (!target) {
    return;
  }
  const dx = target.x - x - lunge;
  const dy = target.y - y;
  const sin = Math.sin(angle);
  const cos = Math.cos(angle);
  return { x: x + (cos * dx + sin * dy) / width, y: y - sin * dx + cos * dy };
}

// Apply the reflection only once. Weapon sides do not swap during a swing.
export function heroFacingScale(type: string, right: boolean): 1 | -1 {
  const nativeRight =
    type === "captain" ||
    type === "mathey" ||
    type === "scott" ||
    type === "tenor" ||
    type === "tiger";
  return right === nativeRight ? 1 : -1;
}
