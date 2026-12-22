import {
  Iso,
  amethyst,
  brass,
  crimson,
  ice,
  jade,
  steel,
} from "./towers/isometricSolids";

const cuts = { amethyst, brass, crimson, ice, jade };

// Face-local cuts, not ground ellipses. The mounting follows its parent's pose.
export function cabochon(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  cut: keyof typeof cuts
) {
  if (r <= 0) {
    return;
  }
  const p = new Iso(ctx),
    m = cuts[cut],
    rim = cut === "ice" ? steel : brass;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  ctx.lineJoin = "round";
  p.poly(
    [
      [-1.27, -0.35],
      [0, -1.65],
      [1.27, -0.35],
      [0, 1.62],
    ],
    rim[1],
    rim[4],
    0.19
  );
  p.poly(
    [
      [-1, -0.22],
      [0, -1.27],
      [1, -0.22],
      [0, 1.27],
    ],
    m[1]
  );
  p.poly(
    [
      [0, -1.27],
      [1, -0.22],
      [0.1, 0.15],
      [-1, -0.22],
    ],
    m[3]
  );
  p.poly(
    [
      [-1, -0.22],
      [0.1, 0.15],
      [0, 1.27],
    ],
    m[2]
  );
  p.poly(
    [
      [0, -1.27],
      [0.1, 0.15],
      [-1, -0.22],
    ],
    m[4]
  );
  p.oval(-0.24, -0.48, 0.23, 0.25, "#fffef3");
  ctx.restore();
}

export function shoulderShell(
  ctx: CanvasRenderingContext2D,
  w: number,
  color: string,
  dark: string,
  trim: string
) {
  const p = new Iso(ctx);
  ctx.save();
  ctx.scale(w, w);
  ctx.lineJoin = "round";
  p.poly(
    [
      [-1, 0],
      [-0.68, -0.56],
      [0, -0.83],
      [0.7, -0.53],
      [1, 0],
      [0.74, 0.55],
      [0, 0.83],
      [-0.76, 0.5],
    ],
    dark
  );
  p.poly(
    [
      [-0.97, 0],
      [-0.67, -0.55],
      [0, -0.82],
      [0.69, -0.52],
      [0.98, 0],
      [0, 0.31],
    ],
    color
  );
  p.poly(
    [
      [-0.97, 0],
      [-0.67, -0.55],
      [0, -0.82],
      [-0.13, -0.15],
    ],
    "#fff7d684"
  );
  p.poly(
    [
      [0, -0.82],
      [0.69, -0.52],
      [0.98, 0],
      [-0.13, -0.15],
    ],
    "#1512225c"
  );
  p.line(
    [
      [-0.92, 0.16],
      [0, 0.49],
      [0.92, 0.16],
    ],
    trim,
    0.16
  );
  p.line(
    [
      [-0.95, -0.03],
      [-0.64, -0.52],
      [0, -0.78],
    ],
    "#fff5c9cc",
    0.091
  );
  for (const s of [-1, 1]) {
    p.oval(s * 0.64, 0.07, 0.097, 0.097, "#fff3bd");
    p.poly(
      [
        [s * 0.83, -0.23],
        [s * 1.17, -0.97],
        [s * 0.46, -0.44],
      ],
      trim
    );
    p.poly(
      [
        [s * 0.83, -0.23],
        [s * 1.17, -0.97],
        [s * 0.69, -0.4],
      ],
      dark
    );
  }
  ctx.restore();
}
export function seerMask(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  charge: number
) {
  const p = new Iso(ctx);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(r, r);
  for (const s of [-1, 1]) {
    p.poly(
      [
        [0, -0.26],
        [s * 1.65, -1.51],
        [s * 1.18, 0.59],
        [s * 0.33, 1.44],
        [0, 0.67],
      ],
      amethyst[1],
      brass[3],
      0.11
    );
    p.poly(
      [
        [s * 1.65, -1.51],
        [s * 1.18, 0.59],
        [s * 0.66, 0.13],
      ],
      amethyst[3]
    );
    p.poly(
      [
        [0, 0.67],
        [s * 0.6, 0.13],
        [s * 0.33, 1.44],
      ],
      amethyst[2]
    );
  }
  p.poly(
    [
      [-1, 0],
      [0, -0.74],
      [1, 0],
      [0, 0.75],
    ],
    "#fff2ee",
    brass[4],
    0.1
  );
  p.oval(0, 0, 0.54, 0.6, "#ec438d");
  p.oval(0, 0, 0.23, 0.51, "#240c39");
  p.oval(-0.22, -0.29, 0.17, 0.17, "#ffffff");
  cabochon(ctx, 0, -1.02, 0.42 + charge * 0.1, "amethyst");
  ctx.restore();
}
