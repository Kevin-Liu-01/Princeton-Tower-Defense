import type { Position } from "../../types";
import {
  brass,
  iron,
  ivory,
  jade,
  project,
  stone,
} from "../towers/isometricSolids";
import { elevation, Soldier } from "./heraldry";

const mint = "#50ffb4";

function fist(p: Soldier, u: number, v: number, z: number, pulse: number) {
  p.ctx.save();
  p.ctx.translate(...project(u, v, z));
  p.box(0, 0, -11, 11.5, 4, brass, 3);
  p.box(0, 0, -7, 11, 16, stone, 3);
  p.box(0, 0, 9, 11.5, 4, brass, 3);
  p.box(0, 0, 13, 9, 4, ivory, 3, 0.7);
  p.box(0, 0, 17, 4, 2, jade, 2);
  for (let i = -1; i <= 1; i++) {
    p.block(i * 6, 11, -10, 2.9, 4, 13, ivory, 1);
  }
  p.flank(11, 0, 1, () => {
    p.line(
      [
        [-8, 0],
        [8, 0],
      ],
      iron[0],
      3
    );
    p.line(
      [
        [-8, 0],
        [8, 0],
      ],
      mint,
      1
    );
    p.gem(0, 0, 4.5, jade, mint);
  });
  p.glow(...project(0, 0, 19), 7 * pulse, mint);
  p.ctx.restore();
}

export function drawCampusGolemTroop(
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
  const step = moving ? Math.sin(time * 7) : 0;
  const swing = Math.sin(attack * Math.PI);
  const lift = Math.sin(time * 2) * 1.6 + Math.abs(step) * 2;
  const pulse = 0.86 + Math.sin(time * 4) * 0.14 + swing * 0.45;
  const aim = elevation(target, x, y, size, -30, 17, 37, true);
  for (const s of [-1, 1]) {
    const u = s * 12,
      v = s * step * 8,
      h = Math.max(0, step * s) * 6;
    p.block(u, v + 3, h, 10, 12, 10, stone, 3, 0.9);
    p.block(u, v + 3, h + 9, 10, 12, 3, brass, 3);
    const knee = 18 + h * 0.5;
    p.box(u, v, h + 12, 8, knee - h - 12, iron, 2);
    p.box(u, v, knee, 10, 8, stone, 3);
    p.box(u, v, knee + 8, 8, 25 - knee, iron, 2);
    p.line(
      [project(u - 5, v + 11, h + 5), project(u + 5, v + 11, h + 5)],
      stone[1],
      2
    );
  }
  ctx.translate(...project(0, swing * 4, lift));
  const arm = (s: number) => {
    const u = s * 30;
    const v = s < 0 ? 15 + 28 * swing * Math.cos(aim) : 14 - 7 * swing;
    const z = s < 0 ? 36 + 28 * swing * Math.sin(aim) : 34 - lift;
    p.box(u, 0, 32, 9, 22, iron, 3);
    p.relief(
      u,
      8,
      [
        [-4, 29],
        [v + 4, z - 8],
        [v + 4, z + 8],
        [-4, 48],
      ],
      iron
    );
    p.box(u, v * 0.52, (z + 39) * 0.5 - 8, 9, 16, stone, 3);
    p.box(u, v * 0.52, (z + 39) * 0.5 + 6, 9, 3, brass, 3);
    p.box(u, 0, 50, 13, 5, brass, 4);
    p.box(u, 0, 55, 13, 15, stone, 4, 0.76);
    p.box(u, 0, 70, 10, 3, brass, 3);
    p.box(u, 0, 73, 6, 1, jade, 2);
    p.wall(u, 12, 60, -1, () => {
      p.poly(
        [
          [-7, -3],
          [0, 1],
          [7, -3],
          [0, 5],
        ],
        stone[1]
      );
      p.line(
        [
          [-6, -5],
          [0, -2],
          [6, -5],
        ],
        stone[4],
        1.2
      );
    });
    fist(p, u, v, z, pulse);
    if (s < 0 && swing > 0) {
      p.ctx.save();
      p.ctx.globalAlpha *= swing;
      p.glow(...project(u, v + 15, z), 18, mint);
      for (let i = -1; i <= 1; i++) {
        p.line(
          [
            project(u + 6 * i, v + 16, z),
            project(
              u + 11 * i,
              v + 17 + swing * 9,
              z + i * 6 + 10 * swing * Math.sin(aim)
            ),
          ],
          mint,
          1.8
        );
      }
      p.ctx.restore();
    }
  };
  arm(-1);
  p.box(0, 0, 24, 15, 12, iron, 4);
  p.box(0, 0, 30, 17, 5, brass, 4);
  p.box(0, 0, 35, 17, 27, stone, 4, 1.2);
  p.box(0, 0, 61, 21, 5, brass, 5);
  p.flank(18, 0, 47, () => {
    for (let i = 0; i < 3; i++) {
      p.line(
        [
          [-13, 4 * i - 4],
          [7, 4 * i - 4],
        ],
        stone[1],
        1.5
      );
    }
  });
  p.wall(0, 20, 47, -1, () => {
    p.poly(
      [
        [-15, -12],
        [0, -8],
        [15, -12],
        [13, 4],
        [0, 14],
        [-13, 4],
      ],
      iron[1],
      brass[3],
      2
    );
    p.gem(0, 0, 8.4, jade, mint);
    p.glow(0, 0, 12 * pulse, mint);
  });
  p.box(0, 0, 66, 11, 6, iron, 3);
  p.box(0, 2, 71, 14, 20, stone, 3);
  p.box(0, 2, 90, 15, 4, brass, 3);
  p.box(0, 2, 94, 13, 5, stone, 3, 0.74);
  p.box(0, 2, 99, 5, 1, jade, 2);
  p.wall(0, 16, 80, -1, () => {
    p.poly(
      [
        [-12, -8],
        [12, -8],
        [10, 3],
        [0, 8],
        [-10, 3],
      ],
      iron[0],
      brass[2],
      1.5
    );
    for (const s of [-1, 1]) {
      p.line(
        [
          [s * 9, -3],
          [s * 3, 0],
        ],
        mint,
        3
      );
      p.glow(s * 6, -1, 6 * pulse, mint);
    }
    p.poly(
      [
        [-2, -9],
        [2, -9],
        [0, 5],
      ],
      brass[3]
    );
  });
  p.flank(14, 2, 80, () => {
    p.line(
      [
        [-8, -2],
        [2, -2],
        [2, 4],
        [7, 4],
      ],
      stone[0],
      3
    );
    p.line(
      [
        [-8, -2],
        [2, -2],
        [2, 4],
        [7, 4],
      ],
      mint,
      1.1
    );
  });
  arm(1);
  ctx.restore();
}
