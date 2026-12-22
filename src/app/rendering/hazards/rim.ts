import { ISO_Y_RATIO } from "../../constants/isometric";
import {
  Iso,
  amethyst,
  copper,
  ice,
  jade,
  steel,
  brass,
  TAU,
} from "../towers/isometricSolids";

const banks = {
  fire: copper,
  lava: copper,
  lava_geyser: copper,
  eruption_zone: copper,
  volcano: copper,
  ice,
  ice_sheet: ice,
  ice_spikes: ice,
  slippery_ice: ice,
  spikes: ice,
  swamp: jade,
  poison: jade,
  poison_fog: jade,
  void: amethyst,
  storm_field: amethyst,
  lightning: amethyst,
  quicksand: brass,
  deep_water: steel,
  maelstrom: steel,
};
export function rim(
  ctx: CanvasRenderingContext2D,
  type: string,
  r: number,
  front: boolean
) {
  const m = banks[type as keyof typeof banks];
  if (!m || r <= 0) {
    return;
  }
  ctx.save();
  const p = new Iso(ctx);
  ctx.scale(r, r);
  for (let i = 0; i < 7; i++) {
    const a = (TAU * (i + 0.5)) / 14 + (front ? 0 : Math.PI);
    const k = 0.85 + 0.04 * Math.cos(i * 13.8);
    const x = k * Math.cos(a),
      y = k * Math.sin(a) * ISO_Y_RATIO;
    const w = 0.043 + 0.025 * Math.cos(i * 2.3);
    const h = w * (m === ice ? 2.7 : m === amethyst ? 1.95 : 1.1);
    if (m === steel || m === brass) {
      p.line(
        [
          [x - w, y],
          [x, y + w * ISO_Y_RATIO],
          [x + w, y],
        ],
        m[4] + "b3",
        0.014
      );
    } else {
      p.poly(
        [
          [x - w, y],
          [x, y - h],
          [x + w, y],
          [x, y + w * ISO_Y_RATIO],
        ],
        m[1]
      );
      p.poly(
        [
          [x - w, y],
          [x, y - h],
          [x, y + w * ISO_Y_RATIO],
        ],
        m[3]
      );
      p.line(
        [
          [x - w, y],
          [x, y - h],
        ],
        m[4],
        0.012
      );
      if (m === copper || m === jade) {
        p.line(
          [
            [x, y - h],
            [x + w * 0.3, y - h * 0.4],
            [x, y],
          ],
          m[4],
          0.011
        );
      }
    }
  }
  ctx.restore();
}
