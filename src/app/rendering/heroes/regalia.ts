import {
  Iso,
  amethyst,
  brass,
  copper,
  crimson,
  ice,
  indigo,
  iron,
  ivory,
  jade,
  steel,
  stone,
} from "../towers/isometricSolids";

const cloth = {
  captain: crimson,
  tiger: copper,
  mathey: indigo,
  scott: indigo,
  tenor: amethyst,
  engineer: iron,
  rocky: stone,
  ivy: jade,
  nassau: brass,
  sapphire: ice,
};

// Attach at the torso, under the near arm and head. Side pieces overlap the
// body at the root so the actor's own pose masks their inside faces.
export function regalia(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  time: number,
  hero: keyof typeof cloth
) {
  const p = new Iso(ctx),
    m = cloth[hero];
  const edge =
    hero === "mathey" || hero === "engineer"
      ? steel
      : hero === "sapphire"
        ? ivory
        : brass;
  if (size <= 0) {
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = "round";
  for (const s of [-1, 1]) {
    ctx.save();
    ctx.scale(s, 1);
    const swing = Math.sin(time * 3 + s) * 4;
    if (hero === "engineer") {
      p.block(28, -29, 4, 10, 10, 42, steel, 3);
      p.drum(57, -46, 10, 9, brass);
      p.drum(57, -55, 7, 9, iron);
      p.oval(57, -64, 5, 2.5, "#6dffff");
      for (let i = 0; i < 3; i++) {
        p.line(
          [
            [56, -36 + i * 7],
            [70, -43 + i * 7],
          ],
          iron[0],
          5
        );
        p.line(
          [
            [56, -36 + i * 7],
            [70, -43 + i * 7],
          ],
          ice[4],
          2
        );
      }
    } else if (hero === "tenor") {
      for (let i = 2; i >= 0; i--) {
        const u = 42 + 10 * i;
        const h = 82 - 14 * i;
        p.drum(u, 17, 6, h, brass);
        p.drum(u, 19 - h, 7, 5, brass);
        p.oval(u, 14 - h, 5, 2.5, iron[0]);
        p.line(
          [
            [u - 3, 26 - h],
            [u + 3, 26 - h],
          ],
          iron[0],
          3
        );
      }
    } else if (hero === "ivy") {
      for (let i = 3; i >= 0; i--) {
        const u = 42 + 8 * i,
          v = -67 + i * 21 + swing;
        p.poly(
          [
            [16, 0],
            [u - 31, v + 7],
            [u - 27, v + 12],
            [u - 19, v + 1],
            [u, v],
            [u - 6, v + 21],
            [u - 13, v + 20],
            [u - 10, v + 25],
            [26, 13],
          ],
          jade[1],
          jade[0],
          1.4
        );
        p.poly(
          [
            [16, 0],
            [u - 31, v + 7],
            [u - 27, v + 12],
            [u - 19, v + 1],
            [u, v],
            [u - 18, v + 17],
          ],
          s < 0 ? "#50bb62" : "#2c8952"
        );
        p.line(
          [
            [22, 4],
            [u - 18, v + 17],
            [u - 2, v + 2],
          ],
          "#abdb6a",
          1.6
        );
        p.line(
          [
            [u - 18, v + 17],
            [u - 18, v + 7],
          ],
          jade[4],
          1
        );
        p.oval(u - 9, v + 11, 2.4, 2.4, jade[3]);
      }
    } else if (hero === "rocky" || hero === "nassau" || hero === "sapphire") {
      const wing = hero === "nassau" || hero === "sapphire";
      for (let i = 2; i >= 0; i--) {
        const u = wing ? 89 - i * 8 : 65 + i * 6;
        const v = (wing ? -36 : -69) + i * 26 + (hero === "rocky" ? 0 : swing);
        p.poly(
          [
            [19, -10],
            [u - 22, v - 5],
            [u, v],
            [u - 11, v + 22],
            [32, 19],
          ],
          m[1],
          m[0],
          2
        );
        p.poly(
          [
            [19, -10],
            [u - 22, v - 5],
            [u, v],
            [u - 23, v + 10],
          ],
          s === 1 ? m[2] : m[3]
        );
        p.line(
          [
            [27, 1],
            [u - 23, v + 10],
            [u - 2, v + 2],
          ],
          hero === "rocky" ? brass[3] : m[4],
          2
        );
      }
    } else if (hero === "scott" || hero === "captain") {
      const u = hero === "captain" ? 95 : 79;
      p.poly(
        [
          [28, -32],
          [u - 18, -21],
          [u + swing, 38],
          [u - 3 + swing, 73],
          [u - 22 + swing, 60],
          [33, 71],
        ],
        m[1],
        m[0],
        3
      );
      p.poly(
        [
          [28, -32],
          [u - 18, -21],
          [u + swing, 38],
          [u - 22 + swing, 60],
        ],
        m[2]
      );
      p.line(
        [
          [u - 16, -19],
          [u - 2 + swing, 38],
          [u - 5 + swing, 67],
          [u - 22 + swing, 55],
          [33, 66],
        ],
        brass[3],
        4
      );
      p.poly(
        [
          [30, -28],
          [u - 22, -34],
          [u - 6, -16],
          [u - 18, -2],
          [39, -11],
        ],
        brass[2],
        brass[0],
        2
      );
      p.line(
        [
          [32, -27],
          [u - 22, -33],
          [u - 6, -16],
        ],
        brass[4],
        3
      );
    } else {
      for (let i = 2; i >= 0; i--) {
        const u = (hero === "mathey" ? 85 : 69) + i * 10,
          v = (hero === "mathey" ? -83 : -69) + i * 16;
        p.poly(
          [
            [32, -6],
            [u - 24, v + 5],
            [u, v],
            [u - 9, v + 23],
            [52, 6],
          ],
          edge[2],
          edge[0],
          2
        );
        p.poly(
          [
            [32, -6],
            [u - 24, v + 5],
            [u, v],
            [u - 22, v + 18],
          ],
          m[2]
        );
        p.line(
          [
            [u - 21, v + 17],
            [u - 2, v + 2],
          ],
          edge[4],
          3
        );
      }
    }
    ctx.restore();
  }
  ctx.restore();
}
