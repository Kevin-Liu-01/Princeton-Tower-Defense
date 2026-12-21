import { ISO_Y_RATIO } from "../../constants/isometric";
import type { Position } from "../../types";
import * as solids from "../towers/isometricSolids";

const { brass, crimson, iron, Iso, project, steel, TAU } = solids;

// Local +v is forward (down-left), +u is the near flank. Heights are measured
// up from the ground between the feet, in the same units as a tower model.
export class Soldier extends Iso {
  constructor(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    right = false
  ) {
    super(ctx);
    ctx.save();
    ctx.translate(x, y + size / 2);
    ctx.scale(((right ? -1 : 1) * size) / 100, size / 100);
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
  }

  // Extrude a counterclockwise (forward, height) profile across the body.
  // Fill under the visible facets so there are no seams between planes.
  relief(u: number, width: number, shape: solids.Point[], m: solids.Material) {
    const near = shape.map(([v, z]) => project(u + width, v, z));
    const far = shape.map(([v, z]) => project(u - width, v, z));
    this.poly(far, m[0]);
    for (let i = 0; i < shape.length; i++) {
      const j = (i + 1) % shape.length;
      const dv = shape[j][0] - shape[i][0],
        dz = shape[j][1] - shape[i][1];
      // Moving one unit along both ground axes projects straight down.
      // Test the profile normal (dz, -dv) against that view direction.
      if (dz <= 2 * ISO_Y_RATIO * dv) {
        continue;
      }
      const tone = dv < 0 && dz >= 0 ? 3 : 2;
      this.poly([far[i], far[j], near[j], near[i]], m[tone], m[tone], 0.55);
    }
    this.poly(near, m[1], m[0], 0.85);
    for (let i = 0; i < shape.length; i++) {
      const j = (i + 1) % shape.length;
      if (shape[j][0] < shape[i][0] && shape[j][1] >= shape[i][1]) {
        this.line([near[i], near[j]], m[4], 0.85);
      }
    }
  }

  // Detail on a vertical plate with its own thickness and local artwork.
  flank(u: number, v: number, z: number, draw: () => void) {
    this.wall(u, v, z, 1, draw);
  }

  gem(x: number, y: number, r: number, m: solids.Material, light: string) {
    const a: solids.Point = [x, y - r * 1.4],
      b: solids.Point = [x + r, y],
      c: solids.Point = [x, y + r * 1.4],
      d: solids.Point = [x - r, y];
    this.poly([a, b, c, d], m[1], brass[3], 1.4);
    this.poly([d, a, [x, y]], m[4]);
    this.poly([a, b, [x, y]], m[3]);
    this.poly([d, c, [x, y]], m[2]);
    this.glow(x, y, r * 1.45, light);
  }

  dial(x: number, y: number, r: number, time: number) {
    this.oval(x, y, r, r, brass[1], brass[4], 1);
    this.oval(x, y, r * 0.84, r * 0.84, iron[0], brass[3], 1.4);
    for (let i = 0; i < 12; i++) {
      const a = (i * TAU) / 12;
      this.oval(
        x + Math.cos(a) * r * 0.66,
        y + Math.sin(a) * r * 0.66,
        r * 0.065,
        r * 0.065,
        brass[4]
      );
    }
    this.line(
      [
        [x - r * 0.36, y - r * 0.27],
        [x, y],
        [
          x + Math.sin(time * 0.5) * r * 0.55,
          y - Math.cos(time * 0.5) * r * 0.55,
        ],
      ],
      brass[4],
      1.4
    );
    this.glow(x, y, r * 0.33, "#ffb539");
  }
}

// Convert a live screen-space aim to elevation in the weapon's vertical plane.
// A level strike projects down the road at the standard 1:2 slope.
export function elevation(
  target: Position | undefined,
  x: number,
  y: number,
  size: number,
  u: number,
  v: number,
  z: number,
  right = false
) {
  if (!target) {
    return 0;
  }
  const hand = project(u, v, z),
    k = size / 100;
  const dx = Math.max(
    size * 0.25,
    (target.x - x) * (right ? 1 : -1) + hand[0] * k
  );
  const dy = target.y - y - size / 2 - hand[1] * k;
  return Math.atan(ISO_Y_RATIO - dy / dx);
}

export function helm(
  p: Soldier,
  v: number,
  z: number,
  m: solids.Material,
  light: string,
  t: number,
  winged: boolean
) {
  const fly = 3 * Math.sin(t * 4);
  p.ctx.save();
  p.ctx.translate(...project(0, v, z));
  // Longitudinal crest, visor, cheek guards and a raised central ridge.
  p.box(0, 0, 0, 12, 7, iron, 5);
  p.block(0, 2, 5, 14, 13, 16, m, 5, 0.94);
  p.block(0, 2, 19, 14, 13, 3, brass, 5);
  p.box(0, 1, 22, 13, 8, m, 4, 0.55);
  p.block(0, 1, 30, 4, 7, 3, brass, 1);
  p.relief(
    0,
    3,
    [
      [-27, 29 + fly],
      [-14, 34],
      [-3, 32],
      [4, 33],
      [2, 39],
      [-8, 42],
      [-22, 39 + fly],
    ],
    crimson
  );
  p.relief(
    0,
    1.1,
    [
      [-11, 31],
      [0, 33],
      [10, 28],
      [13, 21],
      [14, 22],
      [12, 30],
      [1, 35],
    ],
    brass
  );
  p.wall(0, 15, 13, -1, () => {
    p.poly(
      [
        [-11, -6],
        [11, -6],
        [9, 3],
        [0, 8],
        [-9, 3],
      ],
      iron[0],
      brass[2],
      1.2
    );
    for (const s of [-1, 1]) {
      p.line(
        [
          [s * 8, -2],
          [s * 3, 0],
        ],
        light,
        2.8
      );
      p.glow(s * 5, -1, 4, light);
    }
    p.poly(
      [
        [-2, -7],
        [2, -7],
        [0, 4],
      ],
      brass[3]
    );
  });
  p.flank(14, 1, 13, () => {
    p.poly(
      [
        [-10, -3],
        [6, -1],
        [9, 5],
        [-3, 10],
        [-10, 7],
      ],
      steel[2],
      brass[2],
      1
    );
    for (let i = 0; i < 3; i++) {
      p.line(
        [
          [-7 + i * 3, 1],
          [-6 + i * 3, 5],
        ],
        iron[0],
        1.2
      );
    }
    if (winged) {
      for (let i = 0; i < 3; i++) {
        const h = 3 * i;
        p.poly(
          [
            [1, 0],
            [12 + h, -2 - h],
            [17 + h, -8 - h],
            [4, -6],
          ],
          i === 2 ? brass[4] : brass[3],
          brass[1],
          0.9
        );
      }
    }
    p.gem(3, -2, 3.8, m, light);
  });
  p.ctx.restore();
}
