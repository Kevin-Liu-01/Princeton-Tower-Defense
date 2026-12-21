// Local plan coordinates follow the two tile edges. One plan unit is two
// world units so heights and projected horizontal distances are in pixels.
import {
  ISO_X_FACTOR,
  ISO_Y_FACTOR,
  ISO_Y_RATIO,
} from "../../constants/isometric";

export type Point = [number, number];
export type Material = readonly [string, string, string, string, string];
type Paint = string | CanvasGradient;
const X = 2 * ISO_X_FACTOR;
const Y = 2 * ISO_Y_FACTOR;
export const TAU = Math.PI * 2;
export function project(u: number, v: number, z: number): Point {
  return [(u - v) * X, (u + v) * Y - z];
}

// Palette order: occlusion, shade, lit wall, top, bevel.
export const iron: Material = [
  "#10121e",
  "#222636",
  "#393f53",
  "#5b6378",
  "#959fb4",
];
export const steel: Material = [
  "#151c26",
  "#354157",
  "#576980",
  "#8d9eb6",
  "#cfdeee",
];
export const brass: Material = [
  "#442411",
  "#90521d",
  "#c78b35",
  "#f2bd57",
  "#fff1a8",
];
export const copper: Material = [
  "#381a1b",
  "#793a2a",
  "#b45b35",
  "#e18b50",
  "#ffc278",
];
export const brick: Material = [
  "#2b1820",
  "#63322c",
  "#93483b",
  "#bd7051",
  "#ebaa74",
];
export const stone: Material = [
  "#312837",
  "#625059",
  "#92786a",
  "#c2a380",
  "#f6dcad",
];
export const ivory: Material = [
  "#473442",
  "#887572",
  "#bea885",
  "#e7d2a1",
  "#fff4d9",
];
export const jade: Material = [
  "#0b2227",
  "#104242",
  "#1f6860",
  "#46957b",
  "#87d5a1",
];
export const crimson: Material = [
  "#2e101d",
  "#701c27",
  "#ab3035",
  "#e85943",
  "#ff9c69",
];
export const indigo: Material = [
  "#14152e",
  "#2b3058",
  "#414b81",
  "#697dc1",
  "#afc6ff",
];
export const ice: Material = [
  "#122842",
  "#1e5382",
  "#3d97b9",
  "#7cd8f3",
  "#defbff",
];
export const amethyst: Material = [
  "#211635",
  "#493072",
  "#7751ad",
  "#a27ad9",
  "#e6c4ff",
];
export const coal = "#0e101be0";

export class Iso {
  readonly ctx: CanvasRenderingContext2D;

  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }

  poly(points: Point[], fill: Paint, edge?: Paint, width = 0.7) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) {
      c.lineTo(...points[i]);
    }
    c.closePath();
    c.fillStyle = fill;
    c.fill();
    if (edge && width > 0) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
  line(points: Point[], color: Paint, width = 1) {
    const c = this.ctx;
    c.beginPath();
    c.moveTo(...points[0]);
    for (let i = 1; i < points.length; i++) {
      c.lineTo(...points[i]);
    }
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  }
  oval(
    x: number,
    y: number,
    rx: number,
    ry: number,
    fill: Paint,
    edge?: Paint,
    width = 0.7
  ) {
    const c = this.ctx;
    c.beginPath();
    c.ellipse(x, y, rx, ry, 0, 0, TAU);
    c.fillStyle = fill;
    c.fill();
    if (edge) {
      c.strokeStyle = edge;
      c.lineWidth = width;
      c.stroke();
    }
  }
  glow(x: number, y: number, r: number, color: string) {
    const g = this.ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, "#fffde9");
    g.addColorStop(0.16, color);
    g.addColorStop(0.48, color + "60");
    g.addColorStop(1, color + "00");
    this.oval(x, y, r, r, g);
  }
  shadow(u: number, v: number, z: number, r: number) {
    const [x, y] = project(u, v, z);
    this.oval(x + 2, y + 1, r, r * ISO_Y_RATIO, "#09081366");
  }
  // A tapered, bevel-cornered solid. Both rings share their winding;
  // only the three camera-facing facets are visible on vertical walls.
  block(
    u: number,
    v: number,
    z: number,
    w: number,
    d: number,
    h: number,
    m: Material,
    cut = 0,
    topScale = 1,
    topOffsetV = 0
  ) {
    const ring = (level: number, k: number, centerV: number): Point[] => {
      const a = w * k,
        b = d * k,
        l = cut * k;
      return [
        [-a + l, -b],
        [a - l, -b],
        [a, -b + l],
        [a, b - l],
        [a - l, b],
        [-a + l, b],
        [-a, b - l],
        [-a, -b + l],
      ].map(([i, j]) => project(u + i, centerV + j, level));
    };
    const base = ring(z, 1, v);
    const top = ring(z + h, topScale, v + topOffsetV);
    // Paint through shared edges. Adjacent antialiased polygons otherwise
    // expose the background, and outlining both makes a dark grid.
    this.poly(
      [
        base[2],
        base[3],
        base[4],
        base[5],
        top[5],
        top[6],
        top[7],
        top[0],
        top[1],
        top[2],
      ],
      m[2]
    );
    this.poly([base[2], base[3], top[3], top[2]], m[1]);
    // On a slanted joint one of the normally edge-on bevels turns into view.
    if (topOffsetV > 0) {
      this.poly([base[1], base[2], top[2], top[1]], m[1]);
    } else if (topOffsetV < 0) {
      this.poly([base[5], base[6], top[6], top[5]], m[2]);
    }
    if (topScale > 0) {
      this.poly(top, m[3]);
      this.line([top[6], top[5], top[4], top[3]], m[4], 0.65);
      if (h > 4) {
        this.line([top[4], base[4]], m[3], 0.55);
      }
    }
  }
  box(
    u: number,
    v: number,
    z: number,
    r: number,
    h: number,
    m: Material,
    cut = 0,
    topScale = 1
  ) {
    this.block(u, v, z, r, r, h, m, cut, topScale);
  }
  // Draw in the coordinate system of a visible wall. Local +y points down.
  wall(u: number, v: number, z: number, side: number, draw: () => void) {
    const [x, y] = project(u, v, z);
    this.ctx.save();
    this.ctx.transform(1, -side * ISO_Y_RATIO, 0, 1, x, y);
    draw();
    this.ctx.restore();
  }
  drum(x: number, y: number, r: number, h: number, m: Material, top = r) {
    const c = this.ctx;
    const ry = r * ISO_Y_RATIO,
      ty = top * ISO_Y_RATIO;
    const g = c.createLinearGradient(x - r, y, x + r, y);
    g.addColorStop(0, m[1]);
    g.addColorStop(0.22, m[3]);
    g.addColorStop(0.36, m[2]);
    g.addColorStop(0.66, m[1]);
    g.addColorStop(0.92, m[0]);
    g.addColorStop(1, m[1]);
    c.beginPath();
    c.ellipse(x, y, r, ry, 0, 0, Math.PI);
    c.lineTo(x - top, y - h);
    c.ellipse(x, y - h, top, ty, 0, Math.PI, TAU);
    c.closePath();
    c.fillStyle = g;
    c.fill();
    this.oval(x, y - h, top, ty, m[3]);
    c.beginPath();
    c.ellipse(x, y - h, top, ty, 0, 0.6, Math.PI);
    c.strokeStyle = m[4];
    c.lineWidth = 0.7;
    c.stroke();
  }
  // Project a sloping roof as courses of nested hipped frustums.
  roof(
    u: number,
    v: number,
    z: number,
    r: number,
    h: number,
    m: Material,
    rows = 5
  ) {
    this.box(u, v, z, r + 1, 2, m);
    for (let i = 0; i < rows; i++) {
      const width = r * (1 - i / rows);
      const bottom = z + 2 + (i * h) / rows;
      this.box(
        u,
        v,
        bottom,
        width,
        h / rows,
        m,
        0,
        Math.max(0, 1 - r / rows / width - 0.065)
      );
      this.line(
        [
          project(u - width, v + width, bottom),
          project(u + width, v + width, bottom),
          project(u + width, v - width, bottom),
        ],
        m[0] + "66",
        0.65
      );
    }
    const tip = project(u, v, z + 2 + h);
    this.line(
      [project(u - r, v + r, z + 2), tip, project(u + r, v + r, z + 2)],
      m[3],
      0.9
    );
  }
}
