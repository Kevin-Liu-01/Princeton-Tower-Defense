import { ISO_Y_RATIO } from "../../constants/isometric";
import {
  Iso,
  brass,
  brick,
  ice,
  iron,
  ivory,
  steel,
  stone,
  copper,
  crimson,
  TAU,
} from "../towers/isometricSolids";
import type { Point } from "../towers/isometricSolids";
import type { DecorationRenderParams } from "./renderDecorationItem";
import { drawDirectionalShadow } from "./shadowHelpers";

function lantern(p: Iso, snow: boolean) {
  const z = snow ? 14 : 33,
    metal = snow ? steel : iron,
    light = snow ? "#80edff" : "#ffbe47";
  p.box(0, 0, 0, 3.8, 3, metal, 1);
  p.box(0, 0, 3, 3, 2, brass, 1);
  p.drum(0, -5, 2.2, z - 5, metal, 1.1);
  for (const h of [6, z - 4, z]) {
    p.drum(0, -h, 2.5, 1.6, brass);
  }
  p.box(0, 0, z, 3.8, 2, metal);
  p.box(0, 0, z + 2, 2.6, 9, snow ? ice : brass);
  for (const s of [-1, 1]) {
    p.wall(s > 0 ? 2.6 : 0, s < 0 ? 2.6 : 0, z + 2, s, () => {
      p.poly(
        [
          [-2, 0],
          [-2, -6],
          [0, -8],
          [2, -6],
          [2, 0],
        ],
        "#fff8c8",
        metal[1],
        0.65
      );
    });
  }
  p.roof(0, 0, z + 11, 4, 5, snow ? ivory : metal, 2);
  p.drum(0, -z - 17, 1.2, 2, brass);
  p.glow(0, -z - 6, 12, light);
}
function headstone(p: Iso) {
  p.box(0, 0, 0, 5, 3, steel, 1);
  p.box(0, 0, 3, 4.7, 1, stone);
  p.block(0, 0, 4, 5, 1.8, 13, stone, 0.6);
  p.block(0, 0, 17, 5.6, 2, 1, ivory);
  p.block(0, 0, 18, 5, 1.8, 4, stone, 0, 0.28);
  p.wall(0, 1.81, 4, -1, () => {
    p.line(
      [
        [0, -2],
        [0, -11],
      ],
      iron[1],
      2
    );
    p.line(
      [
        [-3, -8],
        [3, -8],
      ],
      iron[1],
      1.8
    );
    p.line(
      [
        [-4, -3],
        [-2, -2],
        [-3, 0],
      ],
      stone[1],
      0.6
    );
  });
  p.oval(1, 1, 3, 1.5, "#507636");
  p.oval(2, 0, 1.4, 1, "#ffcd70");
}
function keg(p: Iso) {
  p.drum(0, 2, 7, 9, brick, 8.5);
  p.drum(0, -7, 8.5, 9, brick, 7);
  for (let i = -3; i <= 3; i++) {
    const x = Math.sin(i * 0.45),
      y = Math.cos(i * 0.45) * ISO_Y_RATIO;
    p.line(
      [
        [x * 7, y * 7 + 2],
        [x * 8.5, y * 8.5 - 7],
        [x * 7, y * 7 - 16],
      ],
      brick[0],
      0.7
    );
  }
  for (const z of [0, 7, 14]) {
    const r = z === 7 ? 8.6 : 7.5;
    p.ctx.beginPath();
    p.ctx.ellipse(0, -z, r, r * ISO_Y_RATIO, 0, 0, Math.PI);
    p.ctx.strokeStyle = steel[2];
    p.ctx.lineWidth = 2;
    p.ctx.stroke();
  }
  p.oval(0, -16, 6.6, 6.6 * ISO_Y_RATIO, brick[2], copper[3]);
  p.oval(-2, -16, 1.6, 1, brass[3]);
}
function temple(p: Iso) {
  p.box(0, 0, -2, 17, 4, steel, 2);
  p.box(0, 0, 2, 16, 3, stone, 1);
  for (const [u, v, h] of [
    [-11, -11, 29],
    [0, -11, 29],
    [11, -11, 14],
    [-11, 10, 20],
    [11, 10, 9],
  ]) {
    const x = u - v,
      y = (u + v) * ISO_Y_RATIO - 5;
    p.box(u, v, 5, 3.5, 2, ivory);
    p.drum(x, y - 2, 3.4, h - 3, stone, 2.7);
    p.drum(x, y - h + 2, 3, 1.5, steel);
    p.box(u, v, h + 5, 3, 2, ivory, 0.5);
    if (h > 21) {
      p.line(
        [
          [x - 2, y - h],
          [x - 3, y - 16],
          [x + 1, y - 10],
        ],
        "#4a732e",
        2
      );
    }
  }
  p.block(-5, -11, 36, 10, 4, 4, stone);
  p.block(-5, -11, 40, 11, 4.5, 1.5, ivory);
  for (let i = 0; i < 3; i++) {
    p.block(0, 22 - i * 2, i * 1.5, 7, 1.5, 1.6, stone);
  }
}
function effigy(p: Iso) {
  p.box(0, 0, 0, 10, 6, iron, 2);
  p.box(0, 0, 6, 9, 2, copper, 2);
  for (const s of [-1, 1]) {
    p.poly(
      [
        [0, -21],
        [s * 15, -38],
        [s * 22, -42],
        [s * 16, -31],
        [s * 17, -17],
        [s * 11, -23],
      ],
      iron[1],
      steel[2]
    );
    p.poly(
      [
        [s * 4, -24],
        [s * 17, -36],
        [s * 13, -29],
        [s * 14, -23],
      ],
      crimson[1]
    );
    p.drum(s * 4, -8, 3, 12, steel);
  }
  p.box(0, 0, 19, 4, 12, iron, 1, 1.4);
  p.box(0, 0, 31, 3.6, 8, steel, 1);
  for (const s of [-1, 1]) {
    p.poly(
      [
        [s * 3, -37],
        [s * 9, -46],
        [s * 7, -35],
      ],
      brass[2],
      brass[3]
    );
    p.glow(s * 2.7, -35, 2, "#ff471a");
  }
  p.glow(0, -24, 5, "#ff4926");
}
function bridge(p: Iso) {
  for (const s of [-1, 1]) {
    for (const j of [-1, 1]) {
      p.box(13 * s, 6 * j, -2, 2.2, 14, brick);
      p.box(13 * s, 6 * j, 12, 2.5, 2, iron);
    }
    p.block(s * 12, 0, 2, 7, 6, 2, iron);
    for (let i = 0; i < 4; i++) {
      p.block(
        s * (17 - i * 4),
        0,
        4,
        1.86,
        i === 3 ? 4 : 7,
        1.5,
        i % 2 ? brick : copper
      );
    }
  }
  p.line(
    [
      [-18, -9],
      [-4, 1],
      [1, 6],
    ],
    brass[1],
    1.2
  );
}
function flame(p: Iso, t: number) {
  p.oval(0, 0, 11, 11 * ISO_Y_RATIO, "#291928");
  for (let i = 0; i < 7; i++) {
    const x = (i - 3) * 2,
      y = -11 + 3 * Math.cos(t * 5 + i) - 2 * (3 - Math.abs(i - 3));
    p.poly(
      [
        [x - 4, -1],
        [x + 2, y * 0.6],
        [x + Math.sin(t * 6 + i) * 4, y],
        [x + 4, -1],
      ],
      i % 2 ? "#ff5425" : "#ff982d"
    );
  }
  p.glow(0, -4, 12, "#ffb22a");
  for (let i = 0; i < 4; i++) {
    p.oval(
      Math.sin(i + t * 3) * 6,
      -10 - ((i * 7 + t * 9) % 18),
      0.6,
      1.1,
      "#ffd559"
    );
  }
}
function desertRose(p: Iso, x: number, y: number, time: number) {
  const c = p.ctx;
  c.save();
  c.translate(x, y);
  c.rotate(0.12 * Math.sin(time * 2 + x));
  for (let i = -2; i <= 2; i++) {
    c.save();
    c.rotate(i * 0.63);
    p.oval(0, -1.35, 0.97, 1.85, i % 2 ? "#db3654" : "#ff7655");
    c.restore();
  }
  p.oval(0, -0.5, 1.3, 0.9, "#ffc53e");
  p.oval(-0.4, -0.9, 0.5, 0.45, "#fff6ae");
  c.restore();
}

export function cactus(p: Iso, variant: number, time: number) {
  const c = p.ctx;
  const form = variant % 3;
  const height = form === 2 ? 31 : 35;
  c.save();
  c.lineCap = "round";
  // Both elbows start behind the trunk. Trace each rib around the bend
  // rather than stacking cylinders with exposed interior end caps.
  for (const side of [-1, 1]) {
    const tall = form === 1 ? side > 0 : side < 0;
    const x = side * (tall ? 11 : 12);
    const base = tall ? -15 : -10;
    const tip = base - (tall ? 11 : form === 2 ? 6 : 9);
    const rib = (dx: number, dy: number, width: number, color: string) => {
      c.beginPath();
      c.moveTo(0, base + dy);
      c.quadraticCurveTo(x + dx, base + dy, x + dx, base - 6);
      c.lineTo(x + dx, tip);
      c.lineWidth = width;
      c.strokeStyle = color;
      c.stroke();
    };
    rib(0, 0, 6.7, "#194837");
    rib(-0.4, -0.5, 5.5, "#388253");
    rib(-1.4, -1.55, 2.3, "#79b956");
    rib(0.7, -0.1, 0.65, "#20583a");
    for (let i = 0; i < 3; i++) {
      p.oval(x - 1.4, tip + 2 * i, 0.38, 0.45, "#fff3a5");
    }
    if (tall && form !== 0) {
      desertRose(p, x, tip - 2.5, time);
    }
  }
  const skin = c.createLinearGradient(-5, 0, 5, 0);
  skin.addColorStop(0, "#285f3d");
  skin.addColorStop(0.24, "#84ba54");
  skin.addColorStop(0.58, "#428e4d");
  skin.addColorStop(1, "#143e33");
  c.beginPath();
  c.moveTo(-4.5, 0);
  c.bezierCurveTo(-5.4, -10, -5.5, -height + 8, -4.2, -height + 3);
  c.bezierCurveTo(-3, -height - 1.5, 3, -height - 1.5, 4.2, -height + 3);
  c.bezierCurveTo(5.5, -height + 8, 5.4, -10, 4.5, 0);
  c.ellipse(0, 0, 4.5, 4.5 * ISO_Y_RATIO, 0, 0, Math.PI);
  c.closePath();
  c.fillStyle = skin;
  c.fill();
  c.save();
  c.clip();
  for (const x of [-3.6, -1, 1.65, 3.9]) {
    c.beginPath();
    c.moveTo(x, 2.5);
    c.bezierCurveTo(x * 1.18, -8, x * 1.35, -height + 3, x * 0.28, -height);
    c.lineWidth = 1.25;
    c.strokeStyle = "#173f3285";
    c.stroke();
    c.translate(-0.44, 0);
    c.lineWidth = 0.52;
    c.strokeStyle = "#d3ed7caa";
    c.stroke();
    c.translate(0.44, 0);
  }
  c.restore();
  for (const x of [-3.8, -1.1, 2, 4.4]) {
    for (let i = 0; i < 6; i++) {
      const y = -3 - i * 4.65 + Math.sin(x);
      const u = x * (1 - 0.025 * Math.max(0, -y - height + 10));
      p.line(
        [
          [u, y],
          [u + x * 0.29, y - 0.85],
        ],
        "#ffe4a0",
        0.32
      );
      p.oval(u, y, 0.36, 0.38, "#fff5bd");
    }
  }
  if (form !== 2) {
    desertRose(p, -1, -height + 0.45, time);
  }
  c.restore();
}
export function palm(p: Iso, seed: number) {
  const x = Math.sin(seed) * 7;
  for (let i = 0; i < 10; i++) {
    const k = i / 10;
    p.drum(x * k, -i * 4, 4.2 - k, 4.8, i % 2 ? brick : copper, 3 - k);
  }
  for (let i = 0; i < 10; i++) {
    const a = (i * TAU) / 10 + seed,
      dx = Math.cos(a) * 25,
      dy = Math.sin(a) * 13;
    const point = (k: number): Point => [
      x + k * dx,
      -40 + dy * k - 12 * Math.sin(k * Math.PI),
    ];
    for (let j = 0; j < 7; j++) {
      const [u, v] = point(j / 7),
        [w, z] = point((j + 1) / 7);
      const b = (7 - j) * 0.95;
      p.poly(
        [
          [u, v],
          [w, z],
          [w - 1, z + b],
          [u - 2, v + b * 0.6],
        ],
        j % 2 ? "#206340" : "#347c3a"
      );
      p.poly(
        [
          [u, v],
          [w, z],
          [w + 1, z - b * 0.68],
          [u + 1, v - b * 0.7],
        ],
        i % 2 ? "#7eb340" : "#a1be42"
      );
    }
  }
  for (const i of [-1, 0, 1]) {
    p.oval(x + i * 3, -37 + Math.cos(i) * 2, 2.2, 2.6, brick[i + 1]);
  }
}

export function fieldProp({
  ctx,
  screenPos,
  scale,
  type,
  variant,
  decorTime,
  decorX,
  decorY,
  skipShadow,
  shadowOnly,
}: DecorationRenderParams) {
  const { x, y } = screenPos;
  const drift = type === "fog_patch" || type === "snow_drift";
  if (!(skipShadow || drift)) {
    drawDirectionalShadow(
      ctx,
      x,
      y,
      scale,
      11 * scale,
      11 * scale * ISO_Y_RATIO,
      24 * scale
    );
  }
  if (shadowOnly) {
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const p = new Iso(ctx);
  switch (type) {
    case "lamppost":
    case "snow_lantern": {
      lantern(p, type === "snow_lantern");
      break;
    }
    case "fire": {
      flame(p, decorTime);
      break;
    }
    case "gravestone": {
      headstone(p);
      break;
    }
    case "barrel": {
      keg(p);
      break;
    }
    case "ruined_temple": {
      temple(p);
      break;
    }
    case "demon_statue": {
      effigy(p);
      break;
    }
    case "broken_bridge": {
      bridge(p);
      break;
    }
    case "palm": {
      palm(p, decorX + decorY);
      break;
    }
    case "cactus": {
      cactus(p, variant, decorTime);
      break;
    }
    case "debris": {
      for (let i = 0; i < 5; i++) {
        p.block(
          i * 4 - 8,
          Math.sin(variant + i) * 5,
          0,
          2 + (i % 2),
          2,
          2 + (i % 3),
          i % 2 ? stone : brick,
          1,
          0.72
        );
      }
      break;
    }
    case "snow_drift":
    case "fog_patch": {
      for (let i = 0; i < 5; i++) {
        const snow = type === "snow_drift",
          u = 9 * i - 19 + (snow ? 0 : Math.sin(i + decorTime) * 3),
          v = Math.sin(i * 4 + variant) * 4;
        const g = ctx.createRadialGradient(u, v - 4, 0, u, v, 16);
        g.addColorStop(0, snow ? "#ffffff" : "#c9ded74d");
        g.addColorStop(1, snow ? "#a2c8ea" : "#c9ded700");
        p.oval(u, v, 16, 8, g);
      }
      break;
    }
    default: {
      break;
    }
  }
  ctx.restore();
}
