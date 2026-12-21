import { STATION_TROOP_RANGE, getTroopAppearance } from "../constants";
import { calculateTowerStats } from "../constants/towerStats";
import type { Tower, Troop } from "../types";

/** The same effective defender stats are used by the simulation and UI. */
export function getTowerGarrison(tower: Tower) {
  const stats = calculateTowerStats(
    tower.type,
    tower.level,
    tower.upgrade,
    tower.rangeBoost || 1,
    tower.damageBoost || 1,
    tower.capstone
  );
  if (!stats.spawnTroopType || !stats.maxTroops) {
    return null;
  }
  const visualTier = tower.capstone ? 5 : undefined;
  const troop = getTroopAppearance(stats.spawnTroopType, visualTier);
  const veteran = tower.type === "station" && tower.capstone;
  return {
    type: stats.spawnTroopType,
    visualTier,
    name: troop.name,
    description: troop.desc,
    hp: Math.round(troop.hp * (veteran ? 1.35 : 1)),
    damage: Math.round(troop.damage * (veteran ? 1.3 : 1)),
    attackSpeed: troop.attackSpeed,
    maxTroops: stats.maxTroops,
    spawnInterval: stats.spawnInterval ?? 15_000,
    moveRadius: STATION_TROOP_RANGE * (tower.rangeBoost || 1),
  };
}

/** Cooldowns use simulation milliseconds, so pause and game speed stay correct. */
export function advanceSummonRespawns(tower: Tower, deltaTime: number) {
  return tower.pendingRespawns?.map((respawn) => ({
    ...respawn,
    timer: Math.max(0, respawn.timer - deltaTime),
  }));
}

// A ready slot must not clear another defender's countdown.
export function nextSummonSlot(
  max: number,
  defenders: readonly Pick<Troop, "spawnSlot">[],
  pending: Tower["pendingRespawns"]
) {
  for (let slot = 0; slot < max; slot++) {
    if (defenders.some((t) => (t.spawnSlot ?? 0) === slot)) {
      continue;
    }
    if (!pending?.some((r) => r.slot === slot && r.timer > 0)) {
      return slot;
    }
  }
  return -1;
}

// Append at the end of the tick, after normal tower patches, so simultaneous
// returns and deaths cannot overwrite each other.
export function queueGarrisonDeaths(
  towers: Tower[],
  fallen: Troop[],
  stationDelay: number
) {
  return towers.map((tower) => {
    const losses = fallen.filter((t) => t.ownerId === tower.id);
    if (!losses.length) {
      return tower;
    }
    const profile = getTowerGarrison(tower);
    if (!profile) {
      return tower;
    }
    const pendingRespawns = [...(tower.pendingRespawns ?? [])];
    for (const troop of losses) {
      const slot = troop.spawnSlot ?? 0;
      if (pendingRespawns.some((r) => r.slot === slot)) {
        continue;
      }
      pendingRespawns.push({
        respawnPos: troop.userTargetPos ?? troop.spawnPoint ?? troop.pos,
        slot,
        timer:
          tower.type === "station" && !tower.capstone
            ? stationDelay
            : profile.spawnInterval,
        troopType: profile.type,
      });
    }
    return { ...tower, pendingRespawns };
  });
}
