const BARRACKS_OWNER_PREFIX = "special_barracks";

export function getBarracksOwnerId(pos: { x: number; y: number }): string {
  return `${BARRACKS_OWNER_PREFIX}_${pos.x}_${pos.y}`;
}

export function isBarracksOwnerId(ownerId: string): boolean {
  return ownerId.startsWith(BARRACKS_OWNER_PREFIX);
}
