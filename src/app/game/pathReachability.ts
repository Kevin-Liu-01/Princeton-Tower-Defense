import { getLevelPaths } from "../constants";
import type { Position } from "../types";
import { distance } from "../utils";
import { getPathMetrics } from "../utils/pathLaneUtils";

type Route = ReturnType<typeof getPathMetrics>;

function projection() {
  return { x: 0, y: 0, segment: 0, t: 0 };
}
type Projection = ReturnType<typeof projection>;

// Keep the first segment on ties, including at junctions and zero-length bends.
function project(path: Route, pos: Position, out: Projection) {
  const { points, lengths } = path;
  let best = Infinity;
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const dx = points[i + 1].x - a.x;
    const dy = points[i + 1].y - a.y;
    const lengthSq = dx * dx + dy * dy;
    const dot = (pos.x - a.x) * dx + (pos.y - a.y) * dy;
    const t = lengthSq ? Math.max(0, Math.min(1, dot / lengthSq)) : 0;
    const x = a.x + t * dx;
    const y = a.y + t * dy;
    const ex = pos.x - x;
    const ey = pos.y - y;
    const dist = Math.sqrt(ex * ex + ey * ey);
    if (dist < best) {
      best = dist;
      out.x = x;
      out.y = y;
      out.segment = i;
    }
  }
  const length = lengths[out.segment];
  out.t = length > 0.0001 ? distance(points[out.segment], out) / length : 0;
  return best < Infinity;
}

function walkDistance(path: Route, a: Projection, b: Projection): number {
  const { lengths, points } = path;
  if (a.segment === b.segment) {
    return lengths[a.segment] * Math.abs(a.t - b.t);
  }
  const lo = a.segment < b.segment ? a : b;
  const hi = lo === a ? b : a;
  let walk = distance(lo, points[lo.segment + 1]);
  for (let i = lo.segment + 1; i < hi.segment; i++) {
    walk += lengths[i];
  }
  return walk + distance(points[hi.segment], hi);
}

/** Share resolved routes and projection scratch space across one combat tick. */
export function createPathReachability(mapKey: string) {
  const routes = getLevelPaths(mapKey).map(({ points }) =>
    getPathMetrics(points)
  );
  const a = projection();
  const b = projection();
  return (unit: Position, enemy: Position, maxDistance: number) => {
    for (const path of routes) {
      if (
        project(path, unit, a) &&
        project(path, enemy, b) &&
        walkDistance(path, a, b) <= maxDistance
      ) {
        return true;
      }
    }
    return false;
  };
}

export function isEnemyReachableAlongPath(
  unitPos: Position,
  enemyPos: Position,
  mapKey: string,
  maxPathDistance: number
): boolean {
  return createPathReachability(mapKey)(unitPos, enemyPos, maxPathDistance);
}

/** Return the intermediate bends of the shortest walk, followed by the target. */
export function getPathWaypoints(
  start: Position,
  end: Position,
  mapKey: string
): Position[] {
  let best: Route | undefined;
  let bestDistance = Infinity;
  let from = 0;
  let to = 0;
  const a = projection();
  const b = projection();
  for (const { points } of getLevelPaths(mapKey)) {
    const path = getPathMetrics(points);
    if (!project(path, start, a) || !project(path, end, b)) {
      continue;
    }
    const distanceAlongPath = walkDistance(path, a, b);
    if (distanceAlongPath < bestDistance) {
      bestDistance = distanceAlongPath;
      best = path;
      from = a.segment;
      to = b.segment;
    }
  }
  const waypoints: Position[] = [];
  if (best) {
    // Do not expose the shared path points to mutable movement queues.
    if (from < to) {
      for (let i = from + 1; i <= to; i++) {
        waypoints.push({ ...best.points[i] });
      }
    } else {
      for (let i = from; i > to; i--) {
        waypoints.push({ ...best.points[i] });
      }
    }
  }
  waypoints.push(end);
  return waypoints;
}
