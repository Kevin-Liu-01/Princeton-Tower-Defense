import type { Position } from "../../types";
import {
  brass,
  brick,
  crimson,
  ice,
  indigo,
  iron,
  ivory,
  jade,
  project,
  steel,
} from "../towers/isometricSolids";
import { elevation, helm, Soldier } from "./heraldry";
import { drawRiderLayer } from "./troopHelpers";

const aqua = "#63eaff",
  amber = "#ffb539";
const sides = [-1, 1];

function saddleHeight(time: number, moving: boolean) {
  return 8 + (moving ? Math.cos(time * 18) * 1.6 : Math.sin(time * 2.6) * 1.25);
}

function horse(p: Soldier, time: number, lancer: boolean, moving: boolean) {
  const coat = lancer ? steel : brick;
  const m = lancer ? indigo : jade;
  const t = time * 9,
    swish = 5 * Math.sin(time * 4);
  // A diagonal pair lifts together. The two rows are separated on the u axis,
  // not by an arbitrary screen offset, even at the extremes of a stride.
  for (const s of sides) {
    for (const leg of sides) {
      const phase = leg * s;
      const stride = moving ? phase * Math.sin(t) * 10 : 0;
      const lift = moving ? Math.max(0, phase * Math.cos(t)) * 9 : 0;
      const u = s * 11,
        v = leg * 24,
        hoof = v + stride + leg * 2;
      const knee = v + stride * 0.55 + leg * 4;
      // Build up from the hoof. Each segment starts inside the rim below it,
      // so the leg occludes the middle of both bands even during a stride.
      const ankle = lift + 8;
      const joint = 17 + lift * 0.6;
      p.box(u, hoof + 1, lift, 5, 5, iron, 1.5, 0.84);
      p.box(u, hoof, lift + 5, 4.7, 3, brass, 1.5);
      p.block(
        u,
        hoof,
        ankle,
        3.8,
        3.8,
        joint - ankle,
        coat,
        1,
        1.08,
        knee - hoof
      );
      p.box(u, knee, joint, 5, 5, m, 2);
      p.box(u, knee, joint + 5, 5.3, 2, brass, 1.5);
      p.block(
        u,
        knee,
        joint + 7,
        4.5,
        4.5,
        39 - joint,
        coat,
        1.2,
        1.42,
        v - knee
      );
    }
  }
  const bob = saddleHeight(time, moving);
  p.ctx.translate(0, -bob);
  p.relief(
    0,
    4,
    [
      [-58, 4 + swish],
      [-49, 16],
      [-38, 37],
      [-27, 41],
      [-31, 49],
      [-45, 44],
      [-53, 33],
    ],
    coat
  );
  p.line(
    [project(5, -36, 45), project(5, -47, 35), project(5, -55, 15 + swish)],
    coat[3],
    2.2
  );
  p.relief(
    0,
    14,
    [
      [-29, 23],
      [-15, 21],
      [19, 21],
      [33, 27],
      [39, 42],
      [29, 53],
      [-24, 53],
      [-35, 46],
      [-36, 32],
    ],
    coat
  );
  // Folded saddlecloth, trimmed in the colors of the station pennants.
  p.relief(
    14,
    1,
    [
      [-31, 29],
      [-22, 22],
      [-7, 29],
      [13, 23],
      [29, 29],
      [28, 48],
      [18, 55],
      [-23, 54],
      [-31, 46],
    ],
    m
  );
  p.flank(15, 0, 43, () => {
    p.line(
      [
        [-27, -3],
        [-6, -10],
        [15, -9],
        [28, -4],
      ],
      brass[2],
      1.6
    );
    p.line(
      [
        [-28, 11],
        [-12, 17],
        [7, 11],
        [22, 18],
        [29, 13],
      ],
      brass[3],
      2.4
    );
    p.poly(
      [
        [10, -9],
        [28, -5],
        [28, 9],
        [22, 15],
        [12, 10],
      ],
      lancer ? indigo[2] : crimson[2],
      brass[3],
      1.5
    );
    p.gem(20, 2, 4.5, lancer ? ice : crimson, lancer ? aqua : amber);
    if (!lancer) {
      p.dial(-7, 0, 10, time);
    }
  });
  if (lancer) {
    // A sloping neck, a long face and cheek plates on the horse's near side.
    p.ctx.save();
    p.ctx.translate(...project(0, 3, 8));
    p.relief(
      0,
      11,
      [
        [12, 42],
        [32, 31],
        [43, 50],
        [48, 69],
        [37, 77],
        [27, 68],
      ],
      steel
    );
    p.relief(
      0,
      6,
      [
        [19, 49],
        [35, 69],
        [37, 78],
        [25, 73],
        [17, 65],
        [20, 63],
        [13, 57],
      ],
      indigo
    );
    p.relief(
      0,
      10,
      [
        [35, 59],
        [47, 55],
        [58, 43],
        [66, 46],
        [68, 54],
        [52, 74],
        [36, 76],
      ],
      steel
    );
    for (const u of sides) {
      p.relief(
        6 * u,
        2.5,
        [
          [33, 70],
          [42, 72],
          [39, 86],
        ],
        iron
      );
    }
    p.relief(
      0,
      11,
      [
        [37, 63],
        [53, 57],
        [61, 64],
        [49, 77],
        [36, 76],
      ],
      indigo
    );
    p.relief(
      0,
      2,
      [
        [49, 74],
        [57, 67],
        [65, 90],
      ],
      brass
    );
    p.relief(
      0,
      10,
      [
        [57, 43],
        [67, 45],
        [69, 54],
        [63, 58],
        [56, 52],
      ],
      iron
    );
    p.flank(11, 48, 66, () => {
      p.line(
        [
          [-12, 0],
          [-2, 6],
          [8, 3],
        ],
        brass[3],
        2
      );
      p.line(
        [
          [6, 6],
          [16, 12],
          [21, 17],
        ],
        steel[4],
        1.4
      );
      p.line(
        [
          [2, 12],
          [16, 19],
          [22, 25],
        ],
        indigo[2],
        4
      );
      p.oval(2, 12, 3, 3, brass[2], brass[4]);
      p.line(
        [
          [-6, 0],
          [0, -3],
        ],
        aqua,
        2.7
      );
      p.glow(-3, -2, 6, aqua);
      p.line(
        [
          [-14, 10],
          [-14, 18],
          [3, 14],
          [21, 8],
          [33, -1],
        ],
        brass[2],
        1.8
      );
      p.oval(-16, 16, 2, 1, iron[0]);
    });
    p.wall(0, 65, 51, -1, () => {
      p.poly(
        [
          [-9, -5],
          [9, -5],
          [8, 4],
          [-8, 4],
        ],
        iron[1],
        brass[2],
        1.3
      );
      for (const s of sides) {
        p.oval(s * 5, 0, 1.6, 2.4, iron[0]);
      }
    });
    p.line(
      [project(-10, 56, 69), project(0, 56, 70), project(10, 56, 69)],
      brass[3],
      1.6
    );
    p.ctx.restore();
    p.block(0, -2, 49, 14, 15, 6, iron, 4);
    p.line(
      [project(-9, 13, 54), project(10, 13, 54), project(14, 9, 54)],
      brass[3],
      3
    );
  } else {
    p.block(0, 23, 40, 12, 13, 11, brick, 4, 0.9);
    p.block(0, 23, 51, 13, 13, 5, brass, 4);
    p.wall(0, 36, 37, -1, () => {
      p.poly(
        [
          [-10, -10],
          [10, -10],
          [8, 3],
          [0, 10],
          [-8, 3],
        ],
        crimson[2],
        brass[3],
        1.8
      );
      p.gem(0, -1, 4, crimson, amber);
    });
  }
}

function rider(p: Soldier, t: number, lancer: boolean) {
  const m = lancer ? indigo : jade,
    light = lancer ? aqua : amber;
  const v = lancer ? -3 : 21;
  p.ctx.save();
  p.ctx.translate(...project(0, v, 55));
  const fly = 4 * Math.sin(t * 3);
  p.relief(
    0,
    10,
    [
      [-47, 6 + fly],
      [-19, 10],
      [-6, 22],
      [-9, 32],
      [-31, 22],
      [-53, 14 + fly],
      [-39, 12 + fly],
    ],
    lancer ? indigo : crimson
  );
  if (!lancer) {
    p.relief(
      0,
      7,
      [
        [-13, 5],
        [-6, 16],
        [-19, 43],
        [-27, 39],
      ],
      brick
    );
    for (let i = 0; i < 3; i++) {
      const a = -25 - i * 4;
      p.line([project(i * 3, a + 6, 30), project(i * 3, a, 51)], brass[3], 2);
      p.relief(
        i * 3,
        1.5,
        [
          [a, 46],
          [a + 3, 53],
          [a - 2, 57],
          [a - 3, 48],
        ],
        ivory
      );
    }
  }
  p.block(0, 0, 0, 12, 10, 29, m, 4, 1.24);
  p.flank(13, 1, 13, () => {
    for (let i = 0; i < 3; i++) {
      p.line(
        [
          [-9, i * 5 - 4],
          [5, i * 5 - 4],
          [8, i * 5 - 7],
        ],
        m[3],
        1.6
      );
    }
  });
  p.line(
    [project(-12, 10, 3), project(12, 10, 3), project(12, -10, 3)],
    brass[3],
    3
  );
  p.wall(0, 12, 17, -1, () => {
    for (let i = -1; i <= 1; i++) {
      const y = i * 6;
      p.poly(
        [
          [-10, y - 6],
          [0, y - 2],
          [10, y - 6],
          [10, y],
          [0, y + 5],
          [-10, y],
        ],
        m[2],
        brass[3],
        1.2
      );
    }
    p.gem(0, -3, 4, lancer ? ice : crimson, light);
  });
  if (lancer) {
    p.relief(
      16,
      5,
      [
        [-4, -19],
        [5, -19],
        [10, -8],
        [6, 4],
        [-5, 7],
        [0, -7],
      ],
      steel
    );
    p.flank(21, 3, -15, () => {
      p.poly(
        [
          [-8, 0],
          [4, 0],
          [5, 7],
          [-8, 7],
        ],
        iron[1],
        iron[0]
      );
      p.poly(
        [
          [-8, -14],
          [4, -14],
          [3, -7],
          [-6, -5],
        ],
        indigo[2],
        brass[3],
        1.6
      );
    });
  }
  for (const s of sides) {
    p.box(15 * s, 0, 18, 8, 5, brass, 3);
    p.box(15 * s, 0, 23, 9, 9, m, 3, 0.7);
  }
  helm(p, 0, 29, m, light, t, !lancer);
  p.ctx.restore();
}

function stationBody(lancer: boolean, moving: boolean) {
  return (
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    t: number
  ) => {
    const p = new Soldier(ctx, x, y, size);
    horse(p, t, lancer, moving);
    rider(p, t, lancer);
    ctx.restore();
  };
}
export const veteranLayers = {
  "defender:vanguard": stationBody(false, false),
  "defender:vanguard:run": stationBody(false, true),
  "defender:lancer": stationBody(true, false),
  "defender:lancer:run": stationBody(true, true),
};

function volley(p: Soldier, angle: number, swing: number) {
  const v = 65 + 4 * swing,
    h = 73;
  const bow = (f: number, z: number) =>
    project(
      0,
      v + f * Math.cos(angle) - z * Math.sin(angle),
      h + f * Math.sin(angle) + z * Math.cos(angle)
    );
  const pull = 18 + 13 * swing;
  const nock = bow(-pull, 0);
  p.line([project(17, 21, 77), project(22, 19, 64), nock], iron[0], 12);
  p.line([project(17, 21, 79), project(22, 19, 66), nock], jade[3], 8);
  p.box(22, 19, 61, 5, 6, brass, 2);
  p.box(22, 19, 65, 4, 4, steel, 2);
  p.oval(...nock, 5, 5, steel[2], brass[3], 1.4);
  for (const s of sides) {
    const limb = [
      bow(0, 0),
      bow(6, 13 * s),
      bow(3, 22 * s),
      bow(-7, 32 * s),
      bow(-6, 38 * s),
    ];
    p.line(limb, iron[0], 6);
    p.line(limb, brass[3], 3.6);
    p.poly(
      [bow(3, 6 * s), bow(13, 19 * s), bow(6, 15 * s), bow(1, 24 * s)],
      jade[2],
      brass[4]
    );
    p.line([bow(-6, 38 * s), nock], ivory[4], 1.35);
    p.oval(...bow(-6, 38 * s), 2.8, 2.8, brass[3]);
    const f = 46 - pull;
    p.line([nock, bow(f, 5 * s)], brass[4], 2);
    p.poly(
      [
        bow(f + 9, 6 * s),
        bow(f, 5 * s + 4),
        bow(f - 2, 5 * s),
        bow(f, 5 * s - 4),
      ],
      brass[3],
      brick[0]
    );
    p.glow(...bow(f + 3, 5 * s), 5 + 5 * swing, amber);
  }
  p.gem(...bow(0, 0), 5, crimson, amber);
}

function lance(p: Soldier, angle: number, swing: number, time: number) {
  const u = -25,
    v = 5 + 9 * swing,
    h = 68;
  const tip = (a: number, b = 0) =>
    project(
      u,
      v + a * Math.cos(angle) - b * Math.sin(angle),
      h + a * Math.sin(angle) + b * Math.cos(angle)
    );
  const hand = tip(0);
  p.line([project(-18, -3, 77), hand], iron[0], 14);
  p.line([project(-18, -3, 78), hand], steel[3], 10);
  p.line([tip(-22), tip(73)], iron[0], 6);
  p.line([tip(-22), tip(73)], brass[3], 3);
  p.poly([tip(63), tip(72, 8), tip(84), tip(72, -8)], ice[2], brass[3], 1.8);
  p.poly([tip(64), tip(72, 8), tip(83), tip(72, 1)], ice[4]);
  p.glow(...tip(78), 7 + 10 * swing, aqua);
  const [px, py] = tip(62);
  p.ctx.save();
  p.ctx.translate(px, py);
  p.flank(0, 0, 0, () => {
    p.poly(
      [
        [0, 0],
        [19, 4 + Math.sin(time * 4) * 3],
        [14, 10],
        [22, 16],
        [0, 14],
      ],
      indigo[2],
      brass[3],
      1.4
    );
    p.gem(8, 7, 3.4, ice, aqua);
  });
  p.ctx.restore();
  p.poly(
    [tip(10), tip(19, 11), tip(6, 6), tip(6, -6), tip(19, -11)],
    brass[3],
    brass[1]
  );
  p.box(u, v, h - 6, 7, 12, steel, 3);
  p.line(
    [
      project(u - 5, v + 7, h + 3),
      project(u + 4, v + 7, h + 3),
      project(u + 7, v + 4, h + 3),
    ],
    brass[3],
    2.3
  );
}

function shield(p: Soldier) {
  // A tall kite shield protects the flank; its emblem follows the shield plane.
  p.relief(
    30,
    2,
    [
      [-5, 39],
      [11, 53],
      [13, 79],
      [-4, 87],
      [-22, 78],
      [-21, 54],
    ],
    brass
  );
  p.flank(32, -4, 64, () => {
    p.poly(
      [
        [-16, -13],
        [0, -21],
        [15, -13],
        [13, 9],
        [0, 22],
        [-14, 9],
      ],
      indigo[1],
      brass[3],
      2.4
    );
    p.poly(
      [
        [0, -19],
        [14, -12],
        [12, 8],
        [0, 20],
      ],
      indigo[2]
    );
    p.line(
      [
        [-12, -9],
        [-9, 6],
        [0, 15],
        [9, 6],
        [12, -9],
      ],
      steel[4],
      1.8
    );
    p.gem(0, -2, 6, ice, aqua);
    for (const s of sides) {
      p.oval(s * 11, -11, 1.7, 1.7, brass[4]);
    }
  });
}

export function drawStationVeteran(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  time: number,
  zoom: number,
  lancer: boolean,
  attack: number,
  target: Position | undefined,
  moving: boolean,
  dpr?: number
) {
  const name = lancer ? "lancer" : "vanguard";
  const key = moving ? (`${name}:run` as const) : name;

  const swing = Math.sin(attack * Math.PI);
  const bob = saddleHeight(time, moving);
  const far = new Soldier(ctx, x, y, size);
  ctx.translate(0, -bob);
  if (lancer) {
    const aim = elevation(target, x, y, size, -25, 5 + 9 * swing, 68 + bob);
    lance(far, 1.45 * (1 - swing) + aim * swing, swing, time);
  } else {
    // The bow arm passes behind the rider's visor.
    const grip = project(0, 65 + 4 * swing, 73);
    far.line([project(-15, 21, 77), grip], iron[1], 10);
    far.line([project(-15, 21, 79), grip], brass[3], 6);
  }
  ctx.restore();
  drawRiderLayer(
    ctx,
    x,
    y,
    size,
    time,
    zoom,
    dpr,
    key,
    veteranLayers[`defender:${key}`]
  );
  const p = new Soldier(ctx, x, y, size);
  ctx.translate(0, -bob);
  if (lancer) {
    shield(p);
  } else {
    const aim = target
      ? elevation(target, x, y, size, 0, 65 + 4 * swing, 73 + bob)
      : 0.07;
    volley(p, aim, swing);
  }
  ctx.restore();
}
