import type { Position } from "../../types";
import {
  brass,
  crimson,
  iron,
  jade,
  project,
  steel,
} from "../towers/isometricSolids";
import { elevation, helm, Soldier } from "./heraldry";

const amber = "#ffbb48";

function sword(p: Soldier, v: number, z: number, angle: number, swing: number) {
  // Blade lies in the v/z plane, with a raised ridge along the fuller.
  const point = (length: number, side = 0, w = 0) =>
    project(
      -21 + side,
      v + length * Math.cos(angle) - w * Math.sin(angle),
      z + length * Math.sin(angle) + w * Math.cos(angle)
    );
  p.line([point(-11), point(14)], iron[0], 6);
  p.line([point(-11), point(14)], brass[2], 3);
  p.poly(
    [
      point(11, 0, -6),
      point(43, 0, -5),
      point(58),
      point(43, 0, 5),
      point(11, 0, 6),
    ],
    steel[3],
    iron[0],
    1.3
  );
  p.poly(
    [point(11, 0, 6), point(43, 0, 5), point(58), point(11, 2)],
    "#fff7d9"
  );
  p.line([point(12, 2), point(42, 1)], brass[2], 1.8);
  p.line([point(14, 0, -12), point(10), point(14, 0, 12)], brass[3], 4);
  p.glow(...point(10), 6, amber);
  p.glow(...point(52), 4 + 9 * swing, amber);
  p.box(-21, v, z - 5, 6, 10, steel, 2);
  p.box(-21, v, z + 5, 5, 3, jade, 2);
}

export function drawBickerKnight(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  time: number,
  attack: number,
  target: Position | undefined,
  moving: boolean
) {
  const p = new Soldier(ctx, x, y, size, true);
  const step = moving ? Math.sin(time * 9) : 0;
  const swing = Math.sin(attack * Math.PI);
  const lift = Math.sin(time * 2) * 1.3 + Math.abs(step) * 2;
  p.relief(
    0,
    16,
    [
      [-34, 13],
      [-10, 19],
      [-8, 62],
      [-17, 61],
      [-26, 28 + Math.sin(time * 4) * 3],
    ],
    crimson
  );
  for (const s of [-1, 1]) {
    const v = step * s * 8,
      u = s * 10,
      h = Math.max(0, step * s) * 7;
    p.block(u, v + 3, h, 6.5, 10, 7, iron, 2, 0.88);
    p.block(u, v + 6, h + 5, 6, 7, 4, steel, 2, 0.78);
    const cuff = 12 + h * 0.6;
    p.box(u, v, h + 8, 5.6, cuff - h - 8, jade, 2, 1.08);
    p.box(u, v, cuff, 6.8, 3, brass, 2);
    p.box(u, v, cuff + 3, 6, 19 - cuff, jade, 2, 1.08);
    p.box(u, v + 2, 22, 7, 7, steel, 3);
  }
  const gripV = 17 + swing * 10,
    gripZ = 42 + lift;
  const aim = elevation(target, x, y, size, -21, gripV, gripZ, true);
  p.relief(
    -20,
    6,
    [
      [0, 40],
      [gripV, gripZ - 6],
      [gripV, gripZ + 6],
      [0, 55],
    ],
    steel
  );
  p.box(-21, gripV - 6, gripZ - 5, 7, 10, brass, 3);
  sword(
    p,
    gripV,
    gripZ,
    1.17 + (aim - 1.17) * swing + 0.42 * attack * (1 - swing),
    swing
  );
  ctx.translate(0, -lift);
  p.block(0, 0, 24, 18, 15, 15, jade, 4, 0.76);
  p.line(
    [
      project(-13, 15, 25),
      project(14, 15, 25),
      project(18, 11, 25),
      project(18, -11, 25),
    ],
    brass[3],
    3
  );
  p.block(0, 0, 36, 15, 12, 5, iron, 3);
  p.block(0, 0, 41, 14, 11, 20, steel, 4, 1.24);
  p.line([project(-12, 12, 41), project(12, 12, 41)], brass[3], 2);
  p.wall(0, 14, 47, -1, () => {
    p.poly(
      [
        [-11, -10],
        [11, -10],
        [8, 3],
        [0, 9],
        [-8, 3],
      ],
      jade[2],
      brass[3],
      2
    );
    p.gem(0, -2, 5, crimson, amber);
    p.poly(
      [
        [-6, 10],
        [6, 10],
        [7, 22],
        [0, 28],
        [-7, 22],
      ],
      crimson[2],
      brass[2],
      1
    );
  });
  for (const s of [-1, 1]) {
    p.box(s * 19, 0, 48, 10, 6, brass, 4);
    p.box(s * 19, 0, 54, 11, 10, jade, 4, 0.64);
  }
  helm(p, 1, 59, jade, amber, time, true);
  // The clock face sits flush on the near side of a brass heater shield.
  const guard = 8 + swing * 7;
  p.box(21, guard, 34, 7, 15, iron, 3);
  p.relief(
    26,
    2.4,
    [
      [guard + 1, 10],
      [guard + 17, 24],
      [guard + 19, 53],
      [guard, 61],
      [guard - 19, 53],
      [guard - 17, 24],
    ],
    brass
  );
  p.flank(28.5, guard, 37, () => {
    p.poly(
      [
        [-16, -15],
        [0, -21],
        [16, -15],
        [14, 11],
        [0, 23],
        [-14, 11],
      ],
      jade[1],
      brass[3],
      2.6
    );
    p.poly(
      [
        [0, -19],
        [15, -14],
        [13, 10],
        [0, 21],
      ],
      jade[2]
    );
    p.line(
      [
        [-11, 7],
        [0, 16],
        [11, 7],
      ],
      brass[3],
      1.8
    );
    p.dial(0, -3, 12.5, time);
  });
  ctx.restore();
}
