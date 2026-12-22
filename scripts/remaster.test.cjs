const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const { test } = require("node:test");
const { createCanvas, loadImage } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const { LEVEL_DATA } = require("../src/app/constants/maps.ts");
const {
  renderDecorationItem,
} = require("../src/app/rendering/decorations/renderDecorationItem.ts");
const { landscape } = require("../src/app/rendering/maps/regionInlay.ts");
const {
  canCacheTowerSprite,
} = require("../src/app/rendering/towers/towerSpriteCache.ts");

test("every playable map has its own decodable preview", async () => {
  for (const [id, level] of Object.entries(LEVEL_DATA)) {
    if (id.startsWith("dev_")) {
      continue;
    }
    assert.equal(level.previewImage, "/images/previews/" + id + ".webp");
    const file = path.join(__dirname, "../public", level.previewImage);
    const image = await loadImage(fs.readFileSync(file));
    assert.ok(image.width >= 960 && image.height >= 480, id);
  }
});

function prop(type, ground = 130) {
  const ctx = createCanvas(200, ground + 70).getContext("2d");
  const initial = ctx.getTransform();
  renderDecorationItem({
    ctx,
    type,
    scale: 5,
    screenPos: { x: 100, y: ground },
    skipShadow: true,
    rotation: 0,
    variant: 1,
    decorTime: 1.25,
    decorX: 4,
    decorY: 7,
    selectedMap: "poe",
    mapTheme: "grassland",
    zoom: 1,
  });
  assert.deepEqual(ctx.getTransform(), initial, type);
  return ctx;
}

test("previously empty props have visible art independent of shadows", () => {
  for (const type of ["broken_bridge", "snow_drift", "fog_patch"]) {
    const { data } = prop(type).getImageData(0, 0, 200, 200);
    assert.ok(
      data.some((channel, i) => i % 4 === 3 && channel > 10),
      type
    );
  }
});

test("cactus ribs continue in front of both elbows without hiding the branches", () => {
  const ctx = prop("cactus", 200);
  const sample = (x, y) =>
    ctx.getImageData(100 + 5 * x, 200 + 5 * y, 1, 1).data;
  for (const [side, y] of [
    [-1, -10],
    [1, -15],
  ]) {
    // Each front rib must match the unobstructed stem above the branch.
    const x = side * 3;
    assert.deepEqual(sample(x, y), sample(x, y - 3));
    const [red, green, blue, alpha] = sample(side * 8, y);
    assert.equal(alpha, 255);
    assert.ok(green > red && green > blue);
    assert.equal(sample(side * 8, y + 4)[3], 0);
  }
  assert.equal(sample(-12, -18)[3], 255);
  assert.equal(sample(-12, -24)[3], 0);
  assert.equal(sample(11, -26)[3], 255);
});

test("barrel bands only cross the visible side of the staves", () => {
  const ctx = prop("barrel");
  for (const [y, metal] of [
    [80, true],
    [95, false],
    [120, true],
    [130, false],
    [145, true],
  ]) {
    const [red, , blue, alpha] = ctx.getImageData(110, y, 1, 1).data;
    assert.equal(alpha, 255);
    assert.equal(blue > red, metal, "material at y=" + y);
  }
});

test("a moving station train is never baked into an idle sprite", () => {
  const tower = { type: "station", lastAttack: 0 };
  for (const trainAnimProgress of [0, 0.15, 0.5, 0.95, 1]) {
    assert.equal(
      canCacheTowerSprite({ ...tower, trainAnimProgress }, 5000),
      trainAnimProgress === 0 || trainAnimProgress === 1
    );
  }
});

const lane = (y) => Array.from({ length: 9 }, (_, i) => ({ x: i * 16, y }));

function road(region, crossing) {
  const ctx = createCanvas(128, 96).getContext("2d");
  landscape(ctx, region, "poe", 317, 1).edging(
    {
      screenCenter: lane(48),
      screenLeft: lane(22),
      screenRight: lane(74),
      smoothPath: lane(48),
    },
    () => crossing
  );
  return ctx.getImageData(0, 0, 128, 96).data;
}

test("seeded regional edging is stable and never draws over a crossing", () => {
  for (const region of ["grassland", "swamp", "winter", "volcanic", "desert"]) {
    const pixels = road(region, false);
    assert.ok(pixels.some(Boolean), region);
    assert.deepEqual(road(region, false), pixels);
    assert.ok(!road(region, true).some(Boolean), region);
  }
});
