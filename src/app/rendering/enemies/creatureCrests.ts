import {
  Iso,
  brass,
  copper,
  crimson,
  ice,
  iron,
  ivory,
  jade,
  steel,
} from "../towers/isometricSolids";

const crests = {
  mane: copper,
  ruff: steel,
  plume: ivory,
  firebird: brass,
  thorn: jade,
  fins: jade,
  shard: ice,
  obsidian: iron,
  flame: crimson,
  bone: ivory,
};

// Local to the animated skull. The face and eyes paint over the roots.
export function creatureCrest(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  kind: keyof typeof crests
) {
  if (radius <= 0) {
    return;
  }
  const p = new Iso(ctx),
    m = crests[kind];
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(radius, radius);
  ctx.lineJoin = "round";
  if (kind === "plume" || kind === "firebird") {
    for (let i = 2; i >= 0; i--) {
      const dx = -1.76 + i * 0.23,
        dy = -1.07 + i * 0.49;
      p.poly(
        [
          [0.54, 0.28],
          [-0.64, 0.25],
          [dx, dy],
          [-0.33, dy * 0.63],
        ],
        i === 2 ? m[1] : m[2],
        m[0],
        0.08
      );
      p.poly(
        [
          [0.54, 0.28],
          [dx, dy],
          [-0.33, dy * 0.63],
        ],
        i === 0 ? m[4] : m[3]
      );
    }
  } else if (kind === "bone") {
    p.poly(
      [
        [-0.92, -0.12],
        [-0.66, -0.52],
        [-0.26, -0.35],
        [0.03, -0.66],
        [0.68, -0.4],
        [0.85, 0.02],
        [0.16, 0.37],
        [-0.18, 0.36],
      ],
      m[2],
      m[0],
      0.09
    );
    p.poly(
      [
        [-0.92, -0.12],
        [-0.66, -0.52],
        [-0.26, -0.35],
        [0.03, -0.66],
        [0.68, -0.4],
        [-0.19, -0.08],
      ],
      m[4]
    );
    p.line(
      [
        [0.27, -0.55],
        [0.06, -0.22],
        [0.18, -0.14],
        [-0.07, 0.32],
      ],
      m[0],
      0.1
    );
  } else {
    for (const side of [-1, 1]) {
      const tuft = kind === "mane" || kind === "ruff";
      if (tuft || kind === "thorn") {
        const tip = tuft ? 0.68 : -0.84;
        p.poly(
          [
            [side * 0.46, -0.45],
            [side * 1.44, tip],
            [side * 1.05, tip + 0.04],
            [side * 1.22, tip + 0.39],
            [side * 0.48, 0.55],
          ],
          m[1],
          m[0],
          0.085
        );
        p.poly(
          [
            [side * 0.46, -0.45],
            [side * 1.44, tip],
            [side * 0.83, tip * 0.43],
          ],
          m[3]
        );
      }
      const h =
        kind === "shard" || kind === "thorn" ? -1.43 : tuft ? -0.54 : -0.92;
      const u = side * (tuft ? 1.29 : 0.96);
      p.poly(
        [
          [0, 0.39],
          [side * 0.86, -0.07],
          [u, h],
          [side * 0.27, -0.42],
        ],
        m[1],
        m[0],
        0.09
      );
      p.poly(
        [
          [0, 0.26],
          [u, h],
          [side * 0.27, -0.42],
        ],
        side === 1 ? m[2] : m[3]
      );
      p.line(
        [
          [u, h],
          [side * 0.27, -0.42],
          [0, 0.18],
        ],
        kind === "obsidian" ? "#ff862c" : m[4],
        0.066
      );
    }
    if (kind === "fins" || kind === "flame" || kind === "shard") {
      p.poly(
        [
          [0, -1.34],
          [0.34, -0.3],
          [0, 0.35],
          [-0.34, -0.3],
        ],
        m[2],
        m[0],
        0.07
      );
      p.poly(
        [
          [0, -1.34],
          [0, 0.35],
          [-0.34, -0.3],
        ],
        m[4]
      );
    }
  }
  ctx.restore();
}
