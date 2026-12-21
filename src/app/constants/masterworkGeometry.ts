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
export const POD_STAGGER_MS = 150;
export const SALVO_END_MS = 6 * POD_STAGGER_MS;
export const MORTAR_DECK = 62;
export const PYRE_HEIGHT = 77;
export const LAUNCHER_LEAN = 0.32;

// Horizontal offsets are in the map's uncompressed isometric plane.
// The six outer rounds fire clockwise, then the center precision round.
export function rocketPod(angle: number, index: number) {
  const bearing = angle + (index * Math.PI) / 3;
  const radius = index === 6 ? 0 : 19;
  return {
    x: radius * Math.cos(bearing),
    depth: radius * Math.sin(bearing),
    height: index === 6 ? 21 : 13,
  };
}

export function mortarMuzzle(angle: number, missile: boolean, index: number) {
  const pod = missile ? rocketPod(angle, index) : null;
  const height = pod ? MORTAR_DECK + pod.height : PYRE_HEIGHT;
  const lean = (height - (pod ? MORTAR_DECK : 43)) * LAUNCHER_LEAN;
  return {
    x: (pod?.x ?? 0) + Math.cos(angle) * lean,
    depth: (pod?.depth ?? 0) + Math.sin(angle) * lean,
    height,
  };
}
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

export function cannonRecoil(lastAttack: number, now = Date.now()) {
  const age = now - lastAttack;
  if (!lastAttack || age < 0 || age >= 115) {
    return 0;
  }
  return age < 20 ? age / 20 : ((115 - age) / 95) ** 2;
}

export function gatlingSpin(seconds: number, lastAttack: number) {
  // Advance one barrel per shot. Six-fold symmetry brings the idle phase back.
  const age = seconds * 1000 - lastAttack;
  const turn =
    lastAttack && age > 0 && age < 90 ? ((age / 90) * Math.PI) / 3 : 0;
  return seconds * 0.55 + turn;
}
