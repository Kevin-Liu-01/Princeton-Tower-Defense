// Run with playwright-core and Chrome installed. Build an instrumented copy,
// never a public debug route or a benchmark switch in the shipped bundle.
const fs = require("node:fs");
const path = require("node:path");
const os = require("node:os");
const { spawn, execFileSync } = require("node:child_process");
const { chromium } = require("playwright-core");
require("./register-typescript.cjs");
const {
  buildPhotoModeTowers,
} = require("../src/app/constants/photoModeTowers.ts");
const { ENEMY_DATA } = require("../src/app/constants/enemies.ts");
const { getLevelPaths } = require("../src/app/constants/pathing.ts");
const root = path.resolve(__dirname, "..");
const next = path.resolve(root, "node_modules/.bin/next");
const port = process.env.BENCH_PORT || "3187";
const url = "http://127.0.0.1:" + port;
// BENCH_MS=22000 for sustained combat. Opt into per-entity timers separately:
// hundreds of timer reads per frame perturb the pacing measurement itself.
const duration = Number(process.env.BENCH_MS ?? 9000);
if (!Number.isFinite(duration) || duration < 1000) {
  throw new Error("BENCH_MS must be at least 1000");
}
const profile = process.env.BENCH_PROFILE === "1";
const traceDir = process.env.BENCH_TRACE_DIR;
function prepare(dir) {
  for (const file of [
    "src",
    "scripts",
    "package.json",
    "pnpm-lock.yaml",
    "tsconfig.json",
    "next.config.mjs",
    "next-env.d.ts",
    "tailwind.config.ts",
    "postcss.config.mjs",
    "middleware.ts",
  ]) {
    fs.cpSync(path.join(root, file), path.join(dir, file), { recursive: true });
  }
  // Turbopack resolves symlinks and rejects dependencies outside its root.
  const turbo = process.env.BENCH_TURBOPACK === "1";
  for (const file of ["node_modules", "public"]) {
    if (turbo) {
      fs.cpSync(path.join(root, file), path.join(dir, file), {
        recursive: true,
        verbatimSymlinks: true,
        mode: fs.constants.COPYFILE_FICLONE,
      });
    } else {
      fs.symlinkSync(path.join(root, file), path.join(dir, file), "dir");
    }
  }
  const runtime = path.join(
    dir,
    "src/app/hooks/usePrincetonTowerDefenseRuntime.tsx"
  );
  let code = fs.readFileSync(runtime, "utf-8");
  function inject(marker, replacement) {
    if (!code.includes(marker)) {
      throw new Error("Runtime marker missing: " + marker);
    }
    code = code.replace(marker, replacement);
  }
  inject(
    "updateGameRef.current = (delta) =>\n    battle.tick(performance.now(), () => updateGame(delta));",
    `
 useEffect(()=>{
 if(gameState!=="playing"||selectedMap!=="sandbox")return;
 function load(ev: Event) {
 const {towers,enemies}=(ev as CustomEvent).detail;
 battle.towers.set(towers);
 battle.enemies.set(enemies);
 setWaveInProgress(true);
 setGameSpeed(1);
 }
 window.addEventListener("load-battle",load);
 return ()=>window.removeEventListener("load-battle",load);
 },[gameState,selectedMap,battle]);
 const benchStart = useRef(0);
 updateGameRef.current = (delta) => {
   benchStart.current=performance.now();
   battle.tick(benchStart.current, () => updateGame(delta));
 };`
  );
  inject(
    "waveStartConfirm,\n    });\n  };\n  targetingSpellRef",
    `
 waveStartConfirm,
 });
 const end=performance.now();
 window.dispatchEvent(new CustomEvent("battle-frame",{detail:{end,draw:end-now,update:now-benchStart.current,tick:lastTimeRef.current,quality:renderQualityRef.current,dpr:getRenderDpr(), ...entityCountsRef.current,gameSpeed,golems:battle.troops.current.filter(t=>t.type==="campus_golem").length}}));
 };
 targetingSpellRef`
  );
  fs.writeFileSync(runtime, code);
  const scene = path.join(dir, "src/app/hooks/runtime/renderScene.ts");
  const source = fs.readFileSync(scene, "utf-8");
  const instrumented = source
    .replace(
      "renderables.forEach((r) => {\n    switch (r.type)",
      "const costs:Record<string,number>={};renderables.forEach((r)=>{const start=performance.now(); switch(r.type)"
    )
    .replace(
      "  });\n\n  // Wait for this frame's tower sockets",
      "costs[r.type]=(costs[r.type]??0)+performance.now()-start;});const labStart=performance.now();\n  // Wait for this frame's tower sockets"
    )
    .replace(
      "  // Ability tethers",
      "costs.effect=(costs.effect??0)+performance.now()-labStart;window.dispatchEvent(new CustomEvent('draw-cost',{detail:costs}));\n  // Ability tethers"
    );
  if (
    !instrumented.includes("const costs:") ||
    !instrumented.includes("const labStart=") ||
    !instrumented.includes("draw-cost")
  ) {
    throw new Error("Missing scene markers");
  }
  if (profile) {
    fs.writeFileSync(scene, instrumented);
  }
  const buildArgs = turbo ? ["build"] : ["build", "--webpack"];
  execFileSync(path.join(dir, "node_modules/.bin/next"), buildArgs, {
    cwd: dir,
    stdio: "inherit",
  });
}
function scenario() {
  const towers = buildPhotoModeTowers("sandbox").map((t, i) => ({
    ...t,
    level: 4,
    upgrade:
      process.env.MASTERWORK === "1" ? (i < 7 ? "A" : "B") : i % 2 ? "A" : "B",
    type:
      process.env.MASTERWORK === "1"
        ? ["arch", "library", "club", "station", "lab", "cannon", "mortar"][
            i % 7
          ]
        : t.type,
    capstone: process.env.MASTERWORK === "1",
  }));
  const types = ["frosh", "sophomore", "junior", "senior", "archer", "mage"];
  const paths = getLevelPaths("sandbox");
  const enemies = Array.from({ length: 180 }, (_, i) => {
    const type = types[i % types.length];
    const route = paths[Math.floor(i / 3) % 2];
    const position = (route.points.length - 1) * (0.08 + (0.62 * i) / 180);
    return {
      damageFlash: 0,
      facingRight: true,
      formationLane: i % 5,
      frozen: false,
      hp: 100_000,
      id: "bench-" + i,
      inCombat: false,
      laneOffset: ((i % 5) - 2) * 5,
      lastHeroAttack: 0,
      lastRangedAttack: 0,
      lastTroopAttack: 0,
      maxHp: 100_000,
      pathIndex: Math.floor(position),
      pathKey: route.key,
      progress: position % 1,
      slowEffect: 0,
      slowIntensity: 0,
      slowed: false,
      spawnProgress: 1,
      speed: ENEMY_DATA[type].speed,
      stunUntil: 0,
      type,
    };
  });
  return { towers, enemies };
}
const stats = (a) => {
  a.sort((x, y) => x - y);
  return [0.5, 0.95].map((n) => +a[Math.floor(a.length * n)].toFixed(2));
};

const work = (frame) => frame.update + frame.draw;
const callbackDelay = (frame) => frame.end - work(frame) - frame.tick;

async function measure(browser, mobile) {
  const context = await browser.newContext({
    viewport: mobile
      ? { width: 390, height: 800 }
      : { width: 1380, height: 860 },
    isMobile: mobile,
    hasTouch: mobile,
    deviceScaleFactor: mobile ? 3 : 1,
  });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  try {
    await page.goto(url + "/sandbox", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3500);
    const btn = page.getByRole("button", { name: /battle/i }).last();
    await btn.click({ timeout: 8000 });
    await page.getByText("Skip", { exact: true }).click({ timeout: 16_000 });
    await page.waitForTimeout(800);
    const result = await page.evaluate(
      async ({ data, duration }) => {
        const frames = [];
        let costs;
        window.addEventListener("draw-cost", ({ detail }) => {
          costs = detail;
        });
        window.addEventListener("battle-frame", ({ detail }) =>
          frames.push({ ...detail, costs })
        );
        window.dispatchEvent(new CustomEvent("load-battle", { detail: data }));
        await new Promise((resolve) => {
          setTimeout(resolve, 2500);
        });
        frames.length = 0;
        await new Promise((resolve) => {
          setTimeout(resolve, duration);
        });
        return frames;
      },
      { data: scenario(), duration }
    );
    const first = result[0],
      last = result.at(-1);
    if (traceDir) {
      fs.mkdirSync(traceDir, { recursive: true });
      fs.writeFileSync(
        path.join(traceDir, mobile ? "mobile.json" : "desktop.json"),
        JSON.stringify(result)
      );
    }
    if (
      errors.length ||
      !first ||
      (process.env.MASTERWORK === "1" && !result.some((f) => f.golems === 2)) ||
      first.enemies < 170 ||
      last.enemies < 170 ||
      last.towers !== 20 ||
      !result.some((f) => f.projectiles || f.effects) ||
      result.some((f) => f.gameSpeed !== 1)
    ) {
      throw new Error(
        JSON.stringify({ first, last, errors: errors.slice(0, 3) })
      );
    }

    const ticks = result.slice(1).map((f, i) => f.tick - result[i].tick);
    const budget = 1000 / 60;
    // Compare a gap with the work that preceded it, not the frame that
    // resumed after it. These are timing observations, not GPU timings.
    const beforeGap = result.filter((_, i) => ticks[i] >= 1.5 * budget);
    const overBudget = beforeGap.filter((f) => work(f) > budget);
    const lateStart = beforeGap.filter(
      (f) => work(f) <= budget && f.end - f.tick > budget
    );
    const fpsBy5s = [];
    for (let i = 0; i + 5000 <= duration; i += 5000) {
      fpsBy5s.push(
        result.filter(
          (f) => f.tick >= first.tick + i && f.tick < first.tick + i + 5000
        ).length / 5
      );
    }
    console.log(
      JSON.stringify({
        mobile,
        duration,
        fpsBy5s,
        tickMs: stats(ticks),
        frames: result.length,
        workOverBudget: result.filter((f) => work(f) > budget).length,
        gaps: {
          afterLongWork: overBudget.length,
          afterLateStart: lateStart.length,
          afterOnTimeWork:
            beforeGap.length - overBudget.length - lateStart.length,
        },
        missedTicks: ticks.reduce(
          (sum, ms) => sum + Math.max(0, Math.round((ms * 60) / 1000) - 1),
          0
        ),
        updateMs: stats(result.map((f) => f.update)),
        workMs: stats(result.map(work)),
        meanMs:
          first.costs &&
          Object.fromEntries(
            [
              "enemy",
              "tower",
              "effect",
              "troop",
              "decoration",
              "hero",
              "projectile",
            ].map((type) => [
              type,
              +(
                result.reduce((n, f) => n + (f.costs?.[type] ?? 0), 0) /
                result.length
              ).toFixed(2),
            ])
          ),
        first,
        last,
        qualityChanges: result.flatMap((f, i) =>
          i && result[i - 1].quality !== f.quality
            ? [{ ms: Math.round(f.tick - first.tick), quality: f.quality }]
            : []
        ),
        callbackDelayMs: stats(result.map(callbackDelay)),
        fps: +((1000 * (result.length - 1)) / (last.end - first.end)).toFixed(
          2
        ),
        intervalMs: stats(result.slice(1).map((f, i) => f.end - result[i].end)),
        drawMs: stats(result.map((f) => f.draw)),
      })
    );
  } catch (error) {
    const body = await page.locator("body").textContent();
    console.error(body?.slice(0, 520), errors.slice(0, 2));
    throw error;
  } finally {
    await context.close();
  }
}
async function run() {
  const dir =
    process.env.BENCH_DIR ||
    fs.mkdtempSync(path.join(os.tmpdir(), "ptd-game-"));
  console.log(dir);
  if (!fs.existsSync(path.join(dir, ".next/BUILD_ID"))) {
    prepare(dir);
  }
  const server = spawn(next, ["start", "-H", "127.0.0.1", "-p", port], {
    cwd: dir,
    stdio: "inherit",
  });
  let b;
  try {
    for (let i = 0; i < 60; i++) {
      if (await fetch(url + "/sandbox").catch(() => null)) {
        break;
      }
      await new Promise((resolve) => {
        setTimeout(resolve, 200);
      });
    }
    b = await chromium.launch({ channel: "chrome", headless: true });
    for (const mobile of process.env.BENCH_DESKTOP_ONLY === "1"
      ? [false]
      : [false, true]) {
      await measure(b, mobile);
    }
  } finally {
    await b?.close();
    server.kill();
    if (!process.env.BENCH_DIR) {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  }
}
async function main() {
  try {
    await run();
  } catch (error) {
    console.error(error);
    process.exitCode = 1;
  }
}
void main();
