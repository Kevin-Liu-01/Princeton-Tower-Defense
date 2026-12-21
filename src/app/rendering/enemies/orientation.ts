import type { EnemyType } from "../../types";

export type HorizontalFacing = "left" | "right";

/**
 * Enemy construction contract: sprite renderers face left unless registered
 * here. Keeping native art direction separate from gameplay direction avoids
 * scattered double-mirror exceptions in the scene renderer.
 */
const ENEMY_NATIVE_FACING: Partial<Record<EnemyType, HorizontalFacing>> = {
  athlete: "right",
  basilisk: "right",
  black_guard: "right",
  catapult: "right",
  crossbowman: "right",
  dark_knight: "right",
  death_knight: "right",
  dire_wolf: "right",
  giant_toad: "right",
  ice_witch: "right",
  mammoth: "right",
  revenant: "right",
  salamander: "right",
  scarab: "right",
  skeleton_footman: "right",
  skeleton_knight: "right",
  timber_wolf: "right",
  vine_serpent: "right",
  volcanic_drake: "right",
  zombie_spitter: "right",
};

const DEFAULT_ENEMY_NATIVE_FACING: HorizontalFacing = "left";
const ATTACK_EFFECT_NATIVE_FACING: HorizontalFacing = "left";

const getHorizontalFacingScale = (
  nativeFacing: HorizontalFacing,
  facingRight: boolean
): 1 | -1 => {
  const desiredFacing: HorizontalFacing = facingRight ? "right" : "left";
  return nativeFacing === desiredFacing ? 1 : -1;
};

export const getEnemySpriteFacingScale = (
  enemyType: EnemyType,
  facingRight: boolean
): 1 | -1 =>
  getHorizontalFacingScale(
    ENEMY_NATIVE_FACING[enemyType] ?? DEFAULT_ENEMY_NATIVE_FACING,
    facingRight
  );

export const getEnemyAttackEffectFacingScale = (facingRight: boolean): 1 | -1 =>
  getHorizontalFacingScale(ATTACK_EFFECT_NATIVE_FACING, facingRight);
