import { ISO_Y_RATIO } from "../../constants/isometric";
import {
  MASTERWORKS,
  MASTERWORK_ORB_HEIGHT,
  MASTERWORK_PORTAL_HEIGHT,
  MORTAR_DECK,
  PYRE_HEIGHT,
  LAUNCHER_LEAN,
  POD_STAGGER_MS,
  rocketPod,
  MASTERWORK_CANNON_HEIGHT,
  cannonMuzzle,
  cannonRecoil,
  gatlingSpin,
} from "../../constants/masterworkGeometry";
import type { Position, Tower } from "../../types";
import * as solids from "./isometricSolids";
import { drawCachedBase } from "./towerSpriteCache";

type Material = solids.Material;
type Point = solids.Point;
type Iso = solids.Iso;
const {
  Iso,
  project,
  TAU,
  iron,
  steel,
  brass,
  copper,
  brick,
  stone,
  ivory,
  jade,
  crimson,
  indigo,
  ice,
  amethyst,
  coal,
} = solids;

const sides = [-1, 1];
const amber = "#ffab39",
  aqua = "#63eaff",
  ruby = "#ff532f",
  mint = "#50ffb4",
  lilac = "#ca79ff";

function foundation(p: Iso, r: number, m: Material, light: string) {
  p.box(0, 0, -5, r, 6, iron, 4);
  p.box(0, 0, 1, r + 0.5, 1.5, m, 4);
  p.box(0, 0, 2.5, r, 4, steel, 4);
  p.box(0, 0, 6.5, r - 1, 1.5, iron, 3);
  for (const side of sides) {
    p.wall(side === 1 ? r : 0, side === 1 ? 0 : r, 2, side, () => {
      for (let x = -r + 6; x < r - 4; x += 6) {
        p.line(
          [
            [x, 0],
            [x, -4],
          ],
          iron[0],
          0.7
        );
        p.oval(x + 2, -2, 0.7, 0.8, steel[4]);
      }
      for (const x of [-r + 8, r - 8]) {
        p.poly(
          [
            [x - 2, -2],
            [x, -5],
            [x + 2, -2],
            [x, 1],
          ],
          m[2]
        );
        p.glow(x, -2, 2.7, light);
      }
    });
  }
  p.shadow(0, 0, 8, r * 1.37);
}

// Inset stonework and leaded glass, in wall-local coordinates.
function lancet(
  p: Iso,
  x: number,
  bottom: number,
  w: number,
  h: number,
  trim: Material,
  light: string
) {
  const top = bottom - h;
  const path = (d: number): Point[] => [
    [x - w + d, bottom - d],
    [x - w + d, top + w],
    [x, top + d],
    [x + w - d, top + w],
    [x + w - d, bottom - d],
  ];
  p.poly(path(0), trim[2], trim[0]);
  p.poly(path(0.95), iron[0], trim[4], 0.45);
  p.poly(path(1.8), light + "b3", coal, 0.4);
  p.line(
    [
      [x, top + 2],
      [x, bottom - 1],
    ],
    trim[0],
    0.9
  );
  p.line(
    [
      [x - w + 1, top + w + 2],
      [x + w - 1, top + w + 2],
    ],
    trim[0],
    0.8
  );
  p.line(
    [
      [x - w - 0.6, bottom],
      [x + w + 0.6, bottom],
    ],
    trim[3],
    1.5
  );
  p.glow(x, top + w + 3, w * 1.2, light);
}

function portal(
  p: Iso,
  bottom: number,
  r: number,
  trim: Material,
  light: string,
  portcullis = false
) {
  const c = p.ctx;
  const y = bottom - r * 1.6;
  for (const [i, fill] of [trim[0], trim[2], trim[4], iron[0]].entries()) {
    const w = r + 3 - i;
    c.beginPath();
    c.arc(0, y, w, Math.PI, TAU);
    c.lineTo(w, bottom);
    c.lineTo(-w, bottom);
    c.fillStyle = fill;
    c.fill();
  }
  for (let i = 0; i <= 10; i++) {
    const a = (Math.PI * i) / 10;
    p.line(
      [
        [Math.cos(a) * r, y - Math.sin(a) * r],
        [Math.cos(a) * (r + 3), y - Math.sin(a) * (r + 3)],
      ],
      trim[0],
      0.7
    );
  }
  const g = c.createLinearGradient(0, y, 0, bottom);
  g.addColorStop(0, light + "16");
  g.addColorStop(1, light);
  c.fillStyle = g;
  c.fillRect(-r + 1, y, 2 * r - 2, bottom - y);
  if (portcullis) {
    for (let x = -r + 2; x < r; x += 3) {
      const end = y + 5 - Math.abs(x) * 0.5;
      p.poly(
        [
          [x - 1, y - r + Math.abs(x) * 0.6],
          [x + 1, y - r + Math.abs(x) * 0.6],
          [x, end],
        ],
        steel[2]
      );
    }
  } else {
    p.line(
      [
        [0, y - r],
        [0, bottom],
      ],
      iron[1],
      1
    );
    for (const a of sides) {
      p.oval(a * 1.6, bottom - r * 0.8, 0.7, 1, brass[4]);
    }
  }
  p.poly(
    [
      [-2, y - r - 4],
      [2, y - r - 4],
      [1, y - r + 1],
      [-1, y - r + 1],
    ],
    trim[3]
  );
  p.glow(0, y - r - 1, 3.8, light);
}

function hall(
  p: Iso,
  r: number,
  z: number,
  h: number,
  wall: Material,
  trim: Material,
  light: string,
  gated = false
) {
  p.box(0, 0, z, r, h, wall, 1.2);
  for (const s of sides) {
    p.wall(s === 1 ? r : 0, s === 1 ? 0 : r, z, s, () => {
      const c = p.ctx;
      for (let i = 1; i < h / 5; i++) {
        const y = -5 * i;
        p.line(
          [
            [-r + 1, y],
            [r - 1, y],
          ],
          "#110d203d",
          0.58
        );
        for (let j = -r + 3 + (i % 2) * 5; j < r - 1; j += 10) {
          p.line(
            [
              [j, y],
              [j, y + 5],
            ],
            "#160c1a50",
            0.55
          );
        }
      }
      c.fillStyle = "#08061a5c";
      c.fillRect(-r + 1, -h + 2, 2 * r - 2, 4);
      for (const x of [-r + 2, r - 2]) {
        c.fillStyle = s < 0 ? trim[2] : trim[1];
        c.fillRect(x - 1, -h, 2, h);
        c.fillStyle = trim[3];
        c.fillRect(x - 0.9, -h, 0.5, h);
      }
      if (s === -1) {
        portal(p, 0, Math.min(r * 0.44, (h - 10) / 2.6), trim, light, gated);
      } else {
        for (const i of [-1, 0, 1]) {
          lancet(p, i * r * 0.52, -5, r * 0.2, h - 13, trim, light);
        }
      }
    });
  }
  p.box(0, 0, z + h - 3, r + 1, 2, trim, 1.3);
  p.box(0, 0, z + h - 1, r + 2, 3, wall, 1.8);
  p.box(0, 0, z + h + 2, r + 1, 1.2, trim, 1.5);
  for (let i = 0; i < 3; i++) {
    p.block(
      0,
      r + 5 - i * 2,
      z - 5 + i * 1.8,
      r * 0.52 + 1 - i * 0.35,
      1.3,
      1.9,
      stone
    );
  }
}

function pennant(
  p: Iso,
  u: number,
  v: number,
  z: number,
  sign: number,
  t: number,
  m: Material
) {
  const [x, y] = project(u, v, z);
  p.drum(x, y, 1.15, 23, brass);
  p.box(u, v, z + 23, 1.9, 5, brass, 0, 0);
  const wave = 2 * Math.sin(t * 3.7 + u);
  p.poly(
    [
      [x, y - 21],
      [x + sign * 7, y - 23],
      [x + sign * 16, y - 20 + wave],
      [x + sign * 13, y - 16 + wave],
      [x + sign * 16, y - 11 + wave],
      [x + sign * 7, y - 14],
      [x, y - 12],
    ],
    m[2],
    brass[3]
  );
  p.line(
    [
      [x + sign * 2, y - 19],
      [x + sign * 7, y - 21],
      [x + sign * 12, y - 19 + wave],
    ],
    m[4],
    0.7
  );
  p.poly(
    [
      [x + sign * 4, y - 17],
      [x + sign * 6, y - 20],
      [x + sign * 8, y - 17],
      [x + sign * 6, y - 15],
    ],
    brass[3],
    brass[0],
    0.4
  );
}

// The inner face meets the hall at its wall, then emerges above the eaves.
// In projected coordinates that boundary is vertical below the roof and
// follows the spire's inward-facing tile edge above it. Mirror for the left.
function besideHall(
  p: Iso,
  side: number,
  inner: number,
  wall: number,
  eaves: number,
  draw: () => void
) {
  const c = p.ctx;
  const [x, y] = project(wall, -inner, eaves);
  c.save();
  c.beginPath();
  c.moveTo(0, -200);
  c.lineTo(...project(-inner, -inner, eaves));
  c.lineTo(side * x, y);
  c.lineTo(side * x, 50);
  c.lineTo(side * 80, 50);
  c.lineTo(side * 80, -200);
  c.closePath();
  c.clip();
  draw();
  c.restore();
}

function spire(
  p: Iso,
  u: number,
  v: number,
  z: number,
  h: number,
  r: number,
  m: Material,
  roof: Material,
  light: string
) {
  const band = m === indigo ? steel : stone;
  p.box(u, v, z, r + 0.7, 2, band, 0.6);
  p.box(u, v, z + 2, r, h - 23, m, 0.8);
  for (const side of sides) {
    p.wall(
      u + (side === 1 ? r : 0),
      v + (side === 1 ? 0 : r),
      z + 5,
      side,
      () => {
        for (let row = 0; row < h - 28; row += 5) {
          p.line(
            [
              [1 - r, -row],
              [r - 1, -row],
            ],
            m[0] + "77",
            0.55
          );
        }
        p.line(
          [
            [0, 0],
            [0, 24 - h],
          ],
          band[1],
          2
        );
        p.line(
          [
            [-0.6, 0],
            [-0.6, 24 - h],
          ],
          band[3],
          0.7
        );
      }
    );
  }
  p.box(u, v, z + h - 21, r + 0.7, 2, band, 0.6);
  p.box(u, v, z + h - 19, r, 17, m, 0.8);
  for (const side of sides) {
    p.wall(
      u + (side === 1 ? r : 0),
      v + (side === 1 ? 0 : r),
      z + h - 4,
      side,
      () => {
        lancet(
          p,
          0,
          Math.min(h - 9, 15),
          r * 0.62,
          Math.min(h - 9, 15),
          stone,
          light
        );
      }
    );
  }
  p.box(u, v, z + h - 2, r + 0.7, 2, band, 0.6);
  p.roof(u, v, z + h, r + 1, r * 3, roof, 4);
  const [x, y] = project(u, v, z + h + r * 3 + 2);
  p.drum(x, y, 1.3, 4, brass);
  p.glow(x, y - 4, 3.4, light);
}

function crystal(
  p: Iso,
  x: number,
  y: number,
  r: number,
  h: number,
  m: Material,
  light: string
) {
  const rim: Point[] = [];
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + 0.36;
    rim.push([x + r * Math.cos(a), y + r * ISO_Y_RATIO * Math.sin(a)]);
  }
  for (const i of [3, 4, 5, 0, 1, 2]) {
    const a = rim[i],
      b = rim[(i + 1) % 6];
    p.poly([a, b, [x, y + h * 0.77]], m[i % 3], m[1], 0.55);
    p.poly([a, b, [x, y - h]], m[2 + (i % 3)], m[4], 0.5);
  }
  p.glow(x - r * 0.2, y - h * 0.28, r * 0.9, light);
}

function dialFace(p: Iso, x: number, y: number, r: number, m: Material) {
  p.oval(x, y, r + 1, r + 1, m[1], m[0]);
  p.oval(x, y, r - 1, r - 1, iron[0], m[3], 1);
  for (let i = 0; i < 12; i++) {
    const a = (i * TAU) / 12;
    p.line(
      [
        [x + (r - 3) * Math.cos(a), y + (r - 3) * Math.sin(a)],
        [x + (r - 1) * Math.cos(a), y + (r - 1) * Math.sin(a)],
      ],
      m[4],
      0.7
    );
  }
}

function clockHands(p: Iso, x: number, y: number, r: number, t: number) {
  p.line(
    [
      [x - 3, y - 2],
      [x, y],
      [x + Math.sin(t) * (r - 3), y - Math.cos(t) * (r - 3)],
    ],
    brass[4],
    1
  );
  p.glow(x, y, 3, amber);
}

function bellTowerBase(p: Iso, a: boolean) {
  const wall = a ? brick : indigo,
    trim = a ? brass : ice,
    light = a ? amber : aqua;
  hall(p, 19, 8, 45, wall, a ? stone : steel, light);
  p.box(0, 0, 56, 17, 8, wall, 2);
  p.box(0, 0, 64, 19, 3, trim, 2);
  p.box(0, 0, 67, 17, 1, wall, 2);
  p.shadow(0, 0, 68, 20);
  for (const s of sides) {
    besideHall(p, s, 14, 19, 56, () =>
      spire(p, s * 20, -s * 20, 8, 54, 6, wall, a ? crimson : indigo, light)
    );
  }
}

function bellTower(p: Iso, a: boolean, t: number) {
  if (a) {
    // The rear post and yoke sit behind the swinging bell.
    p.box(-13, -13, 67, 3, 56, stone);
    p.block(0, 0, 110, 4, 16, 12, brick);
    p.ctx.save();
    p.ctx.translate(0, -110);
    p.ctx.rotate(Math.sin(t * 3) * 0.2);
    p.glow(0, 20, 32, amber);
    // The lip conceals the top of the clapper, and each successive course
    // of the bell hides the cap of the one below.
    p.oval(0, 39, 3.5, 4, brass[2], brass[0]);
    p.glow(0, 39, 6, amber);
    p.drum(0, 35, 18, 3, brass, 17);
    p.drum(0, 32, 17, 6, brass, 14);
    p.drum(0, 26, 14, 11, brass, 11);
    p.drum(0, 15, 11, 9, brass, 5);
    p.drum(0, 6, 4, 6, iron);
    p.line(
      [
        [-10, 26],
        [-6, 30],
        [0, 31],
        [6, 30],
        [10, 26],
      ],
      brass[1],
      1.2
    );
    p.ctx.restore();
    for (const s of sides) {
      p.box(s * 13, -s * 13, 67, 4, 6, stone);
      p.box(s * 13, -s * 13, 73, 3, 42, brick);
      p.box(s * 13, -s * 13, 115, 4, 5, stone);
    }
    for (let i = 0; i < 5; i++) {
      const b = t * 1.7 + (i * TAU) / 5;
      const x = Math.cos(b) * 29,
        y = -88 + Math.sin(b) * 13;
      p.oval(x, y, 2.5, 1.7, brass[4], brass[0]);
      p.line(
        [
          [x + 2, y],
          [x + 2, y - 7],
          [x + 5, y - 6],
        ],
        brass[4],
        1.2
      );
    }
    p.box(0, 0, 120, 19, 4, stone, 2);
    p.roof(0, 0, 124, 19, 24, crimson, 5);
    p.drum(0, -150, 1.6, 7, brass);
    p.glow(0, -157, 4, amber);
  } else {
    // Two ranks of organ pipes follow the back sides of the terrace.
    for (const s of sides) {
      for (let i = 0; i < 5; i++) {
        const [x, y] = project(
          s < 0 ? -12 : -9 + i * 6,
          s < 0 ? -9 + i * 6 : -12,
          67
        );
        const h = 61 - i * 6;
        p.drum(x, y, 3.7, h - 8, steel);
        p.drum(x, y - h + 8, 4, 2, brass);
        p.drum(x, y - h + 6, 3.7, 6, steel);
        p.drum(x, y - h, 4, 2, brass);
        p.oval(x, y - h - 2, 3, 1.5, iron[0]);
        p.glow(x, y - h - 1, 3 + Math.sin(t * 5 + i), aqua);
      }
    }
    p.glow(0, -98, 39, aqua);
    p.drum(0, -67, 19, 5, iron);
    p.drum(0, -72, 16, 3, brass);
    for (const r of [18, 22]) {
      p.oval(
        0,
        -98,
        r,
        r * 1.15,
        "#0e1a3544",
        r === 22 ? brass[2] : ice[3],
        1.6
      );
    }
    crystal(p, 0, -98 + Math.sin(t * 3) * 2, 9, 17, brass, aqua);
    for (let i = 0; i < 7; i++) {
      const a0 = (i * TAU) / 7 + t;
      p.glow(Math.cos(a0) * 22, -98 + Math.sin(a0) * 25, 3.6, aqua);
    }
  }
}

function clubBase(p: Iso, a: boolean) {
  if (a) {
    hall(p, 18, 8, 46, jade, brass, mint);
    for (const s of sides) {
      for (const i of [-1, 1]) {
        const [x, y] = project(s < 0 ? i * 14 : 18, s < 0 ? 18 : i * 14, 8);
        p.drum(x, y, 4.4, 5, brass);
        p.drum(x, y - 5, 3.3, 32, ivory);
        p.drum(x, y - 37, 4.4, 6, brass);
      }
    }
    p.drum(0, -57, 25, 5, iron);
    p.drum(0, -62, 26, 3, brass);
    for (let i = 0; i < 7; i++) {
      const r = 25 * Math.sqrt(1 - (i / 7) ** 2);
      const next = 25 * Math.sqrt(1 - ((i + 1) / 7) ** 2);
      p.drum(0, -65 - i * 4, r, 4, jade, Math.max(3, next));
    }
    for (let i = -2; i <= 2; i++) {
      const a0 = Math.PI / 2 + i * 0.58;
      const rib: Point[] = [];
      for (let j = 0; j <= 8; j++) {
        const b = (j * Math.PI) / 16;
        rib.push([
          25 * Math.cos(a0) * Math.cos(b),
          -65 - 28 * Math.sin(b) + 12.5 * Math.sin(a0) * Math.cos(b),
        ]);
      }
      p.line(rib, brass[2], 1.5);
    }
    p.drum(0, -92, 9, 6, brass);
    p.drum(0, -98, 6, 6, iron);
  } else {
    hall(p, 18, 8, 48, brick, stone, amber, true);
    hall(p, 13, 59, 32, brick, brass, amber);
    p.roof(0, 0, 94, 16, 25, jade);
    for (const s of sides) {
      besideHall(p, s, 13, 18, 59, () =>
        spire(p, s * 19, -s * 19, 8, 64, 6, brick, jade, amber)
      );
    }
    p.wall(0, 13, 64, -1, () => dialFace(p, 0, -11, 10, brass));
  }
}

function orbitCoins(p: Iso, t: number, rear: boolean) {
  for (let i = 0; i < 6; i++) {
    const angle = (i * TAU) / 6 + t;
    const depth = Math.sin(angle);
    if (depth < 0 === rear) {
      p.drum(31 * Math.cos(angle), -81 + 12 * depth, 3.2, 2, brass);
    }
  }
}

function club(p: Iso, a: boolean, t: number) {
  if (a) {
    const cy = -119 + Math.sin(t * 2) * 2;
    p.ctx.save();
    p.ctx.translate(0, cy);
    p.ctx.scale(0.72 + 0.2 * Math.cos(t), 1);
    p.glow(0, 0, 31, amber);
    p.oval(3, 0, 16, 16, brass[1], brass[0]);
    p.oval(0, 0, 16, 16, brass[2], brass[4], 1.4);
    p.oval(0, 0, 13, 13, brass[3], brass[0]);
    p.line(
      [
        [-11, -5],
        [-5, -11],
        [2, -12],
      ],
      brass[4],
      1.6
    );
    p.ctx.font = "bold 21px Georgia";
    p.ctx.textAlign = "center";
    p.ctx.textBaseline = "middle";
    p.ctx.fillStyle = brass[0];
    p.ctx.fillText("P", 0, 1);
    p.ctx.restore();
    orbitCoins(p, t, false);
  } else {
    for (const s of sides) {
      pennant(p, s * 19, -s * 19, 92, s, t, crimson);
    }
    p.wall(0, 13, 64, -1, () => clockHands(p, 0, -11, 10, t * 0.5));
    pennant(p, 0, 0, 119, 1, t, jade);
  }
}

function stationBase(p: Iso, a: boolean) {
  const m = a ? brick : indigo,
    trim = a ? stone : steel,
    light = a ? amber : aqua;
  // Raised platforms and two rails run down the left-facing approach.
  p.block(0, -4, 8, 26, 20, 5, trim);
  for (const x of [-6, 6]) {
    p.line([project(x, 13, 10), project(x, 31, 10)], iron[0], 3.4);
    p.line([project(x, 13, 11), project(x, 31, 11)], steel[4], 1.2);
  }
  hall(p, 18, 12, 38, m, trim, light, !a);

  if (a) {
    p.roof(0, 0, 53, 21, 21, jade, 5);
    p.box(0, 0, 67, 9, 27, brick);
    for (const side of sides) {
      p.wall(side === 1 ? 9 : 0, side === 1 ? 0 : 9, 84, side, () =>
        dialFace(p, 0, 0, 7.5, brass)
      );
    }
    p.box(0, 0, 94, 11, 3, stone);
    p.roof(0, 0, 97, 11, 21, jade, 4);
    p.drum(0, -120, 1, 7, brass);
    p.glow(0, -127, 3, amber);
  } else {
    p.box(0, 0, 53, 16, 18, indigo);
    for (const side of sides) {
      p.wall(side === 1 ? 16 : 0, side === 1 ? 0 : 16, 54, side, () => {
        for (const x of [-9, 0, 9]) {
          lancet(p, x, 0, 3.2, 12, brass, aqua);
        }
      });
    }
    p.box(0, 0, 70, 18, 4, steel);
    spire(p, -7, -7, 74, 30, 6, indigo, indigo, aqua);
    for (const i of [-1, 0, 1]) {
      p.box(i * 12, 15, 74, 3, 7, stone);
      p.box(15, i * 12, 74, 3, 7, stone);
    }
  }
  for (const side of sides) {
    besideHall(p, side, 13, 18, 53, () =>
      spire(
        p,
        side * 20,
        -side * 20,
        8,
        a ? 43 : 69,
        7,
        m,
        a ? jade : indigo,
        light
      )
    );
  }
  for (const s of sides) {
    const x = s * 40;
    const y = a ? -25 : -45;
    p.poly(
      [
        [x - 5, y],
        [x + 5, y],
        [x + 5, y + 16],
        [x, y + 22],
        [x - 5, y + 16],
      ],
      a ? crimson[2] : indigo[2],
      brass[3],
      0.9
    );
    p.poly(
      [
        [x, y + 4],
        [x + 3, y + 9],
        [x, y + 15],
        [x - 3, y + 9],
      ],
      brass[3]
    );
  }
  // The gatehouse backs onto the two 18-unit hall walls, not into them.
  p.box(24, 24, 8, 6, 27, m);
  p.roof(24, 24, 35, 6, 15, a ? jade : indigo, 3);
  for (const s of sides) {
    p.wall(s === 1 ? 30 : 24, s === 1 ? 24 : 30, 13, s, () =>
      lancet(p, 0, 0, 3.5, 15, trim, light)
    );
  }
}

// The eaves cover the upper rims of the dials. Keep the faces in the
// masonry pass and animate only the hands, flags and steam above it.
function station(p: Iso, a: boolean, t: number) {
  if (a) {
    for (const side of sides) {
      p.wall(side === 1 ? 9 : 0, side === 1 ? 0 : 9, 84, side, () =>
        clockHands(p, 0, 0, 7.5, t * 0.6)
      );
    }
  } else {
    pennant(p, -7, -7, 122, 1, t, crimson);
  }
  for (const side of sides) {
    pennant(
      p,
      side * 20,
      -side * 20,
      a ? 72 : 96,
      side,
      t,
      a ? crimson : indigo
    );
  }
  if (a) {
    for (let i = 0; i < 5; i++) {
      const k = (t * 0.55 + i / 5) % 1;
      p.oval(
        29 + Math.sin(k * 5) * 4,
        -59 - k * 34,
        2 + 4 * k,
        2 + 3 * k,
        "rgba(225,230,210," + 0.38 * (1 - k) + ")"
      );
    }
  }
}

function orbitStones(p: Iso, t: number, rear: boolean) {
  for (let i = 0; i < 6; i++) {
    const a = (i * TAU) / 6 + t * 0.8;
    if (Math.sin(a) < 0 === rear) {
      const x = 24 * Math.cos(a);
      p.box(x, -x, 117 + Math.sin(a * 3) * 11, 1.6, 4, stone);
    }
  }
}

function guardian(p: Iso, t: number) {
  const lift = 2 * Math.sin(t * 2);
  const z = 72 + lift;
  orbitStones(p, t, true);
  for (const s of sides) {
    const u = s * 15;
    p.box(u, -u, z - 2, 8, 15, iron, 3);
    p.box(u, -u, z + 13, 10, 5, brass, 3);
    p.box(u, -u, z + 18, 10, 12, stone, 3, 0.7);
    p.box(u, -u, z + 30, 6, 2, brass, 2);
  }
  p.box(0, 0, z - 12, 14, 30, stone, 5, 1.23);
  p.box(0, 0, z + 18, 16, 4, brass, 5);
  p.box(0, 0, z + 22, 10, 5, iron, 2);
  p.box(0, 0, z + 27, 10, 19, stone, 2);
  p.box(0, 0, z + 44, 11, 4, brass, 2);
  p.box(0, 0, z + 48, 9, 4, stone, 2, 0.72);
  p.box(0, 0, z + 52, 3, 1, jade, 1);
  p.wall(0, 10, z + 29, -1, () => {
    p.poly(
      [
        [-9, -12],
        [9, -12],
        [6, -4],
        [0, -2],
        [-6, -4],
      ],
      iron[0],
      brass[2]
    );
    for (const s of sides) {
      p.line(
        [
          [s * 7, -9],
          [s * 2, -7],
        ],
        mint,
        2.1
      );
      p.glow(s * 4, -8, 4, mint);
    }
    p.poly(
      [
        [-2, -13],
        [2, -13],
        [0, -5],
      ],
      brass[3]
    );
  });
  for (const s of sides) {
    const u = s * 15,
      v = -s * 15;
    p.box(u + 5, v + 5, z - 11, 9.4, 5, brass, 2);
    p.box(u + 5, v + 5, z - 6, 9, 12, stone, 2);
    p.box(u + 5, v + 5, z + 6, 9.4, 3, brass, 2);
    p.box(u + 5, v + 5, z + 9, 7, 3, stone, 1, 0.85);
    crystal(p, s * 30, -z - 6, 3, 5, jade, mint);
    for (let i = -1; i <= 1; i++) {
      p.box(u + 11 + i * 4, v + 11 - i * 4, z - 14, 2.4, 12, ivory, 0.8);
    }
  }
  crystal(p, 0, -z + 5, 7, 12, jade, mint);
  p.glow(0, 5 - z, 12, mint);
  orbitStones(p, t, false);
}

function libraryBase(p: Iso, a: boolean) {
  const light = a ? mint : aqua;
  hall(p, 20, 8, 43, a ? stone : indigo, a ? brass : steel, light, true);
  p.box(0, 0, 54, 22, 5, a ? brick : indigo, 3);
  p.box(0, 0, 59, 22, 2, a ? brass : ice, 3);
  if (!a) {
    for (const s of sides) {
      besideHall(p, s, 15, 20, 61, () =>
        spire(p, s * 21, -s * 21, 8, 71, 6, indigo, ice, aqua)
      );
      spire(p, s * 5 - 12, -s * 5 - 12, 61, 43, 5, indigo, ice, aqua);
    }
    for (let i = -2; i <= 2; i++) {
      const h = 18 + Math.abs(i) * 6;
      p.box(i * 12, 0, 61, 4, h, ice, 0, 0);
    }
    p.drum(0, -61, 18, 7, steel, 13);
    p.drum(0, -68, 15, 4, ice);
    p.oval(0, -72, 12, 6, indigo[0], ice[4], 1);
  }
}

function library(p: Iso, a: boolean, t: number) {
  if (a) {
    guardian(p, t);
    for (let i = -2; i <= 2; i++) {
      p.box(i * 8, 19, 61, 2.7, 5, stone);
      p.box(19, i * 8, 61, 2.7, 5, stone);
    }
  } else {
    for (let i = 0; i < 8; i++) {
      const angle = (i * TAU) / 8 + t;
      p.line(
        [
          [9 * Math.cos(angle), -72 + 4.5 * Math.sin(angle)],
          [4 * Math.cos(angle), -91 + 2 * Math.sin(angle)],
        ],
        aqua + "aa",
        0.9
      );
    }
    const y = -111 + 3 * Math.sin(t * 2);
    p.glow(0, y, 42, "#00aaff");
    for (const side of sides) {
      if (side > 0) {
        crystal(p, 0, y, 18, 37, ice, aqua);
      }
      for (let i = 0; i < 7; i++) {
        const b = t + (i * TAU) / 7;
        const depth = Math.sin(b);
        if (depth < 0 === side < 0) {
          crystal(p, 32 * Math.cos(b), y - 6 + 13 * depth, 2.8, 6, ice, aqua);
        }
      }
    }
  }
}

function chassis(
  p: Iso,
  r: number,
  h: number,
  m: Material,
  trim: Material,
  light: string
) {
  p.box(0, 0, 8, r, h, m, 4);
  for (const s of sides) {
    p.wall(s < 0 ? 0 : r, s < 0 ? r : 0, 8, s, () => {
      const c = p.ctx;
      c.fillStyle = iron[0];
      c.fillRect(-r + 7, -h + 4, 2 * r - 14, h - 9);
      for (let y = -h + 7; y < -6; y += 4) {
        p.line(
          [
            [8 - r, y],
            [r - 8, y],
          ],
          light + "a6",
          1.4
        );
        p.line(
          [
            [8 - r, y + 1.5],
            [r - 8, y + 1.5],
          ],
          m[3],
          1
        );
      }
      for (const x of [6 - r, 0, r - 6]) {
        p.line(
          [
            [x, -h + 3],
            [x, -4],
          ],
          m[0],
          3
        );
        p.line(
          [
            [x - 0.4, -h + 3],
            [x - 0.4, -4],
          ],
          trim[2],
          1.4
        );
        for (const y of [-h + 4, -5]) {
          p.oval(x, y, 0.85, 0.85, steel[4]);
        }
      }
    });
  }
  p.box(0, 0, h + 6, r + 1, 3, trim, 4);
  p.box(0, 0, h + 9, r + 2, 4, iron, 4);
  p.box(0, 0, h + 13, r + 1, 1.5, m, 4);
}

function coilTip(rings: number) {
  return -28 - rings * 8;
}

function labBase(p: Iso, a: boolean) {
  const light = a ? "#ff63ac" : "#8adfff";
  chassis(p, 19, 26, indigo, brass, light);
  p.drum(0, -40, 24, 14, iron, 16);
  for (let i = 0; i < 4; i++) {
    p.drum(0, -54 - i * 7, 14, 5, amethyst);
    p.drum(0, -59 - i * 7, 19 - i, 2, brass);
  }
  if (!a) {
    const y = -MASTERWORK_ORB_HEIGHT.B;
    p.drum(0, -82, 10, 13, steel, 5);
    p.glow(0, y, 30, lilac);
    crystal(p, 0, y, 13, 26, amethyst, lilac);
  }
  const n = a ? 3 : 8;
  for (const s of sides) {
    const x = s * 34;
    p.drum(x, 0, 9, 9, iron);
    p.drum(x, -9, 7, 19, steel);
    for (let i = 0; i < n; i++) {
      p.drum(x, -28 - i * 8, 5, 5, indigo);
      p.drum(x, -33 - i * 8, 10, 3, copper);
    }
    const tip = coilTip(n);
    p.drum(x, tip, 7, 5, brass, 4);
    p.glow(x, tip - 5, 8, light);
  }
}

function lab(p: Iso, a: boolean, t: number) {
  const light = a ? "#ff63ac" : "#8adfff";
  const y = -MASTERWORK_ORB_HEIGHT[a ? "A" : "B"];
  if (a) {
    const c = p.ctx;
    const orbit = (behind: boolean) => {
      for (let i = 0; i < 3; i++) {
        const theta = t * 0.4 + (i * TAU) / 3;
        c.beginPath();
        c.ellipse(
          0,
          y,
          37,
          13,
          theta,
          behind ? Math.PI : 0,
          behind ? TAU : Math.PI
        );
        c.lineWidth = 2.7;
        c.strokeStyle = brass[0];
        c.stroke();
        c.lineWidth = 1.45;
        c.strokeStyle = behind ? copper[3] : brass[4];
        c.stroke();
        const b = t * 2.2 + i * 2;
        if (Math.sin(b) < 0 === behind) {
          p.glow(
            37 * Math.cos(b) * Math.cos(theta) -
              13 * Math.sin(b) * Math.sin(theta),
            y +
              37 * Math.cos(b) * Math.sin(theta) +
              13 * Math.sin(b) * Math.cos(theta),
            5,
            light
          );
        }
      }
    };
    p.glow(0, y, 40, light);
    orbit(true);
    const g = c.createRadialGradient(-6, y - 7, 1, 0, y, 19);
    g.addColorStop(0, "#fffad9");
    g.addColorStop(0.26, "#ffbe77");
    g.addColorStop(0.68, "#f43982");
    g.addColorStop(1, "#67105c");
    p.oval(0, y, 19, 19, g, light, 1.3);
    for (let i = 0; i < 6; i++) {
      const b = (i * TAU) / 6 + t;
      p.line(
        [
          [0, y],
          [9 * Math.cos(b + 0.5), y + 9 * Math.sin(b + 0.5)],
          [18 * Math.cos(b), y + 18 * Math.sin(b)],
        ],
        "#ffd6bdab",
        0.9
      );
    }
    p.glow(0, y, 14, light);
    orbit(false);
  }
  const tip = coilTip(a ? 3 : 8);
  for (const s of sides) {
    const x = s * 34;
    if (a) {
      const bend = 4 * Math.sin(t * 5);
      const arc: Point[] = [
        [x, tip - 5],
        [x * 0.76 + bend, tip - 13],
        [x * 0.84, tip - 17],
        [x * 0.46 + bend, y + 13],
      ];
      p.line(arc, light + "88", 3);
      p.line(arc, "#ffe7c9", 1);
    }
    if (!a) {
      const arc: Point[] = [[x, tip - 5]];
      for (let i = 1; i < 9; i++) {
        arc.push([
          x * (1 - i / 9),
          tip - 5 + ((y - tip + 5) * i) / 9 + Math.sin(i * 11 + t * 17 * s) * 5,
        ]);
      }
      arc.push([0, y]);
      p.line(arc, "#4aa8ffc9", 4);
      p.line(arc, "#eefdff", 1.5);
      p.glow(0, y, 16, aqua);
    }
  }
}

function flames(p: Iso, x: number, y: number, r: number, t: number) {
  p.glow(x, y - r, r * 1.42, ruby);
  for (let i = -3; i <= 3; i++) {
    const dx = x + i * r * 0.26;
    const height =
      r * (1.53 - 0.31 * Math.abs(i) + 0.3 * Math.sin(t * 7 + i * 4));
    for (let j = 0; j < 3; j++) {
      const h = height * (1 - j * 0.26),
        w = r * (0.36 - j * 0.1),
        tip = dx + Math.cos(t * 6 + i) * w;
      p.poly(
        [
          [dx - w, y],
          [dx - w * 0.7, y - h * 0.54],
          [tip, y - h],
          [dx + w, y - h * 0.3],
          [dx + w, y],
          [dx, y + w],
        ],
        [ruby, "#ffaf22", "#ffef86"][j],
        "",
        0
      );
    }
  }
  p.glow(x, y, r, amber);
}

// The shear is zero at the pivot, so only the launcher tilts, not the base.
function tilt(p: Iso, angle: number) {
  const x = LAUNCHER_LEAN * Math.cos(angle);
  const y = LAUNCHER_LEAN * Math.sin(angle) * ISO_Y_RATIO;
  p.ctx.transform(1, 0, -x, 1 - y, 0, 0);
}

function launcher(p: Iso, tower: Tower, t: number) {
  const angle = tower.rotation;
  const cycle = tower.mortarCycleMs ?? Infinity;
  const pods = Array.from({ length: 7 }, (_, i) => ({
    ...rocketPod(angle, i),
    i,
  }));
  pods.sort((a, b) => a.depth - b.depth);
  for (const { x, depth, height, i } of pods) {
    const y = depth * ISO_Y_RATIO - MORTAR_DECK;
    const age = cycle - i * POD_STAGGER_MS;
    const load = age < 0 ? 1 : Math.min(1, Math.max(0, (age - 680) / 490));
    const ready = load * load * (3 - 2 * load);
    p.drum(x, y, 8, 3, i === 6 ? brass : steel);
    p.oval(x, y - 3, 6.6, 3.3, iron[0], steel[1]);
    if (age >= 0 && age < 180) {
      const flash = 1 - age / 180;
      p.glow(x, y - 4, 13 * flash, amber);
      p.oval(
        x,
        y - 7 - (1 - flash) * 10,
        6 - flash * 3,
        6 - flash * 3,
        "rgba(212,222,225," + flash * 0.6 + ")"
      );
    }
    if (!ready) {
      continue;
    }
    p.ctx.save();
    p.ctx.translate(x, y);
    tilt(p, angle);
    // Clip reload travel against the near rim instead of shrinking the rocket.
    p.ctx.beginPath();
    p.ctx.rect(-10, -40, 20, 38);
    p.ctx.clip();
    p.ctx.translate(0, (height + 10) * (1 - ready));
    for (const side of sides) {
      p.poly(
        [
          [4 * side, -3],
          [7 * side, -3],
          [4 * side, 1 - height],
        ],
        crimson[2]
      );
    }
    p.drum(0, -2, 4.9, height - 2, ivory);
    p.drum(0, -height + 4, 5.1, 2, i === 6 ? brass : crimson);
    p.drum(0, -height, 5, 12, crimson, 0.45);
    p.line(
      [
        [-3, -height - 1],
        [0, -height - 11],
      ],
      crimson[4],
      0.85
    );
    p.glow(0, -height - 12, 2.6 + Math.sin(t * 4 + i), ruby);
    p.ctx.restore();
  }
}

function mortarBase(p: Iso, a: boolean) {
  chassis(p, 21, 22, a ? jade : iron, a ? steel : copper, a ? mint : ruby);
  if (a) {
    p.drum(0, -36, 32, 9, iron);
    p.drum(0, -45, 34, 3, steel);
    for (const s of sides) {
      const x = s * 39;
      p.drum(x, 0, 7, 7, steel);
      p.drum(x, -7, 5, 40, jade);
      p.drum(x, -47, 7, 5, steel);
      p.drum(x, -52, 4, 4, crimson);
    }
  } else {
    for (const s of sides) {
      const x = s * 32;
      p.drum(x, 0, 11, 9, steel);
      p.drum(x, -9, 10, 27, iron);
      for (let i = -1; i <= 1; i++) {
        const y = -15 - 2 * Math.abs(i);
        p.line(
          [
            [x + i * 6, y],
            [x + i * 6, y - 15],
          ],
          copper[2],
          4
        );
        p.line(
          [
            [x + i * 6, y + 1],
            [x + i * 6, y - 13],
          ],
          ruby,
          1.8
        );
      }
      p.drum(x, -36, 11, 6, steel);
      p.drum(x, -42, 10, 12, copper, 8);
      p.drum(x, -54, 9, 3, iron);
      p.drum(x, -57, 8, 10, copper, 7);
      p.drum(x, -67, 9, 8, steel);
      p.oval(x, -75, 6, 3, ruby);
    }
    p.drum(0, -36, 21, 7, brass);
  }
}

function mortar(p: Iso, a: boolean, t: number, tower: Tower) {
  const z = PYRE_HEIGHT;
  if (a) {
    for (const s of sides) {
      p.glow(s * 39, -56, 5 + 2 * Math.sin(t * 4), ruby);
    }
    // The near rim occludes the inner edge of each pulsing light.
    p.drum(0, -48, 32, 10, jade);
    for (let i = -4; i <= 4; i++) {
      const angle = i * 0.31;
      const x = 32 * Math.sin(angle),
        y = 16 * Math.cos(angle) - 53;
      p.line(
        [
          [x - 2, y + 3],
          [x + 2, y - 3],
        ],
        i % 2 ? iron[0] : brass[3],
        3
      );
    }
    p.drum(0, -58, 34, 4, steel);
    p.oval(0, -62, 31, 15.5, iron[1]);
    launcher(p, tower, t);
  } else {
    for (const s of sides) {
      flames(p, s * 32, -75, 6, t + s);
    }
    const age = tower.mortarCycleMs ?? Infinity;
    const kick = Math.max(0, 1 - age / 360);
    p.ctx.save();
    p.ctx.translate(0, -43);
    tilt(p, tower.rotation);
    p.ctx.scale(1, 1 - 0.16 * kick);
    p.ctx.translate(0, 43);
    p.drum(0, -43, 21, 24, iron, 28);
    for (let i = -3; i <= 3; i++) {
      const a0 = i * 0.43;
      const point = (r: number, h: number): Point => [
        Math.sin(a0) * r,
        Math.cos(a0) * r * ISO_Y_RATIO - h,
      ];
      p.line([point(19, 38), point(28, 68)], copper[0], 6);
      p.line([point(19, 38), point(28, 68)], copper[3], 3);
      p.line([point(21, 44), point(26, 62)], amber, 1);
    }
    p.drum(0, -67, 29, 3, brass);
    p.drum(0, -70, 31, z - 70, iron);
    p.oval(0, -z, 27, 13.5, ruby, brass[3], 2);
    p.ctx.restore();
    const lift = (z - 43) * (1 - 0.16 * kick);
    const x = LAUNCHER_LEAN * lift * Math.cos(tower.rotation);
    const y =
      -43 -
      lift +
      LAUNCHER_LEAN * lift * Math.sin(tower.rotation) * ISO_Y_RATIO;
    flames(p, x, y, 23 + 6 * kick, t);
    for (let i = 0; i < 12; i++) {
      const k = (i / 12 + t * 0.7) % 1;
      p.glow(
        x + Math.sin(i * 7 + k * 2) * 19,
        y - 8 - k * 38,
        2.8 - k * 2,
        amber
      );
    }
  }
}

// Sections touch at common stations along the gun axis. Reverse their paint
// order with depth, not their geometry: a rear view must never show bore caps.
const rim = Array.from({ length: 12 }, (_, i) => {
  const a = (i * TAU) / 12;
  return {
    w: Math.cos(a),
    v: Math.sin(a),
    nw: Math.cos(a + TAU / 24),
    nv: Math.sin(a + TAU / 24),
  };
});

function weapon(
  p: Iso,
  angle: number,
  length: number,
  a: boolean,
  t: number,
  spin: number
) {
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  const at = (d: number, w: number, v: number): Point => [
    dx * d - dy * w,
    (dy * d + dx * w) * ISO_Y_RATIO - MASTERWORK_CANNON_HEIGHT + v,
  ];
  const ring = (d: number, r: number, w = 0, v = 0) =>
    rim.map((pt) => at(d, w + r * pt.w, v + r * pt.v));
  function tube(
    start: number,
    end: number,
    r: number,
    m: Material,
    w = 0,
    v = 0,
    tip = r
  ) {
    const base = ring(start, r, w, v),
      mouth = ring(end, tip, w, v);
    for (let i = 0; i < rim.length; i++) {
      const j = (i + 1) % rim.length;
      const x = mouth[i][0] - base[i][0],
        y = mouth[i][1] - base[i][1];
      if (x * (mouth[j][1] - mouth[i][1]) <= y * (mouth[j][0] - mouth[i][0])) {
        continue;
      }
      const normal = rim[i];
      const light = -normal.nv + dy * normal.nw * 0.42;
      const shade =
        m[
          light > 0.97
            ? 4
            : light > 0.58
              ? 3
              : light > 0.05
                ? 2
                : light > -0.6
                  ? 1
                  : 0
        ];
      p.poly([base[i], mouth[i], mouth[j], base[j]], shade, shade, 0.32);
    }
    if (Math.abs(dy) > 0.001) {
      p.poly(dy < 0 ? base : mouth, m[1], m[3], 0.6);
    }
  }

  // Trunnion plates pivot with the breech. Only draw the outside bearing
  // on the nearer cheek; the far cheek is obscured by the receiver.
  function cheek(s: number) {
    const plate = (w: number): Point[] => [
      at(-19, w * s, 13),
      at(-15, w * s, -7),
      at(2, w * s, -13),
      at(17, w * s, -5),
      at(20, w * s, 13),
    ];
    const outer = plate(20),
      inner = plate(16);
    const m = a ? steel : crimson;
    p.poly(inner, m[0]);
    for (let i = 0; i < 4; i++) {
      p.poly(
        [inner[i], outer[i], outer[i + 1], inner[i + 1]],
        m[i === 1 ? 3 : 2]
      );
    }
    if (s * dx <= 0) {
      return;
    }
    p.poly(outer, m[1]);
    p.line(outer.slice(0, 4), m[3], 1.2);
    const hub = (r: number) => rim.map((pt) => at(r * pt.w, 20 * s, r * pt.v));
    p.poly(hub(9), iron[0], brass[3], 1);
    p.poly(hub(6), m[2], m[4]);
    p.poly(hub(3), brass[3]);
    for (const d of [-15, 15]) {
      p.oval(...at(d, s * 20, 9), 1.5, 1.5, brass[3], iron[0]);
    }
  }

  function axialOrder(sections: (() => void)[]) {
    for (let i = 0; i < sections.length; i++) {
      sections[dy < 0 ? sections.length - 1 - i : i]();
    }
  }
  const rear = () => {
    axialOrder([
      () => tube(-27, -22, 12, brass, 0, 0, 16),
      () => tube(-22, -17, 16, iron),
    ]);
    if (dy < -0.001) {
      p.poly(ring(-27, 10), iron[0], brass[4]);
      for (let i = -2; i <= 2; i++) {
        const span = 8 - Math.abs(i) * 1.6;
        p.line(
          [at(-27, -span, i * 3.5), at(-27, span, i * 3.5)],
          a ? steel[3] : copper[3],
          1.7 * Math.abs(dy)
        );
      }
    }
  };
  const body = () => {
    tube(-17, 15, 17, a ? steel : crimson);
    for (const d of [-12, -6, 0, 6, 12]) {
      p.line([at(d, -6, -16), at(d, 0, -17.3), at(d, 6, -16)], iron[0], 2);
      p.line(
        [at(d, -4, -16.6), at(d, 0, -17.4), at(d, 4, -16.6)],
        a ? brass[3] : ruby,
        0.85
      );
    }
  };

  const gatling = () => {
    const barrels = Array.from({ length: 6 }, (_, i) => {
      const b = spin + (i * TAU) / 6;
      const w = 9 * Math.cos(b),
        v = 9 * Math.sin(b);
      return { w, v, depth: w * dx - v * ISO_Y_RATIO };
    });
    barrels.sort((l, r) => l.depth - r.depth);
    const pipes = (start: number, end: number, bore: boolean) => {
      for (const { w, v } of barrels) {
        tube(start, end, 4.4, steel, w, v);
        if (bore && dy > 0.001) {
          p.poly(ring(end, 3.3, w, v), iron[0], steel[4], 0.6);
          p.poly(ring(end, 1.9, w, v), "#060811", steel[1], 0.55);
        }
      }
    };
    axialOrder([
      () => tube(15, 21, 18, brass),
      () => tube(21, 24, 15, iron),
      () => pipes(24, length - 12, false),
      () => tube(length - 12, length - 8, 15, brass),
      () => tube(length - 8, length - 5, 15, iron),
      () => pipes(length - 5, length, true),
    ]);
  };
  const dragon = () => {
    axialOrder([
      () => tube(15, 20, 18, brass),
      () => tube(20, 27, 17, crimson, 0, 0, 13),
      () => tube(27, 33, 15, crimson, 0, 0, 11),
      () => tube(33, 39, 13, crimson, 0, 0, 9),
      () => tube(39, length - 4, 10, iron, 0, 0, 12),
      () => tube(length - 4, length, 13, copper),
    ]);
    if (dy > 0.001) {
      p.poly(ring(length, 10), crimson[0], brass[3], 0.9);
      p.poly(ring(length, 7), ruby, crimson[2]);
      p.glow(
        ...at(length, 0, 0),
        Math.sqrt(dy) * (10 + 2 * Math.sin(t * 6)),
        amber
      );
    }
  };
  function horn(s: number) {
    const tip = at(5, 22 * s, -32);
    p.poly([at(30, 13 * s, -8), at(16, 15 * s, -6), tip], brass[2]);
    p.poly([at(30, 13 * s, -8), at(25, 11 * s, -16), tip], brass[4]);
    if (s * dx < 0) {
      return;
    }
    p.ctx.save();
    p.ctx.globalAlpha *= Math.min(1, Math.abs(dx) * 5);
    p.poly(
      [
        at(20, s * 17, -7),
        at(36, s * 13, -6),
        at(31, s * 14, 6),
        at(20, s * 17, 9),
      ],
      crimson[2]
    );
    p.line([at(22, s * 17, -6), at(33, s * 15, -1)], brass[4], 2);
    p.glow(...at(28, s * 16, -1), 5, ruby);
    for (const d of [34, 40]) {
      p.poly(
        [at(d, s * 10, 4), at(d + 4, s * 10, 4), at(d + 2, s * 10, 12)],
        ivory[4]
      );
    }
    p.ctx.restore();
  }
  const near = dx > 0 ? 1 : -1;
  cheek(-near);
  if (!a) {
    horn(-near);
  }
  const front = a ? gatling : dragon;
  axialOrder([rear, body, front]);
  cheek(near);
  if (!a) {
    horn(near);
  }
}

function cannonBase(p: Iso, a: boolean) {
  chassis(p, 20, 29, iron, a ? steel : copper, a ? amber : ruby);
  for (const s of sides) {
    for (let i = -1; i <= 1; i++) {
      const [x, y] = project(s < 0 ? i * 8 : 22, s < 0 ? 22 : i * 8, 7);
      p.drum(x, y, 4.4, 6, brass);
      p.drum(x, y - 6, 4, 13, steel);
      p.drum(x, y - 19, 4, 7, brass, 1);
    }
  }
  p.drum(0, -43, 31, 5, steel);
  p.drum(0, -48, 29, 7, iron);
  p.drum(0, -55, 30, 3, brass);
  p.drum(0, -58, 26, 6, a ? steel : crimson);
  p.drum(0, -64, 25, 3, iron);
}

function cannon(p: Iso, a: boolean, t: number, tower: Tower) {
  const angle = tower.rotation;
  const muzzle = cannonMuzzle(
    angle,
    !a,
    cannonRecoil(tower.lastAttack, t * 1000)
  );
  for (let i = 0; i < 16; i++) {
    const b = angle + (i * TAU) / 16;
    if (Math.sin(b) > 0) {
      p.oval(
        26 * Math.cos(b),
        13 * Math.sin(b) - 61,
        1.4,
        1.6,
        brass[3],
        iron[0]
      );
    }
  }
  const spin = gatlingSpin(t, tower.lastAttack);
  tower._cannonPose = { angle, x: muzzle.x, y: muzzle.y, spin };
  weapon(p, angle, muzzle.length, a, t, spin);
}

const bases = {
  arch: bellTowerBase,
  cannon: cannonBase,
  club: clubBase,
  lab: labBase,
  library: libraryBase,
  mortar: mortarBase,
  station: stationBase,
};
const models = { arch: bellTower, cannon, club, lab, library, mortar, station };

function drawBase(p: Iso, tower: Tower, a: boolean) {
  foundation(
    p,
    MASTERWORKS[tower.type].radius,
    a ? brass : steel,
    a ? amber : aqua
  );
  bases[tower.type](p, a);
}

export function drawCapstoneModel(
  ctx: CanvasRenderingContext2D,
  position: Position,
  tower: Tower,
  zoom: number,
  time: number,
  cacheBase = false
): void {
  if (!tower.capstone || !tower.upgrade) {
    return;
  }
  const a = tower.upgrade === "A";
  // Rear coins must precede the dome even when its artwork is cached.
  if (tower.type === "club" && a) {
    ctx.save();
    ctx.translate(position.x, position.y);
    ctx.scale(zoom, zoom);
    orbitCoins(new Iso(ctx), time, true);
    ctx.restore();
  }
  const base =
    cacheBase &&
    drawCachedBase(ctx, position, tower.type + tower.upgrade, zoom, (target) =>
      drawBase(new Iso(target), tower, a)
    );
  ctx.save();
  ctx.translate(position.x, position.y);
  ctx.scale(zoom, zoom);
  ctx.lineJoin = "round";
  const p = new Iso(ctx);
  if (!base) {
    drawBase(p, tower, a);
  }
  models[tower.type](p, a, time, tower);
  if (tower.type === "arch") {
    tower._portalScreenY =
      position.y - MASTERWORK_PORTAL_HEIGHT[tower.upgrade] * zoom;
  }
  if (tower.type === "lab") {
    tower._orbScreenY =
      position.y - MASTERWORK_ORB_HEIGHT[tower.upgrade] * zoom;
  }
  ctx.restore();
}
