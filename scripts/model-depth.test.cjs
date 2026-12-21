const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createCanvas } = require("@napi-rs/canvas");
const { models, portrait } = require("./audit-models.cjs");
const {
  renderSpecialBuilding,
} = require("../src/app/rendering/towers/specialBuildings.ts");
const { renderTeslaCoil } = require("../src/app/rendering/towers/tesla.ts");

test("every registered model keeps its opaque silhouette within the portrait", () => {
  // Measure outside the nominal frame rather than clipping before sampling.
  const size = 192;
  const pad = 40;
  const width = size + 2 * pad;
  const ctx = createCanvas(width, width).getContext("2d");
  for (const model of models) {
    for (const time of [0, 0.65, 2.3, 3.7]) {
      ctx.clearRect(0, 0, width, width);
      ctx.save();
      ctx.translate(pad, pad);
      portrait(ctx, model, size, time);
      ctx.restore();
      const label = model.type + " " + model.tier + " at " + time;
      const { data } = ctx.getImageData(0, 0, width, width);
      let area = 0;
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] <= 128) {
          continue;
        }
        const x = ((i >> 2) % width) - pad;
        const y = Math.floor((i >> 2) / width) - pad;
        if (x < 0 || y < 0 || x >= size || y >= size) {
          assert.fail(label + " clips at " + x + "," + y);
        }
        area++;
      }
      assert.ok(area > 400, label + " missing artwork");
    }
  }
});

test("Chrono Relay waist keeps the two facets instead of a horizontal lid", () => {
  const ctx = createCanvas(440, 500).getContext("2d");
  for (const time of [0, 1.3, 2.3]) {
    ctx.clearRect(0, 0, 440, 500);
    renderSpecialBuilding(
      ctx,
      220,
      410,
      4,
      "chrono_relay",
      undefined,
      null,
      0,
      3,
      0.5,
      1,
      undefined,
      time
    );
    // Sample inside the old mid-level diamond, clear of the glowing ridge.
    const scale = 4 * 1.13;
    const sample = (x) =>
      ctx.getImageData(220 + x * scale, 410 - 29 * scale, 1, 1).data;
    const left = sample(-7);
    const right = sample(7);
    assert.ok(left[3] > 245 && right[3] > 245);
    assert.ok(right[0] - left[0] > 45, "the waist painted across both faces");
  }
});

test("Tesla windings leave the opaque shaft visible through the center", () => {
  const ctx = createCanvas(420, 480).getContext("2d");
  for (const level of [1, 2, 3]) {
    ctx.clearRect(0, 0, 420, 480);
    renderTeslaCoil(
      ctx,
      { x: 210, y: 360 },
      330,
      { level, lastAttack: 0 },
      4,
      1.3,
      [],
      "",
      420,
      480,
      1
    );
    // Copper is warm, the underlying steel column is blue. Check a strip
    // wide enough to move with the animated windings, not an exact RGB value.
    const { data } = ctx.getImageData(206, 330 - 60, 8, 50);
    let steel = 0;
    let copper = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] < 245) {
        continue;
      }
      if (data[i + 2] > data[i] + 30) {
        steel++;
      }
      if (data[i] > data[i + 2] + 50) {
        copper++;
      }
    }
    assert.ok(
      steel > 12 && copper > 12,
      "level " + level + ": " + steel + " steel, " + copper + " copper"
    );
  }
});

test("the Vault objective HUD is gameplay-only", () => {
  const ctx = createCanvas(400, 400).getContext("2d");
  const labels = [];
  ctx.fillText = (label) => labels.push(label);
  portrait(ctx, { type: "vault", tier: "special" }, 320, 0);
  assert.ok(!labels.includes("PROTECT THE VAULT"));
  renderSpecialBuilding(ctx, 200, 300, 2, "vault", 100, 80, 0);
  assert.ok(labels.includes("PROTECT THE VAULT"));
});
