const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const {
  buildEnemySpatialHash,
} = require("../src/app/game/enemySpatialHash.ts");
const {
  getPrioritizedEnemiesInRange,
} = require("../src/app/game/targeting.ts");
const {
  enemySpritePadding,
  drawCachedEnemySprite,
  clearEnemySpriteCache,
} = require("../src/app/rendering/enemies/enemySpriteCache.ts");
const {
  refreshShadowCache,
  setPerformanceSettings,
  updateScenePressure,
} = require("../src/app/rendering/performance.ts");
const { renderTroop } = require("../src/app/rendering/troops/index.ts");
const { renderHero } = require("../src/app/rendering/heroes/index.ts");
const { drawCentaurTroop } = require("../src/app/rendering/troops/centaur.ts");
const { drawCavalryTroop } = require("../src/app/rendering/troops/cavalry.ts");
const {
  drawDecorationSprite,
  drawSceneDecoration,
  prerenderDecorationSprite,
} = require("../src/app/rendering/decorations/spriteCache.ts");
const {
  renderDecorationItem,
} = require("../src/app/rendering/decorations/renderDecorationItem.ts");

const {
  drawEnemySprite,
  enemyAttackPhase,
  renderEnemy,
} = require("../src/app/rendering/enemies/renderEnemy.ts");
const { worldToScreen } = require("../src/app/utils/index.ts");
const { startPoseQueue } = require("../src/app/rendering/poseQueue.ts");
const { drawHealthBar } = require("../src/app/rendering/enemies/healthBar.ts");
const { ENEMY_DATA } = require("../src/app/constants/enemies.ts");
const predicate = (e) => e.pathIndex % 2 === 0;

const enemies = Array.from({ length: 600 }, (_, i) => ({
  id: `enemy-${i}`,
  hp: i % 17 === 0 ? 0 : 20,
  dead: i % 19 === 0,
  pos: { x: ((i * 97) % 1800) - 900, y: ((i * 163) % 1800) - 900 },
  pathIndex: i % 12,
  progress: (i % 100) / 100,
}));
const getPos = (enemy) => enemy.pos;

test("spatial queries match brute force across negative coordinates and cell boundaries", () => {
  const hash = buildEnemySpatialHash(enemies, getPos);
  for (const x of [-450, -150, -1, 0, 149, 150, 450]) {
    for (const range of [0, 1, 35, 120, 150, 151, 500]) {
      const origin = { x, y: x + 17 };
      const distance = (e) => (e.pos.x - x) ** 2 + (e.pos.y - origin.y) ** 2;
      const expected = enemies.filter(
        (e) => !e.dead && e.hp > 0 && predicate(e) && distance(e) <= range ** 2
      );
      assert.deepEqual(
        hash
          .getInRange(origin, range, predicate)
          .map((e) => e.id)
          .toSorted(),
        expected.map((e) => e.id).toSorted()
      );
      const closest = hash.getClosest(origin, range, predicate);
      if (expected.length === 0) {
        assert.equal(closest, null);
      } else {
        assert.equal(distance(closest), Math.min(...expected.map(distance)));
      }
    }
  }
});

test("limited targeting preserves priority and air-target predicates while stopping early", () => {
  const sorted = [...enemies].toSorted(
    (a, b) => b.pathIndex + b.progress - a.pathIndex - a.progress
  );
  const origin = { x: 0, y: 0 };
  const all = getPrioritizedEnemiesInRange(
    origin,
    1500,
    sorted,
    getPos,
    Infinity,
    predicate
  );
  let positionsRead = 0;
  const result = getPrioritizedEnemiesInRange(
    origin,
    1500,
    sorted,
    (e) => {
      positionsRead++;
      return getPos(e);
    },
    1,
    predicate
  );
  assert.deepEqual(result, all.slice(0, 1));
  assert.equal(positionsRead, 1);
  assert.deepEqual(
    getPrioritizedEnemiesInRange(origin, 1500, sorted, getPos, 3, predicate),
    all.slice(0, 3)
  );
});

test("enemy artwork reuses buffers, updates frames, preserves alpha, and invalidates quality/zoom", () => {
  const allocated = [];
  global.document = {
    createElement: () => {
      const c = createCanvas(1, 1);
      allocated.push(c);
      return c;
    },
  };
  clearEnemySpriteCache();
  setPerformanceSettings({ disableShadows: false, shadowQualityMultiplier: 1 });
  refreshShadowCache();
  const ctx = createCanvas(160, 160).getContext("2d");
  let draws = 0;
  const draw = (c, x, y) => {
    draws++;
    c.fillStyle = "red";
    c.fillRect(x - 5, y - 5, 10, 10);
  };
  const blit = (time = 1, zoom = 1) =>
    drawCachedEnemySprite(
      ctx,
      80,
      80,
      "frosh",
      10,
      zoom,
      time,
      "grassland",
      draw
    );
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < 100; i++) {
    ctx.clearRect(0, 0, 160, 160);
    blit();
  }
  assert.equal(draws, 1);
  assert.equal(allocated.length, 1);
  assert.ok(Math.abs(ctx.getImageData(80, 80, 1, 1).data[3] - 128) <= 1);
  blit(1.04);
  assert.equal(draws, 2);
  assert.equal(allocated.length, 1);
  blit(1.04, 1.1);
  assert.equal(draws, 3);
  setPerformanceSettings({ disableShadows: true });
  refreshShadowCache();
  blit(1.04, 1.1);
  assert.equal(draws, 4);
  for (let i = 0; i < 160; i++) {
    blit(2, i + 2);
  }
  // Large Retina sprites exercise the pixel budget independently of entry count.
  ctx.setTransform(2, 0, 0, 2, 0, 0);
  for (let i = 0; i < 12; i++) {
    drawCachedEnemySprite(
      ctx,
      40,
      40,
      `large-${i}`,
      100,
      1,
      2,
      "grassland",
      draw
    );
  }
  const pixels = allocated.reduce((sum, c) => sum + c.width * c.height, 0);
  assert.ok(pixels <= 4 * 1024 * 1024);
  clearEnemySpriteCache();
  assert.ok(allocated.every((c) => c.width === 1 && c.height === 1));
});

test("culled enemy projections preserve aim and subpixel motion across waypoints", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  const world = { x: 31.25, y: 18.75 };
  const offset = { x: -3.3, y: 26.6 };
  const ctx = createCanvas(512, 512).getContext("2d");
  updateScenePressure(350);
  refreshShadowCache();
  try {
    for (const [zoom, dpr, x] of [
      [0.8, 2, -100],
      [1.35, 1, 100],
    ]) {
      const enemy = {
        ...enemies[1],
        type: "archer",
        hp: 20,
        maxHp: 30,
        spawnProgress: 1,
        damageFlash: 100,
        lastRangedAttack: 900,
        attackTargetPos: { x, y: 0 },
      };
      const draw = (screen) => {
        ctx.clearRect(0, 0, 512, 512);
        renderEnemy(
          ctx,
          enemy,
          512,
          512,
          dpr,
          "poe",
          1000,
          "grassland",
          offset,
          zoom,
          world,
          screen
        );
        return ctx.canvas.toBuffer("image/png");
      };
      const expected = draw();
      const projected = worldToScreen(world, 512, 512, dpr, offset, zoom);
      assert.deepEqual(draw(projected), expected);
      assert.notDeepEqual(draw({ x: 0, y: 0 }), expected);
      enemy.progress = 1;
      const boundary = draw();
      enemy.pathIndex++;
      enemy.progress = 0;
      assert.deepEqual(draw(), boundary);
    }
  } finally {
    clearEnemySpriteCache();
    updateScenePressure(0);
    refreshShadowCache();
    global.document = original;
  }
});

test("all enemy body artwork fits inside the shared sprite bounds", () => {
  const ctx = createCanvas(1024, 1024).getContext("2d");
  setPerformanceSettings({ disableShadows: true });
  refreshShadowCache();
  for (const [type, data] of Object.entries(ENEMY_DATA)) {
    ctx.clearRect(0, 0, 1024, 1024);
    for (const phase of [0, 0.5, 1]) {
      drawEnemySprite(
        ctx,
        512,
        512,
        data.size,
        type,
        data.color,
        0,
        1,
        data.flying,
        1,
        phase,
        "grassland"
      );
    }
    const padding = enemySpritePadding(type, data.size);
    const strips = [
      [0, 0, 1024, 512 - padding],
      [0, 512 + padding, 1024, 512 - padding],
      [0, 512 - padding, 512 - padding, padding * 2],
      [512 + padding, 512 - padding, 512 - padding, padding * 2],
    ];
    for (const [x, y, width, height] of strips) {
      if (width <= 0 || height <= 0) {
        continue;
      }
      const pixels = ctx.getImageData(x, y, width, height).data;
      for (let i = 3; i < pixels.length; i += 4) {
        assert.ok(pixels[i] <= 2, `${type} artwork exceeds cached bounds`);
      }
    }
  }
});

test("heroes and troops retain fractional movement at gameplay zoom", () => {
  for (const [render, type] of [
    [renderHero, "mathey"],
    [renderTroop, "centaur"],
  ]) {
    const ctx = createCanvas(400, 400).getContext("2d");
    const actor = { type, pos: { x: 0, y: 0 }, hp: 100, maxHp: 100 };
    const origins = [];
    const ellipse = ctx.ellipse.bind(ctx);
    ctx.ellipse = (x, ...args) => {
      origins.push(x);
      ellipse(x, ...args);
    };
    for (const x of [0, 0.2, 0.4]) {
      actor.pos.x = x;
      origins.length = 0;
      render(ctx, actor, 400, 400, 1, 1000, undefined, 0.8);
      assert.equal(
        origins[0],
        worldToScreen(actor.pos, 400, 400, 1, undefined, 0.8).x
      );
    }
  }
});

test("a busy defender shares mounted layers but continuously tracks its target and swing", () => {
  const original = global.document;
  const buffers = [];
  global.document = {
    createElement: () => {
      const canvas = createCanvas(1, 1);
      buffers.push(canvas);
      return canvas;
    },
  };
  clearEnemySpriteCache();
  updateScenePressure(350);
  refreshShadowCache();
  try {
    const ctx = createCanvas(400, 400).getContext("2d");
    const troop = {
      id: "rider",
      pos: { x: 0, y: 0 },
      type: "centaur",
      targetEnemy: "a",
      hp: 100,
      maxHp: 100,
      facingRight: false,
      attackAnim: 270,
    };
    const draw = (y, ms = 1000) => {
      ctx.clearRect(0, 0, 400, 400);
      renderTroop(ctx, troop, 400, 400, 1, ms, undefined, 1, { x: -100, y });
      return ctx.canvas.toBuffer("image/png");
    };
    const first = draw(-60);
    assert.notDeepEqual(first, draw(-30));
    assert.notDeepEqual(first, draw(-60, 1017));
    troop.targetEnemy = "b";
    const retargeted = draw(50, 1033);
    assert.notDeepEqual(first, retargeted);
    troop.attackAnim = 0;
    assert.notDeepEqual(retargeted, draw(50, 1033));
    assert.equal(buffers.length, 2); // Only the shared mount and head.
  } finally {
    clearEnemySpriteCache();
    updateScenePressure(0);
    refreshShadowCache();
    global.document = original;
  }
});

test("mounted layers preserve the rider silhouette across origins and weapon poses", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  updateScenePressure(350);
  refreshShadowCache();
  try {
    for (const paint of [drawCentaurTroop, drawCavalryTroop]) {
      for (const phase of [0, 0.45, 0.96]) {
        const draw = (dpr) => {
          const ctx = createCanvas(360, 360).getContext("2d");
          paint(ctx, 180, 180, 70, "#fff", 3, 2, phase, { x: 80, y: 70 }, dpr);
          return ctx.getImageData(0, 0, 360, 360).data;
        };
        const live = draw();
        const layered = draw(1);
        let diff = 0;
        for (let i = 3; i < live.length; i += 4) {
          diff += Math.abs(live[i] - layered[i]);
        }
        // Rasterizing layers separately can change antialiasing by a few pixels.
        assert.ok(diff < 255 * 30, `${paint.name}: ${diff / 255} alpha pixels`);
      }
    }
  } finally {
    clearEnemySpriteCache();
    updateScenePressure(0);
    refreshShadowCache();
    global.document = original;
  }
});

test("trimming static scenery preserves its exact pixels and anchor", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  try {
    for (const dpr of [1, 1.25, 2]) {
      const sprite = prerenderDecorationSprite(
        "rock",
        1,
        0,
        0,
        32,
        65,
        "sandbox",
        "grassland",
        dpr,
        "tall",
        false,
        false,
        1
      );
      const side = 300 * dpr;
      assert.ok(sprite.canvas.width < side);
      const expected = createCanvas(side, side).getContext("2d");
      const actual = createCanvas(side, side).getContext("2d");
      const screenPos = { x: 150, y: 150 };
      expected.scale(dpr, dpr);
      actual.scale(dpr, dpr);
      renderDecorationItem({
        ctx: expected,
        type: "rock",
        scale: 1,
        rotation: 0,
        variant: 0,
        decorTime: 0,
        decorX: 32,
        decorY: 65,
        screenPos,
        selectedMap: "sandbox",
        mapTheme: "grassland",
        zoom: 1,
        shadowOnly: false,
        skipShadow: false,
      });
      drawDecorationSprite(actual, sprite, screenPos);
      const pixels = expected.getImageData(0, 0, side, side).data;
      assert.ok(pixels.some(Boolean));
      assert.ok(
        Buffer.from(pixels).equals(
          Buffer.from(actual.getImageData(0, 0, side, side).data)
        ),
        "DPR " + dpr
      );
    }
  } finally {
    global.document = original;
  }
});

test("animated scenery follows camera pans and falls back to live drawing at the layer limit", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  updateScenePressure(350);
  refreshShadowCache();
  try {
    const ctx = createCanvas(400, 300).getContext("2d");
    const layer = { animationPixels: 0 };
    const decoration = {
      type: "tentacle",
      scale: 1,
      rotation: 0,
      variant: 0,
      x: 32,
      y: 65,
    };
    const entry = { decoration };
    const draw = (prop, x, time) => {
      ctx.clearRect(0, 0, 400, 300);
      drawSceneDecoration(
        ctx,
        prop,
        { x, y: 160 },
        1,
        1,
        time,
        "sandbox",
        "grassland",
        layer
      );
      return ctx.getImageData(x - 110, 50, 220, 220).data;
    };
    const pose = draw(entry, 120, 1);
    assert.ok(pose.some(Boolean));
    const pixels = layer.animationPixels;
    assert.ok(pixels > 0);
    assert.deepEqual(draw(entry, 240, 1.001), pose);
    assert.notDeepEqual(draw(entry, 240, 1.1), pose);
    assert.equal(layer.animationPixels, pixels);
    layer.animationPixels = 2 * 1024 * 1024;
    const overflow = { decoration };
    assert.ok(draw(overflow, 120, 1).some(Boolean));
    assert.equal(overflow.animation, undefined);
  } finally {
    updateScenePressure(0);
    refreshShadowCache();
    global.document = original;
  }
});

test("armored health bars share only exact full bars and release buffers on exit", () => {
  const original = global.document;
  const buffers = [];
  global.document = {
    createElement: () => {
      const canvas = createCanvas(1, 1);
      buffers.push(canvas);
      return canvas;
    },
  };
  try {
    const ctx = createCanvas(100, 40).getContext("2d");
    const draw = (hp, scale = 1) =>
      drawHealthBar(ctx, 10, 12, 60, 6, 1, 0.25, hp, scale);
    draw(1);
    draw(1);
    assert.equal(buffers.length, 1);
    const armor = ctx.getImageData(66, 15, 1, 1).data[0];
    ctx.clearRect(0, 0, 100, 40);
    draw(0.2);
    assert.ok(ctx.getImageData(66, 15, 1, 1).data[0] < armor);
    assert.equal(buffers.length, 1);
    draw(1, 2);
    assert.equal(buffers.length, 2);
    clearEnemySpriteCache();
    assert.ok(buffers.every((c) => c.width === 1 && c.height === 1));
  } finally {
    global.document = original;
  }
});

test("attack poses reuse artwork independent of the live pulse and never replace idle frames", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  try {
    const ctx = createCanvas(100, 100).getContext("2d");
    let draws = 0;
    const recordDraw = () => {
      draws++;
    };
    for (const [pose, pulse] of [
      [0, 1],
      [3, 1.05],
      [3, 1.12],
      [4, 1.1],
      [0, 1],
    ]) {
      ctx.setTransform(pulse, 0, 0, pulse, 0, 0);
      drawCachedEnemySprite(
        ctx,
        40,
        40,
        "frosh",
        12,
        1,
        10,
        "grassland",
        recordDraw,
        pose,
        pulse
      );
    }
    assert.equal(draws, 3);
  } finally {
    clearEnemySpriteCache();
    global.document = original;
  }
});

test("a busy wave shares one paint per frame without holding poses between frames", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  updateScenePressure(350);
  refreshShadowCache();
  try {
    const ctx = createCanvas(100, 100).getContext("2d");
    const samples = [];
    const paint = (_ctx, _x, _y, time) => samples.push(time);
    for (let frame = 0; frame < 60; frame++) {
      const time = 1 + frame / 60;
      for (let i = 0; i < 10; i++) {
        drawCachedEnemySprite(
          ctx,
          40,
          40,
          "frosh",
          12,
          1,
          time,
          "grassland",
          paint
        );
      }
      assert.equal(samples[frame], time);
    }
    assert.equal(samples.length, 60);
    const phases = samples.map((time) => enemyAttackPhase(time * 1000, 1000));
    assert.equal(new Set(phases.filter(Boolean)).size, 27);
    assert.equal(phases[0], 1);
    assert.equal(phases[27], 0);
  } finally {
    clearEnemySpriteCache();
    updateScenePressure(0);
    refreshShadowCache();
    global.document = original;
  }
});

test("worker predictions follow the swing clock and never replace another attack", async () => {
  const { document, Worker, OffscreenCanvas } = global;
  global.document = { createElement: () => createCanvas(1, 1) };
  global.Worker = Object;
  global.OffscreenCanvas = Object;
  const sent = [];
  const worker = {
    addEventListener(name, listener) {
      this[name] = listener;
    },
    postMessage(batch) {
      sent.push(...batch);
    },
    terminate() {},
  };
  const stop = startPoseQueue(() => worker);
  updateScenePressure(350);
  refreshShadowCache();
  const ctx = createCanvas(160, 160).getContext("2d");
  let paints = 0;
  const draw = (time, attackStart) =>
    drawCachedEnemySprite(
      ctx,
      80,
      80,
      "frosh",
      12,
      1,
      time,
      "grassland",
      () => {
        paints++;
      },
      attackStart,
      1,
      1,
      "enemy"
    );
  try {
    draw(1, 0);
    await Promise.resolve();
    assert.deepEqual(
      sent.map((job) => job.art.attackStart),
      [0, 0, 0]
    );
    draw(1.1, 1100);
    await Promise.resolve();
    const warm = sent.at(-1);
    assert.equal(warm.art.attackStart, 1100);
    assert.ok(Math.abs(warm.time - 69 / 60) < 1e-9);
    assert.ok(Math.abs(sent.at(-3).time - 67 / 60) < 1e-9);
    const bitmap = createCanvas(warm.side, warm.side);
    bitmap.close = () => {};
    worker.message({ data: [{ id: warm.id, bitmap }] });
    const before = paints;
    draw(warm.time + 0.001, 1100);
    assert.equal(paints, before);
    await Promise.resolve();
    assert.equal(sent.length, 9, "the skipped ticks refill both missing slots");
    draw(warm.time + 0.001, 1120);
    assert.equal(paints, before + 1);
    await Promise.resolve();
    sent.length = 0;
    draw(6, 0);
    await Promise.resolve();
    assert.deepEqual(
      sent.map((job) => job.art.attackStart),
      [0, 0, 0]
    );
  } finally {
    stop();
    clearEnemySpriteCache();
    updateScenePressure(0);
    refreshShadowCache();
    Object.assign(global, { document, Worker, OffscreenCanvas });
  }
});
