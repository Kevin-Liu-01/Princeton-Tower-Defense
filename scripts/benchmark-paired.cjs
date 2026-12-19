// Run with a second source tree at the desired baseline commit, with dependencies installed.
const { createRequire } = require("node:module");
const path = require("node:path");
const { createCanvas } = require("@napi-rs/canvas");
require("./register-typescript.cjs");
global.document = { createElement: () => createCanvas(1, 1) };
const types = ["frosh", "sophomore", "junior", "senior", "archer", "mage"];
const frames = 90;
const count = 180;
function renderer(root) {
  const fromApp = createRequire(path.join(root, "src/app/index.ts"));
  const load = (file) => fromApp("./" + file);
  const { renderEnemy } = load("rendering/enemies/renderEnemy.ts");
  const { ENEMY_DATA } = load("constants/enemies.ts");
  const { setPerformanceSettings, refreshShadowCache } = load(
    "rendering/performance.ts"
  );
  const { getEnemyRemainingDistance } = load("utils/index.ts");
  setPerformanceSettings({ disableShadows: true });
  refreshShadowCache();
  const ctx = createCanvas(1400, 900).getContext("2d");
  const enemies = Array.from({ length: count }, (_, i) => {
    const type = types[i % types.length];
    return {
      id: "enemy-" + i,
      type,
      hp: ENEMY_DATA[type].hp,
      maxHp: ENEMY_DATA[type].hp,
      pathIndex: i % 5,
      progress: 0.5,
      spawnProgress: 1,
      damageFlash: 0,
      facingRight: i % 2 === 0,
      laneOffset: 0,
      speed: 1,
    };
  });
  return {
    draw(frame, attack) {
      const now = 10_000 + (frame * 1000) / 60;
      ctx.clearRect(0, 0, 1400, 900);
      const start = performance.now();
      for (const [i, e] of enemies.entries()) {
        e.lastTroopAttack = attack && i % 4 === 0 ? now - 150 : 0;
        renderEnemy(
          ctx,
          e,
          1400,
          900,
          1,
          "poe",
          now,
          "grassland",
          { x: (i % 20) * 5, y: Math.floor(i / 20) * 5 },
          0.8
        );
      }
      return performance.now() - start;
    },
    distance() {
      let total = 0;
      const start = performance.now();
      for (let i = 0; i < 100; i++) {
        for (const e of enemies) {
          total += getEnemyRemainingDistance(e, "poe");
        }
      }
      return { total, ms: performance.now() - start };
    },
  };
}

function stats(values) {
  const sorted = values.toSorted((a, b) => a - b);
  return {
    medianMs: +sorted[Math.floor(sorted.length / 2)].toFixed(3),
    p95Ms: +sorted[Math.ceil(sorted.length * 0.95) - 1].toFixed(3),
  };
}
if (!process.argv[2]) {
  throw new Error("Usage: node scripts/benchmark-paired.cjs /path/to/baseline");
}
const before = renderer(path.resolve(process.argv[2]));
const after = renderer(path.resolve(__dirname, ".."));
for (const mode of [
  "marching",
  "25% attacking",
  "18000 remaining-distance queries",
]) {
  const oldSamples = [],
    newSamples = [];
  for (let frame = 0; frame < frames; frame++) {
    const run = (target) =>
      mode.startsWith("18000")
        ? target.distance()
        : { ms: target.draw(frame, mode === "25% attacking") };
    const [first, second] =
      frame % 2 ? [run(before), run(after)] : [run(after), run(before)];
    if (
      first.total !== second.total &&
      Math.abs(first.total - second.total) > 1e-5
    ) {
      throw new Error("Remaining distance changed");
    }
    if (frame >= 10) {
      oldSamples.push(frame % 2 ? first.ms : second.ms);
      newSamples.push(frame % 2 ? second.ms : first.ms);
    }
  }
  console.log(
    JSON.stringify({
      mode,
      before: stats(oldSamples),
      after: stats(newSamples),
    })
  );
}
