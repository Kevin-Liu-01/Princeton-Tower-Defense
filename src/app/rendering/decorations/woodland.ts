import { ISO_Y_RATIO } from "../../constants/isometric";
import { createSeededRandom } from "../../utils/seededRandom";
import { Iso, TAU } from "../towers/isometricSolids";
import type { Material, Point } from "../towers/isometricSolids";
import { drawDirectionalShadow } from "./shadowHelpers";

const leaves: Material[] = [
  ["#102f2b", "#1a553b", "#358349", "#68aa47", "#bad962"],
  ["#102d2b", "#194f38", "#257553", "#47a763", "#93d579"],
  ["#193120", "#355628", "#648736", "#9fbb3a", "#e2dd74"],
  ["#122e30", "#1b5046", "#287d67", "#48a36a", "#9fda70"],
];
const marsh: Material = ["#101e2a", "#18393b", "#295545", "#60904a", "#a8b856"];
type Rng = () => number;

function spray(p: Iso, x: number, y: number, m: Material, k: number) {
  p.poly(
    [
      [x, y],
      [x - 4, y - 1],
      [x - 5, y - 3],
      [x - 2, y - 2],
    ],
    m[k]
  );
  p.poly(
    [
      [x, y],
      [x - 1, y - 3],
      [x + 1, y - 5],
      [x + 2, y - 2],
    ],
    m[k]
  );
  p.poly(
    [
      [x, y],
      [x + 2, y - 2],
      [x + 5, y - 2],
      [x + 3, y],
    ],
    m[k - 1]
  );
}

// A scalloped profile and three broken light planes keep the crown legible at 1x.
function crown(p: Iso, m: Material, rng: Rng) {
  const rim: Point[] = [];
  for (let i = 0; i < 24; i++) {
    const a = (i * TAU) / 24,
      r = (i % 2 === 0 ? 11 : 8.7) + rng() * 2;
    rim.push([r * Math.cos(a), 0.72 * r * Math.sin(a)]);
  }
  p.poly(rim, m[0]);
  p.poly(
    rim.map(([x, y]) => [x - 0.4, y * 0.85 - 1.9]),
    m[1]
  );
  p.poly(
    rim.map(([x, y]) => [x * 0.92 - 1, y * 0.72 - 3]),
    m[2]
  );
  p.poly(
    rim.map(([x, y]) => [x * 0.72 - 2, y * 0.51 - 5.3]),
    m[3]
  );
  for (let i = 0; i < 6; i++) {
    spray(p, rng() * 13 - 7, 4 - i * 1.9 + rng(), m, i > 4 ? 4 : i > 2 ? 3 : 2);
  }
}

function trunk(p: Iso, burnt: boolean) {
  const dark = burnt ? "#211729" : "#32202a",
    mid = burnt ? "#412939" : "#774633",
    sun = burnt ? "#8e4540" : "#be8050";
  for (const s of [-1, 1]) {
    p.poly(
      [
        [0, -11],
        [s * 4, -8],
        [s * 7, -2],
        [s * 13, 1],
        [s * 7, 1],
        [s, 0],
      ],
      dark
    );
    p.line(
      [
        [s * 3, -6],
        [s * 6, -1],
        [s * 9, 0],
      ],
      mid,
      1.8
    );
    p.poly(
      [
        [0, -12],
        [s * 12, -23],
        [s * 15, -34],
        [s * 10, -25],
        [s * 2, -22],
      ],
      dark
    );
    p.line(
      [
        [0, -18],
        [s * 10, -24],
        [s * 13, -29],
      ],
      mid,
      2
    );
  }
  p.poly(
    [
      [-8, 4],
      [-4, -7],
      [-6, -26],
      [2, -39],
      [0, -24],
      [5, -12],
      [5, -4],
      [9, 5],
      [1, 2],
      [-2, 6],
    ],
    dark
  );
  p.poly(
    [
      [-6, 3],
      [-3, -5],
      [-5, -25],
      [1, -35],
      [-2, -22],
      [2, -9],
      [0, -3],
      [-2, 4],
      [-2, 0],
    ],
    mid
  );
  p.line(
    [
      [-5, 1],
      [-2, -8],
      [-4, -21],
    ],
    sun,
    1.4
  );
  p.line(
    [
      [0, -2],
      [2, -10],
      [0, -15],
    ],
    dark,
    1.4
  );
}

function grove(p: Iso, m: Material, rng: Rng, bush: boolean) {
  const layers = bush
    ? [
        [0, -6, 1],
        [-8, -8, 0.72],
        [7, -7, 0.8],
        [0, -12, 0.84],
      ]
    : [
        [1, -28, 1.5],
        [-13, -25, 0.91],
        [13, -28, 1],
        [3, -24, 1],
        [-9, -35, 1.1],
        [9, -37, 0.96],
        [-1, -43, 1.15],
      ];
  if (!bush) {
    trunk(p, false);
  }
  for (const [x, y, s] of layers) {
    const k = s * (0.9 + 0.18 * rng());
    p.ctx.save();
    p.ctx.translate(x + rng() * 3 - 1.5, y + rng() * 3 - 2);
    p.ctx.scale(k, k);
    if (m === marsh) {
      for (let i = 0; i < 4; i++) {
        const u = rng() * 19 - 10;
        p.line(
          [
            [u, 1],
            [u + 1, 10],
            [u - 1, 13 + rng() * 9],
          ],
          m[i % 3],
          1.6
        );
      }
    }
    crown(p, m, rng);
    p.ctx.restore();
  }
  if (bush || rng() < 0.28) {
    const col = m === marsh ? "#67efd1" : rng() > 0.5 ? "#ffe995" : "#ffc8ab";
    for (let i = 0; i < 7; i++) {
      const x = rng() * 24 - 12,
        y = rng() * 8 - (bush ? 14 : 34);
      p.oval(x, y, 1.5, 1.3, col);
      p.oval(x + 1, y, 0.7, 0.8, "#cd5824");
    }
  }
}

function fir(p: Iso, rng: Rng) {
  trunk(p, false);
  for (let j = 0; j < 5; j++) {
    const z = 14 + 9 * j,
      w = 20 - 3.1 * j;
    const tip: Point = [0, -z - 21];
    for (let i = 0; i < 8; i++) {
      const a = ((i + 0.5) * Math.PI) / 8,
        x = w * Math.cos(a),
        y = -z + w * ISO_Y_RATIO * Math.sin(a) + rng() * 3;
      const k = w * 0.24;
      p.poly(
        [tip, [x + k, y - 4], [x, y + 2], [x - k, y - 2]],
        i < 4 ? "#10374a" : "#1a585a"
      );
      p.poly(
        [tip, [x + k, y - 6], [x, y - 1], [x - k, y - 4]],
        i < 4 ? "#659ac1" : "#b3d9ed"
      );
      p.poly(
        [tip, [x + k * 0.55, y - 8], [x - 1, y - 4], [x - k, y - 4]],
        i < 4 ? "#abd4ec" : "#f5fffe"
      );
    }
  }
}

type Kind = "pine" | "tree" | "bush" | "swamp" | "ember";
function woodland(kind: Kind) {
  return (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    s: number,
    variant: number,
    gx: number,
    gy: number,
    time = 0
  ) => {
    const rng = createSeededRandom(
      Math.round(gx * 1741 + gy * 3299 + variant * 31)
    );
    const bush = kind === "bush",
      w = bush ? 13 : 20;
    drawDirectionalShadow(
      ctx,
      x,
      y,
      s,
      w * s,
      w * s * ISO_Y_RATIO,
      (bush ? 15 : 43) * s,
      0.36
    );
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * (0.87 + rng() * 0.23), s * (0.86 + rng() * 0.27));
    const p = new Iso(ctx);
    if (kind === "pine") {
      fir(p, rng);
    } else if (kind === "ember") {
      trunk(p, true);
      for (let i = 0; i < 7; i++) {
        const u = rng() * 20 - 10,
          v = -9 - ((rng() * 28 + time * 5) % 30);
        p.glow(u, v, 3, "#ff5021");
        p.oval(u, v, 0.7, 1, "#ffb441");
      }
    } else {
      const m =
        kind === "swamp"
          ? marsh
          : leaves[Math.floor(Math.abs(variant)) % leaves.length];
      if (m === marsh) {
        p.oval(0, 0, 16, 16 * ISO_Y_RATIO, "#14333296", "#71ad855e", 1);
      }
      grove(p, m, rng, bush);
    }
    ctx.restore();
  };
}
export const drawTree = woodland("tree");
export const drawBush = woodland("bush");
export const drawPine = woodland("pine");
export const drawSwampTree = woodland("swamp");
export const drawCharredTree = woodland("ember");
