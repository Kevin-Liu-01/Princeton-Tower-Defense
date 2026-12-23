const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createCanvas } = require("@napi-rs/canvas");
const { drawActor, groups, poses } = require("./audit-actors.cjs");
const {
  attackFacing,
  attackPulse,
  heroFacingScale,
  localAim,
  unleanAim,
} = require("../src/app/rendering/actorPose.ts");
const {
  drawOrbitingDebris,
  drawShiftingSegments,
} = require("../src/app/rendering/enemies/animationHelpers.ts");
const {
  directedAttacks,
} = require("../src/app/rendering/enemies/directedAttacks.ts");
const { drawTurretTroop } = require("../src/app/rendering/troops/turret.ts");
const {
  setPerformanceSettings,
} = require("../src/app/rendering/performance.ts");

test("attack scale eases from rest through the full hit and back", () => {
  assert.equal(attackPulse(1), 0);
  assert.equal(attackPulse(5 / 6), 1);
  assert.equal(attackPulse(0), 0);
  assert.ok(attackPulse(0.95) > 0 && attackPulse(0.95) < attackPulse(0.9));
  assert.ok(attackPulse(0.5) > attackPulse(0.25));
});

test("a strike overrides movement on the projected axis and stays stable at a vertical tie", () => {
  const actor = { pos: { x: 2, y: 1 }, facingRight: false };
  const right = { x: 0, y: -20 };
  assert.equal(attackFacing(actor, true, right), true);
  assert.equal(attackFacing(actor, false, right), false);
  assert.equal(attackFacing(actor, true, { x: 5, y: 4 }), false);
  for (const { type } of groups.heroes) {
    assert.equal(heroFacingScale(type, true), -heroFacingScale(type, false));
  }
  assert.equal(heroFacingScale("engineer", true), -1);
  assert.equal(heroFacingScale("mathey", true), 1);
  assert.deepEqual(localAim({ x: 65, y: 30 }, 20, 45, -1.5, 1.5), {
    x: -30,
    y: -10,
  });
});

test("rear shards and debris disappear behind a torso; near ones survive", () => {
  for (const draw of [drawOrbitingDebris, drawShiftingSegments]) {
    const ctx = createCanvas(100, 100).getContext("2d");
    const front = draw(ctx, 50, 50, 100, Math.PI / 2, 1, {
      color: "#ff0000",
      count: 2,
      speed: 1,
      orbitSpeed: 1,
      bobAmt: 0,
      minRadius: 0.3,
      maxRadius: 0.3,
      orbitRadius: 0.3,
    });
    const red = (y) => ctx.getImageData(50, y, 1, 1).data[0];
    assert.equal(red(35), 255);
    assert.equal(red(65), 0);
    ctx.fillStyle = "#0000ff";
    ctx.fillRect(20, 20, 60, 60);
    front();
    assert.equal(red(35), 0);
    assert.equal(red(65), 255);
  }
});

test("the turret bore is visible only on the near half-turn", () => {
  function borePixels(y) {
    const ctx = createCanvas(600, 600).getContext("2d");
    drawTurretTroop(ctx, 300, 300, 260, "#ff9030", 2.1, 2, 0, { x: 300, y });
    const { data } = ctx.getImageData(0, 0, 600, 600);
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (
        data[i] === 8 &&
        data[i + 1] === 12 &&
        data[i + 2] === 18 &&
        data[i + 3] === 255
      ) {
        count++;
      }
    }
    return count;
  }
  assert.ok(borePixels(600) > 12);
  assert.equal(borePixels(0), 0);
});

test("a tilted, lunging torso does not pull the weapon off target", () => {
  const ctx = createCanvas(100, 100).getContext("2d");
  for (const lean of [-0.24, 0, 0.24]) {
    ctx.resetTransform();
    ctx.translate(48, 32);
    ctx.rotate(lean);
    ctx.scale(1.13, 1);
    ctx.translate(-40, -32);
    const target = { x: 95, y: 6 };
    const local = unleanAim(target, 40, 32, lean, 1.13, 8);
    const { a, b, c, d, e, f } = ctx.getTransform();
    assert.ok(Math.abs(a * local.x + c * local.y + e - target.x) < 0.001);
    assert.ok(Math.abs(b * local.x + d * local.y + f - target.y) < 0.001);
  }
});

test("directed attacks project above and below the attachment", () => {
  for (const [type, draw] of Object.entries(directedAttacks)) {
    const sample = (angle) => {
      const ctx = createCanvas(320, 320).getContext("2d");
      ctx.translate(160, 160);
      draw(ctx, 100, 2, 1, 0.65, angle);
      const { data } = ctx.getImageData(0, 0, 320, 320);
      let weight = 0,
        y = 0;
      for (let i = 3; i < data.length; i += 4) {
        weight += data[i];
        y += Math.floor(i / 1280) * data[i];
      }
      return y / weight;
    };
    assert.ok(sample(0.75) > sample(-0.75) + 10, type);
  }
});

test("every actor and loadout renders moving and attacking without leaking transforms", () => {
  global.document = { createElement: () => createCanvas(1, 1) };
  setPerformanceSettings({ showHealthBars: false });
  const ctx = createCanvas(96, 96).getContext("2d");
  for (const [group, models] of Object.entries(groups)) {
    for (const model of models) {
      for (const pose of poses) {
        ctx.clearRect(0, 0, 96, 96);
        drawActor(ctx, group, model, pose, 96);
        const label = [group, model.label ?? model.type, pose[0]].join("/");
        assert.ok(ctx.getTransform().isIdentity, label);
        assert.ok(
          ctx
            .getImageData(0, 0, 96, 96)
            .data.some((v, i) => i % 4 === 3 && v > 120),
          label
        );
      }
    }
  }
});
