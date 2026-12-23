const assert = require("node:assert/strict");
const { test } = require("node:test");
require("./register-typescript.cjs");
const { getOGFonts } = require("../src/app/seo/og-renderer.tsx");
const { createBattleStore } = require("../src/app/game/battleStore.ts");
const { TowerBuffs } = require("../src/app/game/towerBuffs.ts");
const {
  getCanvasCssSize,
  resizeCanvases,
} = require("../src/app/hooks/runtime/canvasResize.ts");
const {
  findNearestTroopInRange,
  getTroopCellKey,
} = require("../src/app/game/targeting.ts");
const { registerCustomLevels } = require("../src/app/hooks/useCustomLevels.ts");
const {
  LEVEL_DATA,
  MAP_PATHS,
  MAP_PATH_SPEED_SCALES,
  TILE_SIZE,
} = require("../src/app/constants/index.ts");
const {
  getEnemyRemainingDistance,
  getPathSegmentLength,
  getEnemyPosition,
} = require("../src/app/utils/index.ts");
const { getSmoothedTangent } = require("../src/app/utils/pathLaneUtils.ts");
const {
  createPathReachability,
  getPathWaypoints,
} = require("../src/app/game/pathReachability.ts");

test("battle canvas measures before setup and reuses CSS dimensions until resize", () => {
  let reads = 0;
  const canvas = {
    get clientWidth() {
      reads++;
      return 390;
    },
    get clientHeight() {
      reads++;
      return 800;
    },
    style: {},
  };
  assert.deepEqual(getCanvasCssSize(canvas), { width: 390, height: 800 });
  const resize = (width, height, dpr) =>
    resizeCanvases(
      { current: canvas },
      { current: null },
      { current: null },
      { current: { getBoundingClientRect: () => ({ width, height }) } },
      { current: null },
      { current: null },
      { current: null },
      () => dpr
    );
  resize(389.75, 800.25, 1.25);
  assert.deepEqual(getCanvasCssSize(canvas), { width: 390, height: 800 });
  resize(800, 390, 2);
  assert.deepEqual(getCanvasCssSize(canvas), { width: 800, height: 390 });
  assert.equal(canvas.width, 1600);
  assert.equal(canvas.height, 780);
  assert.equal(reads, 2);
});

test("troop queries preserve row-major ties, filters and range boundaries", () => {
  const buckets = new Map();
  const troops = [];
  const size = 120;
  for (const y of [-240, -60, 0, 60, 120, 240]) {
    for (const x of [-240, -60, 0, 60, 120, 240]) {
      const troop = { pos: { x, y } };
      troops.push(troop);
      const key = getTroopCellKey(x, y, size);
      if (!buckets.has(key)) {
        buckets.set(key, []);
      }
      buckets.get(key).push(troop);
    }
  }
  // Match the cell traversal order without changing ties within each bucket.
  troops.sort(
    (a, b) =>
      Math.floor(a.pos.y / size) - Math.floor(b.pos.y / size) ||
      Math.floor(a.pos.x / size) - Math.floor(b.pos.x / size)
  );
  for (const x of [-121, -120, -60, -30, 0, 30, 59.5, 120, 300]) {
    for (const y of [-120, -30, 0, 60, 180]) {
      for (const range of [0, 30, 60, 119, 120, 260]) {
        for (const accept of [() => true, (t) => t.pos.x < 0]) {
          let best = null;
          let limit = range * range;
          for (const t of troops) {
            const d = (t.pos.x - x) ** 2 + (t.pos.y - y) ** 2;
            if (accept(t) && d <= limit) {
              limit = d;
              best = t;
            }
          }
          assert.equal(
            findNearestTroopInRange({ x, y }, range, buckets, size, accept),
            best
          );
        }
      }
    }
  }
});

test("custom tower placements start fresh on every battle", (t) => {
  const id = "custom_test_placements";
  const pos = { x: 2, y: 3 };
  t.after(() => registerCustomLevels([]));
  registerCustomLevels([
    {
      id,
      theme: "grassland",
      primaryPath: [
        { x: 0, y: 0 },
        { x: 1, y: 0 },
      ],
      placedTowers: [{ pos, type: "cannon" }],
    },
  ]);
  const spawn = LEVEL_DATA[id].prePlacedTowers;
  const [first] = spawn();
  first.pos.x = 9;
  first.lastAttack = 12;
  first.level = 3;
  const [next] = spawn();
  assert.deepEqual(next.pos, { x: 2, y: 3 });
  assert.notEqual(next.pos, pos);
  assert.equal(next.type, "cannon");
  assert.equal(next.level, 1);
  assert.equal(next.lastAttack, 0);
  assert.equal(next.rotation, 0);
});

test("targeting follows bends, shares distances and refreshes edited routes", () => {
  const id = "test_reachability";
  const start = { x: 0, y: 0 };
  const end = { x: TILE_SIZE, y: 0 };
  const left = { x: 0, y: 2 * TILE_SIZE };
  const right = { x: TILE_SIZE, y: 2 * TILE_SIZE };
  try {
    MAP_PATHS[id] = [
      { x: 0, y: 0 },
      { x: 0, y: 2 },
      { x: 1, y: 2 },
      { x: 1, y: 0 },
    ];
    const reachable = createPathReachability(id);
    assert.equal(reachable(start, end, TILE_SIZE), false);
    assert.equal(reachable(end, start, 5 * TILE_SIZE), true);
    assert.equal(reachable(left, right, TILE_SIZE), true);
    const forward = getPathWaypoints(start, end, id);
    assert.deepEqual(forward, [left, right, end]);
    forward[0].x = -1;
    assert.deepEqual(getPathWaypoints(end, start, id), [right, left, start]);
    MAP_PATHS[id + "_b"] = [start, start, { x: 1, y: 0 }];
    assert.equal(createPathReachability(id)(start, end, TILE_SIZE), true);
    MAP_PATHS[id] = [start, { x: 1, y: 0 }];
    delete MAP_PATHS[id + "_b"];
    assert.deepEqual(getPathWaypoints(start, end, id), [end]);
  } finally {
    delete MAP_PATHS[id];
    delete MAP_PATHS[id + "_b"];
  }
});

test("ticks are synchronous and coherent; input and critical hero changes bypass HUD pacing", () => {
  const store = createBattleStore();
  let calls = 0;
  const snapshots = [];
  const unsubscribe = store.subscribe(() =>
    snapshots.push(store.getSnapshot())
  );
  store.effects.addItem({ id: "smoke" });
  store.projectiles.addItem({ id: "missile" });
  assert.equal(snapshots.length, 0);
  store.tick(0, () => {
    store.enemies.addItem({ id: "one", hp: 10 });
    store.enemies.set((prev) => {
      calls++;
      store.effects.addItem({ id: "flash" });
      return prev.map((e) => ({ ...e, hp: e.hp - 2 }));
    });
    store.towers.addItem({ id: "tower" });
    assert.equal(snapshots.length, 0);
  });
  assert.equal(calls, 1);
  assert.equal(snapshots.length, 1);
  assert.equal(snapshots[0].enemies[0].hp, 8);
  assert.equal(snapshots[0].towers.length, 1);
  store.tick(16, () => store.enemies.clearItems());
  assert.equal(store.enemies.current.length, 0);
  assert.equal(store.getSnapshot(), snapshots[0]);
  store.tick(50, () => {});
  assert.equal(store.getSnapshot().enemies.length, 0);
  store.towers.removeById("tower");
  assert.equal(store.getSnapshot().towers.length, 0);
  store.tick(51, () => store.hero.set({ id: "tiger", hp: 10 }));
  assert.equal(store.getSnapshot().hero.hp, 10);
  store.tick(52, () => store.troops.addItem({ id: "guard" }));
  store.flush();
  assert.equal(store.getSnapshot().troops.length, 1);
  unsubscribe();
  assert.equal(createBattleStore().effects.current.length, 0);
});

test("buff cache survives firing but invalidates on placement, capstone, branch, expiry and map changes", () => {
  const graph = new TowerBuffs();
  const pos = { x: 1, y: 1 };
  const club = { id: "bank", type: "club", level: 4, upgrade: "A", pos };
  const base = { id: "target", type: "arch", level: 1, pos: { x: 2, y: 1 } };
  const [target] = graph.apply([base, club], [], 1);
  assert.equal(target.rangeBoost, 1.15);
  const fired = [{ ...target, lastAttack: 2 }, club];
  assert.equal(graph.apply(fired, [], 2), fired);
  const final = { ...club, capstone: true };
  const [buffed] = graph.apply([target, final], [], 3);
  assert.equal(buffed.rangeBoost, 1.2);
  const [knights] = graph.apply([buffed, { ...final, upgrade: "B" }], [], 4);
  assert.equal(knights.damageBoost, 1.24);
  assert.equal(knights.rangeBoost, 1);
  const [moved] = graph.apply(
    [{ ...knights, pos: { x: 12, y: 1 } }, final],
    [],
    5
  );
  assert.equal(moved.isBuffed, false);
  const special = [
    { type: "chrono_relay", pos },
    { type: "beacon", pos },
  ];
  const [active] = graph.apply([{ ...target, boostEnd: 10 }], special, 6);
  assert.equal(active.rangeBoost, 1.5);
  assert.equal(active.attackSpeedBoost, 1.25);
  const [expired] = graph.apply([active], special, 10);
  assert.equal(expired.rangeBoost, 1.2);
  assert.equal(expired.damageBoost, 1);
  const [fresh] = graph.apply([expired], [], 11);
  assert.equal(fresh.isBuffed, false);
});

test("path metrics preserve raw and scaled distances and follow replaced custom routes", () => {
  for (const [key, path] of Object.entries(MAP_PATHS)) {
    let remaining = 0;
    for (let i = path.length - 2; i >= 0; i--) {
      const len =
        TILE_SIZE *
        Math.hypot(path[i + 1].x - path[i].x, path[i + 1].y - path[i].y);
      const enemy = { pathIndex: i, progress: 0.35, pathKey: key };
      assert.ok(
        Math.abs(
          getPathSegmentLength(i, key) - len * (MAP_PATH_SPEED_SCALES[key] ?? 1)
        ) < 1e-7
      );
      assert.ok(
        Math.abs(
          getEnemyRemainingDistance(enemy, "poe") - (remaining + len * 0.65)
        ) < 1e-7
      );
      remaining += len;
    }
  }
  const id = "__test_path";
  try {
    const e = { pathIndex: 0, progress: 0.5 };
    MAP_PATHS[id] = [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
    ];
    assert.equal(getSmoothedTangent(id, 0, 0.5).x, 1);
    MAP_PATHS[id] = [
      { x: 0, y: 0 },
      { x: 0, y: 2 },
    ];
    assert.equal(getSmoothedTangent(id, 0, 0.5).y, 1);
    assert.equal(getEnemyPosition(e, id).y, TILE_SIZE);
    assert.equal(getEnemyRemainingDistance(e, id), TILE_SIZE);
  } finally {
    delete MAP_PATHS[id];
  }
});

test("OG font requests share in-flight work, retry failures and stay origin-specific", async () => {
  const original = global.fetch;
  let calls = 0;
  global.fetch = () => {
    calls++;
    return Promise.resolve(
      new Response("data", { status: calls === 1 ? 503 : 200 })
    );
  };
  try {
    await assert.rejects(getOGFonts("https://example.test"), /503/);
    const fonts = getOGFonts("https://example.test");
    assert.equal(fonts, getOGFonts("https://example.test"));
    const loaded = await fonts;
    assert.equal(loaded.length, 2);
    assert.equal(calls, 4);
    await getOGFonts("https://other.test");
    assert.equal(calls, 6);
  } finally {
    global.fetch = original;
  }
});

test("a dying troop can spawn a Hex Ward ghost in the same collection", () => {
  const store = createBattleStore();
  store.troops.addItem({ id: "fallen" });
  store.troops.set((prev) => {
    store.troops.addItems([{ id: "ghost" }]);
    store.troops.addItem({ id: "reinforcement" });
    return prev.filter((t) => t.id !== "fallen");
  });
  assert.deepEqual(
    store.getSnapshot().troops.map((t) => t.id),
    ["ghost", "reinforcement"]
  );
});
