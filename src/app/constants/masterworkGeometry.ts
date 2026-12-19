import type { TowerType } from "../types";
import { ISO_Y_RATIO } from "./isometric";

// Heights relative to the tower's tile origin, before camera scaling.
export const MASTERWORKS: Record<
  TowerType,
  { radius: number; rise: [number, number] }
> = {
  arch: { radius: 28, rise: [161, 143] },
  cannon: { radius: 27, rise: [103, 113] },
  club: { radius: 26, rise: [151, 147] },
  lab: { radius: 26, rise: [149, 149] },
  library: { radius: 28, rise: [135, 154] },
  mortar: { radius: 27, rise: [100, 133] },
  station: { radius: 33, rise: [130, 157] },
};
export const MASTERWORK_CANNON_HEIGHT = 77;
export const MASTERWORK_MORTAR_HEIGHT = { A: 83, B: 77 };
export const MASTERWORK_ORB_HEIGHT = { A: 108, B: 119 };
export const MASTERWORK_PORTAL_HEIGHT = { A: 92, B: 98 };

export function cannonMuzzle(angle: number, dragon: boolean, recoil: number) {
  const length = (dragon ? 49 : 54) - recoil * 5;
  return {
    x: Math.cos(angle) * length,
    y: Math.sin(angle) * length * ISO_Y_RATIO - MASTERWORK_CANNON_HEIGHT,
    length,
  };
}

export function cannonRecoil(lastAttack: number) {
  return Math.max(0, 1 - (Date.now() - lastAttack) / 150);
}
