const assert = require("node:assert/strict");
const { test } = require("node:test");
require("./register-typescript.cjs");
const { updateGameTick } = require("../src/app/hooks/runtime/updateGame.ts");
const { createBattleStore } = require("../src/app/game/battleStore.ts");
const { MAP_PATHS, ENEMY_DATA } = require("../src/app/constants/index.ts");
const {
  plasmaDamage,
  rallyTroop,
  veteranStrike,
} = require("../src/app/game/masterworks.ts");
const { queueGarrisonDeaths } = require("../src/app/game/towerGarrison.ts");
const { gridToWorld } = require("../src/app/utils/index.ts");

const noop = () => {};
const ref = (current) => ({ current });
function battle(type, upgrade, extra = {}, target = {}, pressure = {}) {
  const counts = { effects: 0, enemies: 8, projectiles: 0, ...pressure };
  const store = createBattleStore();
  const pos = MAP_PATHS.sandbox[12];
  store.towers.set([
    {
      id: "tower",
      level: 4,
      capstone: true,
      type,
      upgrade,
      pos,
      lastAttack: 0,
      rotation: 0,
      ...extra,
    },
  ]);
  store.enemies.set(
    Array.from({ length: counts.enemies }, (_, i) => ({
      id: "enemy-" + i,
      type: "frosh",
      maxHp: 10_000,
      hp: 10_000,
      speed: 0,
      pathKey: "sandbox",
      pathIndex: 12,
      progress: i / 100,
      spawnProgress: 1,
      laneOffset: 0,
      formationLane: 2,
      lastTroopAttack: 0,
      lastHeroAttack: 0,
      lastRangedAttack: 0,
      stunUntil: 0,
      damageFlash: 0,
      slowEffect: 0,
      slowIntensity: 0,
      ...target,
    }))
  );
  const timers = [];
  let income = 0;
  const params = {
    selectedMap: "sandbox",
    waveInProgress: true,
    currentWave: 1,
    gameState: "playing",
    lives: 20,
    activeWaveSpawnPaths: ["sandbox"],
    specialTowerHp: {},
    gameEventLogRef: ref({ log: noop }),
    towerBuffs: store.towerBuffs,
    setTowers: store.towers.set,
    setEnemies: store.enemies.set,
    setTroops: store.troops.set,
    setHero: store.hero.set,
    setEffects: store.effects.set,
    setProjectiles: store.projectiles.set,
    setSpells: store.spells.set,
    addTroopEntities: store.troops.addItems,
    addEffectEntities: store.effects.addItems,
    addProjectileEntities: store.projectiles.addItems,
    addParticles: noop,
    awardBounty: noop,
    onTroopDeath: noop,
    onEnemyKill: noop,
    raiseHexWardGhostFromTroopDeath: noop,
    addPawPoints: (amount) => {
      income += amount;
    },
    setEatingClubIncomeEvents: noop,
    setSentinelTargets: noop,
    setVaultFlash: noop,
    setSpecialTowerHp: noop,
    activeTimeoutsRef: ref(timers),
    gameResetTimeRef: ref(0),
    enemiesFirstAppearedRef: ref(0),
    handledEnemyIdsRef: ref(new Set()),
    handledHexGhostSourceIdsRef: ref(new Set()),
    entityCountsRef: ref(counts),
    missileMortarTargetingIdRef: ref(null),
    sentinelTargetsRef: ref({}),
    missileAutoAimRef: ref(new Map()),
    lastSentinelStrikeRef: ref(new Map()),
    sunforgeAimRef: ref(new Map()),
    lastSunforgeBarrageRef: ref(new Map()),
    lastBarracksSpawnRef: ref(new Map()),
    effectsUpdateAccumulator: ref(0),
    projectileUpdateAccumulator: ref(0),
    particleUpdateAccumulator: ref(0),
  };
  function tick(speed = 1) {
    store.tick(100, () =>
      updateGameTick(
        {
          ...params,
          gameSpeed: speed,
          hero: null,
          towers: store.towers.current,
          troops: store.troops.current,
          enemies: store.enemies.current,
        },
        16 * speed
      )
    );
    for (const timer of timers) {
      clearTimeout(timer);
    }
  }
  tick();
  return {
    store,
    tick,
    income,
    damaged: store.enemies.current.filter((e) => e.hp < 10_000).length,
  };
}
test("busy Labs keep every damaged target in one full-duration discharge", () => {
  const counts = { effects: 75, enemies: 10, projectiles: 250 };
  for (const [level, upgrade, capstone, expected] of [
    [1, undefined, false, 3],
    [3, undefined, false, 5],
    [4, "B", false, 7],
    [4, "B", true, 10],
    [4, "A", true, 1],
  ]) {
    const { store, damaged } = battle(
      "lab",
      upgrade,
      { level, capstone },
      {},
      counts
    );
    const discharges = store.effects.current.filter(
      (e) => e.towerId === "tower"
    );
    assert.equal(discharges.length, 1);
    const [effect] = discharges;
    assert.equal(damaged, expected);
    assert.equal(effect.duration, upgrade === "A" ? 250 : 420);
    assert.equal(effect.labHits.length, expected);
    assert.deepEqual(
      new Set(effect.labHits.map((hit) => hit.id)),
      new Set(
        store.enemies.current.filter((e) => e.hp < 10_000).map((e) => e.id)
      )
    );
  }
});

test("level 5 volleys trigger on their shot count, never when paused", () => {
  const bell = battle("arch", "A", { volleyCharge: 5 });
  assert.equal(
    bell.store.enemies.current.filter((e) => e.stunUntil > 0).length,
    8
  );
  assert.equal(bell.store.towers.current[0].volleyCharge, 0);
  bell.tick(0);
  assert.equal(bell.store.towers.current[0].volleyCharge, 0);
  assert.equal(battle("arch", "B", { volleyCharge: 7 }).damaged, 5);
  assert.equal(battle("cannon", "A", { volleyCharge: 4 }).damaged, 3);
  assert.equal(
    battle("cannon", "A", { capstone: false, volleyCharge: 4 }).damaged,
    1
  );
  assert.equal(
    battle("cannon", "B").store.enemies.current.filter((e) => e.burning).length,
    5
  );
  assert.equal(
    battle("lab", "B", { volleyCharge: 3 }).store.enemies.current.filter(
      (e) => e.stunUntil > 0
    ).length,
    8
  );
});
test("targeted seventh missile in both aiming modes and burning ammo", () => {
  const aim = gridToWorld(MAP_PATHS.sandbox[12]);
  for (const auto of [true, false]) {
    const shots = battle("mortar", "A", {
      mortarAutoAim: auto,
      mortarTarget: aim,
    }).store.projectiles.current;
    assert.equal(shots.length, 7);
    assert.equal(new Set(shots.map((p) => JSON.stringify(p.from))).size, 7);
    assert.equal(shots[6].damage, shots[0].damage * 2);
    if (!auto) {
      assert.deepEqual(shots[6].to, aim);
    }
  }
  assert.ok(
    battle("mortar", "B").store.projectiles.current.every((p) => p.pyre)
  );
});
test("rocket pods hold their aim through a paused volley and resume at game speed", () => {
  const origin = gridToWorld(MAP_PATHS.sandbox[12]);
  const { store, tick } = battle("mortar", "A", {
    mortarAutoAim: false,
    mortarTarget: { x: origin.x + 40, y: origin.y - 40 },
  });
  const rack = () => store.towers.current[0];
  assert.equal(rack().rotation, 0);
  const initial = rack().mortarCycleMs;
  tick(0);
  assert.equal(rack().mortarCycleMs, initial);
  store.towers.set([
    { ...rack(), mortarTarget: { x: origin.x + 40, y: origin.y + 40 } },
  ]);
  tick(2);
  assert.equal(rack().mortarCycleMs, initial + 32);
  for (let i = 0; i < 29; i++) {
    const age = rack().mortarCycleMs;
    if (age < 900) {
      assert.equal(rack().rotation, 0);
      assert.equal(store.projectiles.current.at(-1).spawnDelay, 900 - age);
    }
    tick(2);
  }
  assert.equal(rack().rotation, Math.PI / 2);
  assert.equal(
    battle("mortar", "A", { capstone: false }).store.projectiles.current.length,
    6
  );
});
test("two golems deploy separately and only the ready slot respawns", () => {
  const { store, tick } = battle("library", "A");
  tick();
  assert.deepEqual(
    store.troops.current.map((t) => t.spawnSlot),
    [0, 1]
  );
  assert.notDeepEqual(
    store.troops.current[0].spawnPoint,
    store.troops.current[1].spawnPoint
  );
  const [first, second] = store.troops.current;
  const [loss] = queueGarrisonDeaths(
    store.towers.current,
    [first, second, first],
    5000
  );
  assert.deepEqual(
    loss.pendingRespawns.map((r) => r.timer),
    [14_000, 14_000]
  );
  loss.pendingRespawns[1].timer = 10;
  store.towers.set([loss]);
  store.troops.clearItems();
  tick();
  assert.deepEqual(
    store.troops.current.map((t) => t.spawnSlot),
    [1]
  );
  assert.deepEqual(
    store.towers.current[0].pendingRespawns.map((r) => r.timer),
    [13_984]
  );
  assert.equal(
    battle("library", "B", {}, { frozen: true, stunUntil: Date.now() + 5000 })
      .damaged,
    8
  );
});
test("executions spare bosses; rally cannot resurrect; veterans require the station", () => {
  const boss = Object.keys(ENEMY_DATA).find((key) => ENEMY_DATA[key].isBoss);
  assert.equal(plasmaDamage({ type: boss, hp: 120, maxHp: 1000 }, 5), 5);
  assert.equal(plasmaDamage({ type: "frosh", hp: 120, maxHp: 1000 }, 5), 120);
  assert.equal(
    battle("lab", "A", {}, { hp: 1100 }).store.enemies.current.length,
    7
  );
  assert.equal(rallyTroop({ hp: 0, maxHp: 100 }).hp, 0);
  assert.equal(rallyTroop({ hp: 90, maxHp: 100 }).hp, 100);
  assert.equal(battle("club", "A").income, 106);
  const knights = battle("club", "B").store.troops.current;
  assert.equal(knights.length, 1);
  assert.equal(knights[0].visualTier, 5);
  const vet = { ownerType: "station", visualTier: 5 };
  assert.equal(veteranStrike({ ...vet, type: "centaur" }), "split");
  assert.equal(veteranStrike({ ...vet, type: "cavalry" }), "bash");
  assert.equal(veteranStrike({ ...vet, type: "centaur", visualTier: 4 }), null);
});
