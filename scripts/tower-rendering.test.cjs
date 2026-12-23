const assert = require("node:assert/strict");
const { test } = require("node:test");
const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
const {
  drawCachedBase,
  drawCachedTowerSprite,
  clearTowerSpriteCache,
  canCacheTowerSprite,
} = require("../src/app/rendering/towers/towerSpriteCache.ts");
const {
  drawCapstoneModel,
} = require("../src/app/rendering/towers/capstoneModels.ts");
const {
  drawTowerSprite,
  renderTower,
} = require("../src/app/rendering/towers/index.ts");
const {
  cannonMuzzle,
  cannonRecoil,
  gatlingSpin,
} = require("../src/app/constants/masterworkGeometry.ts");
const { renderEffect } = require("../src/app/rendering/index.ts");
const {
  gridToWorld,
  isoTileDiamondHalfH,
  worldToScreenRounded,
  worldToScreen,
} = require("../src/app/utils/index.ts");
const { TOWER_COLORS } = require("../src/app/constants/index.ts");
const {
  setPerformanceSettings,
  refreshShadowCache,
  updateScenePressure,
  getScenePressure,
} = require("../src/app/rendering/performance.ts");
setPerformanceSettings({ disableShadows: true });
refreshShadowCache();
const {
  renderLibraryTower,
} = require("../src/app/rendering/towers/library.ts");
const { renderClubTower } = require("../src/app/rendering/towers/club.ts");
const {
  renderStationTower,
} = require("../src/app/rendering/towers/station.ts");
const { renderMortarTower } = require("../src/app/rendering/towers/mortar.ts");
const towerRenderers = {
  library: renderLibraryTower,
  club: renderClubTower,
  station: renderStationTower,
  mortar: renderMortarTower,
};
const types = ["cannon", "library", "lab", "arch", "club", "station", "mortar"];
const variants = [[1], [2], [3], [4, "A"], [4, "B"]];

test("Tesla links use the live orb, then each enemy center, even when one vanishes", () => {
  const ctx = createCanvas(600, 400).getContext("2d");
  const tower = {
    type: "lab",
    id: "lab",
    level: 4,
    upgrade: "B",
    pos: { x: 3, y: 4 },
    _orbScreenY: 53,
  };
  const pos = gridToWorld(tower.pos);
  const offset = { x: -20, y: -85 };
  const hits = ["a", "b", "c"].map((id, i) => ({
    id,
    pos: { x: 100 + i * 20, y: 70 },
  }));
  const effect = {
    id: "arc",
    type: "chain",
    pos,
    progress: 0.18,
    towerId: tower.id,
    targetPos: hits[0].pos,
    labHits: hits,
  };
  const contacts = new Map([
    ["a", { x: 212, y: 88 }],
    ["c", { x: 361, y: 113 }],
  ]);
  const paths = [];
  let path;
  ctx.moveTo = (x, y) => {
    path = [[x, y]];
    paths.push(path);
  };
  ctx.lineTo = (x, y) => path.push([x, y]);
  const project = [1200, 800, 2, offset, 1.25];
  const origin = worldToScreenRounded(pos, ...project);
  const b = worldToScreen(hits[1].pos, ...project);
  const draw = () =>
    renderEffect(
      ctx,
      effect,
      1200,
      800,
      2,
      [],
      [tower],
      "sandbox",
      offset,
      1.25,
      80,
      contacts
    );
  for (const x of [212, 230]) {
    contacts.get("a").x = x;
    paths.length = 0;
    draw();
    const links = paths.filter((p) => p.length > 3);
    assert.deepEqual(
      links.map((p) => [p[0], p.at(-1)]),
      [
        [
          [origin.x, 53],
          [x, 88],
        ],
        [
          [x, 88],
          [b.x, b.y],
        ],
        [
          [b.x, b.y],
          [361, 113],
        ],
      ]
    );
    assert.equal(paths.length, 6, "each link retains its fork");
  }
  delete tower._orbScreenY;
  for (const [level, upgrade, capstone, rise] of [
    [1, undefined, false, 71],
    [4, "B", false, 115],
    [4, "B", true, 119],
  ]) {
    Object.assign(tower, { level, upgrade, capstone });
    paths.length = 0;
    draw();
    assert.equal(
      paths[0][0][1],
      origin.y - isoTileDiamondHalfH(1.25) - rise * 1.25
    );
  }
  paths.length = 0;
  renderEffect(
    ctx,
    {
      id: "sentinel",
      type: "lightning",
      pos,
      sourceYOffset: -50,
      targetPos: hits[1].pos,
      progress: 0,
    },
    1200,
    800,
    2,
    [],
    [tower],
    "sandbox",
    offset,
    1.25
  );
  assert.equal(paths[0][0][1], worldToScreen(pos, ...project).y - 50 * 1.25);
});

function bounds(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext("2d").getImageData(0, 0, width, height);
  let minX = width,
    minY = height,
    maxX = -1,
    maxY = -1;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] > 8) {
        minX = Math.min(minX, x);
        minY = Math.min(minY, y);
        maxX = Math.max(maxX, x);
        maxY = Math.max(maxY, y);
      }
    }
  }
  return { minX, minY, maxX, maxY };
}

test("tower cache preserves exact zoom, retains Retina resolution and bounds memory", () => {
  const original = global.document;
  const canvases = [];
  global.document = {
    createElement: () => {
      const canvas = createCanvas(1, 1);
      canvases.push(canvas);
      return canvas;
    },
  };
  const ctx = createCanvas(500, 500).getContext("2d");
  let draws = 0;
  const draw = (target, x, y) => {
    draws++;
    target.fillStyle = "red";
    target.fillRect(x - 5, y - 160, 10, 160);
  };
  const render = (zoom, time = 1) =>
    drawCachedTowerSprite(
      ctx,
      250,
      250,
      "library",
      4,
      "A",
      0,
      zoom,
      time,
      draw
    );
  try {
    render(1);
    render(1);
    assert.equal(draws, 1);
    render(1, 1.04);
    assert.equal(draws, 2);
    assert.equal(canvases.length, 1);
    render(1.01);
    assert.equal(draws, 3);
    assert.equal(canvases.length, 2);
    ctx.setTransform(2, 0, 0, 2, 0, 0);
    render(1);
    assert.equal(canvases.at(-1).width, 512);
    for (let i = 0; i < 100; i++) {
      render(0.5 + i / 40);
    }
    assert.ok(
      canvases.reduce((sum, canvas) => sum + canvas.width * canvas.height, 0) <=
        8 * 1024 * 1024 + canvases.length
    );
    clearTowerSpriteCache();
    assert.ok(
      canvases.every((canvas) => canvas.width === 1 && canvas.height === 1)
    );
  } finally {
    clearTowerSpriteCache();
    global.document = original;
  }
});

test("attacks, spawning, selection markers and arch portal anchors bypass shared artwork", () => {
  const tower = { type: "station", lastAttack: 0 };
  const now = 10_000;
  assert.equal(canCacheTowerSprite(tower, now), true);
  for (const state of [
    { lastAttack: now - 100 },
    { spawnEffect: 500 },
    { selected: true },
    { showSpawnMarkers: true },
    { type: "arch" },
    { type: "cannon" },
    { type: "lab" },
  ]) {
    assert.equal(
      canCacheTowerSprite({ ...tower, ...state }, now),
      false,
      JSON.stringify(state)
    );
  }
});

test("every tower portrait and upgrade fits its nominal frame throughout idle animation", () => {
  const canvas = createCanvas(200, 200),
    ctx = canvas.getContext("2d");
  for (const type of types) {
    for (const [level, upgrade] of variants) {
      for (const time of [0, 1, 3.7]) {
        ctx.clearRect(0, 0, 200, 200);
        drawTowerSprite(ctx, 100, 100, 100, type, level, upgrade, time);
        const b = bounds(canvas);
        assert.ok(
          b.minX >= 50 && b.minY >= 50 && b.maxX < 150 && b.maxY < 150,
          `${type} ${level}${upgrade ?? ""} ${time}: ${JSON.stringify(b)}`
        );
      }
    }
  }
});

test("cached tower envelopes contain full-size upgrade artwork including roofs and smoke", () => {
  const canvas = createCanvas(650, 650),
    ctx = canvas.getContext("2d");
  for (const type of ["library", "club", "station", "mortar"]) {
    const render = towerRenderers[type];
    for (const [level, upgrade] of variants) {
      for (const time of [0, 2.4]) {
        ctx.clearRect(0, 0, 650, 650);
        render(
          ctx,
          { x: 325, y: 325 },
          { id: "bounds", type, level, upgrade, lastAttack: 0, rotation: 2.4 },
          1,
          time,
          TOWER_COLORS[type]
        );
        const b = bounds(canvas);
        assert.ok(
          b.minX > 325 - 128 &&
            b.maxX < 325 + 128 &&
            b.minY > 325 - 224 &&
            b.maxY < 325 + 96,
          `${type} ${level}${upgrade ?? ""}: ${JSON.stringify(b)}`
        );
      }
    }
  }
});

test("tower animation advances once per rendered frame even under pressure", (t) => {
  const original = global.document;
  const pressure = getScenePressure().total;
  global.document = { createElement: () => createCanvas(1, 1) };
  t.after(() => {
    clearTowerSpriteCache();
    updateScenePressure(pressure);
    global.document = original;
  });
  const ctx = createCanvas(400, 480).getContext("2d");
  for (const count of [10, 240]) {
    updateScenePressure(count);
    for (const type of types) {
      const tower = {
        id: type,
        type,
        level: 4,
        upgrade: "A",
        capstone: true,
        pos: { x: 0, y: 0 },
        rotation: 0,
        lastAttack: 1000,
      };
      const paint = t.mock.fn();
      for (let i = 0; i < 60; i++) {
        const elapsed = Math.round((i * 1000) / 60);
        const time = 1 + elapsed / 1000;
        if (type === "mortar") {
          tower.mortarCycleMs = elapsed;
        }
        for (let copy = 0; copy < 2; copy++) {
          drawCachedTowerSprite(
            ctx,
            200,
            220,
            type,
            4,
            "A",
            0,
            1,
            time,
            paint,
            "cadence",
            tower
          );
        }
        assert.equal(paint.mock.callCount(), i + 1, type);
      }
    }
  }
  const gun = {
    id: "gatling",
    type: "cannon",
    level: 4,
    upgrade: "A",
    capstone: true,
    pos: { x: 0, y: 0 },
    lastAttack: 1000,
  };
  for (const age of [0, 16, 33, 50, 66, 83, 100, 116]) {
    const now = gun.lastAttack + age;
    gun.rotation = age * 0.0001;
    renderTower(ctx, gun, 400, 480, 1, null, null, [], "sandbox", now);
    const muzzle = cannonMuzzle(
      gun.rotation,
      false,
      cannonRecoil(gun.lastAttack, now)
    );
    assert.equal(gun._cannonPose.angle, gun.rotation);
    assert.ok(Math.abs(gun._cannonPose.x - muzzle.x) < 1e-8);
    assert.equal(gun._cannonPose.spin, gatlingSpin(now / 1000, gun.lastAttack));
  }
});

test("busy tower cache tracks pan, new attacks, and small aim changes", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  const ctx = createCanvas(400, 400).getContext("2d");
  try {
    for (const type of ["arch", "lab", "cannon", "mortar"]) {
      const tower = {
        type,
        id: "busy-" + type,
        pos: { x: 0, y: 0 },
        lastAttack: 20,
        rotation: 0,
      };
      let draws = 0;
      const draw = (y) => {
        drawCachedTowerSprite(
          ctx,
          200,
          y,
          type,
          4,
          "A",
          tower.rotation,
          1,
          1,
          (_ctx, _x, cy) => {
            draws++;
            if (type === "arch") {
              tower._portalScreenY = cy - 23;
            }
            if (type === "lab") {
              tower._orbScreenY = cy - 105;
            }
          },
          "5A",
          tower
        );
      };
      draw(230);
      draw(260);
      assert.equal(draws, 1);
      if (type === "arch") {
        assert.equal(tower._portalScreenY, 237);
      }
      if (type === "lab") {
        assert.equal(tower._orbScreenY, 155);
      }
      tower.lastAttack++;
      draw(260);
      assert.equal(draws, 2);
      if (type === "cannon" || type === "mortar") {
        tower.rotation = Math.PI * 2;
        draw(260);
        assert.equal(draws, 2);
        tower.rotation = 0.001;
        draw(260);
        assert.equal(draws, 3);
      }
      if (type === "mortar") {
        tower.mortarCycleMs = 150;
        draw(260);
        assert.equal(draws, 4);
        tower.mortarCycleMs = 151;
        draw(260);
        assert.equal(draws, 5);
      }
    }
  } finally {
    clearTowerSpriteCache();
    global.document = original;
  }
});

test("panning through fractional positions recycles old tower bases", (t) => {
  const original = global.document;
  clearTowerSpriteCache();
  const created = [];
  global.document = {
    createElement: () => {
      const canvas = createCanvas(1, 1);
      created.push(canvas);
      return canvas;
    },
  };
  t.after(() => {
    clearTowerSpriteCache();
    global.document = original;
  });
  const ctx = createCanvas(400, 440).getContext("2d");
  ctx.scale(1.25, 1.25);
  let paints = 0;
  const draw = (i) =>
    drawCachedBase(ctx, { x: 120 + i / 128, y: 180 }, "stationA", 1.2, () => {
      paints++;
    });
  for (let i = 0; i < 64; i++) {
    assert.ok(draw(i));
  }
  const pixels = created.reduce((n, c) => n + c.width * c.height, 0);
  assert.ok(pixels > 0 && pixels * 4 <= 8 * 1024 * 1024);
  assert.ok(draw(63));
  assert.equal(paints, 64);
  assert.ok(draw(0));
  assert.equal(paints, 65);
});

test("station masonry is reused while hands, flags and steam stay live", (t) => {
  const original = global.document;
  const buffers = [];
  global.document = {
    createElement: () => {
      const buffer = createCanvas(1, 1);
      buffers.push(buffer);
      return buffer;
    },
  };
  t.after(() => {
    clearTowerSpriteCache();
    global.document = original;
  });
  for (const upgrade of ["A", "B"]) {
    const tower = {
      type: "station",
      capstone: true,
      upgrade,
      trainAnimProgress: 0.35,
    };
    for (const [zoom, dpr] of [
      [1, 1],
      [0.85, 1.25],
      [1, 2],
    ]) {
      clearTowerSpriteCache();
      buffers.length = 0;
      const ctx = createCanvas(420, 440).getContext("2d");
      ctx.scale(dpr, dpr);
      const pos = { x: 210 / dpr, y: 330 / dpr - zoom * 8 };
      const draw = (time, cached) => {
        ctx.clearRect(0, 0, 420, 440);
        drawCapstoneModel(ctx, pos, tower, zoom, time, cached);
        return ctx.getImageData(0, 0, 420, 440).data;
      };
      const first = draw(0, true);
      const second = draw(2.3, true);
      assert.equal(buffers.length, 1);
      const live = draw(2.3, false);
      let alphaError = 0;
      let motion = 0;
      for (let i = 0; i < live.length; i += 4) {
        alphaError += Math.abs(live[i + 3] - second[i + 3]);
        if (first[i] !== second[i]) {
          motion++;
        }
      }
      assert.ok(motion > 30, "flags must keep moving on cache hits");
      assert.ok(alphaError < 255 * 5, "the roof and spires must stay aligned");
      const x = Math.round((pos.x + 9 * zoom) * dpr);
      const y = Math.round((pos.y - 79.5 * zoom) * dpr);
      const clock = (frame) => {
        const pixels = [];
        for (let row = y - 5; row <= y + 5; row++) {
          const offset = (row * 420 + x - 5) * 4;
          pixels.push(...frame.subarray(offset, offset + 44));
        }
        return pixels;
      };
      if (upgrade === "A") {
        assert.notDeepEqual(clock(first), clock(second));
      }
      // A fractional DPR can round a composited channel by one step.
      const reference = clock(live);
      assert.ok(
        clock(second).every((value, i) => Math.abs(value - reference[i]) <= 1)
      );
    }
  }
});

test("matching masterworks share artwork but not world anchors or gun poses", () => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  try {
    const ctx = createCanvas(400, 400).getContext("2d");
    for (const type of types) {
      let draws = 0;
      const draw = (y, upgrade) => {
        const tower = {
          id: String(y),
          capstone: true,
          type,
          upgrade,
          rotation: 0,
          lastAttack: y,
          pos: { x: 1, y },
        };
        drawCachedTowerSprite(
          ctx,
          200,
          y,
          type,
          4,
          upgrade,
          0,
          1,
          1,
          (off, x, cy) => {
            draws++;
            drawCapstoneModel(off, { x, y: cy }, tower, 1, 1);
          },
          "capstone",
          tower
        );
        return tower;
      };
      const first = draw(200, "A");
      const second = draw(270, "A");
      const gun = type === "cannon" || type === "mortar";
      assert.equal(draws, gun ? 2 : 1, type);
      if (type === "arch" || type === "lab") {
        const key = type === "arch" ? "_portalScreenY" : "_orbScreenY";
        assert.equal(second[key] - first[key], 70);
      }
      draw(300, "B");
      assert.equal(draws, gun ? 3 : 2);
    }
  } finally {
    clearTowerSpriteCache();
    global.document = original;
  }
});

test("cached Tesla crystal keeps its halo and the arcs move independently", (t) => {
  const original = global.document;
  global.document = { createElement: () => createCanvas(1, 1) };
  t.after(() => {
    clearTowerSpriteCache();
    global.document = original;
  });
  const ctx = createCanvas(320, 420).getContext("2d");
  const tower = { type: "lab", capstone: true, upgrade: "B" };
  const draw = (time, cached) => {
    ctx.clearRect(0, 0, 320, 420);
    drawCapstoneModel(ctx, { x: 160, y: 320 }, tower, 2, time, cached);
    return {
      halo: ctx.getImageData(140, 22, 40, 24).data,
      arcs: ctx.getImageData(80, 80, 160, 55).data,
    };
  };
  const reference = draw(1, false);
  const first = draw(1, true);
  const next = draw(1.05, true);
  assert.ok(reference.halo.some((channel) => channel > 0));
  assert.deepEqual(first.halo, reference.halo);
  assert.deepEqual(next.halo, reference.halo);
  assert.notDeepEqual(first.arcs, next.arcs);
  assert.equal(tower._orbScreenY, 82);
});

test("compact masterwork cache keeps full rotating models and recoil in bounds", () => {
  const original = global.document;
  const canvas = createCanvas(360, 360);
  const ctx = canvas.getContext("2d");
  let offscreen;
  global.document = {
    createElement: () => {
      offscreen = createCanvas(1, 1);
      return offscreen;
    },
  };
  try {
    for (const type of types) {
      for (const upgrade of ["A", "B"]) {
        const moving = type === "mortar" || type === "cannon";
        for (let i = 0; i < (moving ? 24 : 4); i++) {
          const time = 3 + i / 8;
          const tower = {
            type,
            upgrade,
            level: 4,
            capstone: true,
            id: "bounds",
            pos: { x: 0, y: 0 },
            rotation: (i * Math.PI) / 12,
            lastAttack: time * 1000 - 20,
            mortarCycleMs: i % 2 ? 20 : undefined,
          };
          const paint = (target, x, y) =>
            drawCapstoneModel(target, { x, y }, tower, 1, time, target !== ctx);
          ctx.clearRect(0, 0, 360, 360);
          drawCachedTowerSprite(
            ctx,
            180,
            210,
            type,
            4,
            upgrade,
            tower.rotation,
            1,
            time,
            paint,
            "bounds",
            tower
          );
          const cached = bounds(canvas);
          assert.ok(offscreen.width * offscreen.height <= 144 * 220);
          ctx.clearRect(0, 0, 360, 360);
          paint(ctx, 180, 210);
          assert.deepEqual(cached, bounds(canvas), type + upgrade + " " + i);
        }
      }
    }
  } finally {
    clearTowerSpriteCache();
    global.document = original;
  }
});
