import {
  SCOTT_RANGE_BUFF,
  SCOTT_DAMAGE_BUFF,
  BEACON_RANGE_BUFF,
  BEACON_BUFF_RANGE,
  INVESTMENT_BANK_BUFF_RANGE,
  RECRUITMENT_CENTER_BUFF_RANGE,
  CHRONO_RELAY_SPEED_BUFF,
  CHRONO_RELAY_BUFF_RANGE,
  RANGE_BUFF_CAP,
  DAMAGE_BUFF_CAP,
  ATTACK_SPEED_BUFF_CAP,
} from "../constants/combatConstants";
import { calculateTowerStats } from "../constants/towerStats";
import type { Tower, SpecialTower } from "../types";
import { distanceSq, gridToWorld } from "../utils";

function sameLayout(a: Tower | SpecialTower, b: Tower | SpecialTower) {
  return a.type === b.type && a.pos.x === b.pos.x && a.pos.y === b.pos.y;
}

// Combat replaces tower objects every frame. Only geometry, club upgrades,
// and timed inspiration can change the buff graph.
export class TowerBuffs {
  private previous: Tower[] = [];
  private specials: SpecialTower[] = [];
  private expiry = Infinity;

  private unchanged(towers: Tower[], specials: SpecialTower[], now: number) {
    if (
      now >= this.expiry ||
      towers.length !== this.previous.length ||
      specials.length !== this.specials.length
    ) {
      return false;
    }
    for (let i = 0; i < specials.length; i++) {
      if (!sameLayout(specials[i], this.specials[i])) {
        return false;
      }
    }
    for (let i = 0; i < towers.length; i++) {
      const t = towers[i];
      const last = this.previous[i];
      if (
        t !== last &&
        (!sameLayout(t, last) ||
          t.level !== last.level ||
          t.upgrade !== last.upgrade ||
          t.capstone !== last.capstone ||
          t.boostEnd !== last.boostEnd ||
          t.isBuffed !== last.isBuffed ||
          t.rangeBoost !== last.rangeBoost ||
          t.damageBoost !== last.damageBoost ||
          t.attackSpeedBoost !== last.attackSpeedBoost)
      ) {
        return false;
      }
    }
    return true;
  }

  apply(towers: Tower[], specials: SpecialTower[], now: number): Tower[] {
    if (this.unchanged(towers, specials, now)) {
      return towers;
    }
    this.expiry = Infinity;
    this.specials = specials;
    const beacons = specials
      .filter((t) => t.type === "beacon")
      .map((t) => gridToWorld(t.pos));
    const relays = specials
      .filter((t) => t.type === "chrono_relay")
      .map((t) => gridToWorld(t.pos));
    const clubs = towers
      .filter((t) => t.type === "club" && t.level === 4 && t.upgrade)
      .map((t) => {
        const stats = calculateTowerStats(
          t.type,
          t.level,
          t.upgrade,
          1,
          1,
          t.capstone
        );
        const bank = t.upgrade === "A";
        const radius =
          stats.range ||
          (bank ? INVESTMENT_BANK_BUFF_RANGE : RECRUITMENT_CENTER_BUFF_RANGE);
        return {
          bank,
          pos: gridToWorld(t.pos),
          radiusSq: radius * radius,
          multiplier: 1 + ((bank ? stats.rangeBuff : stats.damageBuff) ?? 0.15),
        };
      });
    this.previous = towers.map((t) => {
      if (t.type === "club") {
        return t;
      }
      const pos = gridToWorld(t.pos);
      const boostEnd = t.boostEnd && now < t.boostEnd ? t.boostEnd : undefined;
      if (boostEnd) {
        this.expiry = Math.min(this.expiry, boostEnd);
      }
      const inspired = boostEnd && t.isBuffed;
      let range = inspired ? SCOTT_RANGE_BUFF : 1;
      let damage = inspired ? SCOTT_DAMAGE_BUFF : 1;
      let speed = 1;
      for (const beacon of beacons) {
        if (distanceSq(pos, beacon) < BEACON_BUFF_RANGE ** 2) {
          range *= BEACON_RANGE_BUFF;
        }
      }
      for (const club of clubs) {
        if (distanceSq(pos, club.pos) > club.radiusSq) {
          continue;
        }
        if (club.bank) {
          range *= club.multiplier;
        } else {
          damage *= club.multiplier;
        }
      }
      for (const relay of relays) {
        if (distanceSq(pos, relay) < CHRONO_RELAY_BUFF_RANGE ** 2) {
          speed *= CHRONO_RELAY_SPEED_BUFF;
        }
      }
      const rangeBoost = Math.min(range, RANGE_BUFF_CAP);
      const damageBoost = Math.min(damage, DAMAGE_BUFF_CAP);
      const attackSpeedBoost = Math.min(speed, ATTACK_SPEED_BUFF_CAP);
      const isBuffed =
        rangeBoost > 1 || damageBoost > 1 || attackSpeedBoost > 1;
      if (
        t.rangeBoost === rangeBoost &&
        t.damageBoost === damageBoost &&
        t.attackSpeedBoost === attackSpeedBoost &&
        t.isBuffed === isBuffed &&
        t.boostEnd === boostEnd
      ) {
        return t;
      }
      return {
        ...t,
        rangeBoost,
        damageBoost,
        attackSpeedBoost,
        isBuffed,
        boostEnd,
      };
    });
    return this.previous;
  }
}
