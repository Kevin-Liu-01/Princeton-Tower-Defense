import { ISO_Y_RATIO } from "../../constants/isometric";
import type { Position } from "../../types";
import { createSeededRandom } from "../../utils/seededRandom";
import { Iso } from "../towers/isometricSolids";
import type { Point } from "../towers/isometricSolids";
import type { RoadGeometry } from "./staticLayer";

const palettes = {
  grassland: ["#3b302b", "#b49670", "#f5d096", "#94c750", "#f5da82"],
  desert: ["#733821", "#cd8043", "#ffe8ac", "#e67d32", "#ffdf75"],
  swamp: ["#25191d", "#875939", "#d6a669", "#92c15b", "#6be8bf"],
  winter: ["#243960", "#86afcc", "#ffffff", "#e6fbff", "#63c2ea"],
  volcanic: ["#160f23", "#69535b", "#e59e67", "#fd5923", "#ffba3c"],
};
type Region = keyof typeof palettes;
const marks: Record<string, string> = {
  poe: "#fff4cb",
  carnegie: "#73d7f0",
  nassau: "#f69b43",
  ivy_crossroads: "#cbeb71",
  cannon_crest: "#f77b4a",
  bog: "#bde468",
  witch_hut: "#ce8af6",
  sunken_temple: "#5eefba",
  blight_basin: "#ed76b0",
  triad_keep: "#d6b266",
  oasis: "#36debc",
  pyramid: "#fff791",
  sphinx: "#b7672a",
  sunscorch_labyrinth: "#ed622f",
  sun_obelisk: "#fdee6d",
  mirage_dunes: "#83dcf0",
  glacier: "#ffffff",
  fortress: "#6f97db",
  peak: "#c7d6ff",
  whiteout_pass: "#90efff",
  frist_outpost: "#e3ac5b",
  lava: "#ff9d30",
  crater: "#ff542d",
  throne: "#cc78fc",
  ashen_spiral: "#fc9262",
  infernal_gate: "#ff3958",
};

export function landscape(
  ctx: CanvasRenderingContext2D,
  region: Region,
  map: string,
  seed: number,
  zoom: number
) {
  const p = new Iso(ctx),
    [shade, body, lit, leaf, bloom] = palettes[region] ?? palettes.grassland,
    accent = marks[map] ?? bloom;
  // Independent streams keep the road and terrain stable when props change.
  const ground = createSeededRandom(seed + 7193),
    road = createSeededRandom(seed + 507);
  const meadow = region === "grassland" || region === "swamp";
  function scatter(center: Position, width: number) {
    if (ground() < 0.63) {
      return;
    }
    const x = center.x + width * (ground() - 0.5) * 0.74,
      y = center.y + width * ISO_Y_RATIO * ground();
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(zoom, zoom);
    ctx.globalAlpha *= 0.46;
    const r = 6 + ground() * 15;
    p.oval(0, 0, r, r * ISO_Y_RATIO, shade + "32");
    if (meadow) {
      for (let i = 0; i < 7; i++) {
        const u = (ground() - 0.5) * r * 1.7,
          v = ground() * 5 - 3,
          h = 2 + ground() * 6;
        p.poly(
          [
            [u, v],
            [u - h * 0.65, v - h],
            [u + 1, v - 2],
            [u + 3, v - h * 0.75],
            [u + 2, v],
          ],
          i % 2 ? leaf : shade + "bd"
        );
        if (i < 2 && ground() < 0.42) {
          p.oval(u - 2, v - h, 1.7, 1.3, i === 0 ? accent : bloom);
        }
      }
    } else {
      for (let i = 0; i < 3; i++) {
        const u = (ground() - 0.5) * r,
          v = ground() * 7 - 3;
        p.line(
          [
            [u - 6, v],
            [u - 2, v - 2],
            [u + 1, v - 2],
            [u + 6, v - 4],
          ],
          i === 0 ? accent : lit,
          1.4
        );
        p.line(
          [
            [u - 4, v + 0.8],
            [u + 1, v - 1],
          ],
          shade + "88",
          1
        );
      }
    }
    ctx.restore();
  }
  function edging(path: RoadGeometry, intersects: (pos: Position) => boolean) {
    const {
      screenCenter: mid,
      screenLeft: left,
      screenRight: right,
      smoothPath,
    } = path;
    ctx.save();
    for (let i = 1; i < mid.length; i++) {
      if (intersects(smoothPath[i]) || intersects(smoothPath[i - 1])) {
        continue;
      }
      const pt = (t: number, w: number): Point => {
        const edge = w < 0 ? left : right;
        const coord = (axis: "x" | "y") => {
          const start = mid[i - 1][axis],
            end = mid[i][axis];
          return (
            (start + (end - start) * t) * (1 - Math.abs(w)) +
            (edge[i - 1][axis] * (1 - t) + edge[i][axis] * t) * Math.abs(w)
          );
        };
        return [coord("x"), coord("y")];
      };
      if (region === "swamp" && i % 13 < 6) {
        for (let j = 0; j < 2; j++) {
          const t = j * 0.5;
          p.poly(
            [
              pt(t, -0.94),
              pt(t, 0.94),
              pt(t + 0.47, 0.94),
              pt(t + 0.47, -0.94),
            ],
            body + "85",
            shade + "80",
            zoom
          );
          p.line([pt(t, -0.91), pt(t, 0.91)], lit + "98", zoom);
          for (const side of [-1, 1]) {
            p.oval(...pt(t + 0.2, side * 0.72), 1.5 * zoom, zoom, shade);
          }
        }
      }
      for (const s of [-1, 1]) {
        if (road() > 0.13) {
          const w = (0.79 + road() * 0.1) * s;
          const a = pt(0.02, s),
            b = pt(0.94, s),
            c = pt(0.88, w),
            d = pt(0.06, w);
          const top: Point[] = [a, b, c, d];
          p.poly(
            top.map(([x, y]) => [x, y + 2.5 * zoom]),
            shade + "a0"
          );
          p.poly(
            top,
            body + (road() > 0.5 ? "cd" : "9a"),
            shade + "70",
            0.85 * zoom
          );
          p.line([a, d, c], lit + "ad", zoom);
        }
        if (i % 8 === 0) {
          const q = 0.89 * s;
          p.poly(
            [pt(0.18, q), pt(0.5, 0.78 * s), pt(0.82, q), pt(0.5, s)],
            accent,
            shade,
            zoom
          );
        }
        const t = road() * 0.6,
          u = s * (0.15 + road() * 0.5);
        p.poly(
          [
            pt(t, u),
            pt(t + 0.33, u - 0.07),
            pt(t + 0.49, u),
            pt(t + 0.41, u + 0.13),
            pt(t + 0.06, u + 0.1),
          ],
          lit + "36",
          shade + "2b",
          zoom
        );
      }
    }
    ctx.restore();
  }
  return { scatter, edging };
}
