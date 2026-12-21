const fs = require("node:fs");
const path = require("node:path");
const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const { auditActors } = require("./audit-actors.cjs");
const { TOWER_STATS } = require("../src/app/constants/towerStats.ts");
const {
  SPECIAL_TOWER_ENCOUNTERS,
} = require("../src/app/constants/tutorial.ts");
const { TOWER_COLORS } = require("../src/app/constants/index.ts");
const { drawTowerSprite } = require("../src/app/rendering/towers/index.ts");
const {
  drawCapstoneModel,
} = require("../src/app/rendering/towers/capstoneModels.ts");
const { renderCannonTower } = require("../src/app/rendering/towers/cannon.ts");
const { renderMortarTower } = require("../src/app/rendering/towers/mortar.ts");
const {
  drawSpecialBuildingSprite,
  renderSpecialBuilding,
} = require("../src/app/rendering/towers/specialBuildings.ts");

const tiers = ["1", "2", "3", "4A", "4B", "5A", "5B"];
const specials = Object.keys(SPECIAL_TOWER_ENCOUNTERS);
const towers = Object.keys(TOWER_STATS).flatMap((type) =>
  tiers.map((tier) => ({
    type,
    tier,
    level: Math.min(4, Number(tier[0])),
    upgrade: tier[1],
    capstone: tier[0] === "5",
  }))
);
const models = [
  ...towers,
  ...specials.map((type) => ({ type, tier: "special" })),
];

function portrait(ctx, model, size, time) {
  const { type, tier, level, upgrade, capstone } = model;
  if (tier === "special") {
    drawSpecialBuildingSprite(
      ctx,
      size / 2,
      size * 0.62,
      size * 0.45,
      type,
      time
    );
  } else {
    drawTowerSprite(
      ctx,
      size / 2,
      size / 2,
      size,
      type,
      level,
      upgrade,
      time,
      capstone
    );
  }
}

const weapons = { cannon: renderCannonTower, mortar: renderMortarTower };
function aim(ctx, model, size, rotation, time) {
  const tower = {
    ...model,
    rotation,
    id: "audit",
    pos: { x: 0, y: 0 },
    lastAttack: 0,
  };
  const pos = { x: size / 2, y: size * 0.74 };
  const zoom = size / 176;
  if (model.capstone) {
    drawCapstoneModel(ctx, pos, tower, zoom, time);
  } else {
    weapons[model.type](
      ctx,
      pos,
      tower,
      zoom,
      time,
      TOWER_COLORS[model.type],
      [],
      "",
      size,
      size,
      1
    );
  }
}

function sheet(dir, name, cells, cols, size, draw) {
  const width = size + 12;
  const height = size + 34;
  const canvas = createCanvas(
    width * cols,
    height * Math.ceil(cells.length / cols)
  );
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#10171b";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.textAlign = "center";
  ctx.font = "bold 14px sans-serif";
  for (const [i, cell] of cells.entries()) {
    ctx.save();
    ctx.translate((i % cols) * width + 6, Math.floor(i / cols) * height + 4);
    ctx.fillStyle = "#283c3a";
    ctx.fillRect(0, 0, size, size);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, size, size);
    ctx.clip();
    draw(ctx, cell, size);
    ctx.restore();
    ctx.fillStyle = "#f8d99b";
    ctx.fillText(cell.label, size / 2, size + 20);
    ctx.restore();
  }
  fs.writeFileSync(path.join(dir, name + ".png"), canvas.toBuffer("image/png"));
}

function audit(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const time = 2.3;
  sheet(
    dir,
    "roster",
    models.map((m) => ({ ...m, label: m.type + " " + m.tier })),
    tiers.length,
    236,
    (ctx, model, size) => portrait(ctx, model, size, time)
  );
  for (const type of Object.keys(weapons)) {
    const poses = towers
      .filter((m) => m.type === type)
      .flatMap((m) =>
        Array.from({ length: 8 }, (_, i) => ({
          ...m,
          rotation: (i * Math.PI) / 4,
          label: m.tier + " / " + i * 45 + " deg",
        }))
      );
    sheet(dir, type, poses, 8, 206, (ctx, model, size) =>
      aim(ctx, model, size, model.rotation, time)
    );
  }
  const phases = [0, 0.35, 0.65, 1];
  const cycles = {
    barracks: [0.15, 0.95, 2.3, 11.1],
    shrine: [0.1, 0.4, 2.3, 4.4],
  };
  const states = specials.flatMap((type) =>
    phases.map((progress, i) => ({
      type,
      progress,
      seconds: cycles[type]?.[i] ?? time,
      boosts: [0, 1, 3, 5][i],
      label:
        type +
        " / " +
        (type === "vault"
          ? progress * 100 + "% HP"
          : type === "beacon" || type === "chrono_relay"
            ? "stage " + i
            : cycles[type]
              ? cycles[type][i] + "s"
              : progress),
    }))
  );
  sheet(
    dir,
    "specials",
    states,
    phases.length,
    310,
    (ctx, { type, progress, boosts, seconds }, size) => {
      // Keep the 12s spawn and 5s healing cycles aligned in this CLI.
      Date.now = () => 12_000_000 + seconds * 1000;
      const hp = type === "vault" ? 100 : undefined;
      renderSpecialBuilding(
        ctx,
        size / 2,
        size * (type === "beacon" ? 0.79 : 0.74),
        type === "beacon" ? 1.02 : type === "shrine" ? 1.45 : 1.75,
        type,
        hp,
        hp ? 100 * progress : null,
        0,
        boosts,
        progress,
        progress
      );
    }
  );
  console.log("Model review sheets: " + path.resolve(dir));
}

if (require.main === module) {
  // Give the battlefield renderers a stable phase, including spawn/heal cycles.
  Date.now = () => 12_002_300;
  audit(process.argv[2] ?? "coverage/models");
  auditActors(process.argv[2] ?? "coverage/models", sheet);
}
module.exports = { models, portrait };
