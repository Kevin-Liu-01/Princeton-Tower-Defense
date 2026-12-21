const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const {
  Soldier,
  elevation,
} = require("../src/app/rendering/troops/heraldry.ts");
const {
  brass,
  brick,
  project,
  steel,
} = require("../src/app/rendering/towers/isometricSolids.ts");
const {
  drawCapstoneModel,
} = require("../src/app/rendering/towers/capstoneModels.ts");
const {
  clearTowerSpriteCache,
} = require("../src/app/rendering/towers/towerSpriteCache.ts");
const {
  veteranLayers,
} = require("../src/app/rendering/troops/stationVeterans.ts");
const {
  drawTroopSprite,
  renderTroop,
} = require("../src/app/rendering/troops/index.ts");
const { getTowerGarrison } = require("../src/app/game/towerGarrison.ts");
const {
  refreshShadowCache,
  updateScenePressure,
} = require("../src/app/rendering/performance.ts");
const {
  clearEnemySpriteCache,
} = require("../src/app/rendering/enemies/enemySpriteCache.ts");
const {
  upgradeTowerImpl,
} = require("../src/app/hooks/runtime/towerActions.ts");

const noop = () => {};
const branches = [
  ["station", "A", "centaur", "P-rade Vanguard"],
  ["station", "B", "cavalry", "FitzRandolph Lancer"],
  ["club", "B", "knight", "Bicker Knight"],
  ["library", "A", "campus_golem", "FitzRandolph Golem"],
];

test("sloped armor and mirrored level strikes follow the tower projection", () => {
  const ctx = createCanvas(220, 220).getContext("2d");
  const soldier = new Soldier(ctx, 110, 60, 100);
  const faces = [];
  soldier.poly = (points) => faces.push(points);
  soldier.relief(
    0,
    6,
    [
      [-10, 0],
      [2, 0],
      [10, 12],
      [-10, 12],
    ],
    steel
  );
  ctx.restore();
  assert.deepEqual(faces[1], [
    project(-6, 2, 0),
    project(-6, 10, 12),
    project(6, 10, 12),
    project(6, 2, 0),
  ]);
  for (const right of [false, true]) {
    const [tx, ty] = project(-4, 50, 24);
    const target = { x: 110 + (right ? -tx : tx), y: 110 + ty };
    assert.equal(elevation(target, 110, 60, 100, -4, 8, 24, right), 0);
  }
});

function pixel(ctx, x, y) {
  const rgba = ctx.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
  return "#" + Buffer.from(rgba.subarray(0, 3)).toString("hex");
}

test("the leg covers each brass cap without hiding its rim during a stride", () => {
  for (const [name, coat] of [
    ["vanguard", brick],
    ["lancer", steel],
  ]) {
    for (const stride of [0, -10, 10]) {
      const ctx = createCanvas(800, 800).getContext("2d");
      const key = "defender:" + name + (stride ? ":run" : "");
      veteranLayers[key](ctx, 400, 400, 400, Math.asin(stride / 10) / 9);
      for (const [v, z] of [
        [26 + stride, 8],
        [28 + stride * 0.55, 24],
      ]) {
        const [x, y] = project(11, v, z);
        const center = pixel(ctx, 400 + 4 * (x + 2), 600 + 4 * y);
        // The bend can move either visible face across the sample.
        assert.ok(
          center === coat[1] || center === coat[2],
          name + " at height " + z
        );
        assert.equal(
          pixel(ctx, 400 + 4 * (x + 2), 600 + 4 * (y + 5)),
          brass[1]
        );
      }
    }
  }
});

test("the bell body hides its lip and rear coins disappear behind the cached dome", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  const render = (type, time, cached) => {
    const ctx = createCanvas(320, 420).getContext("2d");
    drawCapstoneModel(
      ctx,
      { x: 160, y: 340 },
      { type, upgrade: "A", capstone: true },
      2,
      time,
      cached
    );
    return ctx;
  };
  try {
    const bell = render("arch", 0, false);
    assert.notEqual(pixel(bell, 160, 340 - 2 * 78), brass[3]);
    for (const cached of [false, true]) {
      const baseline = render("club", 0, cached);
      const orbit = render("club", Math.PI / 2, cached);
      for (const height of [94, 70]) {
        const y = 340 - 2 * height;
        const same = pixel(orbit, 160, y) === pixel(baseline, 160, y);
        assert.equal(
          same,
          height === 94,
          "only the front coin covers the dome"
        );
      }
    }
  } finally {
    clearTowerSpriteCache();
    global.document = original;
  }
});

test("each capstone deploys distinct, animated artwork with a target-aware strike", () => {
  const portraits = new Set();
  for (const [type, upgrade, unit, name] of branches) {
    const garrison = getTowerGarrison({
      type,
      level: 4,
      upgrade,
      capstone: true,
    });
    assert.equal(garrison.type, unit);
    assert.equal(garrison.visualTier, 5);
    assert.equal(garrison.name, name);
    const draw = (tier, time, attack = 0, dy = 0, moving = false) => {
      const ctx = createCanvas(240, 240).getContext("2d");
      const tx = type === "station" ? 10 : 230;
      drawTroopSprite(
        ctx,
        120,
        143,
        46,
        unit,
        "#aaa",
        time,
        2,
        attack,
        attack ? { x: tx, y: 143 + dy } : undefined,
        undefined,
        tier,
        "grassland",
        "id",
        0,
        moving
      );
      const rgba = ctx.getImageData(0, 0, 240, 240).data;
      let area = 0;
      for (let i = 3; i < rgba.length; i += 4) {
        if (!rgba[i]) {
          continue;
        }
        const x = (i >> 2) % 240,
          y = Math.floor(i / 960);
        assert.ok(x > 0 && x < 239 && y > 0 && y < 239, unit + " clipped");
        area++;
      }
      assert.ok(area > 1300, unit);
      return ctx.canvas.toBuffer("image/png").toString("base64");
    };
    const idle = draw(5, 1);
    portraits.add(idle);
    assert.notEqual(idle, draw(5, 1.45));
    assert.notEqual(idle, draw(5, 1, 0, 0, true));
    assert.notEqual(draw(5, 1, 0.5, -90), draw(5, 1, 0.5, 60));
    if (type !== "library") {
      assert.notEqual(idle, draw(4, 1));
    }
  }
  assert.equal(portraits.size, 4);
});

test("a station upgrade replaces a cached idle rider without changing its neighbors", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  updateScenePressure(350);
  refreshShadowCache();
  try {
    for (const [type, upgrade, unit] of branches.slice(0, 2)) {
      const tower = {
        id: "station",
        type,
        upgrade,
        level: 4,
        pos: { x: 10, y: 10 },
      };
      const rider = {
        type: unit,
        id: "first",
        ownerId: tower.id,
        ownerType: "station",
        pos: { x: 0, y: 0 },
        hp: 100,
        maxHp: 100,
        facingRight: false,
      };
      const draw = (troop) => {
        const c = createCanvas(240, 240);
        renderTroop(c.getContext("2d"), troop, 240, 240, 1, 1000, undefined, 1);
        return c.toBuffer("image/png");
      };
      const before = draw(rider);
      let units = [rider, { ...rider, id: "second", ownerId: "other" }];
      upgradeTowerImpl(tower.id, undefined, {
        towersRef: { current: [tower] },
        pawPointsRef: { current: 5000 },
        gameEventLogRef: { current: { log: noop } },
        setTowers: noop,
        setTroops: (fn) => {
          units = fn(units);
        },
        removePawPoints: noop,
        addParticles: noop,
        setSelectedTower: noop,
      });
      assert.equal(units[0].visualTier, 5);
      const veteran = draw(units[0]);
      assert.notDeepEqual(veteran, before);
      assert.notDeepEqual(draw({ ...units[0], facingRight: true }), veteran);
      assert.deepEqual(draw(units[1]), before);
    }
  } finally {
    clearEnemySpriteCache();
    updateScenePressure(0);
    refreshShadowCache();
    global.document = original;
  }
});
