import { ENEMY_DATA } from "../constants/enemies";
import type { Enemy, Tower, Troop } from "../types";

// Count actual volleys, not frames or wall time. Idle, paused and disabled
// towers cannot build charge, and missed targets never spend it.
export function advanceVolley(tower: Tower, period: number) {
  const charge = ((tower.volleyCharge ?? 0) + 1) % period;
  return { charge, ready: charge === 0 };
}

export function plasmaDamage(enemy: Enemy, damage: number) {
  return !ENEMY_DATA[enemy.type].isBoss && enemy.hp <= enemy.maxHp * 0.12
    ? Math.max(enemy.hp, damage)
    : damage;
}

export function rallyTroop(troop: Troop) {
  if (troop.hp <= 0 || troop.hp >= troop.maxHp) {
    return troop;
  }
  return {
    ...troop,
    hp: Math.min(troop.maxHp, troop.hp + Math.round(troop.maxHp * 0.2)),
  };
}

export function ignite(
  enemy: Enemy,
  now: number,
  damage: number,
  duration: number
) {
  const lit = enemy.burning && (enemy.burnUntil ?? 0) > now;
  return {
    burning: true,
    burnDamage: Math.max(lit ? (enemy.burnDamage ?? 0) : 0, damage),
    burnUntil: Math.max(lit ? (enemy.burnUntil ?? 0) : 0, now + duration),
  };
}

export function veteranStrike(troop: Troop) {
  if (troop.ownerType !== "station" || troop.visualTier !== 5) {
    return null;
  }
  if (troop.type === "centaur") {
    return "split";
  }
  if (troop.type === "cavalry") {
    return "bash";
  }
  return null;
}
