const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const {
  HERO_DATA,
  TROOP_DATA,
  ENEMY_DATA,
} = require("../src/app/constants/index.ts");
const { renderTroop } = require("../src/app/rendering/troops/index.ts");
const {
  KNIGHT_COLOR_VARIATIONS,
  KNIGHT_VARIANT_LABELS,
} = require("../src/app/rendering/troops/knightThemes.ts");
const { renderHero } = require("../src/app/rendering/heroes/index.ts");
const { renderEnemy } = require("../src/app/rendering/enemies/renderEnemy.ts");
const {
  setPerformanceSettings,
} = require("../src/app/rendering/performance.ts");

const groups = {
  heroes: [
    ...Object.keys(HERO_DATA).map((type) => ({ type })),
    ...["ivy", "nassau"].map((type) => ({
      type,
      abilityActive: true,
      label: type + " ability",
    })),
  ],
  troops: [
    ...Object.keys(TROOP_DATA).map((type) => ({ type })),
    ...["knight", "centaur", "cavalry"].map((type) => ({
      type,
      visualTier: 5,
      label: type + " 5",
    })),
    ...Array.from({ length: 6 }, (_, i) => ({
      type: "reinforcement",
      visualTier: i + 1,
      ownerType: "spell",
      label: "reinforce " + (i + 1),
    })),
    ...KNIGHT_COLOR_VARIATIONS.flatMap((theme) =>
      KNIGHT_VARIANT_LABELS.map((_, knightVariant) => ({
        ...theme,
        type: "knight",
        knightVariant,
        label: theme.label + " " + knightVariant,
      }))
    ),
  ],
  enemies: Object.keys(ENEMY_DATA).map((type) => ({ type })),
};

// World-space offsets: opposite strides, then high/level/low on both sides.
const poses = [
  ["move L", 0, 90, 0],
  ["move R", 90, 0, 0],
  ["high L", -175, -65, 0.5],
  ["left", -60, 60, 0.5],
  ["low L", 65, 175, 0.5],
  ["high R", -65, -175, 0.5],
  ["right", 60, -60, 0.5],
  ["low R", 175, 65, 0.5],
  ["wind-up", 60, -60, 0.9],
  ["recover", 60, -60, 0.1],
];

function drawActor(ctx, group, model, pose, size) {
  const [, x, y, phase] = pose;
  const { type } = model;
  const attackDuration =
    TROOP_DATA[type]?.isRanged ||
    (type === "reinforcement" && model.visualTier >= 5)
      ? 400
      : 300;
  const now = 12_000_000 + (phase ? 2300 : x ? 524 : 175);
  const target = { x, y };
  const pos = { x: 0, y: 0 };
  const actor = {
    ...model,
    id: "review",
    pos,
    hp: 100,
    maxHp: 100,
    moving: !phase,
    rotation: Math.atan2(y, x),
    // Force the attack to override a conflicting movement direction.
    facingRight: phase ? x < y : x > y,
    attackDuration,
    attackAnim: phase * attackDuration,
    attackTargetPos: phase ? target : undefined,
    lastTroopAttack: phase ? now - 450 * (1 - phase) : 0,
    spawnProgress: 1,
    pathIndex: 0,
  };
  const enemy = ENEMY_DATA[type];
  const span =
    group === "enemies"
      ? enemy.size * 4.2
      : group === "heroes"
        ? type === "nassau"
          ? 260
          : model.abilityActive || type === "mathey"
            ? 210
            : 145
        : type === "elite"
          ? 148
          : 117;
  const zoom = size / span;
  const region = model.mapTheme ?? "grassland";
  const lift =
    group === "enemies" ? enemy.size / 2 + (enemy.flying ? 35 : 0) : 23;
  ctx.save();
  ctx.translate(size / 2, size / 2 + lift * zoom);
  if (group === "enemies") {
    renderEnemy(ctx, actor, 0, 0, 1, "", now, region, undefined, zoom, pos);
  } else {
    const render = group === "heroes" ? renderHero : renderTroop;
    render(
      ctx,
      actor,
      0,
      0,
      1,
      now,
      undefined,
      zoom,
      phase ? target : undefined,
      region
    );
  }
  ctx.restore();
}

function auditActors(dir, sheet) {
  global.document = { createElement: () => createCanvas(1, 1) };
  setPerformanceSettings({ showHealthBars: false });
  for (const [group, models] of Object.entries(groups)) {
    for (let i = 0; i < models.length; i += 12) {
      const cells = models.slice(i, i + 12).flatMap((model) =>
        poses.map((pose) => ({
          model,
          pose,
          label: (model.label ?? model.type) + " / " + pose[0],
        }))
      );
      sheet(
        dir,
        group + "-" + (1 + i / 12),
        cells,
        poses.length,
        206,
        (ctx, { model, pose }, size) => drawActor(ctx, group, model, pose, size)
      );
    }
  }
}
module.exports = { auditActors, drawActor, groups, poses };
